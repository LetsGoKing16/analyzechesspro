// Flagship Analysis Studio with AI Coach explainer + second interactive "What If / Best Line"
// demonstration chessboard, Stockfish 19 MultiPV, opening detection, threat arrow, Game Review,
// Retry-Mistakes puzzles, PGN/FEN import, classic master games, and visual Position Editor.
import { Chess } from '/vendor/chess.js';
import { Board, getMaterial, renderCapturedHtml, pieceUrl } from './board.js';
import { Engine, whiteCp, scoreText, cpText, winPct, acplToRating, formatPvHtml, pvToSan, uciToSan } from './engine.js';
import { detectOpening, isBookPly, SAMPLE_GAMES } from './openings.js';
import { buildCoachAnalysis, answerCoachQuestion } from './coach.js';
import { sfx } from './sound.js';
import { $, toast, esc } from './util.js';

const CLASSES = {
  brilliant: { label: 'Brilliant', sym: '!!', color: '#26c2a3' },
  great: { label: 'Great', sym: '!', color: '#5b8ff9' },
  best: { label: 'Best', sym: '★', color: '#78b847' },
  excellent: { label: 'Excellent', sym: '✓', color: '#8ac15a' },
  good: { label: 'Good', sym: '·', color: '#94a77f' },
  book: { label: 'Book', sym: 'B', color: '#c49a6c' },
  inaccuracy: { label: 'Inaccuracy', sym: '?!', color: '#e6be42' },
  mistake: { label: 'Mistake', sym: '?', color: '#ef8f32' },
  blunder: { label: 'Blunder', sym: '??', color: '#e5534b' },
};

const ARROW_COLORS = [
  'rgba(120, 184, 71, 0.90)',
  'rgba(91, 143, 249, 0.72)',
  'rgba(239, 143, 50, 0.62)',
  'rgba(174, 108, 232, 0.56)',
  'rgba(38, 194, 163, 0.52)',
];

export class Analysis {
  constructor({ onPhaseChange, onProgress } = {}) {
    this.onPhaseChange = onPhaseChange || (() => {});
    this.onProgress = onProgress || (() => {});
    this.board = new Board($('#aBoard'), { onMove: (m) => this.userMove(m) });
    this.whatIfBoard = new Board($('#wiBoard'), { onMove: () => {} });
    this.engine = null;
    this.threatEngine = null;
    this.whatIfEngine = null;
    this.startFen = new Chess().fen();
    this.moves = [];
    this.ply = 0;
    this.review = null;
    this.headers = {};
    this.lastLines = [];
    this.lastLinesFen = null;
    this.showArrows = true;
    this.showThreat = false;
    this.threatMove = null;
    this.threatFen = null;
    this.hoveredLineIdx = -1;
    this.retry = null;
    this.activeTab = 'moves';

    // Second "What If / Best Line" demonstration board state
    this.wi = { baseFen: this.startFen, pv: [], step: 0, timer: null, evalText: '', title: '' };
    this.lastPhase = '';

    // Per-user saved analyses state
    this.user = null;
    this.savedId = null;
    this.savedItems = [];
    this.autoSaveTimer = null;

    this.bindUi();
    this.renderSampleGames();
    this.renderSavedList();
    this.update({ animate: false });
  }

  ensureEngine() {
    if (!this.engine) {
      this.engine = new Engine();
      this.engine.ready.then(() => { $('#aStatus').textContent = 'Stockfish 19 NNUE ready'; });
    }
    return this.engine;
  }

