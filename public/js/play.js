// Play: vs Stockfish 19 (8 levels), Pass & Play, and real-time Online multiplayer.
// Includes SVG captured pieces, material balance, animations, sounds, and Game Over modal.
import { Chess } from '/vendor/chess.js';
import { Board, getMaterial, renderCapturedHtml } from './board.js';
import { Engine } from './engine.js';
import { sfx } from './sound.js';
import { $, toast, esc, store } from './util.js';

const LEVELS = {
  1: { skill: 0, depth: 1, elo: '~800' },
  2: { skill: 3, depth: 3, elo: '~1100' },
  3: { skill: 6, depth: 6, elo: '~1400' },
  4: { skill: 9, depth: 9, elo: '~1700' },
  5: { skill: 12, movetime: 400, elo: '~2000' },
  6: { skill: 15, movetime: 700, elo: '~2300' },
  7: { skill: 18, movetime: 1000, elo: '~2600' },
  8: { skill: 20, movetime: 1500, elo: 'Max' },
};

const REASONS = {
  checkmate: 'by checkmate', resignation: 'by resignation', timeout: 'on time',
  stalemate: 'by stalemate', agreement: 'by agreement',
  'insufficient material': 'by insufficient material',
  'threefold repetition': 'by threefold repetition', '50-move rule': 'by the 50-move rule',
};

export class Play {
  constructor({ onAnalyze }) {
    this.onAnalyze = onAnalyze;
    this.board = new Board($('#pBoard'), { onMove: (m) => this.userMove(m) });
    this.chess = new Chess();
    this.mode = 'computer';
    this.active = false;
    this.myColor = 'w';
    this.engine = null;
    this.ws = null;
    this.online = null;
    this.user = null;
    this.recentGames = [];
    this.bindUi();
    this.renderRecent();
    this.refresh(undefined, false);
    setInterval(() => this.tickClocks(), 200);
  }

  async setUser(user) {
    this.user = user || null;
    this.recentGames = [];
    if (this.user) {
      try {
        const res = await fetch('/api/games');
        if (res.ok) {
          const data = await res.json();
          this.recentGames = data.items || [];
        }
      } catch { /* ignore */ }
    }
    this.renderRecent();
    const countEl = $('#acctPlayedCount');
    if (countEl) countEl.textContent = String(this.recentGames.length);
  }

  resetForUser() {
    if (this.ws) { this.ws.close(); this.ws = null; this.online = null; }
    if (this.engine) this.engine.stop();
    this.thinking = false;
    this.active = false;
    this.result = null;
    this.chess = new Chess();
    this.recentGames = [];
    this.renderRecent();
    this.refresh('Choose your options and start a game.', false);
  }

