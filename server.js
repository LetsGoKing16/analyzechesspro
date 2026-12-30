// AnalyzeChessPro server: static files, online multiplayer (WebSocket) and a US Chess data proxy.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Chess } = require('chess.js');

const { createStore } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const store = createStore({ dataDir: DATA_DIR, databaseUrl: process.env.DATABASE_URL });
const SESSION_COOKIE = 'analyzechesspro_session';
// 400 days is the maximum persistent cookie lifetime honored by modern browsers.
const SESSION_TTL_MS = 400 * 24 * 60 * 60 * 1000;
const SESSION_REFRESH_WINDOW_MS = 390 * 24 * 60 * 60 * 1000;
const ADMIN_COOKIE = 'acp_admin';
const ADMIN_KEY = String(process.env.ADMIN_KEY || '').trim();
const VISITOR_SALT = process.env.VISITOR_SALT || crypto.createHash('sha256').update(process.env.DATABASE_URL || DATA_DIR).digest('hex').slice(0, 32);
const TRACKED_PATHS = new Set(['/', '/index.html', '/why.html', '/privacy.html']);
const BOT_RE = /(bot|crawl|spider|slurp|uptimerobot|pingdom|render|health|headless|preview|monitor|curl|wget)/i;
const activeVisitors = new Map(); // visitorHash -> lastSeenTs
const adminLoginAttempts = new Map(); // ip -> { count, resetAt }

// ---------------------------------------------------------------- Plan Tiers & Review Stages
const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    priceLabel: '$0',
    tagline: 'Quick Scan',
    badge: 'FREE',
    color: '#8e98a8',
    dailyReviews: 3,
    maxDepth: 16,
    maxMultiPv: 2,
    review: {
      stages: 1,
      baseDepth: 9,
      baseMultiPv: 1,
      recheckDepth: 0,
      recheckMultiPv: 1,
      recheckSwingPct: 999,
      maxRechecks: 0,
      threatCheck: false,
      divergenceCheck: false,
      tacticsScan: false,
      coachReport: false,
      retryPuzzles: false,
      phaseBreakdown: false,
      brilliantDetection: false,
    },
    features: [
      'Stage 1: Fast full-game Stockfish scan (depth 9)',
      'Accuracy % & basic move grading',
      'Evaluation advantage graph',
      'Up to depth 16 live engine · 2 lines',
      '3 AI game reviews per day',
    ],
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    priceLabel: '$5',
    tagline: 'Balanced Analysis',
    badge: 'PLUS',
    color: '#5b8ff9',
    dailyReviews: 12,
    maxDepth: 20,
    maxMultiPv: 3,
    review: {
      stages: 2,
      baseDepth: 11,
      baseMultiPv: 2,
      recheckDepth: 14,
      recheckMultiPv: 2,
      recheckSwingPct: 10,
      maxRechecks: 6,
      threatCheck: false,
      divergenceCheck: false,
      tacticsScan: false,
      coachReport: false,
      retryPuzzles: true,
      phaseBreakdown: true,
      brilliantDetection: true,
    },
    features: [
      'Stages 1–2: Scan + Turning-point re-check (depth 14)',
      'Book, Great & Brilliant move detection',
      'Opening / Middlegame / Endgame phase accuracy',
      'Key Moments & Retry Mistakes puzzle mode',
      'Up to depth 20 live engine · 3 lines · 12 reviews/day',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceLabel: '$12',
    tagline: 'Deep Multi-Pass',
    badge: 'PRO',
    color: '#26c2a3',
    dailyReviews: 40,
    maxDepth: 26,
    maxMultiPv: 4,
    review: {
      stages: 4,
      baseDepth: 12,
      baseMultiPv: 2,
      recheckDepth: 16,
      recheckMultiPv: 3,
      recheckSwingPct: 6,
      maxRechecks: 12,
      threatCheck: true,
      divergenceCheck: false,
      tacticsScan: true,
      coachReport: true,
      retryPuzzles: true,
      phaseBreakdown: true,
      brilliantDetection: true,
    },
    features: [
      'Stages 1–4: Deep multi-pass review (up to depth 16)',
      'Opponent threat simulation on critical swings',
      'Tactical motif scanner (forks, pins, hanging pieces, missed mates)',
      'Performance rating, ACPL & collapse detection',
      'Interactive Coach summary · 4 lines · 40 reviews/day',
    ],
  },
  promax: {
    id: 'promax',
    name: 'Pro Max',
    priceLabel: '$29',
    tagline: 'Grandmaster Studio AI',
    badge: 'PRO MAX',
    color: '#f0b940',
    dailyReviews: null,
    maxDepth: 99,
    maxMultiPv: 5,
    review: {
      stages: 6,
      baseDepth: 13,
      baseMultiPv: 3,
      recheckDepth: 19,
      recheckMultiPv: 4,
      recheckSwingPct: 4,
      maxRechecks: 18,
      threatCheck: true,
      divergenceCheck: true,
      tacticsScan: true,
      coachReport: true,
      retryPuzzles: true,
      phaseBreakdown: true,
      brilliantDetection: true,
    },
    features: [
      'Stages 1–6: Maximum-depth Grandmaster AI pipeline (up to depth 19)',
      'Multi-PV divergence, position sharpness & forced-move index',
      'Counter-threat refutation simulation on every critical moment',
      'Deep Tactical & Strategic Motif Engine (king safety, passed pawns, activity)',
      'Full AI Coach Report: strengths, leak diagnosis, opening alerts & custom drill deck',
      'Unlimited reviews · Infinite depth (∞) · 5 live PV lines',
    ],
  },
};

let users = [];
let sessions = {};
let savedAnalyses = [];
let savedGames = [];
let storageMeta = { mode: 'file', persistent: false };
const guestUsage = new Map(); // ip -> { date, count }

const todayStr = () => new Date().toISOString().slice(0, 10);

function persistUserBg(user) {
  store.upsertUser(user, users).catch((err) => console.error('Failed to persist user:', err.message));
}

function deleteSessionBg(token) {
  store.deleteSession(token, sessions).catch((err) => console.error('Failed to delete session:', err.message));
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const hash = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  });
  return out;
}

function isHttps(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return proto === 'https' || !!req.socket?.encrypted;
}

