// Accounts (Sign Up / Log In / Session) and Plan Tiers (Free / Plus / Pro / Pro Max).
import { $, esc, toast } from './util.js';

const PLAN_ORDER = ['free', 'plus', 'pro', 'promax'];

const STAGE_MATRIX = [
  { label: 'Stage 1 · Fast Baseline Scan', free: 'Depth 9 · 1 PV', plus: 'Depth 11 · 2 PV', pro: 'Depth 12 · 2 PV', promax: 'Depth 13 · 3 PV' },
  { label: 'Stage 2 · Turning-Point Re-check', free: '—', plus: 'Depth 14 · 6 swings', pro: 'Depth 16 · 12 swings', promax: 'Depth 19 · 18 swings' },
  { label: 'Stage 3 · Multi-PV Sharpness & Divergence', free: '—', plus: '—', pro: '3 PV spread', promax: '4 PV + Forced-Move Index' },
  { label: 'Stage 4 · Counter-Threat Simulation', free: '—', plus: '—', pro: 'Critical positions', promax: 'All critical + refutations' },
  { label: 'Stage 5 · Tactical & Strategic Motif Engine', free: '—', plus: '—', pro: 'Forks, Pins, Hanging', promax: 'Full Engine + King Safety & Passed Pawns' },
  { label: 'Stage 6 · AI Coach Report & Drill Deck', free: '—', plus: '—', pro: 'Summary + Leaks', promax: 'Full GM Narrative + Prioritized Drills' },
];

export class Auth {
  constructor({ onChange, onNavigatePlans } = {}) {
    this.user = null;
    this.guestUsage = null;
    this.plans = null;
    this.activePlan = 'free';
    this.onChange = onChange || (() => {});
    this.onNavigatePlans = onNavigatePlans || (() => {});
    this.bindUi();
  }

  async init() {
    try {
      const data = await this.fetchJson('/api/auth/me');
      this.applyServerState(data);
    } catch {
      this.render();
    }
  }

  async fetchJson(url, body) {
    const opts = body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {};
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.data = data;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  applyServerState(data) {
    if ('user' in data) this.user = data.user;
    if ('guestUsage' in data) this.guestUsage = data.guestUsage;
    if (data.plans) this.plans = data.plans;
    if (data.activePlan) this.activePlan = data.activePlan;
    this.render();
    this.onChange(this.getActivePlan(), this.user);
  }

  getPlanId() {
    return this.activePlan || 'free';
  }

  getActivePlan() {
    return this.plans?.[this.activePlan] || {
      id: 'free',
      name: 'Free',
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
      features: [],
    };
  }

  getNextPlan() {
    const idx = PLAN_ORDER.indexOf(this.getPlanId());
    if (idx < 0 || idx >= PLAN_ORDER.length - 1) return null;
    return this.plans?.[PLAN_ORDER[idx + 1]] || null;
  }

  async requestReviewStart(plyCount) {
    const data = await this.fetchJson('/api/account/review-start', { plyCount });
    if (data.user) {
      this.user = data.user;
    } else if (this.guestUsage) {
      this.guestUsage.count = data.used;
    }
    this.render();
    return data;
  }

  openAuthModal(mode = 'login') {
    this.setAuthMode(mode);
    const dlg = $('#accountDialog');
    if (dlg) dlg.showModal();
  }

  setAuthMode(mode) {
    const isLogin = mode === 'login';
    document.querySelectorAll('#authTabs [data-amode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.amode === mode);
    });
    const loginForm = $('#loginForm');
    const signupForm = $('#signupForm');
    if (loginForm) loginForm.hidden = !isLogin;
    if (signupForm) signupForm.hidden = isLogin;
    const err = $('#authError');
    if (err) err.textContent = '';
  }

