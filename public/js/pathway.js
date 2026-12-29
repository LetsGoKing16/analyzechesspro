// Interactive "Pathway to the King" sidebar progression map.
// Winding SVG trail from Pawn Recruit (bottom) up to The King's Throne (top).
import { pieceUrl } from './board.js';
import { $, esc } from './util.js';

export const PATHWAY_STAGES = [
  { id: 1, title: 'Pawn Recruit', piece: 'p', color: 'w', xp: 0, dayHint: 'Day 1', perk: 'Begin your climb & earn +25 XP every day you log in.', action: 'analyze' },
  { id: 2, title: 'Center Fighter', piece: 'p', color: 'w', xp: 100, dayHint: 'Day 1–2', perk: 'Run your first AI Review to unlock your accuracy gauge.', action: 'analyze' },
  { id: 3, title: 'Outpost Knight', piece: 'n', color: 'w', xp: 200, dayHint: 'Day 2–3', perk: 'Master forks & knight jumps using the What-If board.', action: 'analyze' },
  { id: 4, title: 'Fork Tactician', piece: 'n', color: 'b', xp: 350, dayHint: 'Day 3–4', perk: 'Watch tactical motif videos to catch hanging pieces fast.', action: 'learn' },
  { id: 5, title: 'Fianchetto Bishop', piece: 'b', color: 'w', xp: 500, dayHint: 'Day 5', perk: 'Command long diagonals and plan your middlegame attacks.', action: 'learn' },
  { id: 6, title: 'Pin Master', piece: 'b', color: 'b', xp: 700, dayHint: 'Day 7', perk: 'Build a 7-day habit to earn a bonus Streak Freeze ❄.', action: 'streak' },
  { id: 7, title: 'Open-File Rook', piece: 'r', color: 'w', xp: 950, dayHint: 'Day 9', perk: 'Activate rooks on open files and analyze classic games.', action: 'analyze' },
  { id: 8, title: 'Endgame Tower', piece: 'r', color: 'b', xp: 1250, dayHint: 'Day 12', perk: 'Convert tough rook endings with engine precision.', action: 'learn' },
  { id: 9, title: 'Queen\'s Strategist', piece: 'q', color: 'w', xp: 1600, dayHint: 'Day 15', perk: 'Combine positional squeezes with sharp tactical strikes.', action: 'analyze' },
  { id: 10, title: 'Attack Commander', piece: 'q', color: 'b', xp: 2050, dayHint: 'Day 20', perk: 'Spot forced checkmates and refutations like a master.', action: 'analyze' },
  { id: 11, title: 'Grandmaster Gate', piece: 'k', color: 'b', xp: 2600, dayHint: 'Day 25', perk: 'One step from the throne — review your biggest leaks.', action: 'streak' },
  { id: 12, title: 'The King\'s Throne', piece: 'k', color: 'w', xp: 3300, dayHint: 'Day 30+', perk: 'Ultimate AnalyzeChessPro rank — true dedication & mastery!', action: 'streak', crown: true },
];

// Horizontal lane offsets (zigzag S-curve path)
const LANE_X = [50, 74, 52, 26, 48, 75, 54, 25, 48, 74, 50, 50]; // percentages 0..100

export class Pathway {
  constructor({ onAction } = {}) {
    this.user = null;
    this.open = false;
    this.selectedId = null;
    this.onAction = onAction || (() => {});
    this.bindUi();
  }

  bindUi() {
    const btn = $('#pathRailBtn');
    if (btn) btn.onclick = () => this.toggle();

    const closeBtn = $('#pathCloseBtn');
    if (closeBtn) closeBtn.onclick = () => this.close();

    const backdrop = $('#pathBackdrop');
    if (backdrop) backdrop.onclick = () => this.close();

    const jumpBtn = $('#pathJumpBtn');
    if (jumpBtn) jumpBtn.onclick = () => this.scrollToCurrent(true);

    const streakBtn = $('#pathOpenStreak');
    if (streakBtn) streakBtn.onclick = () => { this.close(); this.onAction('streak'); };

    const mapEl = $('#pathMap');
    if (mapEl) {
      mapEl.addEventListener('click', (e) => {
        const node = e.target.closest('[data-stage]');
        if (!node) return;
        this.selectedId = Number(node.dataset.stage);
        this.renderMap();
        this.renderInspector();
      });
    }

    const inspEl = $('#pathInspector');
    if (inspEl) {
      inspEl.addEventListener('click', (e) => {
        const act = e.target.closest('[data-paction]');
        if (!act) return;
        this.close();
        this.onAction(act.dataset.paction);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.open) this.close();
    });
  }