function setSessionCookie(req, res, token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`);
}

function clearSessionCookie(req, res) {
  const secure = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function getSessionUser(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const sess = sessions[token];
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    delete sessions[token];
    deleteSessionBg(token);
    return null;
  }
  const user = users.find((u) => u.id === sess.userId);
  if (!user) return null;
  return { user, token, sess };
}

function getUsageToday(user, ip) {
  const today = todayStr();
  if (user) {
    if (!user.reviewUsage || user.reviewUsage.date !== today) {
      user.reviewUsage = { date: today, count: 0 };
      persistUserBg(user);
    }
    return user.reviewUsage;
  }
  let g = guestUsage.get(ip);
  if (!g || g.date !== today) {
    g = { date: today, count: 0 };
    guestUsage.set(ip, g);
  }
  return g;
}

// ---------------------------------------------------------------- Daily Streak, XP & Milestones
const LEVELS = [
  { level: 1, name: 'Pawn', minXp: 0 },
  { level: 2, name: 'Knight', minXp: 200 },
  { level: 3, name: 'Bishop', minXp: 500 },
  { level: 4, name: 'Rook', minXp: 950 },
  { level: 5, name: 'Queen', minXp: 1600 },
  { level: 6, name: 'Master', minXp: 2500 },
  { level: 7, name: 'Grandmaster', minXp: 3800 },
];

const MILESTONES = [
  { id: 'first-analysis', label: 'First Review', desc: 'Analyze your first game', metric: 'totalAnalyzed', target: 1, rewardXp: 75, icon: '★' },
  { id: 'streak-3', label: '3-Day Fire', desc: 'Keep a 3-day login streak', metric: 'loginStreak', target: 3, rewardXp: 100, icon: '🔥' },
  { id: 'games-5', label: 'Sharp Student', desc: 'Analyze 5 games total', metric: 'totalAnalyzed', target: 5, rewardXp: 150, icon: '♟' },
  { id: 'streak-7', label: 'Week Warrior', desc: '7-day login streak (+1 Freeze)', metric: 'loginStreak', target: 7, rewardXp: 250, rewardFreeze: 1, icon: '🛡' },
  { id: 'games-10', label: 'Tactics Hunter', desc: 'Analyze 10 games total', metric: 'totalAnalyzed', target: 10, rewardXp: 300, icon: '⚡' },
  { id: 'streak-14', label: 'Unstoppable', desc: '14-day login streak (+1 Freeze)', metric: 'loginStreak', target: 14, rewardXp: 450, rewardFreeze: 1, icon: '👑' },
  { id: 'games-25', label: 'Studio Veteran', desc: 'Analyze 25 games total', metric: 'totalAnalyzed', target: 25, rewardXp: 600, icon: '🏆' },
  { id: 'streak-30', label: 'Legend', desc: '30-day login streak (+2 Freezes)', metric: 'loginStreak', target: 30, rewardXp: 1000, rewardFreeze: 2, icon: '💎' },
];

function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 999;
  const a = new Date(`${isoA}T12:00:00Z`).getTime();
  const b = new Date(`${isoB}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

function ensureUserProgress(user) {
  if (!user.streak) user.streak = { current: 0, longest: 0, lastLoginDate: null, loginDays: [], freezes: 1 };
  if (!Array.isArray(user.streak.loginDays)) user.streak.loginDays = [];
  if (typeof user.streak.freezes !== 'number') user.streak.freezes = 1;
  if (!user.analysisStreak) user.analysisStreak = { current: 0, longest: 0, lastAnalysisDate: null, dailyGoal: 2, totalAnalyzed: 0, history: {} };
  if (!user.analysisStreak.history || typeof user.analysisStreak.history !== 'object') user.analysisStreak.history = {};
  if (typeof user.analysisStreak.dailyGoal !== 'number') user.analysisStreak.dailyGoal = 2;
  if (typeof user.xp !== 'number') user.xp = 0;
  if (!Array.isArray(user.claimedMilestones)) user.claimedMilestones = [];
}

function recordLoginStreak(user) {
  if (!user) return { incremented: false, freezeUsed: false, xpGained: 0 };
  ensureUserProgress(user);
  const today = todayStr();
  const s = user.streak;
  if (s.lastLoginDate === today) return { incremented: false, freezeUsed: false, xpGained: 0 };

  let freezeUsed = false;
  if (!s.lastLoginDate) {
    s.current = 1;
  } else {
    const gap = daysBetween(s.lastLoginDate, today);
    if (gap === 1) {
      s.current += 1;
    } else if (gap === 2 && s.freezes > 0) {
      s.freezes -= 1;
      s.current += 1;
      freezeUsed = true;
    } else if (gap > 1) {
      s.current = 1;
    }
  }
  s.lastLoginDate = today;
  if (s.current > s.longest) s.longest = s.current;
  if (!s.loginDays.includes(today)) s.loginDays.push(today);
  if (s.loginDays.length > 90) s.loginDays = s.loginDays.slice(-90);
  const xpGained = 25;
  user.xp += xpGained;
  return { incremented: true, freezeUsed, xpGained };
}

function recordAnalysisProgress(user, { isNew, isReview } = {}) {
  if (!user) return null;
  ensureUserProgress(user);
  const today = todayStr();
  const a = user.analysisStreak;
  const prevToday = a.history[today] || 0;
  let xpGained = 0;
  let goalJustHit = false;
  let dirty = false;

  if (isNew || isReview) {
    a.history[today] = prevToday + 1;
    a.totalAnalyzed = (a.totalAnalyzed || 0) + 1;
    xpGained += isReview ? 100 : 40;

    if (a.lastAnalysisDate !== today) {
      const gap = daysBetween(a.lastAnalysisDate, today);
      if (gap === 1 || !a.lastAnalysisDate) a.current = (a.current || 0) + 1;
      else a.current = 1;
      a.lastAnalysisDate = today;
      if (a.current > a.longest) a.longest = a.current;
    }
    if (prevToday < a.dailyGoal && a.history[today] >= a.dailyGoal) {
      goalJustHit = true;
      xpGained += 75;
    }
    user.xp += xpGained;
    dirty = true;
  }
  return { xpGained, goalJustHit, todayAnalyzed: a.history[today] || 0, dailyGoal: a.dailyGoal, dirty };
}

function getLevelInfo(xp) {
  let cur = LEVELS[0];
  let next = LEVELS[1] || null;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].minXp) {
      cur = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }
  const pct = next ? Math.min(100, Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100)) : 100;
  return { ...cur, xp, nextLevel: next, pct };
}