  bindUi() {
    const btn = $('#accountBtn');
    if (btn) btn.onclick = () => this.openAuthModal(this.user ? 'login' : 'login');

    document.querySelectorAll('#authTabs [data-amode]').forEach((b) => {
      b.onclick = () => this.setAuthMode(b.dataset.amode);
    });

    const loginForm = $('#loginForm');
    if (loginForm) {
      loginForm.onsubmit = async (e) => {
        e.preventDefault();
        const err = $('#authError');
        err.textContent = '';
        try {
          const data = await this.fetchJson('/api/auth/login', {
            identifier: $('#loginId').value,
            password: $('#loginPw').value,
          });
          this.applyServerState(data);
          loginForm.reset();
          $('#accountDialog').close();
          toast(`Welcome back, ${data.user.username}!`);
        } catch (ex) {
          err.textContent = ex.message;
        }
      };
    }

    const signupForm = $('#signupForm');
    if (signupForm) {
      signupForm.onsubmit = async (e) => {
        e.preventDefault();
        const err = $('#authError');
        err.textContent = '';
        try {
          const data = await this.fetchJson('/api/auth/signup', {
            username: $('#signupUser').value,
            email: $('#signupEmail').value,
            password: $('#signupPw').value,
          });
          this.applyServerState(data);
          signupForm.reset();
          $('#accountDialog').close();
          toast(`Account created! Welcome, ${data.user.username}.`);
        } catch (ex) {
          err.textContent = ex.message;
        }
      };
    }

    const logoutBtn = $('#logoutBtn');
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        try {
          const data = await this.fetchJson('/api/auth/logout', {});
          this.applyServerState({ user: null, activePlan: 'free', plans: data.plans });
          $('#accountDialog').close();
          toast('Logged out');
        } catch (ex) {
          toast(ex.message);
        }
      };
    }

    const managePlansBtn = $('#managePlansBtn');
    if (managePlansBtn) {
      managePlansBtn.onclick = () => {
        $('#accountDialog').close();
        this.onNavigatePlans();
      };
    }

    const plansGrid = $('#plansGrid');
    if (plansGrid) {
      plansGrid.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-select-plan]');
        if (!b) return;
        const planId = b.dataset.selectPlan;
        if (!this.user) {
          toast('Sign up or log in to activate a plan');
          this.openAuthModal('signup');
          return;
        }
        try {
          const data = await this.fetchJson('/api/account/plan', { plan: planId });
          this.applyServerState(data);
          toast(`Switched to ${data.plans[planId].name} plan (demo mode)`);
        } catch (ex) {
          toast(ex.message);
        }
      });
    }
  }

  render() {
    this.renderRailButton();
    this.renderAccountDialog();
    this.renderPlansPage();
  }

  renderRailButton() {
    const btn = $('#accountBtn');
    if (!btn) return;
    const plan = this.getActivePlan();
    if (this.user) {
      const initials = this.user.username.slice(0, 2).toUpperCase();
      btn.classList.add('is-signed-in');
      btn.dataset.plan = plan.id;
      btn.title = `${this.user.username} · ${plan.name} plan`;
      btn.innerHTML = `<span class="acct-avatar" style="--plan-color:${plan.color}">${esc(initials)}</span>`;
    } else {
      btn.classList.remove('is-signed-in');
      btn.dataset.plan = 'free';
      btn.title = 'Log in / Sign up';
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>`;
    }
  }

  renderAccountDialog() {
    const guestPane = $('#acctGuestPane');
    const userPane = $('#acctUserPane');
    if (!guestPane || !userPane) return;
    if (!this.user) {
      guestPane.hidden = false;
      userPane.hidden = true;
      return;
    }
    guestPane.hidden = true;
    userPane.hidden = false;
    const plan = this.getActivePlan();
    $('#acctUsername').textContent = this.user.username;
    $('#acctEmail').textContent = this.user.email;
    const badge = $('#acctPlanBadge');
    badge.textContent = plan.badge;
    badge.className = `plan-pill plan-${plan.id}`;
    const used = this.user.reviewsUsedToday || 0;
    const limit = plan.dailyReviews;
    $('#acctUsageText').textContent = limit == null ? `${used} reviews today · Unlimited` : `${used} / ${limit} reviews used today`;
    const pct = limit == null ? 100 : Math.min(100, Math.round((used / limit) * 100));
    const bar = $('#acctUsageBar');
    bar.style.width = `${pct}%`;
    bar.style.background = plan.color;
    $('#acctTotalReviews').textContent = `${this.user.totalReviews || 0}`;
    $('#acctMaxDepth').textContent = plan.maxDepth >= 99 ? '∞' : `Depth ${plan.maxDepth}`;
    $('#acctMaxStages').textContent = `${plan.review.stages} stage${plan.review.stages === 1 ? '' : 's'}`;
  }

  renderPlansPage() {
    const grid = $('#plansGrid');
    const matrix = $('#stageMatrixBody');
    if (!grid || !this.plans) return;

    const current = this.getPlanId();
    grid.innerHTML = PLAN_ORDER.map((id) => {
      const p = this.plans[id];
      const isCurrent = id === current;
      const isMax = id === 'promax';
      const isPro = id === 'pro';
      return `<div class="plan-card plan-card-${id} ${isCurrent ? 'is-current' : ''} ${isMax ? 'is-featured' : ''}">
        <div class="plan-top">
          <span class="plan-pill plan-${id}">${esc(p.badge)}</span>
          ${isMax ? '<span class="plan-spark">Most Advanced</span>' : isPro ? '<span class="plan-spark pro-spark">Popular</span>' : ''}
        </div>
        <h3 class="plan-title">${esc(p.name)}</h3>
        <div class="plan-price"><span class="mono">${esc(p.priceLabel)}</span><span class="muted small"> / month · demo</span></div>
        <div class="plan-tagline">${esc(p.tagline)} · <b>${p.review.stages}-Stage AI</b></div>
        <ul class="plan-features">
          ${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}
        </ul>
        <button type="button" class="${isCurrent ? 'plan-btn-cur' : isMax || isPro ? 'primary' : ''} full-w" data-select-plan="${id}" ${isCurrent && this.user ? 'disabled' : ''}>
          ${isCurrent && this.user ? 'Current Plan' : this.user ? `Switch to ${esc(p.name)}` : `Sign Up for ${esc(p.name)}`}
        </button>
      </div>`;
    }).join('');

    if (matrix) {
      matrix.innerHTML = STAGE_MATRIX.map((row) => `
        <tr>
          <td>${esc(row.label)}</td>
          <td class="mono small">${esc(row.free)}</td>
          <td class="mono small">${esc(row.plus)}</td>
          <td class="mono small">${esc(row.pro)}</td>
          <td class="mono small promax-col">${esc(row.promax)}</td>
        </tr>`).join('');
    }

    const banner = $('#plansAccountStatus');
    if (banner) {
      if (this.user) {
        const p = this.getActivePlan();
        banner.innerHTML = `Signed in as <b>${esc(this.user.username)}</b> · Active tier: <span class="plan-pill plan-${p.id}">${esc(p.badge)}</span> · Plan switches apply immediately (demo mode, no payment charged).`;
      } else {
        banner.innerHTML = `Browsing as guest (<b>Free</b> tier, ${this.guestUsage?.count ?? 0}/3 reviews used today). <button type="button" class="mini-btn primary" id="plansInlineAuth">Sign up / Log in</button> to unlock Plus, Pro &amp; Pro Max.`;
        const inline = $('#plansInlineAuth');
        if (inline) inline.onclick = () => this.openAuthModal('signup');
      }
    }
  }
}