  bindUi() {
    document.querySelectorAll('#view-analyze [data-nav]').forEach((b) => b.addEventListener('click', () => this.nav(b.dataset.nav)));
    $('#aFlip').onclick = () => {
      this.board.flip();
      this.whatIfBoard.set({ orientation: this.board.orientation, keepMarks: true });
      this.update({ reanalyze: false, animate: false });
    };
    $('#aNew').onclick = () => { this.exitRetry(); this.loadGame(new Chess().fen(), [], {}); toast('New analysis board'); };
    $('#aEngineOn').onchange = () => this.analyzeCurrent();
    $('#aDepth').onchange = () => this.analyzeCurrent();
    $('#aMultiPv').onchange = () => this.analyzeCurrent();
    $('#aPlayBest').onclick = () => this.playBestMove();
    $('#aThreatBtn').onclick = () => this.toggleThreat();
    $('#aArrowsBtn').onclick = () => {
      this.showArrows = !this.showArrows;
      $('#aArrowsBtn').classList.toggle('is-on', this.showArrows);
      this.refreshBoardArrows();
    };
    $('#aReview').onclick = () => (this.reviewing ? this.cancelReview() : this.runReview());
    const saveBtn = $('#aSaveBtn');
    if (saveBtn) saveBtn.onclick = () => this.saveCurrentAnalysis({ manual: true });
    const savedSearch = $('#aSavedSearch');
    if (savedSearch) savedSearch.oninput = () => this.renderSavedList();
    const savedList = $('#aSavedList');
    if (savedList) {
      savedList.addEventListener('click', (e) => {
        const del = e.target.closest('[data-del-saved]');
        if (del) {
          e.stopPropagation();
          this.deleteSavedAnalysis(del.dataset.delSaved);
          return;
        }
        const open = e.target.closest('[data-open-saved]');
        if (open) this.openSavedAnalysis(open.dataset.openSaved);
      });
    }
    $('#aOpenEditor').onclick = () => this.openEditor();

    // What-If demonstration board controls
    $('#wiPrev').onclick = () => { this.stopWiAuto(); this.stepWi(this.wi.step - 1); };
    $('#wiNext').onclick = () => { this.stopWiAuto(); this.stepWi(this.wi.step + 1); };
    $('#wiPlay').onclick = () => (this.wi.timer ? this.stopWiAuto() : this.startWiAuto());
    $('#wiApply').onclick = () => this.applyWhatIfToMain();
    $('#wiMoves').addEventListener('click', (e) => {
      const b = e.target.closest('[data-wistep]');
      if (b) { this.stopWiAuto(); this.stepWi(+b.dataset.wistep); }
    });

    // Inspector tabs
    document.querySelectorAll('#aInspectorTabs [role="tab"]').forEach((tab) => {
      tab.addEventListener('click', () => this.setInspectorTab(tab.dataset.itab));
    });

    // Import / export
    $('#aLoad').onclick = () => this.importText($('#aImport').value);
    $('#aCopyPgn').onclick = () => navigator.clipboard.writeText(this.pgn()).then(() => toast('PGN copied'));
    $('#aCopyFen').onclick = () => navigator.clipboard.writeText(this.fen()).then(() => toast('FEN copied'));

    const dz = $('#aDropZone');
    const fileInput = $('#aFileInput');
    dz.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const f = fileInput.files[0];
      if (f) f.text().then((t) => { $('#aImport').value = t; this.importText(t); });
      fileInput.value = '';
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault(); dz.classList.remove('dragover');
      const f = e.dataTransfer.files[0];
      if (f) f.text().then((t) => { $('#aImport').value = t; this.importText(t); });
    });

    $('#aMoves').addEventListener('click', (e) => {
      const m = e.target.closest('.mv');
      if (m && m.dataset.ply) { this.exitRetry(); this.goto(+m.dataset.ply); }
    });

    // PV lines hover & click any move
    const linesEl = $('#aLines');
    linesEl.addEventListener('click', (e) => {
      const row = e.target.closest('.line');
      if (!row) return;
      const lineIdx = +row.dataset.idx;
      const line = this.lastLines[lineIdx];
      if (!line || !line.pv?.length || this.lastLinesFen !== this.fen()) return;
      const stepBtn = e.target.closest('.pv-move');
      const steps = stepBtn ? +stepBtn.dataset.step : 1;
      this.playPvSteps(line.pv, steps);
    });
    linesEl.addEventListener('pointerover', (e) => {
      const row = e.target.closest('.line');
      const idx = row ? +row.dataset.idx : -1;
      if (idx !== this.hoveredLineIdx) { this.hoveredLineIdx = idx; this.refreshBoardArrows(); }
    });
    linesEl.addEventListener('pointerleave', () => {
      if (this.hoveredLineIdx !== -1) { this.hoveredLineIdx = -1; this.refreshBoardArrows(); }
    });

    // Coach / Retry buttons
    $('#aCoachBody').addEventListener('click', (e) => {
      if (e.target.closest('#aPlayBestFromNote')) {
        const bestUci = this.review?.best[this.ply - 1];
        if (bestUci) {
          this.exitRetry();
          this.goto(this.ply - 1);
          this.userMove({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] });
        }
      }
      if (e.target.closest('#aRetryHint')) this.showRetryHint();
      if (e.target.closest('#aRetryReveal')) this.revealRetryBest();
      if (e.target.closest('#aRetryNext')) this.nextRetry();
      if (e.target.closest('#aRetryExit')) this.exitRetry();
    });

    // AI Coach Tip / Chat toggle & interactive Q&A
    const cSeg = $('#coachModeSeg');
    if (cSeg) {
      cSeg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cmode]');
        if (!b) return;
        this.setCoachMode(b.dataset.cmode);
      });
    }
    const cForm = $('#aCoachForm');
    if (cForm) {
      cForm.onsubmit = (e) => {
        e.preventDefault();
        const inp = $('#aCoachInput');
        const q = inp.value.trim();
        if (!q) return;
        inp.value = '';
        this.askCoach(q);
      };
    }
    const cChips = $('#aCoachChips');
    if (cChips) {
      cChips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-q]');
        if (b) this.askCoach(b.dataset.q);
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (!$('#view-analyze').classList.contains('active')) return;
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]')) return;
      const navKey = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'start', End: 'end', ArrowUp: 'start', ArrowDown: 'end' }[e.key];
      if (navKey) { e.preventDefault(); this.exitRetry(); this.nav(navKey); return; }
      if (e.key === 'f' || e.key === 'F') $('#aFlip').click();
      if (e.key === ' ') { e.preventDefault(); this.playBestMove(); }
      if (e.key === 't' || e.key === 'T') this.toggleThreat();
      if (e.key === 'a' || e.key === 'A') { $('#aEngineOn').checked = !$('#aEngineOn').checked; this.analyzeCurrent(); }
    });

    this.initEditorDialog();
  }

  refreshAllPieceSets() {
    this.board.refreshPieceSet();
    this.whatIfBoard.refreshPieceSet();
    if (this.editorBoard) this.editorBoard.refreshPieceSet();
    this.renderPlayerBars(new Chess(this.fen()));
  }

  setCoachMode(mode) {
    const isChat = mode === 'chat';
    document.querySelectorAll('#coachModeSeg [data-cmode]').forEach((b) => {
      b.setAttribute('aria-selected', b.dataset.cmode === mode ? 'true' : 'false');
    });
    $('#aCoachBody').hidden = isChat;
    $('#aCoachChatPane').hidden = !isChat;
    if (isChat) setTimeout(() => $('#aCoachInput')?.focus(), 40);
  }

  formatCoachMd(text) {
    return esc(text).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  }

  askCoach(question) {
    const msgs = $('#aCoachMsgs');
    if (!msgs) return;
    this.setCoachMode('chat');
    msgs.insertAdjacentHTML('beforeend', `<div class="cmsg user">${esc(question)}</div>`);

    const fen = this.fen();
    const lines = this.lastLinesFen === fen ? this.lastLines : [];
    const threatSan = this.threatMove && this.threatFen === fen
      ? uciToSan(fen.replace(/ ([wb]) /, (_, s) => ` ${s === 'w' ? 'b' : 'w'} `), this.threatMove)
      : null;
    const isStart = this.startFen === new Chess().fen();
    const opening = isStart ? detectOpening(this.moves.slice(0, this.ply).map((m) => m.san)) : null;

    const playedMove = this.ply > 0 ? this.moves[this.ply - 1] : null;
    const playedCls = this.review?.cls?.[this.ply] || null;
    const prevFen = this.ply > 0 ? this.fen(this.ply - 1) : null;
    const reviewBestUci = this.ply > 0 ? this.review?.best?.[this.ply - 1] : null;
    const reviewBestSan = reviewBestUci && prevFen ? uciToSan(prevFen, reviewBestUci) : null;
    const sign = prevFen ? (prevFen.split(' ')[1] === 'w' ? 1 : -1) : 1;
    const cpLoss = this.ply > 0 && this.review?.evals?.[this.ply - 1] != null && this.review?.evals?.[this.ply] != null
      ? Math.max(0, sign * (this.review.evals[this.ply - 1] - this.review.evals[this.ply]))
      : null;
    const reviewLossStr = cpLoss != null && cpLoss > 10 ? `−${(cpLoss / 100).toFixed(2)}` : '';

    const reply = answerCoachQuestion(question, {
      fen, lines, threatSan, opening, playedMove, playedCls, prevFen, reviewBestSan, reviewLossStr,
    });
    msgs.insertAdjacentHTML('beforeend', `<div class="cmsg bot">${this.formatCoachMd(reply)}</div>`);
    msgs.scrollTop = msgs.scrollHeight;
  }

  setInspectorTab(name) {
    this.activeTab = name;
    document.querySelectorAll('#aInspectorTabs [role="tab"]').forEach((t) => {
      t.setAttribute('aria-selected', t.dataset.itab === name ? 'true' : 'false');
    });
    document.querySelectorAll('#view-analyze [data-ipanel]').forEach((p) => {
      p.hidden = p.dataset.ipanel !== name;
    });
  }

  fen(ply = this.ply) { return ply === 0 ? this.startFen : this.moves[ply - 1].fen; }

  chessAt(ply = this.ply) {
    const c = new Chess(this.startFen);
    for (let i = 0; i < ply; i++) {
      c.move({ from: this.moves[i].from, to: this.moves[i].to, promotion: this.moves[i].promotion });
    }
    return c;
  }

  pgn() {
    const c = this.chessAt(this.moves.length);
    Object.entries(this.headers).forEach(([k, v]) => c.header(k, v));
    return c.pgn();
  }

  nav(where) {
    const t = { start: 0, prev: this.ply - 1, next: this.ply + 1, end: this.moves.length }[where];
    this.goto(Math.max(0, Math.min(this.moves.length, t)));
  }

  goto(ply) {
    if (ply === this.ply) return;
    const isStep = Math.abs(ply - this.ply) === 1;
    const forward = ply > this.ply;
    this.ply = ply;
    if (isStep && forward && this.moves[ply - 1]) sfx.forMove(this.moves[ply - 1]);
    else if (isStep && !forward) sfx.move();
    this.update({ animate: isStep });
  }

  playBestMove() {
    if (this.retry) { this.revealRetryBest(); return; }
    const top = this.lastLines[0];
    if (!top || !top.pv?.length || this.lastLinesFen !== this.fen()) {
      toast('Wait for engine suggestion…', 1200);
      return;
    }
    const u = top.pv[0];
    this.userMove({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  }

  playPvSteps(pv, steps) {
    this.exitRetry();
    const cur = this.moves.slice(0, this.ply);
    const c = new Chess(this.fen());
    let lastM = null;
    for (let i = 0; i < steps && i < pv.length; i++) {
      const u = pv[i];
      try {
        lastM = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        cur.push({ san: lastM.san, from: lastM.from, to: lastM.to, promotion: lastM.promotion, flags: lastM.flags, captured: lastM.captured, fen: c.fen() });
      } catch { break; }
    }
    if (!lastM) return;
    this.moves = cur;
    this.ply = cur.length;
    this.clearReview();
    sfx.forMove(lastM);
    this.update({ animate: true });
  }

  userMove({ from, to, promotion }) {
    if (this.retry && !this.retry.solved) {
      const item = this.retry.queue[this.retry.idx];
      if (this.ply === item.ply - 1) {
        const uci = from + to + (promotion || '');
        const played = this.moves[item.ply - 1];
        if (uci === item.bestUci) {
          this.retry.solved = true;
          sfx.correct();
          this.updateRetryBanner('correct', `Spot on! <b>${esc(uciToSan(this.fen(), uci))}</b> is Stockfish's best move.`);
          this.board.set({
            arrows: [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: 'rgba(38, 194, 163, 0.92)', width: 19 }],
          });
          this.loadWhatIf(this.fen(), [item.bestUci], 'Solved!', true);
          return;
        }
        if (played && from === played.from && to === played.to) {
          sfx.error();
          this.updateRetryBanner('wrong', `That's the mistake from the game (${esc(played.san)}). Try finding a stronger move!`);
          return;
        }
        sfx.error();
        const bestSan = uciToSan(this.fen(), item.bestUci);
        this.updateRetryBanner('hint', `Not quite the top move. Try again or tap <b>Hint</b> / <b>Show best</b> (${bestSan[0]}…).`);
        return;
      }
    }

    const c = new Chess(this.fen());
    let m;
    try { m = c.move({ from, to, promotion }); } catch { return; }
    const next = this.moves[this.ply];
    if (next && next.from === m.from && next.to === m.to && (next.promotion || '') === (m.promotion || '')) {
      this.goto(this.ply + 1);
      return;
    }
    if (this.ply < this.moves.length) {
      this.moves = this.moves.slice(0, this.ply);
      this.clearReview();
    }
    this.moves.push({ san: m.san, from: m.from, to: m.to, promotion: m.promotion, flags: m.flags, captured: m.captured, fen: c.fen() });
    this.ply++;
    sfx.forMove(m);
    this.update({ animate: true });
    this.scheduleAutoSave();
  }

  loadGame(startFen, sanMoves, headers = {}, opts = {}) {
    const c = new Chess(startFen);
    this.startFen = c.fen();
    this.moves = [];
    for (const s of sanMoves) {
      const m = c.move(s);
      this.moves.push({ san: m.san, from: m.from, to: m.to, promotion: m.promotion, flags: m.flags, captured: m.captured, fen: c.fen() });
    }
    this.headers = headers;
    this.savedId = opts.savedId || null;
    this.ply = 0;
    this.exitRetry();
    this.clearReview();
    if (!opts.keepTab) this.setInspectorTab('moves');
    this.update({ animate: false });
    if (opts.autoSave && this.moves.length > 0) this.scheduleAutoSave();
  }

  importText(text) {
    text = text.trim();
    if (!text) return;
    const msg = $('#aImportMsg');
    try {
      if (/^([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]/.test(text)) {
        new Chess(text);
        this.loadGame(text, [], {});
        msg.textContent = 'Custom FEN position loaded.';
        toast('FEN position loaded');
      } else {
        const c = new Chess();
        c.loadPgn(text);
        const headers = c.getHeaders ? c.getHeaders() : c.header();
        const start = headers.FEN || new Chess().fen();
        this.loadGame(start, c.history(), headers, { autoSave: true });
        msg.textContent = `Loaded ${headers.White || 'White'} vs ${headers.Black || 'Black'} (${this.moves.length} plies).`;
        toast('Game loaded & saved — click ★ Review Game for full AI report');
      }
    } catch (e) {
      msg.textContent = `Could not parse PGN/FEN: ${e.message}`;
    }
  }

  renderSampleGames() {
    $('#aSampleGames').innerHTML = SAMPLE_GAMES.map((g) => `
      <button type="button" class="sample-card" data-sample="${g.id}">
        <span class="sample-title">${esc(g.title)}</span>
        <span class="sample-sub">${esc(g.players)}</span>
        <span class="sample-tag">${esc(g.tag)}</span>
      </button>
    `).join('');
    $('#aSampleGames').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sample]');
      if (!btn) return;
      const g = SAMPLE_GAMES.find((x) => x.id === btn.dataset.sample);
      if (!g) return;
      $('#aImport').value = g.pgn;
      this.importText(g.pgn);
    });
  }

  update({ reanalyze = true, animate = false } = {}) {
    const c = new Chess(this.fen());
    const last = this.ply > 0 ? this.moves[this.ply - 1] : null;
    let badge = null;
    if (this.review && this.ply > 0 && this.review.cls[this.ply]) {
      const k = this.review.cls[this.ply];
      badge = { square: last.to, cls: `c-${k}`, text: CLASSES[k].sym, title: CLASSES[k].label };
    }
    this.board.set({
      chess: c,
      movable: 'both',
      lastMove: last,
      badge,
      animate,
      ...(reanalyze ? { arrows: [] } : {}),
    });
    $('#aEvalBar').classList.toggle('flipped', this.board.orientation === 'b');
    this.renderPlayerBars(c);
    this.renderOpening();
    this.renderMoves();
    this.updateGraphCursor();
    this.updateNavButtons();

    // Sync contextual Videos & Tips strip based on game phase
    const pcs = this.pieceCount(this.fen());
    const phase = this.ply <= 12 ? 'Opening' : pcs <= 12 ? 'Endgame' : 'Middlegame';
    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      this.onPhaseChange(phase);
    }

    // Update AI Coach + What-If board immediately if we have reviewed data
    if (!this.retry) this.updateCoachFromReview();

    if (reanalyze) {
      this.threatMove = null;
      this.threatFen = null;
      this.analyzeCurrent();
    }
  }

  updateNavButtons() {
    $('#aNavStart').disabled = this.ply === 0;
    $('#aNavPrev').disabled = this.ply === 0;
    $('#aNavNext').disabled = this.ply >= this.moves.length;
    $('#aNavEnd').disabled = this.ply >= this.moves.length;
  }

  renderPlayerBars(chess) {
    const mat = getMaterial(chess);
    const bottom = this.board.orientation;
    const top = bottom === 'w' ? 'b' : 'w';
    const names = { w: this.headers.White || 'White', b: this.headers.Black || 'Black' };
    const fill = (sel, col) => {
      const adv = col === 'w' ? Math.max(0, mat.score) : Math.max(0, -mat.score);
      $(`${sel} .p-name-txt`).textContent = names[col];
      $(`${sel} .p-swatch`).className = `p-swatch ${col}`;
      $(`${sel} .p-turn`).classList.toggle('on', chess.turn() === col && !chess.isGameOver());
      $(`${sel} .p-cap`).innerHTML = renderCapturedHtml(mat.captured[col], adv);
    };
    fill('#aBarTop', top);
    fill('#aBarBottom', bottom);
  }

  renderOpening() {
    const isStart = this.startFen === new Chess().fen();
    const el = $('#aOpening');
    if (!isStart) {
      el.innerHTML = '<span class="eco-code">FEN</span> Custom position';
      return;
    }
    const op = detectOpening(this.moves.slice(0, this.ply).map((m) => m.san));
    if (op) el.innerHTML = `<span class="eco-code">${esc(op.eco)}</span> ${esc(op.name)}`;
    else if (this.ply === 0) el.innerHTML = '<span class="eco-code">START</span> Starting position';
    else el.innerHTML = '<span class="eco-code">—</span> Free play';
  }

  toggleThreat() {
    this.showThreat = !this.showThreat;
    $('#aThreatBtn').classList.toggle('is-on', this.showThreat);
    if (this.showThreat) this.runThreatAnalysis();
    else {
      if (this.threatEngine) this.threatEngine.stop();
      this.threatMove = null;
      this.threatFen = null;
      this.refreshBoardArrows();
    }
  }

  async runThreatAnalysis() {
    if (!this.showThreat || this.reviewing) return;
    const fen = this.fen();
    if (!$('#aEngineOn').checked) return;
    this.threatEngine = this.threatEngine || new Engine();
    const res = await this.threatEngine.findThreat(fen, 11);
    if (res && res.bestmove && this.fen() === fen && this.showThreat) {
      this.threatMove = res.bestmove;
      this.threatFen = fen;
      this.refreshBoardArrows();
    }
  }

  analyzeCurrent() {
    const fen = this.fen();
    const c = new Chess(fen);
    if (!$('#aEngineOn').checked) {
      if (this.engine) this.engine.stop();
      if (this.threatEngine) this.threatEngine.stop();
      $('#aEvalBig').textContent = '—';
      $('#aEvalBig').className = 'eval-big';
      $('#aBest').textContent = 'Engine paused';
      $('#aLines').innerHTML = '';
      $('#aStatus').textContent = 'Press A to resume analysis';
      this.board.set({ arrows: [] });
      return;
    }
    if (c.isGameOver()) {
      if (this.engine) this.engine.stop();
      const mate = c.isCheckmate();
      const res = mate ? `Checkmate · ${c.turn() === 'w' ? 'Black' : 'White'} wins` : 'Draw';
      const label = mate ? (c.turn() === 'w' ? '0-1' : '1-0') : '½-½';
      $('#aEvalBig').textContent = label;
      $('#aEvalBig').className = `eval-big ${mate ? (c.turn() === 'w' ? 'neg' : 'pos') : ''}`;
      $('#aBest').textContent = res;
      $('#aLines').innerHTML = '';
      $('#aStatus').textContent = 'Game over';
      this.setEvalBar(mate ? (c.turn() === 'w' ? -10000 : 10000) : 0, label);
      this.board.set({ arrows: [] });
      return;
    }
    if (this.reviewing) return;
    const eng = this.ensureEngine();
    $('#aBest').innerHTML = '<span class="spinner"></span>Analyzing position…';
    const depth = +$('#aDepth').value;
    const multipv = +$('#aMultiPv').value;
    eng.analyze(fen, { depth, multipv }, (lines) => this.showLines(fen, lines));
    if (this.showThreat) this.runThreatAnalysis();
  }

  showLines(fen, lines) {
    if (fen !== this.fen() || !lines.length) return;
    this.lastLines = lines;
    this.lastLinesFen = fen;
    const top = lines[0];
    const topCp = whiteCp(top, fen);
    const sTxt = scoreText(top, fen);
    const turn = fen.split(' ')[1] === 'w' ? 'White' : 'Black';

    $('#aEvalBig').textContent = sTxt;
    $('#aEvalBig').className = `eval-big ${topCp >= 30 ? 'pos' : topCp <= -30 ? 'neg' : 'eq'}`;

    const wp = winPct(topCp);
    $('#aWdlFill').style.width = `${wp}%`;
    $('#aWdlLabel').textContent = `${turn} to move · W ${Math.round(wp)}% / B ${Math.round(100 - wp)}%`;

    $('#aBest').innerHTML = top.pv.length ? `Best: <b>${esc(uciToSan(fen, top.pv[0]))}</b>` : '';

    $('#aLines').innerHTML = lines.map((l, idx) => {
      const cp = whiteCp(l, fen);
      return `<div class="line ${idx === 0 ? 'top-line' : ''}" data-idx="${idx}">
        <span class="ev ${cp >= 20 ? 'pos' : cp <= -20 ? 'neg' : 'eq'}">${scoreText(l, fen)}</span>
        <span class="pv">${formatPvHtml(fen, l.pv, 9)}</span>
      </div>`;
    }).join('');

    const nps = top.nps ? `${(top.nps >= 1e6 ? `${(top.nps / 1e6).toFixed(2)}M` : `${(top.nps / 1000).toFixed(0)}k`)} n/s` : '';
    $('#aStatus').textContent = `Depth ${top.depth}${nps ? ` · ${nps}` : ''}`;

    this.setEvalBar(topCp, sTxt.replace('+', ''));
    this.refreshBoardArrows();

    // Update AI Coach + What-If board live when not inspecting a reviewed mistake
    const clsNow = this.review?.cls?.[this.ply];
    const inspectingMistake = clsNow && ['blunder', 'mistake', 'inaccuracy'].includes(clsNow);
    if (!this.retry && !inspectingMistake && top.pv?.length) {
      const analysis = buildCoachAnalysis({
        fenBefore: fen,
        bestUci: top.pv[0],
        bestPv: top.pv,
        bestEval: topCp,
      });
      this.renderCoachCard(analysis);
      // Only reload the What-If board if baseFen or first move changed (avoid resetting playback mid-watch)
      if (this.wi.baseFen !== fen || this.wi.pv[0] !== top.pv[0]) {
        this.loadWhatIf(fen, top.pv.slice(0, 8), `Best line (${sTxt})`, false);
      } else {
        this.wi.pv = top.pv.slice(0, 8);
        this.wi.evalText = sTxt;
        this.renderWiMoves();
      }
    }
  }

  refreshBoardArrows() {
    if (!this.showArrows || this.lastLinesFen !== this.fen()) {
      this.board.set({ arrows: [] });
      return;
    }
    const arrows = [];
    this.lastLines.forEach((l, i) => {
      if (!l.pv?.length) return;
      if (this.hoveredLineIdx >= 0 && i !== this.hoveredLineIdx) return;
      arrows.push({
        from: l.pv[0].slice(0, 2),
        to: l.pv[0].slice(2, 4),
        color: ARROW_COLORS[i] || ARROW_COLORS[0],
        width: i === 0 || i === this.hoveredLineIdx ? 18 : 11,
        opacity: i === 0 || i === this.hoveredLineIdx ? 0.92 : 0.65,
      });
    });
    arrows.reverse();
    if (this.showThreat && this.threatMove && this.threatFen === this.fen()) {
      arrows.push({
        from: this.threatMove.slice(0, 2),
        to: this.threatMove.slice(2, 4),
        color: 'rgba(229, 83, 75, 0.88)',
        width: 15,
        opacity: 0.9,
      });
    }
    this.board.set({ arrows });
  }

  setEvalBar(cp, text) {
    const bar = $('#aEvalBar');
    bar.querySelector('.evalbar-fill').style.height = `${winPct(cp)}%`;
    const t = bar.querySelector('.evalbar-text');
    t.textContent = text;
    const whiteWinning = cp >= 0;
    const flipped = this.board.orientation === 'b';
    t.classList.toggle('top', whiteWinning === flipped);
    t.style.color = whiteWinning ? '#222' : '#eee';
  }

  // ---------------------------------------------------------------- AI Coach + Second "What If" Board
  updateCoachFromReview() {
    if (!this.review || this.ply === 0 || !this.review.cls[this.ply]) return;
    const k = this.review.cls[this.ply];
    if (!['blunder', 'mistake', 'inaccuracy', 'brilliant', 'great', 'best'].includes(k)) return;
    const prevFen = this.fen(this.ply - 1);
    const played = this.moves[this.ply - 1];
    const bestUci = this.review.best[this.ply - 1];
    const pv = this.review.bestPv?.[this.ply - 1] || (bestUci ? [bestUci] : []);
    if (!bestUci) return;

    const analysis = buildCoachAnalysis({
      fenBefore: prevFen,
      bestUci,
      bestPv: pv,
      playedMove: played,
      playedCls: k,
      evalBefore: this.review.evals[this.ply - 1],
      evalAfter: this.review.evals[this.ply],
      bestEval: this.review.evals[this.ply - 1],
    });
    this.renderCoachCard(analysis);

    if (['blunder', 'mistake', 'inaccuracy'].includes(k)) {
      const evLabel = cpText(this.review.evals[this.ply - 1]);
      this.loadWhatIf(prevFen, pv.slice(0, 8), `If you played ${uciToSan(prevFen, bestUci)} (${evLabel})`, false, 1);
      // If we only have 1 move stored in review, fetch a crisp 6-ply demo line lazily
      if (pv.length < 2) this.fetchWhatIfLine(prevFen, bestUci, evLabel);
    }
  }

  async fetchWhatIfLine(fen, bestUci, evLabel) {
    this.whatIfEngine = this.whatIfEngine || new Engine();
    const res = await this.whatIfEngine.analyze(fen, { depth: 11, multipv: 1 });
    if (res?.lines?.[0]?.pv?.length && this.wi.baseFen === fen) {
      this.wi.pv = res.lines[0].pv.slice(0, 8);
      this.wi.title = `If you played ${uciToSan(fen, bestUci)} (${evLabel})`;
      $('#wiLabel').textContent = this.wi.title;
      this.renderWiMoves();
    }
  }

  renderCoachCard(a) {
    const card = $('#aCoachCard');
    const body = $('#aCoachBody');
    if (!a) {
      body.innerHTML = '<div class="muted small">Make a move or let Stockfish finish thinking to see coaching insights.</div>';
      return;
    }
    card.dataset.tone = a.tone;
    const toneLabels = { bad: 'BLUNDER ALERT', warn: 'MISSED BETTER', info: 'IMPROVE', good: 'TOP CHOICE', great: 'GREAT FIND', brilliant: 'BRILLIANT' };
    body.innerHTML = `
      <div class="coach-kicker tone-${a.tone}">${toneLabels[a.tone] || 'AI COACH'}${a.lossStr ? ` · ${esc(a.lossStr)}` : ''}</div>
      <div class="coach-headline">${esc(a.headline)}</div>
      ${this.review?.motifsByPly?.[this.ply]?.length ? `<div class="motif-row">${this.review.motifsByPly[this.ply].map((mo) => `<span class="motif-pill motif-${mo.severity}" title="${esc(mo.detail)}">${esc(mo.label)}</span>`).join('')}</div>` : ''}
      ${this.review?.sharpnessByPly?.[this.ply - 1]?.score >= 45 ? `<div class="sharp-inline"><span class="sharp-pill">⚡ ${esc(this.review.sharpnessByPly[this.ply - 1].label)}</span></div>` : ''}
      <p class="coach-summary">${esc(a.summary)}</p>
      ${this.review?.threatByPly?.[this.ply] ? `<p class="note-threat"><b>Threat alert:</b> Opponent's follow-up threat was <b>${esc(this.review.threatByPly[this.ply])}</b>.</p>` : ''}
      ${a.problems?.length ? `<ul class="coach-list bad-list">${a.problems.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${a.bestBullets?.length ? `<ul class="coach-list good-list">${a.bestBullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${a.mode === 'compare' && a.bestSan ? `<button type="button" class="mini-btn primary" id="aPlayBestFromNote">Play ${esc(a.bestSan)} on Main Board</button>` : ''}
    `;
  }

  loadWhatIf(baseFen, pv, title = 'Best continuation', autoPlay = false, initialStep = 0) {
    this.stopWiAuto();
    this.wi.baseFen = baseFen;
    this.wi.pv = pv || [];
    this.wi.title = title;
    this.wi.step = Math.min(initialStep, this.wi.pv.length);
    $('#wiLabel').textContent = title;
    $('#wiBadge').hidden = !this.wi.pv.length;
    this.whatIfBoard.set({ orientation: this.board.orientation });
    this.renderWiStep(false);
    this.renderWiMoves();
    if (autoPlay && this.wi.pv.length > 0) this.startWiAuto();
  }

  stepWi(s) {
    const clamped = Math.max(0, Math.min(this.wi.pv.length, s));
    if (clamped === this.wi.step) return;
    const forward = clamped > this.wi.step;
    this.wi.step = clamped;
    this.renderWiStep(forward);
    this.renderWiMoves();
  }

  renderWiStep(animate = false) {
    const c = new Chess(this.wi.baseFen);
    let last = null;
    for (let i = 0; i < this.wi.step; i++) {
      const u = this.wi.pv[i];
      if (!u) break;
      try { last = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; }
    }
    const nextUci = this.wi.pv[this.wi.step];
    const arrows = nextUci ? [{
      from: nextUci.slice(0, 2), to: nextUci.slice(2, 4),
      color: this.wi.step === 0 ? 'rgba(38, 194, 163, 0.92)' : 'rgba(120, 184, 71, 0.85)',
      width: 18,
    }] : [];
    this.whatIfBoard.set({
      chess: c,
      movable: null,
      lastMove: last ? { from: last.from, to: last.to } : null,
      arrows,
      animate,
    });
    $('#wiPrev').disabled = this.wi.step <= 0;
    $('#wiNext').disabled = this.wi.step >= this.wi.pv.length;
    $('#wiApply').disabled = !this.wi.pv.length;
    $('#wiStepLbl').textContent = `${this.wi.step}/${this.wi.pv.length}`;
  }

  renderWiMoves() {
    const el = $('#wiMoves');
    if (!this.wi.pv.length) { el.innerHTML = ''; return; }
    const sanList = pvToSan(this.wi.baseFen, this.wi.pv, 8);
    let n = Number(this.wi.baseFen.split(' ')[5]) || 1;
    el.innerHTML = sanList.map((m, i) => {
      const pre = m.color === 'w' ? `${n}. ` : (i === 0 ? `${n}… ` : '');
      if (m.color === 'b') n++;
      return `<button type="button" class="wi-pill ${this.wi.step === i + 1 ? 'active' : ''}" data-wistep="${i + 1}">${pre}${esc(m.san)}</button>`;
    }).join('');
  }

  startWiAuto() {
    this.stopWiAuto();
    if (!this.wi.pv.length) return;
    if (this.wi.step >= this.wi.pv.length) this.stepWi(0);
    $('#wiPlay').textContent = '⏸ Pause';
    this.wi.timer = setInterval(() => {
      if (this.wi.step >= this.wi.pv.length) { this.stopWiAuto(); return; }
      this.stepWi(this.wi.step + 1);
    }, 950);
  }

  stopWiAuto() {
    if (this.wi.timer) { clearInterval(this.wi.timer); this.wi.timer = null; }
    const btn = $('#wiPlay');
    if (btn) btn.textContent = '▶ Play';
  }

  applyWhatIfToMain() {
    if (!this.wi.pv.length) return;
    this.stopWiAuto();
    this.exitRetry();
    // If the What-If line starts from the previous ply (e.g. a mistake comparison), step back first
    if (this.ply > 0 && this.fen(this.ply - 1) === this.wi.baseFen) {
      this.ply = this.ply - 1;
    } else if (this.fen() !== this.wi.baseFen) {
      toast('Navigate to that position to apply the line');
      return;
    }
    const steps = Math.max(1, this.wi.step || 1);
    this.playPvSteps(this.wi.pv, steps);
    toast('Applied alternative line to main board');
  }

  renderMoves() {
    const el = $('#aMoves');
    if (!this.moves.length) {
      el.innerHTML = '<div class="empty-moves">Play moves on the board, click an engine line, or load a classic game from <b>Import</b>.</div>';
      return;
    }
    const startNum = Number(this.startFen.split(' ')[5]);
    const blackFirst = this.startFen.split(' ')[1] === 'b';
    let html = '';
    let n = startNum;
    if (blackFirst) html += `<span class="num">${n}.</span><span class="mv ghost">…</span>`;
    this.moves.forEach((m, i) => {
      const ply = i + 1;
      const white = (i + (blackFirst ? 1 : 0)) % 2 === 0;
      if (white) html += `<span class="num">${n}.</span>`;
      const k = this.review && this.review.cls[ply];
      const ev = this.review && this.review.evals[ply] != null ? cpText(this.review.evals[ply]) : '';
      const tag = k && ['brilliant', 'great', 'best', 'book', 'inaccuracy', 'mistake', 'blunder'].includes(k)
        ? `<span class="tag c-${k}">${CLASSES[k].sym}</span>` : '';
      html += `<button type="button" class="mv ${ply === this.ply ? 'cur' : ''} ${k ? `t-${k}` : ''}" data-ply="${ply}">
        <span class="mv-san">${esc(m.san)}</span>
        <span class="mv-meta">${tag}${ev ? `<span class="mv-ev">${ev}</span>` : ''}</span>
      </button>`;
      if (!white) n++;
    });
    el.innerHTML = html;
    const cur = el.querySelector('.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  // ---------------------------------------------------------------- Game Review
  clearReview() {
    this.review = null;
    $('#aReviewDot').hidden = true;
    const plan = this.auth?.getActivePlan();
    const stages = plan?.review?.stages || 1;
    $('#aReviewSummary').innerHTML = `<div class="empty-review">
      <div class="empty-icon">★</div>
      <h4>${plan ? `${esc(plan.name)} · ${stages}-Stage AI Review` : 'Deep Game Review'}</h4>
      <p>${plan?.id === 'promax'
        ? 'Runs all 6 Grandmaster AI stages: deep depth-19 re-checks, Multi-PV sharpness, counter-threat simulation, tactical motifs, and a custom AI Coach drill deck.'
        : 'Analyze every move to see Accuracy %, Estimated Rating, Mistakes, and live What-If demos. Upgrade for multi-pass re-checks, tactical motifs & Pro Max AI Coach.'}</p>
      <button type="button" class="primary" id="aReviewCta">Run Game Review</button>
    </div>`;
    const cta = $('#aReviewCta');
    if (cta) cta.onclick = () => this.runReview();
    $('#aGraph').hidden = true;
    $('#aKeyMoments').innerHTML = '';
    $('#aPhaseCard').hidden = true;
    const sc = $('#aStageCoachCard');
    if (sc) { sc.innerHTML = ''; sc.hidden = true; }
  }

  cancelReview() { this.reviewCancelled = true; }

  async runReview() {
    if (!this.moves.length) { toast('Load or play a game first'); return; }
    let plan = this.auth?.getActivePlan();
    let cfg = plan?.review || {
      stages: 1, baseDepth: 9, baseMultiPv: 1, recheckDepth: 0, recheckMultiPv: 1,
      recheckSwingPct: 999, maxRechecks: 0, threatCheck: false, divergenceCheck: false,
      tacticsScan: false, coachReport: false, retryPuzzles: false, phaseBreakdown: false, brilliantDetection: false,
    };

    if (this.auth) {
      try {
        const res = await this.auth.requestReviewStart(this.moves.length);
        if (res.config) cfg = res.config;
        plan = this.auth.getActivePlan();
      } catch (err) {
        toast(err.message, 3500);
        if (err.data?.limitReached) this.onOpenPlans();
        return;
      }
    }

    this.exitRetry();
    this.setInspectorTab('review');
    const eng = this.ensureEngine();
    this.reviewing = true;
    this.reviewCancelled = false;
    const btn = $('#aReview');
    btn.textContent = '✕ Cancel';

    const stageLabels = [
      `Stage 1 · Full-game baseline (depth ${cfg.baseDepth})`,
      `Stage 2 · Deep turning-point re-check (depth ${cfg.recheckDepth})`,
      `Stage 3 · Multi-PV sharpness & divergence`,
      `Stage 4 · Counter-threat simulation`,
      `Stage 5 · Tactical & strategic motif engine`,
      `Stage 6 · AI Coach report & drill deck`,
    ].slice(0, cfg.stages);

    const sum = $('#aReviewSummary');
    sum.innerHTML = `<div class="review-progress-box">
      <div class="rp-plan-row"><span class="plan-pill plan-${plan?.id || 'free'}">${esc(plan?.badge || 'FREE')}</span><span class="muted small">${cfg.stages}-Stage AI Pipeline</span></div>
      <div class="rp-title" id="rpStageTitle"><span class="spinner"></span> ${esc(stageLabels[0])}</div>
      <div class="progress"><div id="rpBar"></div></div>
      <div class="muted small" id="rpMeta">Starting engine…</div>
      <div class="stage-stepper">${stageLabels.map((lbl, idx) => `<div class="stage-step ${idx === 0 ? 'active' : ''}" data-sidx="${idx}"><span class="st-dot"></span><span>${esc(lbl.split(' · ')[1] || lbl)}</span></div>`).join('')}</div>
    </div>`;

    const setStage = (idx) => {
      const title = $('#rpStageTitle');
      if (title) title.innerHTML = `<span class="spinner"></span> ${esc(stageLabels[idx] || '')}`;
      document.querySelectorAll('.stage-step').forEach((el) => {
        const si = +el.dataset.sidx;
        el.classList.toggle('done', si < idx);
        el.classList.toggle('active', si === idx);
      });
    };
    const setProg = (pct, meta) => {
      const bar = $('#rpBar'); const m = $('#rpMeta');
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      if (m) m.textContent = meta;
    };

    const n = this.moves.length;
    const evals = [];
    const best = [];
    const bestPv = [];
    const secondBestCp = [];
    const linesByPly = [];
    const sharpnessByPly = {};
    const threatByPly = {};
    const threatFindings = [];
    const motifsByPly = {};
    let recheckCount = 0;
    const isStart = this.startFen === new Chess().fen();
    const allSans = this.moves.map((m) => m.san);

    try {
      // STAGE 1: Baseline full-game scan
      setStage(0);
      for (let i = 0; i <= n; i++) {
        if (this.reviewCancelled) throw new Error('cancelled');
        const fen = this.fen(i);
        const c = new Chess(fen);
        if (c.isCheckmate()) { evals[i] = c.turn() === 'w' ? -10000 : 10000; best[i] = null; bestPv[i] = []; }
        else if (c.isGameOver()) { evals[i] = 0; best[i] = null; bestPv[i] = []; }
        else {
          const r = await eng.analyze(fen, { depth: cfg.baseDepth, multipv: cfg.baseMultiPv });
          if (!r) throw new Error('cancelled');
          evals[i] = r.lines[0] ? whiteCp(r.lines[0], fen) : 0;
          best[i] = r.bestmove;
          bestPv[i] = r.lines[0]?.pv ? r.lines[0].pv.slice(0, 8) : (r.bestmove ? [r.bestmove] : []);
          secondBestCp[i] = r.lines[1] ? whiteCp(r.lines[1], fen) : null;
          linesByPly[i] = r.lines;
        }
        const pct = Math.round(((i + 1) / (n + 1)) * 100);
        setProg(pct, `Scanning move ${Math.min(n, i)} / ${n} (${pct}%)`);
      }

      // STAGE 2: Deep turning-point verification (Plus, Pro, Pro Max)
      if (cfg.stages >= 2 && cfg.recheckDepth > cfg.baseDepth) {
        setStage(1);
        const candidates = [];
        for (let i = 1; i <= n; i++) {
          const mover = this.fen(i - 1).split(' ')[1];
          const sign = mover === 'w' ? 1 : -1;
          const dropWp = Math.max(0, winPct(sign * evals[i - 1]) - winPct(sign * evals[i]));
          if (dropWp >= cfg.recheckSwingPct) candidates.push({ ply: i, dropWp });
        }
        candidates.sort((a, b) => b.dropWp - a.dropWp);
        const targets = candidates.slice(0, cfg.maxRechecks);
        const uniquePos = [...new Set(targets.flatMap((t) => [t.ply - 1, t.ply]))].filter((p) => p >= 0 && p <= n);
        recheckCount = targets.length;
        for (let k = 0; k < uniquePos.length; k++) {
          if (this.reviewCancelled) throw new Error('cancelled');
          const posIdx = uniquePos[k];
          const fen = this.fen(posIdx);
          const c = new Chess(fen);
          if (!c.isGameOver()) {
            const r = await eng.analyze(fen, { depth: cfg.recheckDepth, multipv: cfg.recheckMultiPv });
            if (!r) throw new Error('cancelled');
            if (r.lines[0]) evals[posIdx] = whiteCp(r.lines[0], fen);
            if (r.bestmove) best[posIdx] = r.bestmove;
            if (r.lines[0]?.pv) bestPv[posIdx] = r.lines[0].pv.slice(0, 8);
            secondBestCp[posIdx] = r.lines[1] ? whiteCp(r.lines[1], fen) : null;
            linesByPly[posIdx] = r.lines;
          }
          setProg(Math.round(((k + 1) / Math.max(1, uniquePos.length)) * 100), `Re-checking critical position ${k + 1} / ${uniquePos.length} at depth ${cfg.recheckDepth}`);
        }
      }

      // STAGE 3: Multi-PV Divergence, Sharpness & Forced-Move Index (Pro / Pro Max)
      if (cfg.stages >= 3) {
        setStage(2);
        for (let i = 0; i < n; i++) {
          if (linesByPly[i]?.length >= 2) sharpnessByPly[i] = computeSharpness(linesByPly[i], this.fen(i));
        }
        setProg(100, 'Computed Multi-PV sharpness & forced-move index');
      }

      // STAGE 4: Counter-threat simulation on critical blunders/mistakes (Pro / Pro Max)
      if (cfg.stages >= 4 && cfg.threatCheck) {
        setStage(3);
        const threatTargets = [];
        for (let i = 1; i <= n; i++) {
          const mover = this.fen(i - 1).split(' ')[1];
          const sign = mover === 'w' ? 1 : -1;
          const dropWp = Math.max(0, winPct(sign * evals[i - 1]) - winPct(sign * evals[i]));
          if (dropWp >= (plan?.id === 'promax' ? 12 : 18)) threatTargets.push({ ply: i, dropWp });
        }
        threatTargets.sort((a, b) => b.dropWp - a.dropWp);
        const capped = threatTargets.slice(0, plan?.id === 'promax' ? 8 : 4);
        for (let k = 0; k < capped.length; k++) {
          if (this.reviewCancelled) throw new Error('cancelled');
          const { ply } = capped[k];
          const afterFen = this.fen(ply);
          const c = new Chess(afterFen);
          if (!c.isGameOver()) {
            const tr = await eng.analyze(afterFen, { depth: 10, multipv: 1 });
            if (tr?.bestmove) {
              const san = uciToSan(afterFen, tr.bestmove);
              threatByPly[ply] = san;
              threatFindings.push({ ply, san });
            }
          }
          setProg(Math.round(((k + 1) / Math.max(1, capped.length)) * 100), `Simulating threat ${k + 1} / ${capped.length}`);
        }
      }
    } catch {
      this.reviewing = false;
      btn.textContent = `★ Review Game (${plan?.name || 'Free'})`;
      this.clearReview();
      this.analyzeCurrent();
      return;
    }

    const cls = [];
    const acc = { w: [], b: [] };
    const cpLosses = { w: [], b: [] };
    const counts = { w: {}, b: {} };
    const phaseAcc = { opening: { w: [], b: [] }, middlegame: { w: [], b: [] }, endgame: { w: [], b: [] } };
    const moments = [];
    const retryQueue = [];
    let firstOutOfBookPly = null;

    if (cfg.tacticsScan && cfg.stages >= 5) setStage(4);

    for (let i = 1; i <= n; i++) {
      const prevFen = this.fen(i - 1);
      const mover = prevFen.split(' ')[1];
      const sign = mover === 'w' ? 1 : -1;
      const beforeWp = winPct(sign * evals[i - 1]);
      const afterWp = winPct(sign * evals[i]);
      const dropWp = Math.max(0, beforeWp - afterWp);
      const dropCp = Math.max(0, Math.min(800, sign * (evals[i - 1] - evals[i])));

      const m = this.moves[i - 1];
      const uci = m.from + m.to + (m.promotion || '');
      const matBefore = getMaterial(new Chess(prevFen)).score * sign;
      const matAfter = getMaterial(new Chess(m.fen)).score * sign;
      const isSac = matAfter <= matBefore - 2 && !m.promotion;
      const inBook = isStart && isBookPly(allSans, i) && dropWp < 4;
      if (!inBook && firstOutOfBookPly == null && i > 1) firstOutOfBookPly = i;

      let k;
      if (inBook && cfg.brilliantDetection) k = 'book';
      else if (uci === best[i - 1]) {
        const gap = secondBestCp[i - 1] != null ? sign * (evals[i - 1] - secondBestCp[i - 1]) : 0;
        if (cfg.brilliantDetection && isSac && sign * evals[i] >= 120) k = 'brilliant';
        else if (cfg.brilliantDetection && gap >= 160 && sign * evals[i] >= -80) k = 'great';
        else k = 'best';
      } else if (dropWp < 2) k = 'excellent';
      else if (dropWp < 5) k = 'good';
      else if (dropWp < 10) k = 'inaccuracy';
      else if (dropWp < 20) k = 'mistake';
      else k = 'blunder';

      cls[i] = k;
      counts[mover][k] = (counts[mover][k] || 0) + 1;
      const moveAcc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * dropWp) - 3.1669));
      acc[mover].push(moveAcc);
      cpLosses[mover].push(dropCp);

      const phase = i <= 14 ? 'opening' : (i >= n - 14 || (n > 36 && this.pieceCount(m.fen) <= 12) ? 'endgame' : 'middlegame');
      phaseAcc[phase][mover].push(moveAcc);

      if (cfg.tacticsScan) {
        const motifs = detectMoveMotifs({
          prevFen, afterFen: m.fen, move: m, mover,
          evalBeforeWhite: evals[i - 1], evalAfterWhite: evals[i],
          bestUci: best[i - 1], dropWp, cls: k,
        });
        if (motifs.length) motifsByPly[i] = motifs;
      }

      if (k === 'blunder' || k === 'mistake' || k === 'brilliant') moments.push({ ply: i, san: m.san, mover, cls: k, swing: dropWp, ev: evals[i], motifs: motifsByPly[i] || [] });
      if ((k === 'blunder' || k === 'mistake') && best[i - 1]) retryQueue.push({ ply: i, san: m.san, mover, cls: k, bestUci: best[i - 1] });
    }

    // STAGE 6: Coach Report & Pro Max Drill Deck
    let coach = null;
    if (cfg.coachReport) {
      if (cfg.stages >= 6) setStage(5);
      const openingName = isStart ? detectOpening(allSans.slice(0, Math.min(12, n)))?.name : null;
      coach = buildCoachReport({
        planId: plan?.id || 'pro',
        moves: this.moves,
        cls,
        evals,
        acc,
        cpLosses,
        phaseAcc,
        motifsByPly,
        sharpnessByPly,
        openingName,
        firstOutOfBookPly,
        headers: this.headers,
        recheckCount,
        threatFindings,
      });
    }

    const avg = (a) => (Array.isArray(a) && a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    this.review = {
      evals, best, bestPv, cls, retryQueue, moments, motifsByPly, sharpnessByPly, threatByPly, coach,
      planId: plan?.id || 'free',
      summary: {
        wAcc: avg(acc.w), bAcc: avg(acc.b),
        wAcpl: avg(cpLosses.w), bAcpl: avg(cpLosses.b),
        counts, phaseAcc, recheckCount,
      },
    };
    this.reviewing = false;
    btn.textContent = '★ Review Game';
    $('#aReviewDot').hidden = false;

    this.renderSavedReviewUI();
    this.renderGraph();
    this.update({ reanalyze: true, animate: false });
    this.saveCurrentAnalysis({ manual: false, quiet: true });
  }

  renderSavedReviewUI() {
    if (!this.review) return;
    const { moments = [], retryQueue = [], motifsByPly = {}, coach = null, planId = 'free' } = this.review;
    const sumData = this.review.summary || {};
    const avg = (a) => (Array.isArray(a) && a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const wAcc = sumData.wAcc ?? null;
    const bAcc = sumData.bAcc ?? null;
    const wAcpl = sumData.wAcpl ?? null;
    const bAcpl = sumData.bAcpl ?? null;
    const counts = sumData.counts || { w: {}, b: {} };
    const phaseAcc = sumData.phaseAcc || { opening: { w: [], b: [] }, middlegame: { w: [], b: [] }, endgame: { w: [], b: [] } };
    const recheckCount = sumData.recheckCount || 0;
    const names = { w: this.headers.White || 'White', b: this.headers.Black || 'Black' };
    const sum = $('#aReviewSummary');

    const gauge = (pct, color, label, acpl) => {
      const v = pct == null ? 0 : pct;
      const r = 34; const circ = 2 * Math.PI * r;
      const off = circ * (1 - v / 100);
      const est = acplToRating(acpl);
      return `<div class="gauge-card">
        <svg viewBox="0 0 88 88" class="gauge-svg">
          <circle cx="44" cy="44" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="8"/>
          <circle cx="44" cy="44" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"
            stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 44 44)"/>
          <text x="44" y="49" text-anchor="middle" class="gauge-num">${pct == null ? '—' : v.toFixed(1)}</text>
        </svg>
        <div class="gauge-name">${esc(label)}</div>
        <div class="gauge-sub">${est ? `Est. ~${est}` : ''}${acpl != null ? ` · ${Math.round(acpl)} ACPL` : ''}</div>
      </div>`;
    };

    const tallyKeys = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];
    sum.innerHTML = `
      <div class="gauges-row">
        ${gauge(wAcc, '#f0f0f0', names.w, wAcpl)}
        ${gauge(bAcc, '#78b847', names.b, bAcpl)}
      </div>
      ${retryQueue.length
        ? `<button type="button" class="primary full-w" id="aStartRetry">🎯 Retry ${retryQueue.length} mistake${retryQueue.length === 1 ? '' : 's'}</button>`
        : '<div class="clean-game-badge">Clean game — zero mistakes!</div>'}
      <div class="tally-grid">
        <div class="tg-hdr"></div><div class="tg-hdr">White</div><div class="tg-hdr">Black</div>
        ${tallyKeys.map((k) => {
          const wv = counts.w?.[k] || 0; const bv = counts.b?.[k] || 0;
          if (!wv && !bv && !['best', 'inaccuracy', 'mistake', 'blunder'].includes(k)) return '';
          return `<div class="tg-lbl"><span class="tag c-${k}">${CLASSES[k].sym}</span> ${CLASSES[k].label}</div>
            <div class="tg-val t-${k}">${wv}</div><div class="tg-val t-${k}">${bv}</div>`;
        }).join('')}
      </div>`;
    const startRetry = $('#aStartRetry');
    if (startRetry) startRetry.onclick = () => this.startRetry();

    const phEl = $('#aPhaseCard');
    const hasPhase = ['opening', 'middlegame', 'endgame'].some((ph) => avg(phaseAcc[ph]?.w) != null || avg(phaseAcc[ph]?.b) != null);
    if (hasPhase) {
      phEl.hidden = false;
      phEl.innerHTML = `<h4>Phase Accuracy</h4>` + ['opening', 'middlegame', 'endgame'].map((ph) => {
        const pw = avg(phaseAcc[ph]?.w); const pb = avg(phaseAcc[ph]?.b);
        if (pw == null && pb == null) return '';
        return `<div class="phase-row">
          <span class="phase-name">${ph[0].toUpperCase() + ph.slice(1)}</span>
          <div class="phase-bars">
            <div class="pb"><div class="pb-fill w" style="width:${pw ?? 0}%"></div></div>
            <div class="pb"><div class="pb-fill b" style="width:${pb ?? 0}%"></div></div>
          </div>
          <span class="phase-vals">${pw != null ? `${Math.round(pw)}%` : '—'} / ${pb != null ? `${Math.round(pb)}%` : '—'}</span>
        </div>`;
      }).join('');
    } else phEl.hidden = true;

    const scEl = $('#aStageCoachCard');
    if (scEl && coach) {
      scEl.hidden = false;
      scEl.innerHTML = `
        <div class="coach-head">
          <h4>${coach.isMax ? '⚡ Pro Max AI Coach Report' : 'AI Coach Summary'}</h4>
          <span class="plan-pill plan-${coach.isMax ? 'promax' : 'pro'}">${coach.isMax ? 'GRANDMASTER AI' : 'PRO AI'}</span>
        </div>
        <div class="coach-metrics">
          <div class="cm-box"><span class="cm-val mono">${coach.consistency.w}% / ${coach.consistency.b}%</span><span class="cm-lbl">Consistency (W/B)</span></div>
          <div class="cm-box"><span class="cm-val mono">${coach.sharpness.avg}</span><span class="cm-lbl">Sharpness Index</span></div>
          <div class="cm-box"><span class="cm-val mono">${coach.sharpness.forcedCount}</span><span class="cm-lbl">Forced Moves</span></div>
          <div class="cm-box"><span class="cm-val mono">${coach.threatCount}</span><span class="cm-lbl">Threats Mapped</span></div>
        </div>
        ${coach.strengths?.length ? `<div class="stage-coach-list"><h5>Strengths</h5><ul>${coach.strengths.map((s) => `<li>${s}</li>`).join('')}</ul></div>` : ''}
        ${coach.leaks?.length ? `<div class="stage-coach-list coach-leaks"><h5>Diagnostic Leaks</h5><ul>${coach.leaks.map((s) => `<li>${s}</li>`).join('')}</ul></div>` : ''}
        <div class="coach-rec"><b>Coach Action:</b> ${esc(coach.recommendation)}</div>`;
    } else if (scEl) { scEl.hidden = true; scEl.innerHTML = ''; }

    const kmEl = $('#aKeyMoments');
    if (moments.length) {
      kmEl.innerHTML = `<h4>Key Moments (Click to see What-If)</h4><div class="moments-list">` + moments.slice(0, 12).map((mo) => `
        <button type="button" class="moment-item" data-ply="${mo.ply}">
          <span class="tag c-${mo.cls}">${CLASSES[mo.cls].sym}</span>
          <span><b>${Math.ceil(mo.ply / 2)}${mo.mover === 'w' ? '.' : '…'} ${esc(mo.san)}</b> <span class="muted">${CLASSES[mo.cls].label}${mo.motifs?.length ? ` · ${esc(mo.motifs[0].label)}` : ''}</span></span>
          <span class="mono muted">${cpText(mo.ev)}</span>
        </button>`).join('') + `</div>`;
      kmEl.onclick = (e) => {
        const b = e.target.closest('[data-ply]');
        if (b) { this.exitRetry(); this.goto(+b.dataset.ply); }
      };
    } else kmEl.innerHTML = '';
    void planId; void motifsByPly; void recheckCount;
  }

  // ---------------------------------------------------------------- Per-User Saved Analyses
  async setUser(user) {
    this.user = user || null;
    this.savedItems = [];
    this.savedId = null;
    if (this.user) await this.loadSavedList();
    this.renderSavedList();
  }

  resetForUser() {
    clearTimeout(this.autoSaveTimer);
    if (this.reviewing) this.cancelReview();
    this.reviewing = false;
    const revBtn = $('#aReview');
    if (revBtn) revBtn.textContent = '★ Review Game';
    const scEl = $('#aStageCoachCard');
    if (scEl) { scEl.hidden = true; scEl.innerHTML = ''; }
    this.user = null;
    this.savedId = null;
    this.savedItems = [];
    this.loadGame(new Chess().fen(), [], {});
    this.renderSavedList();
  }

  async loadSavedList() {
    if (!this.user) return;
    try {
      const res = await fetch('/api/analyses');
      if (res.ok) {
        const data = await res.json();
        this.savedItems = data.items || [];
        this.renderSavedList();
      }
    } catch { /* ignore */ }
  }

  scheduleAutoSave() {
    if (!this.user || this.moves.length === 0) return;
    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.saveCurrentAnalysis({ manual: false, quiet: true });
    }, 1800);
  }

  async saveCurrentAnalysis({ manual = false, quiet = false } = {}) {
    if (!this.user) {
      if (manual) toast('Log in to save analysis games');
      return;
    }
    if (!this.moves.length && this.startFen === new Chess().fen()) {
      if (manual) toast('Make a move or load a game before saving');
      return;
    }
    const isStart = this.startFen === new Chess().fen();
    const op = isStart ? detectOpening(this.moves.map((m) => m.san)) : null;
    const white = this.headers.White || 'White';
    const black = this.headers.Black || 'Black';
    const title = this.headers.Event && this.headers.Event !== '?' && this.headers.Event !== 'AnalyzeChessPro game' && this.headers.Event !== 'Chess Lab game'
      ? `${white} vs ${black} (${this.headers.Event})`
      : op ? `${white} vs ${black} · ${op.name}` : `${white} vs ${black}`;

    const payload = {
      id: this.savedId,
      title,
      white,
      black,
      result: this.headers.Result || '*',
      pgn: this.pgn(),
      startFen: this.startFen,
      opening: op ? { eco: op.eco, name: op.name } : null,
      headers: this.headers,
      movesCount: this.moves.length,
      whiteAcc: this.review?.summary?.wAcc ?? null,
      blackAcc: this.review?.summary?.bAcc ?? null,
      review: this.review || null,
    };

    try {
      const res = await fetch('/api/analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Save failed');
      const { item, user: updatedUser, reward } = await res.json();
      this.savedId = item.id;
      const idx = this.savedItems.findIndex((x) => x.id === item.id);
      if (idx >= 0) this.savedItems[idx] = item;
      else this.savedItems.unshift(item);
      this.savedItems.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      this.renderSavedList();
      if (updatedUser) this.onProgress(updatedUser, reward);
      if (!quiet) toast('Saved to your past analyses');
    } catch {
      if (manual) toast('Could not save analysis');
    }
  }

  openSavedAnalysis(id) {
    const item = this.savedItems.find((x) => x.id === id);
    if (!item) return;
    try {
      const c = new Chess();
      if (item.pgn && item.pgn.trim()) {
        c.loadPgn(item.pgn);
        const start = item.startFen || c.getHeaders?.().FEN || new Chess().fen();
        this.loadGame(start, c.history(), item.headers || {}, { savedId: item.id, keepTab: true });
      } else {
        this.loadGame(item.startFen || new Chess().fen(), [], item.headers || {}, { savedId: item.id, keepTab: true });
      }
      if (item.review) {
        this.review = item.review;
        $('#aReviewDot').hidden = false;
        this.renderSavedReviewUI();
        this.renderGraph();
        this.setInspectorTab('review');
        this.update({ reanalyze: true, animate: false });
      } else {
        this.setInspectorTab('moves');
      }
      toast(`Opened: ${item.title}`);
    } catch (e) {
      toast(`Could not load saved game: ${e.message}`);
    }
  }

  async deleteSavedAnalysis(id) {
    try {
      const res = await fetch(`/api/analyses/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      this.savedItems = this.savedItems.filter((x) => x.id !== id);
      if (this.savedId === id) this.savedId = null;
      this.renderSavedList();
      toast('Deleted from past analyses');
    } catch {
      toast('Could not delete analysis');
    }
  }

  renderSavedList() {
    const listEl = $('#aSavedList');
    const countEl = $('#aSavedCount');
    const acctSaved = $('#acctSavedCount');
    if (countEl) {
      countEl.textContent = String(this.savedItems.length);
      countEl.hidden = this.savedItems.length === 0;
    }
    if (acctSaved) acctSaved.textContent = String(this.savedItems.length);
    if (!listEl) return;

    const q = ($('#aSavedSearch')?.value || '').trim().toLowerCase();
    const filtered = q
      ? this.savedItems.filter((x) => `${x.title} ${x.white} ${x.black} ${x.opening?.name || ''} ${x.opening?.eco || ''}`.toLowerCase().includes(q))
      : this.savedItems;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-saved">
        <p class="muted">${this.savedItems.length ? 'No matching saved games.' : 'Your analyzed matches automatically save here so you can reopen or delete them anytime.'}</p>
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map((x) => {
      const dt = x.updatedAt ? new Date(x.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
      const active = x.id === this.savedId ? 'is-active' : '';
      const accTxt = x.whiteAcc != null && x.blackAcc != null
        ? `<span class="sa-acc">W <b>${x.whiteAcc}%</b> · B <b>${x.blackAcc}%</b></span>`
        : `<span class="sa-draft">${x.movesCount} plies</span>`;
      return `<div class="saved-card ${active}" data-open-saved="${esc(x.id)}" role="button" tabindex="0">
        <div class="sa-top">
          <span class="sa-title">${esc(x.title)}</span>
          <button type="button" class="sa-del" data-del-saved="${esc(x.id)}" title="Delete this analysis" aria-label="Delete">✕</button>
        </div>
        <div class="sa-meta">
          ${x.opening?.eco ? `<span class="eco-code">${esc(x.opening.eco)}</span>` : ''}
          ${accTxt}
          <span class="muted">${esc(dt)}</span>
        </div>
      </div>`;
    }).join('');
  }

  pieceCount(fen) { return (fen.split(' ')[0].match(/[pnbrqPNBRQ]/g) || []).length; }

  renderGraph() {
    const g = $('#aGraph'); g.hidden = false;
    const ev = this.review.evals; const n = Math.max(1, ev.length - 1);
    const pts = ev.map((e, i) => `${(i / n) * 1000},${100 - winPct(e)}`).join(' ');
    const marks = this.review.cls.map((k, i) => {
      if (!['blunder', 'mistake', 'brilliant'].includes(k)) return '';
      return `<circle cx="${(i / n) * 1000}" cy="${100 - winPct(ev[i])}" r="4.5" fill="${CLASSES[k].color}" stroke="#111" stroke-width="1"/>`;
    }).join('');
    g.innerHTML = `
      <div class="graph-label">Evaluation Advantage</div>
      <div class="graph-box" id="aGraphBox">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
          <polygon points="0,100 ${pts} 1000,100" fill="rgba(240,242,245,0.92)"/>
          <line x1="0" y1="50" x2="1000" y2="50" stroke="rgba(120,130,145,0.55)" stroke-width="1" stroke-dasharray="4 4"/>
          <line id="gHover" x1="-10" y1="0" x2="-10" y2="100" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
          <line id="gCur" x1="0" y1="0" x2="0" y2="100" stroke="#78b847" stroke-width="3"/>
          ${marks}
        </svg>
        <div class="graph-tip" id="gTip" hidden></div>
      </div>`;
    const box = $('#aGraphBox'); const tip = $('#gTip'); const hLine = $('#gHover');
    box.onpointermove = (e) => {
      const r = box.getBoundingClientRect();
      const idx = Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n)));
      hLine.setAttribute('x1', (idx / n) * 1000); hLine.setAttribute('x2', (idx / n) * 1000);
      const label = idx === 0 ? 'Start' : `${Math.ceil(idx / 2)}${idx % 2 ? '.' : '…'} ${this.moves[idx - 1].san}`;
      tip.textContent = `${label}  ${cpText(ev[idx])}`;
      tip.style.left = `${Math.min(82, Math.max(18, ((idx / n) * 100)))}%`;
      tip.hidden = false;
    };
    box.onpointerleave = () => { tip.hidden = true; hLine.setAttribute('x1', -10); hLine.setAttribute('x2', -10); };
    box.onclick = (e) => {
      const r = box.getBoundingClientRect();
      this.exitRetry();
      this.goto(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))));
    };
    this.updateGraphCursor();
  }

  updateGraphCursor() {
    const l = document.getElementById('gCur');
    if (l && this.review) {
      const x = (this.ply / Math.max(1, this.review.evals.length - 1)) * 1000;
      l.setAttribute('x1', x); l.setAttribute('x2', x);
    }
  }

  // ---------------------------------------------------------------- Retry Mistakes
  startRetry() {
    if (!this.review?.retryQueue?.length) return;
    this.retry = { queue: this.review.retryQueue, idx: 0, solved: false };
    this.loadRetryItem();
  }

  loadRetryItem() {
    const item = this.retry.queue[this.retry.idx];
    this.retry.solved = false;
    this.ply = item.ply - 1;
    this.board.set({ orientation: item.mover });
    this.whatIfBoard.set({ orientation: item.mover });
    this.update({ reanalyze: false, animate: true });
    if (this.engine) this.engine.stop();
    const who = item.mover === 'w' ? 'White' : 'Black';
    this.updateRetryBanner('prompt', `<b>Mistake ${this.retry.idx + 1} / ${this.retry.queue.length}:</b> ${who} played <b>${esc(item.san)}</b> (${CLASSES[item.cls].label}). Find a better move on the main board!`);
    this.loadWhatIf(this.fen(), [], 'Solve the mistake to reveal the What-If line', false, 0);
  }

  updateRetryBanner(state, text) {
    const body = $('#aCoachBody');
    const card = $('#aCoachCard');
    card.dataset.tone = state === 'correct' ? 'good' : state === 'wrong' ? 'bad' : 'warn';
    const hasNext = this.retry && this.retry.idx < this.retry.queue.length - 1;
    body.innerHTML = `
      <div class="coach-kicker tone-${card.dataset.tone}">PUZZLE MODE</div>
      <p class="coach-summary">${text}</p>
      <div class="btn-row">
        ${!this.retry.solved ? `<button type="button" class="mini-btn" id="aRetryHint">Hint</button>
          <button type="button" class="mini-btn" id="aRetryReveal">Show best</button>` : ''}
        ${hasNext ? `<button type="button" class="mini-btn primary" id="aRetryNext">Next mistake →</button>` : `<button type="button" class="mini-btn primary" id="aRetryExit">Done</button>`}
        <button type="button" class="mini-btn" id="aRetryExit">Exit</button>
      </div>`;
  }

  showRetryHint() {
    const item = this.retry?.queue[this.retry.idx];
    if (!item) return;
    const from = item.bestUci.slice(0, 2);
    const p = new Chess(this.fen()).get(from);
    const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
    this.board.userMarks.set(from, 'y');
    this.board.renderMarksOnly();
    this.updateRetryBanner('hint', `Hint: move your <b>${names[p?.type] || 'piece'}</b> from <b>${from}</b>.`);
  }

  revealRetryBest() {
    const item = this.retry?.queue[this.retry.idx];
    if (!item) return;
    this.retry.solved = true;
    const pv = this.review?.bestPv?.[item.ply - 1] || [item.bestUci];
    const bestSan = uciToSan(this.fen(), item.bestUci);
    this.board.set({
      arrows: [{ from: item.bestUci.slice(0, 2), to: item.bestUci.slice(2, 4), color: 'rgba(38, 194, 163, 0.92)', width: 19 }],
    });
    this.loadWhatIf(this.fen(), pv, `What if you played ${bestSan}`, true, 0);
    this.updateRetryBanner('correct', `Best move was <b>${esc(bestSan)}</b>. Watch the What-If board!`);
  }

  nextRetry() {
    if (!this.retry) return;
    if (this.retry.idx < this.retry.queue.length - 1) { this.retry.idx++; this.loadRetryItem(); }
    else this.exitRetry();
  }

  exitRetry() {
    if (!this.retry) return;
    this.retry = null;
    this.analyzeCurrent();
  }

  // ---------------------------------------------------------------- Position Setup Editor
  initEditorDialog() {
    const dlg = $('#editorDialog');
    if (!dlg) return;
    this.editorTool = 'wp';
    this.editorChess = new Chess();
    this.editorBoard = new Board($('#edBoard'), {
      onSquareClick: (sq) => {
        if (this.editorTool === 'erase') this.editorChess.remove(sq);
        else this.editorChess.put({ color: this.editorTool[0], type: this.editorTool[1] }, sq);
        this.editorBoard.set({ chess: this.editorChess, movable: null });
        this.syncEditorFen();
      },
    });
    const palette = $('#edPalette');
    const items = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
    palette.innerHTML = items.map((k) => `<button type="button" class="ed-tool ${k === 'wp' ? 'active' : ''}" data-tool="${k}"><img src="${pieceUrl(k[0], k[1])}" alt="${k}" draggable="false"></button>`).join('')
      + `<button type="button" class="ed-tool" data-tool="erase" title="Erase square">✕</button>`;
    palette.addEventListener('click', (e) => {
      const b = e.target.closest('.ed-tool');
      if (!b) return;
      this.editorTool = b.dataset.tool;
      palette.querySelectorAll('.ed-tool').forEach((x) => x.classList.toggle('active', x === b));
    });
    $('#edStart').onclick = () => { this.editorChess = new Chess(); this.editorBoard.set({ chess: this.editorChess }); this.syncEditorFen(); };
    $('#edClear').onclick = () => { this.editorChess.clear(); this.editorBoard.set({ chess: this.editorChess }); this.syncEditorFen(); };
    $('#edTurn').onchange = () => this.syncEditorFen();
    $('#edApply').onclick = () => {
      const fen = this.syncEditorFen();
      try {
        new Chess(fen);
        this.loadGame(fen, [], {});
        dlg.close();
        toast('Custom position loaded');
      } catch (err) {
        $('#edMsg').textContent = `Invalid position: ${err.message} (make sure both kings are on the board).`;
      }
    };
  }

  syncEditorFen() {
    const parts = this.editorChess.fen().split(' ');
    parts[1] = $('#edTurn').value;
    parts[2] = '-';
    parts[3] = '-';
    const fen = parts.join(' ');
    $('#edFen').value = fen;
    $('#edMsg').textContent = '';
    return fen;
  }

  openEditor() {
    const dlg = $('#editorDialog');
    try { this.editorChess = new Chess(this.fen()); } catch { this.editorChess = new Chess(); }
    $('#edTurn').value = this.editorChess.turn();
    this.editorBoard.set({ chess: this.editorChess, movable: null, orientation: this.board.orientation });
    this.syncEditorFen();
    dlg.showModal();
  }
}