function buildMilestones(user) {
  ensureUserProgress(user);
  const metrics = {
    loginStreak: Math.max(user.streak.current || 0, user.streak.longest || 0),
    totalAnalyzed: user.analysisStreak.totalAnalyzed || 0,
  };
  return MILESTONES.map((m) => {
    const progress = metrics[m.metric] || 0;
    const unlocked = progress >= m.target;
    const claimed = user.claimedMilestones.includes(m.id);
    return { ...m, progress: Math.min(progress, m.target), unlocked, claimed };
  });
}

function publicUser(user, ip) {
  if (!user) return null;
  ensureUserProgress(user);
  const planId = PLANS[user.plan] ? user.plan : 'free';
  const plan = PLANS[planId];
  const usage = getUsageToday(user, ip);
  const today = todayStr();
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    plan: planId,
    createdAt: user.createdAt,
    reviewsUsedToday: usage.count,
    reviewsLimit: plan.dailyReviews,
    totalReviews: user.totalReviews || 0,
    xp: user.xp,
    level: getLevelInfo(user.xp),
    streak: {
      current: user.streak.current,
      longest: user.streak.longest,
      lastLoginDate: user.streak.lastLoginDate,
      loginDays: user.streak.loginDays.slice(-60),
      freezes: user.streak.freezes,
    },
    analysisStreak: {
      current: user.analysisStreak.current,
      longest: user.analysisStreak.longest,
      lastAnalysisDate: user.analysisStreak.lastAnalysisDate,
      todayAnalyzed: user.analysisStreak.history[today] || 0,
      dailyGoal: user.analysisStreak.dailyGoal,
      totalAnalyzed: user.analysisStreak.totalAnalyzed,
      history: user.analysisStreak.history,
    },
    milestones: buildMilestones(user),
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1000000) {
        req.destroy();
        reject(new Error('Request too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

async function handleAuth(req, res, url) {
  const p = url.pathname;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'local';
  const sessInfo = getSessionUser(req);
  const currentUser = sessInfo?.user || null;

  try {
    if (p === '/api/auth/me' && req.method === 'GET') {
      const streakEvent = currentUser ? recordLoginStreak(currentUser) : null;
      if (currentUser && streakEvent?.incremented) {
        await store.upsertUser(currentUser, users);
      }
      if (sessInfo && sessInfo.sess.expiresAt - Date.now() < SESSION_REFRESH_WINDOW_MS) {
        sessInfo.sess.expiresAt = Date.now() + SESSION_TTL_MS;
        await store.upsertSession(sessInfo.token, sessInfo.sess, sessions);
        setSessionCookie(req, res, sessInfo.token);
      }
      const usage = getUsageToday(currentUser, ip);
      const planId = currentUser && PLANS[currentUser.plan] ? currentUser.plan : 'free';
      return sendJson(res, 200, {
        user: publicUser(currentUser, ip),
        streakEvent,
        guestUsage: currentUser ? null : { count: usage.count, limit: PLANS.free.dailyReviews },
        activePlan: planId,
        plans: PLANS,
      });
    }

    if (p === '/api/auth/signup' && req.method === 'POST') {
      const body = await readBody(req);
      const username = String(body.username || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
        return sendJson(res, 400, { error: 'Username must be 3–24 characters (letters, numbers, _ . -).' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
      }
      if (users.some((u) => u.email === email)) {
        return sendJson(res, 409, { error: 'An account with that email already exists.' });
      }
      if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        return sendJson(res, 409, { error: 'That username is already taken.' });
      }

      const { salt, hash } = hashPassword(password);
      const user = {
        id: crypto.randomUUID(),
        username,
        email,
        salt,
        hash,
        plan: 'free',
        createdAt: new Date().toISOString(),
        reviewUsage: { date: todayStr(), count: 0 },
        totalReviews: 0,
      };
      const streakEvent = recordLoginStreak(user);
      users.push(user);
      try {
        await store.upsertUser(user, users);
      } catch (err) {
        users.pop();
        throw err;
      }

      const token = crypto.randomBytes(32).toString('hex');
      const sess = { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS };
      sessions[token] = sess;
      try {
        await store.upsertSession(token, sess, sessions);
      } catch (err) {
        delete sessions[token];
        throw err;
      }
      setSessionCookie(req, res, token);
      return sendJson(res, 201, { user: publicUser(user, ip), streakEvent, activePlan: user.plan, plans: PLANS });
    }

    if (p === '/api/auth/login' && req.method === 'POST') {
      const body = await readBody(req);
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!identifier || !password) {
        return sendJson(res, 400, { error: 'Enter your username/email and password.' });
      }
      const user = users.find((u) => u.email === identifier || u.username.toLowerCase() === identifier);
      if (!user || !verifyPassword(password, user.salt, user.hash)) {
        return sendJson(res, 401, { error: 'Invalid credentials. Please try again.' });
      }
      const streakEvent = recordLoginStreak(user);
      if (streakEvent?.incremented) {
        await store.upsertUser(user, users);
      }
      const token = crypto.randomBytes(32).toString('hex');
      const sess = { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS };
      sessions[token] = sess;
      try {
        await store.upsertSession(token, sess, sessions);
      } catch (err) {
        delete sessions[token];
        throw err;
      }
      setSessionCookie(req, res, token);
      return sendJson(res, 200, { user: publicUser(user, ip), streakEvent, activePlan: user.plan, plans: PLANS });
    }

    if (p === '/api/auth/logout' && req.method === 'POST') {
      if (sessInfo?.token) {
        delete sessions[sessInfo.token];
        await store.deleteSession(sessInfo.token, sessions);
      }
      clearSessionCookie(req, res);
      return sendJson(res, 200, { ok: true, activePlan: 'free', plans: PLANS });
    }

    if (p === '/api/account/plan' && req.method === 'POST') {
      if (!currentUser) {
        return sendJson(res, 401, { error: 'Please log in or sign up to switch plans.' });
      }
      const body = await readBody(req);
      const planId = String(body.plan || '').trim().toLowerCase();
      if (!PLANS[planId]) {
        return sendJson(res, 400, { error: 'Unknown plan selected.' });
      }
      currentUser.plan = planId;
      await store.upsertUser(currentUser, users);
      return sendJson(res, 200, { ok: true, user: publicUser(currentUser, ip), activePlan: planId, plans: PLANS });
    }

    if (p === '/api/account/review-start' && req.method === 'POST') {
      const planId = currentUser && PLANS[currentUser.plan] ? currentUser.plan : 'free';
      const plan = PLANS[planId];
      const usage = getUsageToday(currentUser, ip);
      if (plan.dailyReviews != null && usage.count >= plan.dailyReviews) {
        return sendJson(res, 429, {
          error: `Daily ${plan.name} review limit reached (${plan.dailyReviews}/${plan.dailyReviews}). Upgrade for more deep AI reviews!`,
          limitReached: true,
          plan: planId,
          used: usage.count,
          limit: plan.dailyReviews,
        });
      }
      usage.count += 1;
      if (currentUser) {
        currentUser.totalReviews = (currentUser.totalReviews || 0) + 1;
        await store.upsertUser(currentUser, users);
      }
      return sendJson(res, 200, {
        ok: true,
        plan: planId,
        config: plan.review,
        used: usage.count,
        limit: plan.dailyReviews,
        user: publicUser(currentUser, ip),
      });
    }

    return sendJson(res, 404, { error: 'Unknown auth endpoint' });
  } catch (e) {
    return sendJson(res, 400, { error: e.message || 'Bad request' });
  }
}

// URL prefix -> directory on disk (vendor libs are served straight from node_modules)
const STATIC_MOUNTS = [
  ['/vendor/chess.js', path.join(ROOT, 'node_modules/chess.js/dist/esm/chess.js')],
  ['/vendor/stockfish/', path.join(ROOT, 'node_modules/stockfish/bin/')],
  ['/', PUBLIC + '/'],
];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript',
  '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.map': 'application/json',
};

// ---------------------------------------------------------------- US Chess proxy
const USCF_API = 'https://ratings-api.uschess.org/api/v1';
const USCF_SITE = 'https://new.uschess.org';
const cache = new Map(); // key -> { t, data }
const CACHE_MS = 5 * 60 * 1000;

async function cachedFetch(url, type = 'json') {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.t < CACHE_MS) return hit.data;
  const res = await fetch(url, { headers: { 'User-Agent': 'AnalyzeChessPro/1.0', Accept: type === 'json' ? 'application/json' : 'text/html' } });
  if (res.status === 404) { const e = new Error('Not found'); e.status = 404; throw e; }
  if (!res.ok) { const e = new Error(`US Chess returned ${res.status}`); e.status = 502; throw e; }
  const data = type === 'json' ? await res.json() : await res.text();
  cache.set(url, { t: Date.now(), data });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return data;
}

const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

function parseTournaments(html) {
  const rows = html.split('<div class="views-row">').slice(1);
  const items = rows.map((row) => {
    const title = row.match(/<h3 class="title3"><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!title) return null;
    const pick = (cls) => { const m = row.match(new RegExp(`<div class="${cls}[^"]*">([\\s\\S]*?)</div>`)); return m ? decode(m[1]) : ''; };
    const dates = [...row.matchAll(/<time datetime="([^"]+)">([^<]+)<\/time>/g)].map((m) => ({ iso: m[1], text: m[2] }));
    return {
      name: decode(title[2]),
      url: USCF_SITE + title[1],
      banner: pick('banner-line'),
      location: pick('address'),
      organizer: pick('organizer-name'),
      info: pick('information'),
      dates,
    };
  }).filter(Boolean);
  const hasNext = /<a href="\?[^"]*page=\d+"[^>]*rel="next"|pager__item--next/.test(html);
  return { items, hasNext };
}

