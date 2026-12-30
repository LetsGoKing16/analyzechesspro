// Optional PostgreSQL persistence layer (activated automatically when DATABASE_URL is set).
// Falls back cleanly to local JSON files when DATABASE_URL is not configured.
const fs = require('fs');
const path = require('path');

function isLocalDbUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '::1';
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createStore({ dataDir, databaseUrl }) {
  const usersFile = path.join(dataDir, 'users.json');
  const sessionsFile = path.join(dataDir, 'sessions.json');
  const analysesFile = path.join(dataDir, 'analyses.json');
  const gamesFile = path.join(dataDir, 'games.json');

  const isPg = Boolean(databaseUrl && String(databaseUrl).trim());
  let pool = null;

  function ensureDataFiles() {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(usersFile)) fs.writeFileSync(usersFile, '[]');
    if (!fs.existsSync(sessionsFile)) fs.writeFileSync(sessionsFile, '{}');
    if (!fs.existsSync(analysesFile)) fs.writeFileSync(analysesFile, '[]');
    if (!fs.existsSync(gamesFile)) fs.writeFileSync(gamesFile, '[]');
  }

  function readJson(file, fallback) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return fallback;
    }
  }

  function writeJson(file, data) {
    ensureDataFiles();
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  }

  async function init() {
    if (!isPg) {
      ensureDataFiles();
      return {
        mode: 'file',
        persistent: false,
        users: readJson(usersFile, []),
        sessions: readJson(sessionsFile, {}),
        analyses: readJson(analysesFile, []),
        games: readJson(gamesFile, []),
      };
    }

    const { Pool } = require('pg');
    const urlStr = String(databaseUrl).trim();
    const needsSsl = !isLocalDbUrl(urlStr) || /[?&]sslmode=(require|verify-full|verify-ca)/i.test(urlStr);
    pool = new Pool({
      connectionString: urlStr,
      ssl: needsSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS acp_users (
            id TEXT PRIMARY KEY,
            username_lower TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            data JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS acp_sessions (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            expires_at BIGINT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS acp_sessions_user_idx ON acp_sessions (user_id);
          CREATE TABLE IF NOT EXISTS acp_analyses (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            data JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS acp_analyses_user_idx ON acp_analyses (user_id);
          CREATE TABLE IF NOT EXISTS acp_games (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            data JSONB NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS acp_games_user_idx ON acp_games (user_id);
        `);

        const now = Date.now();
        await pool.query('DELETE FROM acp_sessions WHERE expires_at <= $1', [now]);

        const [uRes, sRes, aRes, gRes] = await Promise.all([
          pool.query('SELECT data FROM acp_users'),
          pool.query('SELECT token, user_id, expires_at FROM acp_sessions'),
          pool.query('SELECT data FROM acp_analyses ORDER BY updated_at DESC'),
          pool.query('SELECT data FROM acp_games ORDER BY created_at DESC'),
        ]);

        const sessions = {};
        for (const row of sRes.rows) {
          sessions[row.token] = { userId: row.user_id, expiresAt: Number(row.expires_at) };
        }

        return {
          mode: 'postgres',
          persistent: true,
          users: uRes.rows.map((r) => r.data).filter(Boolean),
          sessions,
          analyses: aRes.rows.map((r) => r.data).filter(Boolean),
          games: gRes.rows.map((r) => r.data).filter(Boolean),
        };
      } catch (err) {
        lastErr = err;
        if (attempt < 3) await sleep(1500 * attempt);
      }
    }
    throw lastErr;
  }

  async function upsertUser(user, allUsers) {
    if (isPg && pool) {
      await pool.query(
        `INSERT INTO acp_users (id, username_lower, email, data, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           username_lower = EXCLUDED.username_lower,
           email = EXCLUDED.email,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [user.id, user.username.toLowerCase(), user.email, JSON.stringify(user)],
      );
      return;
    }
    writeJson(usersFile, allUsers);
  }

  async function upsertSession(token, sess, allSessions) {
    if (isPg && pool) {
      await pool.query(
        `INSERT INTO acp_sessions (token, user_id, expires_at, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (token) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           expires_at = EXCLUDED.expires_at,
           updated_at = NOW()`,
        [token, sess.userId, sess.expiresAt],
      );
      return;
    }
    writeJson(sessionsFile, allSessions);
  }

  async function deleteSession(token, allSessions) {
    if (isPg && pool) {
      await pool.query('DELETE FROM acp_sessions WHERE token = $1', [token]);
      return;
    }
    writeJson(sessionsFile, allSessions);
  }

  async function upsertAnalysis(item, allAnalyses) {
    if (isPg && pool) {
      await pool.query(
        `INSERT INTO acp_analyses (id, user_id, data, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        [item.id, item.userId, JSON.stringify(item)],
      );
      return;
    }
    writeJson(analysesFile, allAnalyses);
  }

  async function deleteAnalysis(id, userId, allAnalyses) {
    if (isPg && pool) {
      await pool.query('DELETE FROM acp_analyses WHERE id = $1 AND user_id = $2', [id, userId]);
      return;
    }
    writeJson(analysesFile, allAnalyses);
  }

  async function deleteAnalysesByIds(ids, userId, allAnalyses) {
    if (!ids.length) return;
    if (isPg && pool) {
      await pool.query('DELETE FROM acp_analyses WHERE id = ANY($1::text[]) AND user_id = $2', [ids, userId]);
      return;
    }
    writeJson(analysesFile, allAnalyses);
  }

  async function upsertGame(item, allGames) {
    if (isPg && pool) {
      await pool.query(
        `INSERT INTO acp_games (id, user_id, data, created_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           data = EXCLUDED.data`,
        [item.id, item.userId, JSON.stringify(item)],
      );
      return;
    }
    writeJson(gamesFile, allGames);
  }

  async function deleteGame(id, userId, allGames) {
    if (isPg && pool) {
      await pool.query('DELETE FROM acp_games WHERE id = $1 AND user_id = $2', [id, userId]);
      return;
    }
    writeJson(gamesFile, allGames);
  }

  async function deleteGamesByIds(ids, userId, allGames) {
    if (!ids.length) return;
    if (isPg && pool) {
      await pool.query('DELETE FROM acp_games WHERE id = ANY($1::text[]) AND user_id = $2', [ids, userId]);
      return;
    }
    writeJson(gamesFile, allGames);
  }

  async function close() {
    if (pool) {
      await pool.end().catch(() => {});
      pool = null;
    }
  }

  return {
    isPg,
    init,
    upsertUser,
    upsertSession,
    deleteSession,
    upsertAnalysis,
    deleteAnalysis,
    deleteAnalysesByIds,
    upsertGame,
    deleteGame,
    deleteGamesByIds,
    close,
  };
}

module.exports = { createStore };