  updateUser(user) {
    this.user = user || null;
    const cur = this.getCurrentStage();
    if (!this.selectedId || !this.user) this.selectedId = cur.id;
    this.renderRailBadge();
    if (this.open) {
      this.renderHeader();
      this.renderMap();
      this.renderInspector();
    }
  }

  getCurrentStage() {
    const xp = this.user?.xp || 0;
    let cur = PATHWAY_STAGES[0];
    for (const s of PATHWAY_STAGES) {
      if (xp >= s.xp) cur = s;
    }
    return cur;
  }

  toggle() {
    if (this.open) this.close();
    else this.show();
  }

  show() {
    this.open = true;
    const cur = this.getCurrentStage();
    this.selectedId = cur.id;
    $('#pathwayDrawer').hidden = false;
    $('#pathBackdrop').hidden = false;
    requestAnimationFrame(() => {
      $('#pathwayDrawer').classList.add('is-open');
      $('#pathBackdrop').classList.add('is-open');
      $('#pathRailBtn')?.classList.add('is-open');
    });
    this.renderHeader();
    this.renderMap();
    this.renderInspector();
    setTimeout(() => this.scrollToCurrent(false), 60);
  }

  close() {
    this.open = false;
    $('#pathwayDrawer').classList.remove('is-open');
    $('#pathBackdrop').classList.remove('is-open');
    $('#pathRailBtn')?.classList.remove('is-open');
    setTimeout(() => {
      if (!this.open) {
        $('#pathwayDrawer').hidden = true;
        $('#pathBackdrop').hidden = true;
      }
    }, 240);
  }

  scrollToCurrent(smooth = true) {
    const cur = this.getCurrentStage();
    const el = document.querySelector(`#pathMap [data-stage="${cur.id}"]`);
    if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
  }

  renderRailBadge() {
    const btn = $('#pathRailBtn');
    const lbl = $('#pathRailLbl');
    if (!btn) return;
    if (!this.user) {
      if (lbl) lbl.textContent = 'Path';
      return;
    }
    const cur = this.getCurrentStage();
    if (lbl) lbl.textContent = `Lv.${cur.id}`;
    btn.title = `Pathway to the King — Stage ${cur.id}/12: ${cur.title}`;
  }

  renderHeader() {
    const xp = this.user?.xp || 0;
    const days = this.user?.streak?.current || 0;
    const maxXp = PATHWAY_STAGES[PATHWAY_STAGES.length - 1].xp;
    const pct = Math.min(100, Math.round((xp / maxXp) * 100));
    const cur = this.getCurrentStage();
    $('#pathSummary').innerHTML = `
      <div class="ps-row">
        <span class="ps-rank">Stage <b>${cur.id}/12</b> · ${esc(cur.title)}</span>
        <span class="ps-pills"><span class="ps-fire">🔥 ${days}d</span><span class="mono ps-xp">${xp} XP</span></span>
      </div>
      <div class="st-bar"><div class="st-fill path-fill" style="width:${pct}%"></div></div>
      <div class="ps-foot"><span>${pct}% to The King's Throne</span><span class="mono">${maxXp - xp > 0 ? `${maxXp - xp} XP left` : '👑 CROWNED!'}</span></div>`;
  }

  renderMap() {
    const mapEl = $('#pathMap');
    if (!mapEl) return;
    const xp = this.user?.xp || 0;
    const cur = this.getCurrentStage();

    // Vertical spacing: top node = Stage 12 (King), bottom node = Stage 1 (Pawn)
    const STEP_Y = 92;
    const PAD_TOP = 64;
    const PAD_BOT = 58;
    const TOTAL_H = PAD_TOP + PAD_BOT + (PATHWAY_STAGES.length - 1) * STEP_Y;
    const W = 300;

    const coords = PATHWAY_STAGES.map((s, idx) => ({
      stage: s,
      x: (LANE_X[idx] / 100) * W,
      y: TOTAL_H - PAD_BOT - idx * STEP_Y,
      xPct: LANE_X[idx],
    }));

    // Build smooth cubic Bezier curve connecting every node
    const pathD = (pts) => {
      if (pts.length < 2) return '';
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const my = (p0.y + p1.y) / 2;
        d += ` C ${p0.x} ${my}, ${p1.x} ${my}, ${p1.x} ${p1.y}`;
      }
      return d;
    };