async function handleUscf(url, res) {
  const p = url.pathname.replace('/api/uscf', '');
  const q = url.searchParams;
  try {
    let m;
    if (p === '/search') {
      const name = (q.get('q') || '').trim();
      if (name.length < 2) return sendJson(res, 400, { error: 'Type at least 2 characters' });
      const data = await cachedFetch(`${USCF_API}/members?Fuzzy=${encodeURIComponent(name)}&Size=15`);
      return sendJson(res, 200, data);
    }
    if ((m = p.match(/^\/member\/(\d{6,10})$/))) {
      const id = m[1];
      const [member, supplements, sections] = await Promise.all([
        cachedFetch(`${USCF_API}/members/${id}`),
        cachedFetch(`${USCF_API}/members/${id}/rating-supplements?Size=60`).catch(() => ({ items: [] })),
        cachedFetch(`${USCF_API}/members/${id}/sections?Size=25`).catch(() => ({ items: [] })),
      ]);
      return sendJson(res, 200, { member, supplements: supplements.items || [], sections: sections.items || [] });
    }
    if (p === '/tournaments') {
      const params = new URLSearchParams();
      params.set('combine', q.get('q') || '');
      params.set('field_event_address_administrative_area', q.get('state') || 'All');
      params.set('field_online_event_value', q.get('online') || 'All');
      if (q.get('fide') === '1') params.set('field_fide_rated_value', '1');
      if (q.get('zip')) {
        params.set('field_geofield_proximity[value]', q.get('miles') || '50');
        params.set('field_geofield_proximity[source_configuration][origin_address]', q.get('zip'));
      }
      if (q.get('page')) params.set('page', q.get('page'));
      const html = await cachedFetch(`${USCF_SITE}/upcoming-tournaments?${params}`, 'text');
      return sendJson(res, 200, parseTournaments(html));
    }
    if (p === '/events') { // recently rated events (results)
      const params = new URLSearchParams({ Size: '20' });
      if (q.get('state')) params.set('StateCode', q.get('state'));
      if (q.get('q')) params.set('Name', q.get('q'));
      const data = await cachedFetch(`${USCF_API}/rated-events?${params}`);
      return sendJson(res, 200, data);
    }
    sendJson(res, 404, { error: 'Unknown endpoint' });
  } catch (e) {
    sendJson(res, e.status || 502, { error: e.status === 404 ? 'No US Chess member found with that ID' : `Could not reach US Chess: ${e.message}` });
  }
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function serveStatic(url, res) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  for (const [prefix, target] of STATIC_MOUNTS) {
    if (!pathname.startsWith(prefix)) continue;
    const file = target.endsWith('/') ? path.join(target, pathname.slice(prefix.length)) : target;
    if (!file.startsWith(target.endsWith('/') ? target : path.dirname(target))) break; // path traversal guard
    return fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
    });
  }
  res.writeHead(404); res.end('Not found');
}