  bindUi() {
    $('#pMode').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) this.setMode(b.dataset.mode);
    });
    $('#pStartCpu').onclick = () => this.startComputer();
    $('#pStartLocal').onclick = () => this.startLocal();
    $('#pUndo').onclick = () => this.takeback();
    $('#pResign').onclick = () => this.resign();
    $('#pDraw').onclick = () => this.wsSend({ type: this.online?.drawOffer && this.online.drawOffer !== this.myColor ? 'acceptDraw' : 'offerDraw' });
    $('#pHint').onclick = () => this.hint();
    $('#pAnalyze').onclick = () => this.onAnalyze(this.chess.pgn(), this.headers());
    $('#oName').value = store.get('playerName', '');
    $('#oName').onchange = () => store.set('playerName', $('#oName').value.trim());
    $('#oCreate').onclick = () => this.createOnline();
    $('#oJoin').onclick = () => this.joinOnline($('#oCode').value);
    $('#oChatForm').onsubmit = (e) => {
      e.preventDefault();
      const v = $('#oChatInput').value.trim();
      if (v) this.wsSend({ type: 'chat', text: v });
      $('#oChatInput').value = '';
    };
    $('#pRecent').addEventListener('click', async (e) => {
      const del = e.target.closest('button[data-del]');
      if (del) {
        const id = del.dataset.del;
        try {
          const r = await fetch(`/api/games/${encodeURIComponent(id)}`, { method: 'DELETE' });
          if (r.ok) {
            this.recentGames = this.recentGames.filter((g) => g.id !== id);
            this.renderRecent();
            const countEl = $('#acctPlayedCount');
            if (countEl) countEl.textContent = String(this.recentGames.length);
            toast('Game removed');
          }
        } catch { toast('Could not delete game'); }
        return;
      }
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const g = this.recentGames[+b.dataset.i];
      if (g) this.onAnalyze(g.pgn, {});
    });
    $('#goAnalyzeBtn').onclick = () => {
      $('#gameOverDialog').close();
      this.onAnalyze(this.chess.pgn(), this.headers(), true);
    };
    $('#goNewBtn').onclick = () => {
      $('#gameOverDialog').close();
      if (this.mode === 'computer') this.startComputer();
      else if (this.mode === 'local') this.startLocal();
    };
  }

  setMode(mode) {
    if (this.mode === 'online' && mode !== 'online' && this.ws) { this.ws.close(); this.ws = null; this.online = null; }
    this.mode = mode;
    document.querySelectorAll('#pMode button').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    document.querySelectorAll('.mode-panel').forEach((p) => { p.hidden = p.dataset.panel !== mode; });
    $('#oChatCard').hidden = mode !== 'online';
    this.active = false;
    this.chess = new Chess();
    this.refresh('Choose your options and start a game.', false);
  }

  myName() { return $('#oName').value.trim() || 'Guest'; }

  headers() {
    const names = this.names();
    return { White: names.w, Black: names.b, Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), Event: 'AnalyzeChessPro game' };
  }

  names() {
    if (this.mode === 'computer') {
      const lvl = LEVELS[this.level || $('#pLevel').value];
      const cpu = `Stockfish Lv.${this.level || $('#pLevel').value} (${lvl?.elo || ''})`;
      const col = this.myColor || ($('#pColor').value === 'b' ? 'b' : 'w');
      return col === 'w' ? { w: 'You', b: cpu } : { w: cpu, b: 'You' };
    }
    if (this.mode === 'online' && this.online) return { w: this.online.names.w || 'Waiting…', b: this.online.names.b || 'Waiting…' };
    return { w: 'White', b: 'Black' };
  }

  // ------------------------------------------------------------ computer / local
  startComputer() {
    this.engine = this.engine || new Engine();
    let color = $('#pColor').value;
    if (color === 'r') color = Math.random() < 0.5 ? 'w' : 'b';
    this.myColor = color;
    this.level = $('#pLevel').value;
    this.chess = new Chess();
    this.active = true;
    this.saved = false;
    this.result = null;
    this.board.set({ orientation: color });
    this.refresh(undefined, false);
    if (color === 'b') this.computerMove();
  }

  startLocal() {
    this.chess = new Chess();
    this.active = true;
    this.saved = false;
    this.myColor = null;
    this.result = null;
    this.board.set({ orientation: 'w' });
    this.refresh(undefined, false);
  }

  async computerMove() {
    const fen = this.chess.fen();
    this.thinking = true;
    this.refresh(undefined, false);
    const lvl = LEVELS[this.level];
    const started = performance.now();
    const r = await this.engine.analyze(fen, { ...lvl, multipv: 1 });
    const wait = Math.max(0, 320 - (performance.now() - started));
    await new Promise((res) => setTimeout(res, wait));
    this.thinking = false;
    if (!r || !this.active || this.chess.fen() !== fen || !r.bestmove) return this.refresh(undefined, false);
    const u = r.bestmove;
    const mv = this.chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    sfx.forMove(mv);
    this.afterMove();
  }

  userMove({ from, to, promotion }) {
    if (!this.active) return;
    if (this.mode === 'online') {
      let mv;
      try { mv = this.chess.move({ from, to, promotion }); } catch { return; }
      sfx.forMove(mv);
      this.wsSend({ type: 'move', from, to, promotion });
      this.refresh(undefined, true);
      return;
    }
    let mv;
    try { mv = this.chess.move({ from, to, promotion }); } catch { return; }
    sfx.forMove(mv);
    this.afterMove();
    if (this.mode === 'computer' && this.active) this.computerMove();
  }

  afterMove() {
    const c = this.chess;
    if (c.isGameOver()) {
      let result = '1/2-1/2'; let reason = 'stalemate';
      if (c.isCheckmate()) { result = c.turn() === 'w' ? '0-1' : '1-0'; reason = 'checkmate'; }
      else if (c.isInsufficientMaterial()) reason = 'insufficient material';
      else if (c.isThreefoldRepetition()) reason = 'threefold repetition';
      else if (c.isDraw()) reason = '50-move rule';
      this.endGame(result, reason);
    } else if (this.mode === 'local' && $('#pAutoFlip').checked) {
      this.board.set({ orientation: c.turn() });
    }
    this.refresh(undefined, true);
  }

  endGame(result, reason) {
    this.active = false;
    this.result = result;
    this.reason = reason;
    sfx.gameOver();
    if (!this.saved && this.chess.history().length) {
      this.saved = true;
      const h = this.headers();
      Object.entries({ ...h, Result: result }).forEach(([k, v]) => this.chess.header(k, v));
      const payload = { pgn: this.chess.pgn(), white: h.White, black: h.Black, result, date: new Date().toLocaleDateString() };
      if (this.user) {
        fetch('/api/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          .then((r) => r.ok ? r.json() : null)
          .then((data) => {
            if (data?.item) {
              this.recentGames.unshift(data.item);
              this.renderRecent();
              const countEl = $('#acctPlayedCount');
              if (countEl) countEl.textContent = String(this.recentGames.length);
            }
          }).catch(() => {});
      }
    }
    this.refresh(undefined, false);
    const dlg = $('#gameOverDialog');
    if (dlg && this.chess.history().length) {
      const title = result === '1-0' ? 'White Wins!' : result === '0-1' ? 'Black Wins!' : 'Draw';
      $('#goTitle').textContent = title;
      $('#goSub').textContent = `${result.replace('1/2-1/2', '½–½')} · ${REASONS[reason] || ''}`;
      $('#goNewBtn').hidden = this.mode === 'online';
      dlg.showModal();
    }
  }

  takeback() {
    if (this.mode === 'online' || !this.chess.history().length) return;
    this.active = true;
    this.saved = false;
    this.result = null;
    if (this.engine) this.engine.stop();
    this.thinking = false;
    this.chess.undo();
    if (this.mode === 'computer' && this.chess.turn() !== this.myColor) this.chess.undo();
    sfx.move();
    this.refresh(undefined, false);
  }

  resign() {
    if (!this.active) return;
    if (this.mode === 'online') {
      if (confirm('Resign this game?')) this.wsSend({ type: 'resign' });
      return;
    }
    const loser = this.mode === 'computer' ? this.myColor : this.chess.turn();
    this.endGame(loser === 'w' ? '0-1' : '1-0', 'resignation');
  }

  async hint() {
    if (!this.active || this.mode === 'online') return;
    this.hintEngine = this.hintEngine || new Engine();
    const fen = this.chess.fen();
    toast('Finding best move…', 1100);
    const r = await this.hintEngine.analyze(fen, { movetime: 850, multipv: 1 });
    if (r && r.bestmove && this.chess.fen() === fen) {
      this.board.set({
        arrows: [{ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), color: 'rgba(91, 143, 249, 0.88)', width: 18 }],
      });
    }
  }

  // ------------------------------------------------------------ online
  connect() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === 1) return resolve(this.ws);
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      ws.onopen = () => resolve(ws);
      ws.onerror = () => reject(new Error('Could not connect to the game server'));
      ws.onmessage = (e) => this.onServer(JSON.parse(e.data));
      ws.onclose = () => {
        if (this.ws === ws && this.online && this.online.status !== 'over') {
          toast('Disconnected — reconnecting…');
          setTimeout(() => this.rejoin(), 1500);
        }
      };
      this.ws = ws;
    });
  }

  wsSend(msg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }

  async createOnline() {
    store.set('playerName', this.myName());
    const [minutes, increment] = $('#oTime').value.split('|').map(Number);
    try { await this.connect(); } catch (e) { return toast(e.message); }
    this.wsSend({ type: 'create', name: this.myName(), minutes, increment, color: $('#oColor').value });
  }

  async joinOnline(code) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return toast('Enter a room code');
    store.set('playerName', this.myName());
    try { await this.connect(); } catch (e) { return toast(e.message); }
    this.wsSend({ type: 'join', code, name: this.myName(), token: sessionStorage.getItem(`token-${code}`) });
  }

  rejoin() { if (this.online) this.joinOnline(this.online.code); }

  onServer(msg) {
    if (msg.type === 'error') { toast(msg.message); if (this.online) this.applyState(this.online); return; }
    if (msg.type === 'joined') {
      this.myColor = msg.color;
      sessionStorage.setItem(`token-${msg.code}`, msg.token);
      this.board.set({ orientation: msg.color });
      const link = `${location.origin}/?room=${msg.code}`;
      const inv = $('#oInvite');
      inv.hidden = false;
      inv.innerHTML = `<div class="inv-top"><span>Room Code</span><button type="button" class="mini-btn" id="oCopy">Copy Link</button></div>
        <code>${msg.code}</code>
        <div class="muted small">Share: <a href="${link}" target="_blank" rel="noopener">${link}</a></div>`;
      $('#oCopy').onclick = () => navigator.clipboard.writeText(link).then(() => toast('Invite link copied'));
      history.replaceState(null, '', `/?room=${msg.code}`);
      $('#oChat').innerHTML = '';
      return;
    }
    if (msg.type === 'chat') {
      const c = $('#oChat');
      c.insertAdjacentHTML('beforeend', `<div class="chat-msg ${msg.color}"><b>${esc(msg.from)}</b> ${esc(msg.text)}</div>`);
      c.scrollTop = c.scrollHeight;
      return;
    }
    if (msg.type === 'state') this.applyState(msg);
  }

  applyState(s) {
    const prevStatus = this.online?.status;
    const prevLen = this.chess.history().length;
    this.online = { ...s, receivedAt: performance.now() };
    const c = new Chess();
    s.history.forEach((m) => c.move({ from: m.from, to: m.to, promotion: m.promotion }));
    this.chess = c;
    this.active = s.status === 'playing';
    if (s.history.length > prevLen && s.status === 'playing') {
      const last = c.history({ verbose: true }).at(-1);
      if (last && last.color !== this.myColor) sfx.forMove(last);
    }
    if (s.status === 'playing' && prevStatus === 'waiting') toast('Opponent joined — game on!');
    if (s.status === 'over' && prevStatus !== 'over') {
      this.saved = false;
      this.endGame(s.result, s.reason);
      return;
    }
    this.refresh(undefined, s.history.length > prevLen);
  }

  tickClocks() {
    if (this.mode !== 'online' || !this.online || !this.online.timed) return;
    const s = this.online;
    const elapsed = s.status === 'playing' ? performance.now() - s.receivedAt : 0;
    const t = { w: s.clocks.w, b: s.clocks.b };
    if (s.status === 'playing') t[this.chess.turn()] -= elapsed;
    const fmt = (ms) => {
      ms = Math.max(0, ms);
      const m = Math.floor(ms / 60000);
      const sec = Math.floor((ms % 60000) / 1000);
      return ms < 10000 ? `${m}:${String(sec).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}` : `${m}:${String(sec).padStart(2, '0')}`;
    };
    const bottom = this.board.orientation;
    const top = bottom === 'w' ? 'b' : 'w';
    [[top, '#pTop'], [bottom, '#pBottom']].forEach(([col, sel]) => {
      const el = $(`${sel} .clock`);
      el.textContent = fmt(t[col]);
      el.classList.toggle('active', s.status === 'playing' && this.chess.turn() === col);
      el.classList.toggle('low', t[col] < 20000 && s.status === 'playing');
    });
  }

  // ------------------------------------------------------------ rendering
  refresh(message, animate = false) {
    const c = this.chess;
    const hist = c.history({ verbose: true });
    const last = hist[hist.length - 1];
    let movable = null;
    if (this.active && !this.thinking) {
      if (this.mode === 'local') movable = 'both';
      else if (this.mode === 'computer') movable = this.myColor;
      else if (this.mode === 'online' && this.online?.status === 'playing') movable = this.myColor;
    }
    this.board.set({
      chess: c,
      movable,
      lastMove: last ? { from: last.from, to: last.to } : null,
      arrows: [],
      animate,
    });

    const mat = getMaterial(c);
    const names = this.names();
    const bottom = this.board.orientation;
    const top = bottom === 'w' ? 'b' : 'w';
    const fillBar = (sel, col) => {
      const adv = col === 'w' ? Math.max(0, mat.score) : Math.max(0, -mat.score);
      $(`${sel} .p-name-txt`).textContent = names[col];
      $(`${sel} .p-swatch`).className = `p-swatch ${col}`;
      $(`${sel} .p-turn`).classList.toggle('on', this.active && c.turn() === col);
      $(`${sel} .p-cap`).innerHTML = renderCapturedHtml(mat.captured[col], adv);
      const onlineDot = $(`${sel} .conn-dot`);
      if (onlineDot) {
        if (this.mode === 'online' && this.online) {
          onlineDot.hidden = false;
          onlineDot.classList.toggle('on', !!this.online.connected[col]);
        } else onlineDot.hidden = true;
      }
    };
    fillBar('#pTop', top);
    fillBar('#pBottom', bottom);
    if (!(this.mode === 'online' && this.online?.timed)) {
      $('#pTop .clock').textContent = '';
      $('#pBottom .clock').textContent = '';
    }

    let status = message;
    if (!status) {
      if (this.result && !this.active && hist.length) {
        const who = this.result === '1-0' ? 'White wins' : this.result === '0-1' ? 'Black wins' : 'Draw';
        status = `${who} ${REASONS[this.reason] || ''} (${this.result.replace('1/2-1/2', '½–½')})`;
      } else if (this.mode === 'online' && this.online?.status === 'waiting') status = 'Waiting for your opponent to join…';
      else if (this.active) {
        const turn = c.turn() === 'w' ? 'White' : 'Black';
        if (this.thinking) status = 'Stockfish is thinking…';
        else if (this.mode === 'local') status = `${turn} to move${c.inCheck() ? ' — check!' : ''}`;
        else status = c.turn() === this.myColor ? `Your move${c.inCheck() ? ' — check!' : ''}` : `Opponent's move${c.inCheck() ? ' (in check)' : ''}`;
      } else status = 'Choose a mode and start a game.';
    }
    if (this.mode === 'online' && this.online?.drawOffer && this.active) {
      status += this.online.drawOffer === this.myColor ? ' · Draw offered' : ' · Opponent offers a draw';
    }
    $('#pStatus').textContent = status;
    if (this.active) this.result = null;

    const online = this.mode === 'online';
    $('#pUndo').hidden = online;
    $('#pHint').hidden = online;
    $('#pDraw').hidden = !online;
    $('#pUndo').disabled = !hist.length || this.thinking;
    $('#pResign').disabled = !this.active;
    $('#pHint').disabled = !this.active || this.thinking;
    $('#pDraw').disabled = !this.active || this.online?.drawOffer === this.myColor;
    $('#pDraw').textContent = this.online?.drawOffer && this.online.drawOffer !== this.myColor ? '½ Accept draw' : '½ Offer draw';
    $('#pAnalyze').disabled = !hist.length;

    let html = '';
    hist.forEach((m, i) => {
      if (i % 2 === 0) html += `<span class="num">${i / 2 + 1}.</span>`;
      html += `<span class="mv static ${i === hist.length - 1 ? 'cur' : ''}">${esc(m.san)}</span>`;
    });
    const mv = $('#pMoves');
    mv.innerHTML = html || '<div class="empty-moves">Moves will appear here once the game begins.</div>';
    mv.scrollTop = mv.scrollHeight;
    this.tickClocks();
  }

  renderRecent() {
    const games = this.recentGames;
    $('#pRecent').innerHTML = games.length
      ? games.map((g, i) => `<div class="recent-item">
          <div>
            <div class="ri-players"><b>${esc(g.white)}</b> vs <b>${esc(g.black)}</b></div>
            <div class="muted small">${esc(g.result.replace('1/2-1/2', '½–½'))} · ${esc(g.date)}</div>
          </div>
          <div class="ri-actions">
            <button type="button" class="mini-btn primary" data-i="${i}">Review</button>
            ${g.id ? `<button type="button" class="mini-btn icon-del" data-del="${esc(g.id)}" title="Delete game" aria-label="Delete game">✕</button>` : ''}
          </div>
        </div>`).join('')
      : '<p class="muted small">Finished games are saved to your account for one-click Stockfish review.</p>';
  }
}
