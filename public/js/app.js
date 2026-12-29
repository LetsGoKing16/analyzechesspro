import { Analysis } from './analysis.js';
import { Play } from './play.js';
import { Uscf } from './uscf.js';
import { Learn } from './learn.js';
import { Streak } from './streak.js';
import { Pathway } from './pathway.js';
import { setPieceSet, getPieceSet, preloadPieces } from './board.js';
import { isSoundOn, setSoundOn } from './sound.js';
import { $, store, toast, esc } from './util.js';

preloadPieces();

const BOARD_THEMES = [
  { id: 'green', name: 'Tournament Green' },
  { id: 'walnut', name: 'Classic Walnut' },
  { id: 'slate', name: 'Ocean Slate' },
  { id: 'maple', name: 'Warm Maple' },
  { id: 'obsidian', name: 'Obsidian Dark' },
  { id: 'indigo', name: 'Royal Indigo' },
];

let currentUser = null;
const userKey = (k) => (currentUser ? `u:${currentUser.id}:${k}` : k);

function applyUiTheme(mode) {
  const next = mode === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('uiTheme', next); } catch { /* ignore */ }
  if (currentUser) store.set(userKey('uiTheme'), next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#f1f4f8' : '#0c0f14');
  document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
    btn.title = next === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
    btn.setAttribute('aria-pressed', next === 'light' ? 'true' : 'false');
  });
}
applyUiTheme((() => { try { return localStorage.getItem('uiTheme') || 'dark'; } catch { return 'dark'; } })());

document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyUiTheme(next);
    toast(next === 'light' ? 'Light mode enabled' : 'Dark mode enabled', 1100);
  });
});