async function handleUserData(req, res, url) {
  const sessInfo = getSessionUser(req);
  const user = sessInfo?.user || null;
  if (!user) return sendJson(res, 401, { error: 'Please sign in to access your saved games.' });
  const p = url.pathname;

  try {
    // ------------------------------------------------------ Saved Analysis Matches
    if (p === '/api/analyses' && req.method === 'GET') {
      const items = savedAnalyses
        .filter((a) => a.userId === user.id)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      return sendJson(res, 200, { items });
    }

    if (p === '/api/analyses' && req.method === 'POST') {
      const body = await readBody(req);
      const pgn = String(body.pgn || '').slice(0, 100000);
      const startFen = String(body.startFen || '').slice(0, 200);
      const movesCount = Math.max(0, Number(body.movesCount) || 0);
      if (!movesCount && !startFen) return sendJson(res, 400, { error: 'Nothing to save yet.' });

      const now = new Date().toISOString();
      const white = String(body.white || 'White').slice(0, 48);
      const black = String(body.black || 'Black').slice(0, 48);
      const title = String(body.title || `${white} vs ${black}`).slice(0, 120);
      const opening = body.opening ? {
        eco: String(body.opening.eco || '').slice(0, 10),
        name: String(body.opening.name || '').slice(0, 80),
      } : null;

      let existing = body.id ? savedAnalyses.find((a) => a.id === body.id && a.userId === user.id) : null;
      const payload = {
        title,
        white,
        black,
        result: String(body.result || '*').slice(0, 16),
        pgn,
        startFen,
        opening,
        headers: body.headers && typeof body.headers === 'object' ? body.headers : {},
        movesCount,
        whiteAcc: typeof body.whiteAcc === 'number' ? Number(body.whiteAcc.toFixed(1)) : null,
        blackAcc: typeof body.blackAcc === 'number' ? Number(body.blackAcc.toFixed(1)) : null,
        hasReview: !!body.review,
        review: body.review && typeof body.review === 'object' ? body.review : null,
        updatedAt: now,
      };

      if (existing) {
        const newlyReviewed = !!payload.review && !existing.hasReview;
        Object.assign(existing, payload);
        await store.upsertAnalysis(existing, savedAnalyses);
        const reward = recordAnalysisProgress(user, { isNew: false, isReview: newlyReviewed });
        if (reward?.dirty) await store.upsertUser(user, users);
        return sendJson(res, 200, { item: existing, reward, user: publicUser(user, req.socket?.remoteAddress || 'local') });
      }
      const item = { id: crypto.randomUUID(), userId: user.id, createdAt: now, ...payload };
      savedAnalyses.push(item);
      // Cap per user at 150 saved analyses
      const mine = savedAnalyses.filter((a) => a.userId === user.id).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      const dropIds = new Set();
      if (mine.length > 150) {
        mine.slice(150).forEach((a) => dropIds.add(a.id));
        for (let i = savedAnalyses.length - 1; i >= 0; i--) {
          if (dropIds.has(savedAnalyses[i].id)) savedAnalyses.splice(i, 1);
        }
      }
      await store.upsertAnalysis(item, savedAnalyses);
      if (dropIds.size) await store.deleteAnalysesByIds([...dropIds], user.id, savedAnalyses);
      const reward = recordAnalysisProgress(user, { isNew: true, isReview: !!payload.review });
      if (reward?.dirty) await store.upsertUser(user, users);
      return sendJson(res, 201, { item, reward, user: publicUser(user, req.socket?.remoteAddress || 'local') });
    }

    const am = p.match(/^\/api\/analyses\/([a-zA-Z0-9-]+)$/);
    if (am && req.method === 'DELETE') {
      const idx = savedAnalyses.findIndex((a) => a.id === am[1] && a.userId === user.id);
      if (idx < 0) return sendJson(res, 404, { error: 'Saved analysis not found.' });
      savedAnalyses.splice(idx, 1);
      await store.deleteAnalysis(am[1], user.id, savedAnalyses);
      return sendJson(res, 200, { ok: true });
    }

    // ------------------------------------------------------ Streak Goal & Milestone Claims
    if (p === '/api/streak/goal' && req.method === 'POST') {
      ensureUserProgress(user);
      const body = await readBody(req);
      const g = Number(body.goal);
      if (![1, 2, 3, 5].includes(g)) return sendJson(res, 400, { error: 'Goal must be 1, 2, 3, or 5 games.' });
      user.analysisStreak.dailyGoal = g;
      await store.upsertUser(user, users);
      return sendJson(res, 200, { ok: true, user: publicUser(user, req.socket?.remoteAddress || 'local') });
    }

    if (p === '/api/streak/claim' && req.method === 'POST') {
      ensureUserProgress(user);
      const body = await readBody(req);
      const id = String(body.id || '');
      const ms = buildMilestones(user).find((m) => m.id === id);
      if (!ms) return sendJson(res, 404, { error: 'Milestone not found.' });
      if (!ms.unlocked) return sendJson(res, 400, { error: 'Milestone not unlocked yet.' });
      if (ms.claimed) return sendJson(res, 409, { error: 'Already claimed.' });
      user.claimedMilestones.push(id);
      user.xp += ms.rewardXp;
      if (ms.rewardFreeze) user.streak.freezes += ms.rewardFreeze;
      await store.upsertUser(user, users);
      return sendJson(res, 200, { ok: true, claimed: ms, user: publicUser(user, req.socket?.remoteAddress || 'local') });
    }

    // ------------------------------------------------------ Recent Played Games
    if (p === '/api/games' && req.method === 'GET') {
      const items = savedGames
        .filter((g) => g.userId === user.id)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return sendJson(res, 200, { items });
    }

    if (p === '/api/games' && req.method === 'POST') {
      const body = await readBody(req);
      const item = {
        id: crypto.randomUUID(),
        userId: user.id,
        pgn: String(body.pgn || '').slice(0, 100000),
        white: String(body.white || 'White').slice(0, 48),
        black: String(body.black || 'Black').slice(0, 48),
        result: String(body.result || '*').slice(0, 16),
        date: String(body.date || new Date().toLocaleDateString()).slice(0, 32),
        createdAt: new Date().toISOString(),
      };
      savedGames.unshift(item);
      const mine = savedGames.filter((g) => g.userId === user.id);
      const dropIds = new Set();
      if (mine.length > 50) {
        mine.slice(50).forEach((g) => dropIds.add(g.id));
        for (let i = savedGames.length - 1; i >= 0; i--) {
          if (dropIds.has(savedGames[i].id)) savedGames.splice(i, 1);
        }
      }
      await store.upsertGame(item, savedGames);
      if (dropIds.size) await store.deleteGamesByIds([...dropIds], user.id, savedGames);
      return sendJson(res, 201, { item });
    }

    const gm = p.match(/^\/api\/games\/([a-zA-Z0-9-]+)$/);
    if (gm && req.method === 'DELETE') {
      const idx = savedGames.findIndex((g) => g.id === gm[1] && g.userId === user.id);
      if (idx < 0) return sendJson(res, 404, { error: 'Game not found.' });
      savedGames.splice(idx, 1);
      await store.deleteGame(gm[1], user.id, savedGames);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'Unknown data endpoint' });
  } catch (e) {
    return sendJson(res, 400, { error: e.message || 'Bad request' });
  }
}

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'local';
}

