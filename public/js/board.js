// High-craft interactive chessboard: crisp SVG pieces, smooth slide animations,
// right-click arrows/highlights, drag-and-drop + click-to-move, badges, and editor mode.
import { store } from './util.js';

const FILES = 'abcdefgh';
const PIECE_VALS = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const START_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };

let currentPieceSet = store.get('pieceSet', 'cburnett');
export function getPieceSet() { return currentPieceSet; }
export function setPieceSet(set) {
  currentPieceSet = set === 'merida' ? 'merida' : 'cburnett';
  store.set('pieceSet', currentPieceSet);
}

export function pieceUrl(color, type, set = currentPieceSet) {
  return `/pieces/${set}/${color}${type.toUpperCase()}.svg`;
}

/** Return captured pieces and material balance for a chess.js instance. */
export function getMaterial(chess) {
  const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  let score = 0; // positive = white ahead
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.type === 'k') continue;
      counts[p.color][p.type]++;
      score += (p.color === 'w' ? 1 : -1) * PIECE_VALS[p.type];
    }
  }
  const captured = { w: [], b: [] }; // w = black pieces captured by White
  for (const t of ['q', 'r', 'b', 'n', 'p']) {
    const missingB = Math.max(0, START_COUNTS[t] - counts.b[t]);
    const missingW = Math.max(0, START_COUNTS[t] - counts.w[t]);
    for (let i = 0; i < missingB; i++) captured.w.push({ color: 'b', type: t });
    for (let i = 0; i < missingW; i++) captured.b.push({ color: 'w', type: t });
  }
  return { captured, score };
}

export function renderCapturedHtml(pieces, advantage) {
  const imgs = pieces.map((p) => `<img class="cap-piece" src="${pieceUrl(p.color, p.type)}" alt="${p.type}" draggable="false">`).join('');
  return `${imgs}${advantage > 0 ? `<span class="mat-adv">+${advantage}</span>` : ''}`;
}

export function preloadPieces(set = currentPieceSet) {
  for (const c of ['w', 'b']) {
    for (const t of ['k', 'q', 'r', 'b', 'n', 'p']) {
      const img = new Image();
      img.src = pieceUrl(c, t, set);
    }
  }
}