function applyBoardTheme(themeId) {
  document.documentElement.dataset.board = themeId;
  store.set(userKey('boardTheme'), themeId);
  document.querySelectorAll('[data-btheme]').forEach((x) => {
    const active = x.dataset.btheme === themeId;
    x.classList.toggle('active', active);
    x.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}
applyBoardTheme(store.get('boardTheme', 'green'));

let analysis;
const learn = new Learn({
  onAnalyzeGame(pgn, headers) {
    $('#aImport').value = pgn;
    analysis.importText(pgn);
    if (headers && headers.White) analysis.headers = { ...analysis.headers, ...headers };
    showTab('analyze');
  },
});
const pathway = new Pathway({
  onAction(action) {
    if (action === 'learn') showTab('learn');
    else if (action === 'streak') streak.openModal();
    else { showTab('analyze'); analysis.setInspectorTab('import'); }
  },
});
const streak = new Streak({
  onAnalyzeNow() {
    showTab('analyze');
    analysis.setInspectorTab('import');
  },
  onUpdate(user) {
    pathway.updateUser(user);
  },
});
analysis = new Analysis({
  onPhaseChange(phase) { learn.renderCoachStrip(phase); },
  onProgress(user, reward) {
    currentUser = user;
    streak.updateUser(user, reward);
    pathway.updateUser(user);
  },
});
const uscf = new Uscf();

function showTab(name) {
  document.querySelectorAll('.rail-btn[data-tab]').forEach((t) => {
    const active = t.dataset.tab === name;
    t.classList.toggle('active', active);
    t.setAttribute('aria-current', active ? 'page' : 'false');
  });
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
  if (name === 'tournaments' && !uscf.searchedOnce) {
    uscf.searchedOnce = true;
    uscf.findTournaments();
  }
}

document.querySelectorAll('.rail-btn[data-tab]').forEach((t) => {
  t.addEventListener('click', () => showTab(t.dataset.tab));
});

const moreVids = $('#aMoreVids');
if (moreVids) moreVids.onclick = () => showTab('learn');

const play = new Play({
  onAnalyze(pgn, headers, autoReview = false) {
    $('#aImport').value = pgn;
    analysis.importText(pgn);
    if (headers && headers.White) analysis.headers = { ...analysis.headers, ...headers };
    showTab('analyze');
    if (autoReview) setTimeout(() => analysis.runReview(), 150);
  },
});

// Sound toggle
const soundBtn = $('#soundToggle');
function syncSoundBtn() {
  const on = isSoundOn();
  soundBtn.classList.toggle('is-muted', !on);
  soundBtn.title = on ? 'Mute sounds' : 'Unmute sounds';
  soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
}
soundBtn.onclick = () => {
  setSoundOn(!isSoundOn());
  syncSoundBtn();
  toast(isSoundOn() ? 'Sound enabled' : 'Sound muted', 1200);
};
syncSoundBtn();

// Quick inline board theme chips + Appearance modal
const quickThemes = $('#aBoardThemes');
if (quickThemes) {
  quickThemes.innerHTML = BOARD_THEMES.map((t) =>
    `<button type="button" class="mini-sw sw-${t.id}" data-btheme="${t.id}" title="Board: ${t.name}" aria-label="${t.name}"></button>`
  ).join('');
}

document.querySelectorAll('[data-btheme]').forEach((b) => {
  b.classList.toggle('active', b.dataset.btheme === document.documentElement.dataset.board);
  b.onclick = () => {
    applyBoardTheme(b.dataset.btheme);
    const label = BOARD_THEMES.find((t) => t.id === b.dataset.btheme)?.name;
    if (label) toast(`Board theme: ${label}`, 1200);
  };
});

$('#settingsBtn').onclick = () => $('#settingsDialog').showModal();
$('#shortcutsBtn').onclick = () => $('#shortcutsDialog').showModal();

document.querySelectorAll('[data-pset]').forEach((b) => {
  b.classList.toggle('active', b.dataset.pset === getPieceSet());
  b.onclick = () => {
    setPieceSet(b.dataset.pset);
    store.set(userKey('pieceSet'), b.dataset.pset);
    preloadPieces(b.dataset.pset);
    analysis.refreshAllPieceSets();
    play.board.refreshPieceSet();
    play.refresh(undefined, false);
    document.querySelectorAll('[data-pset]').forEach((x) => x.classList.toggle('active', x === b));
  };
});

// ============================== LOGIN / SIGN UP GATE & ACCOUNT ISOLATION ==============================
function setGateMode(mode) {
  const isLogin = mode === 'login';
  document.querySelectorAll('#gateTabs [role="tab"]').forEach((t) => {
    t.setAttribute('aria-selected', t.dataset.gmode === mode ? 'true' : 'false');
  });
  $('#gateLoginForm').hidden = !isLogin;
  $('#gateSignupForm').hidden = isLogin;
  $('#gateError').textContent = '';
  $('#gateSignupError').textContent = '';
  $('#gateSwitchNote').innerHTML = isLogin
    ? 'New to AnalyzeChessPro? <button type="button" class="link-btn" id="gateToSignup">Create an account</button>'
    : 'Already have an account? <button type="button" class="link-btn" id="gateToLogin">Log in</button>';
  const toSignup = $('#gateToSignup');
  const toLogin = $('#gateToLogin');
  if (toSignup) toSignup.onclick = () => setGateMode('signup');
  if (toLogin) toLogin.onclick = () => setGateMode('login');
}

document.querySelectorAll('#gateTabs [role="tab"]').forEach((t) => {
  t.addEventListener('click', () => setGateMode(t.dataset.gmode));
});
setGateMode('login');

// Password show/hide toggles
document.querySelectorAll('[data-eye]').forEach((btn) => {
  btn.onclick = () => {
    const inp = document.getElementById(btn.dataset.eye);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
  };
});

function renderAccountUi(user) {
  const acctBtn = $('#accountBtn');
  if (!user) {
    acctBtn.innerHTML = '';
    return;
  }
  const initials = (user.username || 'U').slice(0, 2).toUpperCase();
  acctBtn.innerHTML = `<span class="acct-avatar">${esc(initials)}</span>`;
  acctBtn.title = `${user.username} — Account & Sign Out`;
  $('#acctBigAvatar').textContent = initials;
  $('#acctUsername').textContent = user.username;
  $('#acctEmail').textContent = user.email || '';
}

async function enterSignedInState(user, streakEvent = null) {
  currentUser = user;
  $('#authGate').hidden = true;
  $('#appShell').hidden = false;
  renderAccountUi(user);
  streak.updateUser(user, streakEvent);
  pathway.updateUser(user);

  // Restore this user's personal UI theme, board theme & piece set
  const myUiTheme = store.get(userKey('uiTheme'), (() => { try { return localStorage.getItem('uiTheme') || 'dark'; } catch { return 'dark'; } })());
  applyUiTheme(myUiTheme);
  const myTheme = store.get(userKey('boardTheme'), 'green');
  applyBoardTheme(myTheme);
  const myPset = store.get(userKey('pieceSet'), 'cburnett');
  setPieceSet(myPset);
  preloadPieces(myPset);
  analysis.refreshAllPieceSets();
  play.board.refreshPieceSet();
  document.querySelectorAll('[data-pset]').forEach((x) => x.classList.toggle('active', x.dataset.pset === myPset));

  // Load this user's private saved analyses & played games
  await Promise.all([
    analysis.setUser(user),
    play.setUser(user),
  ]);

  // Handle invite link if present
  const room = new URLSearchParams(location.search).get('room');
  if (room) {
    showTab('play');
    play.setMode('online');
    $('#oCode').value = room;
    $('#oName').value = user.username;
    play.joinOnline(room);
  }
}

function enterSignedOutState() {
  currentUser = null;
  pathway.close();
  pathway.updateUser(null);
  streak.updateUser(null);
  analysis.resetForUser();
  play.resetForUser();
  $('#appShell').hidden = true;
  $('#authGate').hidden = false;
  setGateMode('login');
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

$('#gateLoginForm').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('#gateError');
  const btn = $('#gateLoginSubmit');
  err.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Logging in…';
  try {
    const data = await postJson('/api/auth/login', {
      identifier: $('#gateLoginId').value.trim(),
      password: $('#gateLoginPw').value,
    });
    $('#gateLoginForm').reset();
    await enterSignedInState(data.user, data.streakEvent);
    if (!data.streakEvent?.xpGained) toast(`Welcome back, ${data.user.username}!`);
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Log In to AnalyzeChessPro';
  }
};

$('#gateSignupForm').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('#gateSignupError');
  const btn = $('#gateSignupSubmit');
  err.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Creating account…';
  try {
    const data = await postJson('/api/auth/signup', {
      username: $('#gateSignupUser').value.trim(),
      email: $('#gateSignupEmail').value.trim(),
      password: $('#gateSignupPw').value,
    });
    $('#gateSignupForm').reset();
    await enterSignedInState(data.user, data.streakEvent);
    toast(`Welcome to AnalyzeChessPro, ${data.user.username}! Day 1 streak started (+25 XP) 🔥`, 3000);
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Free Account';
  }
};

$('#accountBtn').onclick = () => {
  $('#acctSavedCount').textContent = String(analysis.savedItems.length);
  $('#acctPlayedCount').textContent = String(play.recentGames.length);
  $('#accountDialog').showModal();
};

$('#logoutBtn').onclick = async () => {
  try { await postJson('/api/auth/logout', {}); } catch { /* ignore */ }
  $('#accountDialog').close();
  enterSignedOutState();
  toast('Logged out');
};

// Light-dismiss fallback for <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

// Boot: check if user already has an active session cookie
(async () => {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data?.user) await enterSignedInState(data.user, data.streakEvent);
    else enterSignedOutState();
  } catch {
    enterSignedOutState();
  }
})();
