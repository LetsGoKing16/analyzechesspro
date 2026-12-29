// Interactive Daily Streak, XP Leveling, 28-Day Heatmap, Daily Goals & Claimable Milestones.
import { sfx } from './sound.js';
import { $, esc, toast } from './util.js';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const isoLocal = (d) => d.toISOString().slice(0, 10);

export class Streak {
  constructor({ onAnalyzeNow, onUpdate } = {}) {
    this.user = null;
    this.onAnalyzeNow = onAnalyzeNow || (() => {});
    this.onUpdate = onUpdate || (() => {});
    this.bindUi();
  }

  bindUi() {
    const railBtn = $('#streakRailBtn');
    if (railBtn) railBtn.onclick = () => this.openModal();

    const strip = $('#aStreakStrip');
    if (strip) strip.onclick = () => this.openModal();

    const goBtn = $('#stAnalyzeNow');
    if (goBtn) {
      goBtn.onclick = () => {
        $('#streakDialog')?.close();
        this.onAnalyzeNow();
      };
    }

    const goalRow = $('#stGoalPicker');
    if (goalRow) {
      goalRow.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-goal]');
        if (!b || !this.user) return;
        const goal = Number(b.dataset.goal);
        try {
          const r = await fetch('/api/streak/goal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ goal }),
          });
          if (!r.ok) throw new Error();
          const data = await r.json();
          this.updateUser(data.user);
          toast(`Daily goal set to ${goal} game${goal === 1 ? '' : 's'}/day`);
        } catch {
          toast('Could not update goal');
        }
      });
    }

    const msEl = $('#stMilestones');
    if (msEl) {
      msEl.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-claim]');
        if (!b || !this.user) return;
        try {
          const r = await fetch('/api/streak/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: b.dataset.claim }),
          });
          if (!r.ok) throw new Error();
          const data = await r.json();
          this.updateUser(data.user);
          sfx.correct();
          this.confetti();
          toast(`Claimed ${data.claimed.label}! +${data.claimed.rewardXp} XP${data.claimed.rewardFreeze ? ` & +${data.claimed.rewardFreeze} Freeze` : ''}`, 2800);
        } catch {
          toast('Could not claim reward');
        }
      });
    }
  }

  updateUser(user, event = null) {
    this.user = user || null;
    this.onUpdate(this.user);
    this.renderAll();

    if (event?.xpGained) {
      if (event.freezeUsed) {
        toast(`Streak Freeze saved your Day ${user.streak.current} streak! +${event.xpGained} XP`, 3200);
      } else if (event.goalJustHit) {
        sfx.correct();
        this.confetti();
        toast(`Daily goal crushed! +${event.xpGained} XP bonus 🎉`, 3200);
      } else if (event.incremented) {
        sfx.correct();
        toast(`Day ${user.streak.current} login streak! +${event.xpGained} XP 🔥`, 2600);
      } else {
        toast(`+${event.xpGained} XP earned!`, 1800);
      }
    }
  }

  openModal() {
    if (!this.user) return;
    this.renderModal();
    $('#streakDialog')?.showModal();
  }

  confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#78b847', '#26c2a3', '#f0b940', '#5b8ff9', '#ef8f32', '#ff6b6b'];
    const wrap = document.createElement('div');
    wrap.className = 'confetti-burst';
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('span');
      p.style.left = `${40 + Math.random() * 20}%`;
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 420}px`);
      p.style.setProperty('--dy', `${-160 - Math.random() * 220}px`);
      p.style.setProperty('--rot', `${Math.random() * 720}deg`);
      p.style.animationDelay = `${Math.random() * 120}ms`;
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1400);
  }

  renderAll() {
    this.renderRail();
    this.renderAnalyzeStrip();
    if ($('#streakDialog')?.open) this.renderModal();
  }

  renderRail() {
    const btn = $('#streakRailBtn');
    const num = $('#streakRailNum');
    if (!btn || !num) return;
    if (!this.user) { btn.hidden = true; return; }
    btn.hidden = false;
    const s = this.user.streak?.current || 0;
    const a = this.user.analysisStreak || {};
    const done = (a.todayAnalyzed || 0) >= (a.dailyGoal || 2);
    const claimable = (this.user.milestones || []).some((m) => m.unlocked && !m.claimed);
    num.textContent = String(s);
    btn.classList.toggle('is-done', done);
    btn.classList.toggle('has-claim', claimable);
    btn.title = `${s}-day streak · ${a.todayAnalyzed || 0}/${a.dailyGoal || 2} games analyzed today${claimable ? ' · Reward ready!' : ''}`;
  }

  renderAnalyzeStrip() {
    const el = $('#aStreakStrip');
    if (!el) return;
    if (!this.user) { el.hidden = true; return; }
    el.hidden = false;
    const s = this.user.streak?.current || 0;
    const a = this.user.analysisStreak || {};
    const done = a.todayAnalyzed || 0;
    const goal = a.dailyGoal || 2;
    const pct = Math.min(100, Math.round((done / goal) * 100));
    const claimable = (this.user.milestones || []).filter((m) => m.unlocked && !m.claimed).length;
    const left = Math.max(0, goal - done);

    el.classList.toggle('goal-met', left === 0);
    el.innerHTML = `
      <div class="ss-top">
        <span class="ss-flame">🔥 <b>${s}</b>-day streak</span>
        <span class="ss-meta">${claimable ? `<span class="ss-claim-dot">${claimable} reward!</span>` : `${esc(this.user.level?.name || 'Pawn')} · <b class="mono">${this.user.xp || 0}</b> XP`}</span>
      </div>
      <div class="ss-bar"><div class="ss-fill" style="width:${pct}%"></div></div>
      <div class="ss-foot">
        <span>${left === 0 ? '✓ Daily goal complete! Keep analyzing for bonus XP' : `Analyze <b>${left}</b> more game${left === 1 ? '' : 's'} today (+75 bonus XP)`}</span>
        <span class="mono">${done}/${goal}</span>
      </div>`;
  }

  renderModal() {
    if (!this.user) return;
    const s = this.user.streak || {};
    const a = this.user.analysisStreak || {};
    const lv = this.user.level || { level: 1, name: 'Pawn', xp: 0, pct: 0, nextLevel: null };
    const done = a.todayAnalyzed || 0;
    const goal = a.dailyGoal || 2;
    const pct = Math.min(100, Math.round((done / goal) * 100));
    const left = Math.max(0, goal - done);

    $('#stCurrent').textContent = String(s.current || 0);
    $('#stLongest').textContent = String(s.longest || 0);
    $('#stAnalyzed').textContent = String(a.totalAnalyzed || 0);
    $('#stFreezes').textContent = String(s.freezes ?? 0);

    $('#stLevelTitle').textContent = `Lv.${lv.level} · ${lv.name}`;
    $('#stXpMeta').textContent = lv.nextLevel ? `${lv.xp} / ${lv.nextLevel.minXp} XP to ${lv.nextLevel.name}` : `${lv.xp} XP · Max Rank`;
    $('#stXpFill').style.width = `${lv.pct}%`;

    $('#stGoalMsg').innerHTML = left === 0
      ? `🎉 <b>Daily goal crushed!</b> You analyzed <b>${done}</b> game${done === 1 ? '' : 's'} today. Analyze another to earn +100 XP!`
      : `Analyze <b>${left} more game${left === 1 ? '' : 's'}</b> today to hit your goal and unlock <b>+75 bonus XP</b>!`;
    $('#stGoalFill').style.width = `${pct}%`;
    $('#stGoalCount').textContent = `${done} / ${goal} today`;

    // Goal selector buttons
    $('#stGoalPicker').querySelectorAll('[data-goal]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.goal) === goal);
    });

    // 7-day rolling check-in strip
    const today = new Date();
    const loginSet = new Set(s.loginDays || []);
    const history = a.history || {};
    const weekHtml = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = isoLocal(d);
      const logged = loginSet.has(iso);
      const analyzed = history[iso] || 0;
      const isToday = i === 0;
      weekHtml.push(`<div class="wk-day ${logged ? 'logged' : ''} ${analyzed > 0 ? 'analyzed' : ''} ${isToday ? 'is-today' : ''}">
        <span class="wk-lbl">${WEEKDAYS[d.getDay()]}</span>
        <span class="wk-orb">${analyzed > 0 ? '🔥' : logged ? '✓' : '·'}</span>
        <span class="wk-cnt">${analyzed > 0 ? analyzed : ''}</span>
      </div>`);
    }
    $('#stWeek').innerHTML = weekHtml.join('');

    // 28-day interactive analysis heatmap
    const hm = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = isoLocal(d);
      const cnt = history[iso] || 0;
      const lvl = cnt === 0 ? 0 : cnt === 1 ? 1 : cnt === 2 ? 2 : cnt <= 4 ? 3 : 4;
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      hm.push(`<div class="hm-cell l${lvl}" title="${label}: ${cnt} game${cnt === 1 ? '' : 's'} analyzed"></div>`);
    }
    $('#stHeatmap').innerHTML = hm.join('');

    // Claimable milestones
    const ms = this.user.milestones || [];
    $('#stMilestones').innerHTML = ms.map((m) => {
      const mpct = Math.round((m.progress / m.target) * 100);
      return `<div class="ms-card ${m.claimed ? 'is-claimed' : m.unlocked ? 'is-ready' : ''}">
        <span class="ms-ic">${m.icon}</span>
        <div class="ms-info">
          <div class="ms-title">${esc(m.label)} <span class="ms-rew">+${m.rewardXp} XP${m.rewardFreeze ? ` +${m.rewardFreeze}❄` : ''}</span></div>
          <div class="ms-desc">${esc(m.desc)}</div>
          <div class="ms-bar"><div style="width:${mpct}%"></div></div>
        </div>
        ${m.claimed
          ? '<span class="ms-done">✓ Done</span>'
          : m.unlocked
            ? `<button type="button" class="primary mini-btn" data-claim="${esc(m.id)}">Claim</button>`
            : `<span class="ms-prog mono">${m.progress}/${m.target}</span>`}
      </div>`;
    }).join('');
  }
}
