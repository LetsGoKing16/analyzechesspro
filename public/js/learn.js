// Videos, Tips & Tricks hub + compact Analyze studio learning strip + in-app video modal.
import { VIDEOS, TIPS, CATEGORIES, ytThumb, ytUrl, ytEmbed } from './videos.js';
import { $, esc } from './util.js';

export class Learn {
  constructor() {
    this.activeCat = 'All';
    this.renderLearnHub();
    this.renderCoachStrip('Opening');
    this.bindVideoDialog();
  }

  bindVideoDialog() {
    const dlg = $('#videoDialog');
    if (!dlg) return;
    dlg.addEventListener('close', () => {
      // Stop playback when closed
      $('#vidFrameWrap').innerHTML = '';
    });
  }

  openVideo(id) {
    const v = VIDEOS.find((x) => x.id === id);
    if (!v) return;
    $('#vidTitle').textContent = v.title;
    $('#vidMeta').textContent = `${v.author} · ${v.category} · ${v.level} · ${v.duration}`;
    $('#vidTip').textContent = v.tip;
    $('#vidExt').href = ytUrl(v.id);
    $('#vidFrameWrap').innerHTML = `<iframe src="${ytEmbed(v.id)}" title="${esc(v.title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    $('#videoDialog').showModal();
  }

  renderLearnHub() {
    const catsEl = $('#lCats');
    const gridEl = $('#lGrid');
    const tipsEl = $('#lTips');
    if (!catsEl || !gridEl || !tipsEl) return;

    catsEl.innerHTML = CATEGORIES.map((c) => `<button type="button" class="pill-btn ${c === this.activeCat ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    catsEl.onclick = (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      this.activeCat = b.dataset.cat;
      catsEl.querySelectorAll('.pill-btn').forEach((x) => x.classList.toggle('active', x === b));
      this.renderVideoCards();
    };
    this.renderVideoCards();

    tipsEl.innerHTML = TIPS.map((t) => `
      <div class="tip-card">
        <span class="tip-tag">${esc(t.tag)}</span>
        <h3>${esc(t.title)}</h3>
        <p>${esc(t.body)}</p>
      </div>`).join('');

    gridEl.onclick = (e) => {
      const card = e.target.closest('[data-vid]');
      if (card) this.openVideo(card.dataset.vid);
    };
  }

  renderVideoCards() {
    const gridEl = $('#lGrid');
    const list = this.activeCat === 'All' ? VIDEOS : VIDEOS.filter((v) => v.category === this.activeCat);
    gridEl.innerHTML = list.map((v) => `
      <button type="button" class="vid-card" data-vid="${v.id}">
        <div class="vid-thumb">
          <img src="${ytThumb(v.id)}" alt="${esc(v.title)}" loading="lazy" />
          <span class="vid-dur mono">${esc(v.duration)}</span>
          <span class="vid-play">▶</span>
        </div>
        <div class="vid-body">
          <div class="vid-tags">
            <span class="t-pill tag-online">${esc(v.category)}</span>
            <span class="t-pill tag-otb">${esc(v.level)}</span>
          </div>
          <div class="vid-title">${esc(v.title)}</div>
          <div class="vid-author muted small">${esc(v.author)}</div>
          <div class="vid-tip">${esc(v.tip)}</div>
        </div>
      </button>`).join('');
  }

  /** Render the sleek compact Videos, Tips & Tricks strip inside the Analyze Studio. */
  renderCoachStrip(hintCat = 'Openings') {
    const el = $('#aTipsStrip');
    if (!el) return;
    const catMap = { Opening: 'Openings', Middlegame: 'Tactics', Endgame: 'Endgames' };
    const preferred = catMap[hintCat] || hintCat;
    const picks = [
      ...VIDEOS.filter((v) => v.category === preferred),
      ...VIDEOS.filter((v) => v.category !== preferred),
    ].slice(0, 4);

    el.innerHTML = picks.map((v) => `
      <button type="button" class="strip-vid" data-vid="${v.id}" title="${esc(v.tip)}">
        <img src="${ytThumb(v.id)}" alt="" loading="lazy" />
        <div class="sv-info">
          <span class="sv-cat">${esc(v.category)} · ${esc(v.duration)}</span>
          <span class="sv-title">${esc(v.title)}</span>
        </div>
      </button>`).join('');

    el.onclick = (e) => {
      const btn = e.target.closest('[data-vid]');
      if (btn) this.openVideo(btn.dataset.vid);
    };
  }
}