function makeVisitorHash(req) {
  const ip = getClientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 200);
  return crypto.createHash('sha256').update(`${VISITOR_SALT}|${ip}|${ua}`).digest('hex').slice(0, 20);
}

function recordActiveVisitor(hash) {
  const now = Date.now();
  activeVisitors.set(hash, now);
  if (activeVisitors.size > 5000) {
    const cutoff = now - 5 * 60 * 1000;
    for (const [k, ts] of activeVisitors) {
      if (ts < cutoff) activeVisitors.delete(k);
    }
  }
}

function countActiveNow() {
  const cutoff = Date.now() - 5 * 60 * 1000;
  let n = 0;
  for (const [k, ts] of activeVisitors) {
    if (ts >= cutoff) n += 1;
    else activeVisitors.delete(k);
  }
  return n;
}

function trackPageVisit(req, pathname) {
  if (req.method !== 'GET') return;
  if (!TRACKED_PATHS.has(pathname)) return;
  const ua = String(req.headers['user-agent'] || '');
  if (!ua || BOT_RE.test(ua)) return;
  const hash = makeVisitorHash(req);
  recordActiveVisitor(hash);
  store.recordVisit(todayStr(), hash).catch((err) => console.error('Analytics record failed:', err.message));
}

function safeEqualSecret(a, b) {
  const ha = crypto.createHash('sha256').update(String(a || '')).digest();
  const hb = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function makeAdminToken() {
  return crypto.createHmac('sha256', ADMIN_KEY).update('acp-owner-session-v1').digest('hex');
}

function isAdminAuthorized(req) {
  if (!ADMIN_KEY) return false;
  const headerKey = req.headers['x-admin-key'];
  if (headerKey && safeEqualSecret(headerKey, ADMIN_KEY)) return true;
  const cookies = parseCookies(req);
  const tok = cookies[ADMIN_COOKIE];
  if (tok && safeEqualSecret(tok, makeAdminToken())) return true;
  return false;
}

function setAdminCookie(req, res, token) {
  const maxAge = 30 * 24 * 60 * 60;
  const secure = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${ADMIN_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`);
}

function clearAdminCookie(req, res) {
  const secure = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${ADMIN_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);
}

function maskEmail(email) {
  const s = String(email || '');
  const idx = s.indexOf('@');
  if (idx <= 1) return s ? '***' : '';
  return `${s[0]}***${s.slice(idx)}`;
}

async function handleAdmin(req, res, url) {
  const p = url.pathname;
  const ip = getClientIp(req);

  if (p === '/api/admin/status' && req.method === 'GET') {
    return sendJson(res, 200, {
      configured: Boolean(ADMIN_KEY),
      authenticated: isAdminAuthorized(req),
    });
  }

  if (p === '/api/admin/login' && req.method === 'POST') {
    if (!ADMIN_KEY) {
      return sendJson(res, 503, { error: 'ADMIN_KEY is not set in Render Environment Variables yet.' });
    }
    const now = Date.now();
    const rec = adminLoginAttempts.get(ip);
    if (rec && rec.resetAt > now && rec.count >= 8) {
      return sendJson(res, 429, { error: 'Too many failed attempts. Please wait 15 minutes and try again.' });
    }
    let body;
    try { body = await readBody(req); } catch (e) { return sendJson(res, 400, { error: e.message || 'Invalid JSON' }); }
    const key = String(body.key || '').trim();
    if (!safeEqualSecret(key, ADMIN_KEY)) {
      const next = rec && rec.resetAt > now ? { count: rec.count + 1, resetAt: rec.resetAt } : { count: 1, resetAt: now + 15 * 60 * 1000 };
      adminLoginAttempts.set(ip, next);
      return sendJson(res, 401, { error: 'Incorrect admin key.' });
    }
    adminLoginAttempts.delete(ip);
    setAdminCookie(req, res, makeAdminToken());
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/admin/logout' && req.method === 'POST') {
    clearAdminCookie(req, res);
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/admin/stats' && req.method === 'GET') {
    if (!ADMIN_KEY) {
      return sendJson(res, 503, { error: 'ADMIN_KEY is not configured.' });
    }
    if (!isAdminAuthorized(req)) {
      return sendJson(res, 401, { error: 'Unauthorized' });
    }
    const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days')) || 30));
    const analytics = await store.getAnalytics(days);

    const today = todayStr();
    const dayList = [];
    for (let i = days - 1; i >= 0; i--) {
      dayList.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    }
    const d7 = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    const d30 = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

    const signupsByDay = {};
    const analysesByDay = {};
    const gamesByDay = {};
    const planCounts = { free: 0, plus: 0, pro: 0, promax: 0 };

    let activeToday = 0;
    let active7d = 0;
    let active30d = 0;
    let signupsToday = 0;
    let signups7d = 0;
    let signups30d = 0;
    let totalReviews = 0;

    const recentUsers = [];
    for (const u of users) {
      const createdDay = String(u.createdAt || '').slice(0, 10);
      if (createdDay) {
        signupsByDay[createdDay] = (signupsByDay[createdDay] || 0) + 1;
        if (createdDay === today) signupsToday += 1;
        if (createdDay >= d7) signups7d += 1;
        if (createdDay >= d30) signups30d += 1;
      }
      const planId = PLANS[u.plan] ? u.plan : 'free';
      planCounts[planId] += 1;
      totalReviews += Number(u.totalReviews) || 0;

      const loginDays = Array.isArray(u.streak?.loginDays) ? u.streak.loginDays : [];
      const analysisDays = u.analysisStreak?.history ? Object.keys(u.analysisStreak.history) : [];
      const allActive = [...loginDays, ...analysisDays];
      const lastActive = allActive.length ? allActive.sort().slice(-1)[0] : createdDay || null;

      if (lastActive === today) activeToday += 1;
      if (lastActive && lastActive >= d7) active7d += 1;
      if (lastActive && lastActive >= d30) active30d += 1;

      recentUsers.push({
        username: u.username,
        emailMasked: maskEmail(u.email),
        plan: planId,
        createdAt: u.createdAt || null,
        lastActive,
        streak: u.streak?.current || 0,
        analyzed: u.analysisStreak?.totalAnalyzed || 0,
        reviews: u.totalReviews || 0,
        xp: u.xp || 0,
        level: getLevelInfo(u.xp || 0).name,
      });
    }
    recentUsers.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    for (const a of savedAnalyses) {
      const day = String(a.createdAt || a.updatedAt || '').slice(0, 10);
      if (day) analysesByDay[day] = (analysesByDay[day] || 0) + 1;
    }
    for (const g of savedGames) {
      const day = String(g.createdAt || '').slice(0, 10);
      if (day) gamesByDay[day] = (gamesByDay[day] || 0) + 1;
    }

    let visitors7d = 0;
    let views7d = 0;
    let views30d = 0;
    let visitors30d = 0;
    let bestDay = { day: null, pageViews: 0, uniqueVisitors: 0 };

    const series = dayList.map((day) => {
      const pv = analytics.byDay[day]?.pageViews || 0;
      const uv = analytics.byDay[day]?.uniqueVisitors || 0;
      if (day >= d7) { visitors7d += uv; views7d += pv; }
      if (day >= d30) { visitors30d += uv; views30d += pv; }
      if (uv > bestDay.uniqueVisitors || (uv === bestDay.uniqueVisitors && pv > bestDay.pageViews)) {
        bestDay = { day, pageViews: pv, uniqueVisitors: uv };
      }
      return {
        day,
        pageViews: pv,
        uniqueVisitors: uv,
        signups: signupsByDay[day] || 0,
        analyses: analysesByDay[day] || 0,
        games: gamesByDay[day] || 0,
      };
    });

    const todayRow = analytics.byDay[today] || { pageViews: 0, uniqueVisitors: 0 };

    return sendJson(res, 200, {
      generatedAt: new Date().toISOString(),
      storage: storageMeta.mode,
      persistent: storageMeta.persistent,
      uptimeSeconds: Math.round(process.uptime()),
      days,
      live: {
        activeNow: countActiveNow(),
        onlineSockets: wss.clients.size,
        activeRooms: rooms.size,
      },
      totals: {
        accounts: users.length,
        activeToday,
        active7d,
        active30d,
        signupsToday,
        signups7d,
        signups30d,
        visitorsToday: todayRow.uniqueVisitors,
        visitors7d,
        visitors30d,
        visitorsAllTime: analytics.uniqueVisitorsAllTime,
        pageViewsToday: todayRow.pageViews,
        pageViews7d: views7d,
        pageViews30d: views30d,
        pageViewsAllTime: analytics.totalPageViews,
        savedAnalyses: savedAnalyses.length,
        totalReviews,
        playedGames: savedGames.length,
        activeSessions: Object.values(sessions).filter((s) => s.expiresAt > Date.now()).length,
      },
      bestDay,
      planCounts,
      series,
      recentUsers: recentUsers.slice(0, 50),
    });
  }

  return sendJson(res, 404, { error: 'Unknown admin endpoint' });
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      uptime: Math.round(process.uptime()),
      version: '1.0.0',
      storage: storageMeta.mode,
      persistent: storageMeta.persistent,
    });
  }
  if (url.pathname === '/admin') {
    res.writeHead(302, { Location: '/admin.html' });
    return res.end();
  }
  if (url.pathname.startsWith('/api/admin/')) return handleAdmin(req, res, url);
  if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/account/')) {
    const ua = String(req.headers['user-agent'] || '');
    if (ua && !BOT_RE.test(ua)) recordActiveVisitor(makeVisitorHash(req));
    return handleAuth(req, res, url);
  }
  if (url.pathname.startsWith('/api/analyses') || url.pathname.startsWith('/api/games') || url.pathname.startsWith('/api/streak/')) {
    const ua = String(req.headers['user-agent'] || '');
    if (ua && !BOT_RE.test(ua)) recordActiveVisitor(makeVisitorHash(req));
    return handleUserData(req, res, url);
  }
  if (url.pathname.startsWith('/api/uscf/')) return handleUscf(url, res);
  trackPageVisit(req, url.pathname);
  serveStatic(url, res);
});

// ---------------------------------------------------------------- Online play
// rooms: code -> { chess, players: {w, b} (ws), names, clock: {w, b, inc, lastTs}, status }
const rooms = new Map();
const wss = new WebSocketServer({ server, path: '/ws' });

const newCode = () => {
  let c;
  do { c = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(c));
  return c;
};

function send(ws, msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

function roomState(room) {
  const c = room.clock;
  const now = Date.now();
  const clocks = { w: c.w, b: c.b };
  if (room.status === 'playing' && c.lastTs && c.base > 0) clocks[room.chess.turn()] -= now - c.lastTs;
  return {
    type: 'state', code: room.code, fen: room.chess.fen(), pgn: room.chess.pgn(),
    history: room.chess.history({ verbose: true }).map((m) => ({ from: m.from, to: m.to, san: m.san, promotion: m.promotion })),
    names: room.names, connected: { w: !!room.players.w, b: !!room.players.b },
    clocks, timed: c.base > 0, status: room.status, result: room.result, reason: room.reason, drawOffer: room.drawOffer,
  };
}

function broadcast(room, msg) { ['w', 'b'].forEach((s) => send(room.players[s], msg)); }
function sync(room) { broadcast(room, roomState(room)); }

function finish(room, result, reason) {
  room.status = 'over'; room.result = result; room.reason = reason;
  clearTimeout(room.flagTimer);
  sync(room);
}

function armFlag(room) {
  clearTimeout(room.flagTimer);
  const c = room.clock;
  if (room.status !== 'playing' || !(c.base > 0)) return;
  const turn = room.chess.turn();
  room.flagTimer = setTimeout(() => {
    if (room.status === 'playing' && room.chess.turn() === turn) {
      c[turn] = 0;
      finish(room, turn === 'w' ? '0-1' : '1-0', 'timeout');
    }
  }, Math.max(0, c[turn]) + 50);
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    const room = rooms.get(ws.roomCode);

    if (msg.type === 'create') {
      const code = newCode();
      const minutes = Math.max(0, Math.min(180, Number(msg.minutes) || 0));
      const inc = Math.max(0, Math.min(60, Number(msg.increment) || 0));
      const color = msg.color === 'b' ? 'b' : msg.color === 'w' ? 'w' : (Math.random() < 0.5 ? 'w' : 'b');
      const r = {
        code, chess: new Chess(), players: { w: null, b: null }, names: { w: '', b: '' },
        clock: { base: minutes * 60000, w: minutes * 60000, b: minutes * 60000, inc: inc * 1000, lastTs: 0 },
        status: 'waiting', tokens: {},
      };
      r.players[color] = ws; r.names[color] = String(msg.name || 'Player').slice(0, 24);
      const token = crypto.randomBytes(8).toString('hex'); r.tokens[token] = color;
      rooms.set(code, r);
      ws.roomCode = code; ws.color = color;
      send(ws, { type: 'joined', code, color, token });
      return sync(r);
    }

    if (msg.type === 'join') {
      const r = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!r) return send(ws, { type: 'error', message: 'Room not found. Check the code.' });
      let color = msg.token && r.tokens[msg.token]; // reconnect
      if (!color) {
        color = !r.players.w && !r.names.w ? 'w' : !r.players.b && !r.names.b ? 'b' : null;
        if (!color) return send(ws, { type: 'error', message: 'That room is full.' });
        r.names[color] = String(msg.name || 'Player').slice(0, 24);
      }
      const token = msg.token && r.tokens[msg.token] ? msg.token : crypto.randomBytes(8).toString('hex');
      r.tokens[token] = color;
      r.players[color] = ws; ws.roomCode = r.code; ws.color = color;
      if (r.status === 'waiting' && r.names.w && r.names.b) { r.status = 'playing'; r.clock.lastTs = Date.now(); armFlag(r); }
      send(ws, { type: 'joined', code: r.code, color, token });
      return sync(r);
    }

    if (!room) return;
    const me = ws.color;

    if (msg.type === 'move') {
      if (room.status !== 'playing') return send(ws, { type: 'error', message: 'Game is not in progress.' });
      if (room.chess.turn() !== me) return send(ws, { type: 'error', message: 'Not your turn.' });
      let mv;
      try { mv = room.chess.move({ from: msg.from, to: msg.to, promotion: msg.promotion || 'q' }); } catch { mv = null; }
      if (!mv) return sync(room);
      const c = room.clock;
      if (c.base > 0) {
        const now = Date.now();
        c[me] -= now - c.lastTs; c[me] += c.inc; c.lastTs = now;
        if (c[me] <= 0) return finish(room, me === 'w' ? '0-1' : '1-0', 'timeout');
      }
      room.drawOffer = null;
      const ch = room.chess;
      if (ch.isCheckmate()) return finish(room, me === 'w' ? '1-0' : '0-1', 'checkmate');
      if (ch.isStalemate()) return finish(room, '1/2-1/2', 'stalemate');
      if (ch.isInsufficientMaterial()) return finish(room, '1/2-1/2', 'insufficient material');
      if (ch.isThreefoldRepetition()) return finish(room, '1/2-1/2', 'threefold repetition');
      if (ch.isDraw()) return finish(room, '1/2-1/2', '50-move rule');
      armFlag(room);
      return sync(room);
    }
    if (msg.type === 'resign' && room.status === 'playing') return finish(room, me === 'w' ? '0-1' : '1-0', 'resignation');
    if (msg.type === 'offerDraw' && room.status === 'playing') { room.drawOffer = me; return sync(room); }
    if (msg.type === 'acceptDraw' && room.status === 'playing' && room.drawOffer && room.drawOffer !== me) return finish(room, '1/2-1/2', 'agreement');
    if (msg.type === 'declineDraw') { room.drawOffer = null; return sync(room); }
    if (msg.type === 'chat') {
      const text = String(msg.text || '').slice(0, 300).trim();
      if (text) broadcast(room, { type: 'chat', from: room.names[me] || me, color: me, text });
    }
  });

  ws.on('close', () => {
    const room = rooms.get(ws.roomCode);
    if (!room || room.players[ws.color] !== ws) return;
    room.players[ws.color] = null;
    sync(room);
    if (!room.players.w && !room.players.b) {
      room.cleanup = setTimeout(() => { if (!room.players.w && !room.players.b) { clearTimeout(room.flagTimer); rooms.delete(room.code); } }, 30 * 60 * 1000);
    }
  });
});

async function start() {
  const loaded = await store.init();
  users = loaded.users;
  sessions = loaded.sessions;
  savedAnalyses = loaded.analyses;
  savedGames = loaded.games;
  storageMeta = { mode: loaded.mode, persistent: loaded.persistent };
  server.listen(PORT, HOST, () => {
    console.log(`AnalyzeChessPro running at http://localhost:${PORT} (bound ${HOST}:${PORT}) · storage=${storageMeta.mode} persistent=${storageMeta.persistent}`);
    if (!storageMeta.persistent && process.env.NODE_ENV === 'production') {
      console.warn('WARNING: DATABASE_URL is not set. Accounts & saved games use local files and may be wiped on free hosting restarts.');
    }
  });
}

start().catch((err) => {
  console.error('Failed to start AnalyzeChessPro server:', err);
  process.exit(1);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