    const completedPts = coords.filter((c) => c.stage.id <= cur.id);
    const fullPath = pathD(coords);
    const litPath = pathD(completedPts);

    const nodesHtml = coords.map((c) => {
      const s = c.stage;
      const done = s.id < cur.id;
      const isCur = s.id === cur.id;
      const isSel = s.id === this.selectedId;
      const stateCls = isCur ? 'is-current' : done ? 'is-done' : 'is-locked';
      const labelSide = c.xPct > 55 ? 'lbl-left' : 'lbl-right';
      return `<button type="button" class="pnode ${stateCls} ${isSel ? 'is-selected' : ''} ${s.crown ? 'is-king' : ''}"
        data-stage="${s.id}" style="left:${c.xPct}%;top:${c.y}px" aria-label="Stage ${s.id}: ${esc(s.title)}">
        ${s.crown ? '<span class="pn-crown">👑</span>' : ''}
        ${isCur ? '<span class="pn-here">YOU</span>' : ''}
        <span class="pn-medallion">
          <img src="${pieceUrl(s.color, s.piece, 'cburnett')}" alt="" draggable="false" />
          ${done ? '<span class="pn-check">✓</span>' : ''}
        </span>
        <span class="pn-label ${labelSide}">
          <b>${esc(s.title)}</b>
          <span class="mono">${s.xp === 0 ? 'Start' : `${s.xp} XP`}</span>
        </span>
      </button>`;
    }).join('');

    mapEl.innerHTML = `
      <div class="pmap-canvas" style="height:${TOTAL_H}px">
        <svg class="pmap-svg" viewBox="0 0 ${W} ${TOTAL_H}" preserveAspectRatio="none">
          <path d="${fullPath}" class="pmap-track" />
          <path d="${litPath}" class="pmap-lit" />
        </svg>
        ${nodesHtml}
      </div>`;
  }

  renderInspector() {
    const el = $('#pathInspector');
    if (!el) return;
    const s = PATHWAY_STAGES.find((x) => x.id === this.selectedId) || this.getCurrentStage();
    const xp = this.user?.xp || 0;
    const next = PATHWAY_STAGES.find((x) => x.id === s.id + 1);
    const unlocked = xp >= s.xp;
    const need = Math.max(0, s.xp - xp);
    const barPct = next
      ? Math.max(0, Math.min(100, Math.round(((xp - s.xp) / (next.xp - s.xp)) * 100)))
      : (unlocked ? 100 : 0);
    const actionLabel = s.action === 'learn' ? 'Study Lessons →' : s.action === 'streak' ? 'Open Streak Hub →' : 'Analyze a Game (+100 XP) →';

    el.innerHTML = `
      <div class="pi-top">
        <div class="pi-piece"><img src="${pieceUrl(s.color, s.piece, 'cburnett')}" alt="" draggable="false" /></div>
        <div class="pi-meta">
          <div class="pi-kicker">Stage ${s.id} of 12 · ${esc(s.dayHint)}</div>
          <div class="pi-title">${s.crown ? '👑 ' : ''}${esc(s.title)}</div>
        </div>
        <span class="pi-status ${unlocked ? 'ok' : ''}">${unlocked ? 'Unlocked' : `${need} XP`}</span>
      </div>
      <p class="pi-perk">${esc(s.perk)}</p>
      <div class="st-bar"><div class="st-fill ${unlocked ? 'path-fill' : ''}" style="width:${unlocked ? barPct : Math.min(100, Math.round((xp / (s.xp || 1)) * 100))}%"></div></div>
      <div class="pi-foot">
        <span class="muted small mono">${unlocked ? (next ? `${xp} / ${next.xp} XP to ${next.title}` : 'Max Rank Achieved!') : `${xp} / ${s.xp} XP required`}</span>
        <button type="button" class="primary mini-btn" data-paction="${s.action}">${actionLabel}</button>
      </div>`;
  }
}