export class Board {
  constructor(el, { onMove, onSquareClick } = {}) {
    this.el = el;
    this.onMove = onMove || (() => {});
    this.onSquareClick = onSquareClick || null;
    this.orientation = 'w';
    this.chess = null;
    this.movable = null; // 'w' | 'b' | 'both' | null
    this.lastMove = null;
    this.arrows = [];       // engine/threat arrows
    this.userArrows = [];   // right-click user arrows
    this.userMarks = new Map(); // sq -> color class
    this.badge = null;
    this.selected = null;
    this.drag = null;
    this.rDrag = null;
    this.pieceSet = currentPieceSet;
    this.build();
    el.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  build() {
    this.el.innerHTML = '';
    this.squares = {};
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const file = this.orientation === 'w' ? f : 7 - f;
        const rank = this.orientation === 'w' ? 7 - r : r;
        const name = FILES[file] + (rank + 1);
        const d = document.createElement('div');
        d.className = `sq ${(file + rank) % 2 ? 'l' : 'd'}`;
        d.dataset.sq = name;
        if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="coord r">${rank + 1}</span>`);
        if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="coord f">${FILES[file]}</span>`);
        this.el.appendChild(d);
        this.squares[name] = d;
      }
    }
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'arrows');
    this.svg.setAttribute('viewBox', '0 0 800 800');
    this.el.appendChild(this.svg);
  }

  set(opts = {}) {
    if (opts.orientation && opts.orientation !== this.orientation) {
      this.orientation = opts.orientation;
      this.build();
    }
    if (opts.pieceSet && opts.pieceSet !== this.pieceSet) {
      this.pieceSet = opts.pieceSet;
    }
    const prevMove = this.lastMove;
    const prevFen = this.chess ? this.chess.fen() : null;
    const shouldAnimate = opts.animate && opts.lastMove && opts.chess && prevFen && opts.chess.fen() !== prevFen
      && (!prevMove || prevMove.from !== opts.lastMove.from || prevMove.to !== opts.lastMove.to);

    if ('chess' in opts && opts.chess && opts.chess.fen() !== prevFen && !opts.keepMarks) {
      this.userArrows = [];
      this.userMarks.clear();
    }

    for (const k of ['chess', 'movable', 'lastMove', 'arrows', 'badge']) {
      if (k in opts) this[k] = opts[k];
    }
    if ('chess' in opts || 'movable' in opts) this.selected = null;

    let animInfo = null;
    if (shouldAnimate && !this._skipNextAnim && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const p = opts.chess.get(opts.lastMove.to);
      if (p) animInfo = { from: opts.lastMove.from, to: opts.lastMove.to, piece: p };
    }
    this._skipNextAnim = false;

    this.render(animInfo);
  }

  refreshPieceSet() {
    this.pieceSet = currentPieceSet;
    this.render();
  }

  clearAnnotations() {
    if (this.userArrows.length || this.userMarks.size) {
      this.userArrows = [];
      this.userMarks.clear();
      this.drawArrows();
      this.renderMarksOnly();
    }
  }

  flip() { this.set({ orientation: this.orientation === 'w' ? 'b' : 'w', keepMarks: true }); }

  render(animInfo = null) {
    if (!this.chess) return;
    const board = this.chess.board();
    const inCheck = this.chess.inCheck();
    const turn = this.chess.turn();
    const targets = this.selected ? this.legalFrom(this.selected) : [];
    this.el.classList.toggle('interactive', !!this.movable || !!this.onSquareClick);

    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const name = FILES[f] + (8 - r);
        const sq = this.squares[name];
        const p = board[r][f];
        sq.classList.toggle('last', !!this.lastMove && (this.lastMove.from === name || this.lastMove.to === name));
        sq.classList.toggle('sel', this.selected === name);
        sq.classList.toggle('check', inCheck && p && p.type === 'k' && p.color === turn);
        const markColor = this.userMarks.get(name);
        sq.classList.toggle('mark-g', markColor === 'g');
        sq.classList.toggle('mark-r', markColor === 'r');
        sq.classList.toggle('mark-b', markColor === 'b');
        sq.classList.toggle('mark-y', markColor === 'y');

        const t = targets.find((m) => m.to === name);
        sq.classList.toggle('dot', !!t && !p);
        sq.classList.toggle('cap', !!t && !!p);

        let pe = sq.querySelector('.piece');
        if (p) {
          const src = pieceUrl(p.color, p.type, this.pieceSet);
          if (!pe) {
            pe = document.createElement('img');
            pe.className = 'piece';
            pe.draggable = false;
            pe.alt = `${p.color === 'w' ? 'White' : 'Black'} ${p.type}`;
            sq.appendChild(pe);
          }
          if (pe.getAttribute('src') !== src) pe.setAttribute('src', src);
        } else if (pe) {
          pe.remove();
        }

        const old = sq.querySelector('.badge');
        if (old) old.remove();
        if (this.badge && this.badge.square === name) {
          sq.insertAdjacentHTML('beforeend', `<div class="badge ${this.badge.cls}" title="${this.badge.title || ''}">${this.badge.text}</div>`);
        }
      }
    }

    if (animInfo) this.animatePiece(animInfo);
    this.drawArrows();
  }

  slideEl(fromSq, toSq, duration = 195) {
    const rFrom = this.squares[fromSq]?.getBoundingClientRect();
    const rTo = this.squares[toSq]?.getBoundingClientRect();
    const destEl = this.squares[toSq]?.querySelector('.piece');
    if (!rFrom || !rTo || !destEl || !rTo.width) return;
    const dx = rFrom.left - rTo.left;
    const dy = rFrom.top - rTo.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    destEl.getAnimations().forEach((a) => a.cancel());
    destEl.style.zIndex = '8';
    destEl.style.willChange = 'transform';
    const anim = destEl.animate(
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.04)` },
        { transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    const cleanup = () => { destEl.style.zIndex = ''; destEl.style.willChange = ''; };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
  }

  animatePiece({ from, to, piece }) {
    this.slideEl(from, to, 195);
    // Also slide the rook smoothly during castling!
    if (piece?.type === 'k') {
      const castles = {
        'e1g1': ['h1', 'f1'], 'e1c1': ['a1', 'd1'],
        'e8g8': ['h8', 'f8'], 'e8c8': ['a8', 'd8'],
      };
      const rook = castles[from + to];
      if (rook) this.slideEl(rook[0], rook[1], 215);
    }
  }

  drawArrows() {
    const c = (sq) => {
      const f = FILES.indexOf(sq[0]);
      const r = +sq[1] - 1;
      const x = this.orientation === 'w' ? f : 7 - f;
      const y = this.orientation === 'w' ? 7 - r : r;
      return [x * 100 + 50, y * 100 + 50];
    };
    const all = [...this.arrows, ...this.userArrows];
    this.svg.innerHTML = all.map((a) => {
      const [x1, y1] = c(a.from);
      const [x2, y2] = c(a.to);
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1) return '';
      const w = a.width || 16;
      const head = w * 2.25;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const sx = x1 + ux * 20;
      const sy = y1 + uy * 20;
      const bx = x2 - ux * head;
      const by = y2 - uy * head;
      const px = -uy;
      const py = ux;
      const pts = [
        [sx + px * w / 2, sy + py * w / 2],
        [bx + px * w / 2, by + py * w / 2],
        [bx + px * head * 0.58, by + py * head * 0.58],
        [x2 - ux * 3, y2 - uy * 3],
        [bx - px * head * 0.58, by - py * head * 0.58],
        [bx - px * w / 2, by - py * w / 2],
        [sx - px * w / 2, sy - py * w / 2],
      ].map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="${a.color || 'rgba(118,184,82,0.88)'}" opacity="${a.opacity ?? 0.88}" stroke="rgba(0,0,0,0.2)" stroke-width="1.5"/>`;
    }).join('');
  }

  legalFrom(sq) { return this.chess ? this.chess.moves({ square: sq, verbose: true }) : []; }

  canPick(sq) {
    if (!this.movable || !this.chess) return false;
    const p = this.chess.get(sq);
    if (!p || p.color !== this.chess.turn()) return false;
    return this.movable === 'both' || this.movable === p.color;
  }

  sqAt(x, y) {
    const r = this.el.getBoundingClientRect();
    const fx = Math.floor(((x - r.left) / r.width) * 8);
    const fy = Math.floor(((y - r.top) / r.height) * 8);
    if (fx < 0 || fx > 7 || fy < 0 || fy > 7) return null;
    const file = this.orientation === 'w' ? fx : 7 - fx;
    const rank = this.orientation === 'w' ? 7 - fy : fy;
    return FILES[file] + (rank + 1);
  }

  annotColor(e) {
    if (e.shiftKey) return { key: 'r', color: 'rgba(229, 83, 75, 0.88)' };
    if (e.altKey) return { key: 'b', color: 'rgba(79, 140, 255, 0.88)' };
    if (e.ctrlKey || e.metaKey) return { key: 'y', color: 'rgba(240, 173, 78, 0.88)' };
    return { key: 'g', color: 'rgba(38, 194, 163, 0.85)' };
  }

  down(e) {
    if (this.promoting) return;
    const sq = this.sqAt(e.clientX, e.clientY);
    if (!sq) return;

    if (e.button === 2) {
      e.preventDefault();
      this.rDrag = { from: sq, ...this.annotColor(e) };
      return;
    }

    if (e.button !== 0) return;

    this.clearAnnotations();

    if (this.onSquareClick) {
      this.onSquareClick(sq, e);
      return;
    }

    if (this.selected && this.selected !== sq && this.legalFrom(this.selected).some((m) => m.to === sq)) {
      this.tryMove(this.selected, sq);
      return;
    }
    if (!this.canPick(sq)) {
      this.selected = null;
      this.render();
      return;
    }
    e.preventDefault();
    const wasSelected = this.selected === sq;
    this.selected = sq;
    this.render();
    const pe = this.squares[sq].querySelector('.piece');
    if (!pe) return;
    const ghost = document.createElement('img');
    ghost.src = pe.src;
    ghost.className = 'drag-ghost';
    ghost.draggable = false;
    const sqSize = this.el.getBoundingClientRect().width / 8;
    ghost.style.width = `${sqSize * 1.06}px`;
    ghost.style.height = `${sqSize * 1.06}px`;
    ghost.style.left = '0';
    ghost.style.top = '0';
    ghost.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1.1)`;
    this.drag = { from: sq, ghost, pe, wasSelected, moved: false, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, raf: 0 };
  }

  move(e) {
    if (!this.drag) return;
    const d = this.drag;
    d.cx = e.clientX;
    d.cy = e.clientY;
    if (!d.moved && Math.hypot(d.cx - d.x, d.cy - d.y) < 4) return;
    if (!d.moved) {
      d.moved = true;
      document.body.appendChild(d.ghost);
      d.pe.classList.add('dragging');
      document.body.classList.add('is-dragging-piece');
    }
    if (!d.raf) {
      d.raf = requestAnimationFrame(() => {
        if (!this.drag || this.drag !== d) return;
        d.raf = 0;
        d.ghost.style.transform = `translate3d(${d.cx}px, ${d.cy}px, 0) translate(-50%, -50%) scale(1.12)`;
      });
    }
    const sq = this.sqAt(d.cx, d.cy);
    if (sq !== d.hover) {
      if (d.hover) this.squares[d.hover].classList.remove('hover');
      d.hover = sq;
      if (sq) this.squares[sq].classList.add('hover');
    }
  }

  up(e) {
    if (this.rDrag && e.button === 2) {
      const rd = this.rDrag;
      this.rDrag = null;
      const to = this.sqAt(e.clientX, e.clientY);
      if (!to) return;
      if (to === rd.from) {
        if (this.userMarks.get(to) === rd.key) this.userMarks.delete(to);
        else this.userMarks.set(to, rd.key);
      } else {
        const idx = this.userArrows.findIndex((a) => a.from === rd.from && a.to === to && a.key === rd.key);
        if (idx >= 0) this.userArrows.splice(idx, 1);
        else this.userArrows.push({ from: rd.from, to, key: rd.key, color: rd.color, width: 17 });
      }
      this.drawArrows();
      this.renderMarksOnly();
      return;
    }

    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    if (d.raf) cancelAnimationFrame(d.raf);
    document.body.classList.remove('is-dragging-piece');
    if (d.hover) this.squares[d.hover].classList.remove('hover');
    const sq = this.sqAt(e.clientX, e.clientY);
    if (d.moved && sq && sq !== d.from && this.legalFrom(d.from).some((m) => m.to === sq)) {
      // Drop straight into the target square with a soft settle instead of sliding from origin
      d.ghost.remove();
      d.pe.classList.remove('dragging');
      this._skipNextAnim = true;
      return this.tryMove(d.from, sq);
    }
    // Smooth snap-back glide when released on an invalid/same square
    if (d.moved && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const origin = this.squares[d.from]?.getBoundingClientRect();
      if (origin) {
        const tx = origin.left + origin.width / 2;
        const ty = origin.top + origin.height / 2;
        const anim = d.ghost.animate(
          [
            { transform: `translate3d(${d.cx}px, ${d.cy}px, 0) translate(-50%, -50%) scale(1.12)` },
            { transform: `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%) scale(1)` },
          ],
          { duration: 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        anim.onfinish = () => { d.ghost.remove(); d.pe.classList.remove('dragging'); };
        anim.oncancel = () => { d.ghost.remove(); d.pe.classList.remove('dragging'); };
      } else {
        d.ghost.remove();
        d.pe.classList.remove('dragging');
      }
    } else {
      d.ghost.remove();
      d.pe.classList.remove('dragging');
    }
    if (!d.moved && d.wasSelected) {
      this.selected = null;
      this.render();
    }
  }

  renderMarksOnly() {
    for (const [name, sq] of Object.entries(this.squares)) {
      const c = this.userMarks.get(name);
      sq.classList.toggle('mark-g', c === 'g');
      sq.classList.toggle('mark-r', c === 'r');
      sq.classList.toggle('mark-b', c === 'b');
      sq.classList.toggle('mark-y', c === 'y');
    }
  }

  async tryMove(from, to) {
    const cands = this.legalFrom(from).filter((m) => m.to === to);
    if (!cands.length) return;
    let promotion;
    if (cands.some((m) => m.promotion)) {
      promotion = await this.pickPromotion(this.chess.turn());
      if (!promotion) {
        this.selected = null;
        this.render();
        return;
      }
    }
    this.selected = null;
    this.onMove({ from, to, promotion });
  }

  pickPromotion(color) {
    return new Promise((resolve) => {
      this.promoting = true;
      const ov = document.createElement('div');
      ov.className = 'promo';
      ov.innerHTML = ['q', 'r', 'b', 'n']
        .map((t) => `<button type="button" data-p="${t}" aria-label="Promote to ${t}"><img src="${pieceUrl(color, t, this.pieceSet)}" alt="${t}" draggable="false"></button>`)
        .join('');
      ov.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const b = e.target.closest('button');
        ov.remove();
        this.promoting = false;
        resolve(b ? b.dataset.p : null);
      });
      this.el.appendChild(ov);
    });
  }
}
