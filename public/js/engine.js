// Stockfish 19 (WASM, lite single-threaded) wrapper speaking UCI over a Web Worker.
import { Chess } from '/vendor/chess.js';

const ENGINE_URL = '/vendor/stockfish/stockfish-19-lite-single.js';

export class Engine {
  constructor() {
    this.worker = new Worker(ENGINE_URL);
    this.job = null;
    this.chain = Promise.resolve();
    this.waiters = [];
    this.worker.onmessage = (e) => this.onLine(String(e.data));
    this.ready = (async () => {
      this.send('uci');
      await this.waitFor('uciok');
      this.send('setoption name Hash value 48');
      this.send('isready');
      await this.waitFor('readyok');
    })();
  }

  send(cmd) { this.worker.postMessage(cmd); }

  waitFor(token) { return new Promise((res) => this.waiters.push({ token, res })); }

  onLine(line) {
    this.waiters = this.waiters.filter((w) => (line.startsWith(w.token) ? (w.res(line), false) : true));
    const job = this.job;
    if (!job) return;
    if ((line.startsWith('info') && line.includes(' pv ')) || /^info .*score mate 0/.test(line)) {
      const info = parseInfo(line);
      if (!info) return;
      job.lines[info.multipv - 1] = info;
      if (!job.cancelled && job.onInfo) {
        const now = performance.now();
        if (now - (job.lastEmit || 0) > 100) {
          job.lastEmit = now;
          job.onInfo(job.lines.filter(Boolean), job);
        }
      }
    } else if (line.startsWith('bestmove')) {
      this.job = null;
      const best = line.split(' ')[1];
      if (!job.cancelled && job.onInfo) job.onInfo(job.lines.filter(Boolean), job);
      job.resolve(job.cancelled ? null : { bestmove: best === '(none)' ? null : best, lines: job.lines.filter(Boolean) });
    }
  }

  /**
   * Analyze a position. Starting a new analysis cancels the previous one.
   * opts: { depth, movetime, multipv, skill } ; onInfo(lines) streams results (scores are side-to-move POV).
   */
  analyze(fen, opts = {}, onInfo) {
    const job = { fen, opts, onInfo, lines: [], cancelled: false };
    if (this.pending) this.pending.cancelled = true;
    this.pending = job;
    if (this.job) this.send('stop');
    const run = async () => {
      await this.ready;
      if (job.cancelled) return null;
      return new Promise((resolve) => {
        job.resolve = resolve;
        this.job = job;
        this.send(`setoption name MultiPV value ${opts.multipv || 1}`);
        this.send(`setoption name Skill Level value ${opts.skill ?? 20}`);
        this.send(`position fen ${fen}`);
        const go = opts.movetime
          ? `go movetime ${opts.movetime}`
          : opts.depth && opts.depth < 99 ? `go depth ${opts.depth}` : 'go infinite';
        this.send(go);
      });
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => null);
    return p;
  }

  /** Compute opponent's threat by passing the turn (only valid when side to move is not in check). */
  async findThreat(fen, depth = 11) {
    const parts = fen.split(' ');
    const c = new Chess(fen);
    if (c.inCheck() || c.isGameOver()) return null;
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const flippedFen = parts.join(' ');
    try { new Chess(flippedFen); } catch { return null; }
    const res = await this.analyze(flippedFen, { depth, multipv: 1 });
    return res ? { ...res, fen: flippedFen } : null;
  }

  stop() {
    if (this.pending) this.pending.cancelled = true;
    if (this.job) this.send('stop');
  }
}

function parseInfo(line) {
  const t = line.split(' ');
  const get = (k) => { const i = t.indexOf(k); return i >= 0 ? t[i + 1] : undefined; };
  const si = t.indexOf('score');
  if (si < 0) return null;
  const info = {
    depth: +get('depth') || 0,
    multipv: +get('multipv') || 1,
    nodes: +get('nodes') || 0,
    nps: +get('nps') || 0,
    bound: t[si + 3] === 'lowerbound' || t[si + 3] === 'upperbound',
  };
  if (t[si + 1] === 'cp') info.cp = +t[si + 2];
  else info.mate = +t[si + 2];
  const pi = t.indexOf('pv');
  info.pv = pi >= 0 ? t.slice(pi + 1) : [];
  return info;
}

// ------------------------------------------------------------------ helpers

export function whiteCp(info, fen) {
  const stm = fen.split(' ')[1];
  let cp;
  if (info.mate !== undefined) cp = info.mate > 0 ? 10000 - info.mate : -10000 - info.mate;
  else cp = info.cp;
  return stm === 'w' ? cp : -cp;
}

export function scoreText(info, fen) {
  const stm = fen.split(' ')[1];
  if (info.mate !== undefined) {
    const m = stm === 'w' ? info.mate : -info.mate;
    if (m === 0) return stm === 'w' ? '0-1' : '1-0';
    return (m > 0 ? 'M' : '-M') + Math.abs(m);
  }
  const cp = stm === 'w' ? info.cp : -info.cp;
  return (cp > 0 ? '+' : '') + (cp / 100).toFixed(2);
}

export function cpText(cp) {
  if (Math.abs(cp) >= 9000) {
    const m = 10000 - Math.abs(cp);
    return (cp > 0 ? 'M' : '-M') + Math.max(1, m);
  }
  return (cp > 0 ? '+' : '') + (cp / 100).toFixed(1);
}

export function winPct(cp) {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Rough estimated performance rating from average centipawn loss. */
export function acplToRating(acpl) {
  if (acpl == null || Number.isNaN(acpl)) return null;
  const r = Math.round((3050 * Math.exp(-0.011 * Math.max(0, acpl))) / 50) * 50;
  return Math.max(400, Math.min(2900, r));
}

export function pvToSan(fen, pv, max = 12) {
  const c = new Chess(fen);
  const out = [];
  for (let i = 0; i < Math.min(pv.length, max); i++) {
    const u = pv[i];
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push({ san: m.san, color: m.color, uci: u, idx: i });
    } catch {
      break;
    }
  }
  return out;
}

export function formatPvHtml(fen, pv, max = 10) {
  const moves = pvToSan(fen, pv, max);
  let n = Number(fen.split(' ')[5]);
  const parts = [];
  moves.forEach((m, i) => {
    const prefix = m.color === 'w' ? `${n}. ` : (i === 0 ? `${n}… ` : '');
    const cls = i === 0 ? 'pv-move pv-first' : 'pv-move';
    parts.push(`${prefix ? `<span class="pv-num">${prefix}</span>` : ''}<button type="button" class="${cls}" data-step="${i + 1}">${m.san}</button>`);
    if (m.color === 'b') n++;
  });
  return parts.join('');
}

export function uciToSan(fen, uci) {
  if (!uci) return '';
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return uci;
  }
}
