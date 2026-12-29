// Learn Hub: 22 verified YouTube videos, 8 Historic Real-Life Games, 16 Strategy & Fundamental cards,
// contextual Analyze studio strip, in-app Video modal, AND side AI Game Guide Chatbot.
import { VIDEOS, TIPS, FAMOUS_GAMES, CATEGORIES, ytThumb, ytUrl, ytEmbed, answerLearnQuestion } from './videos.js';
import { SAMPLE_GAMES } from './openings.js';
import { $, esc } from './util.js';

export class Learn {
  constructor({ onAnalyzeGame } = {}) {
    this.onAnalyzeGame = onAnalyzeGame || (() => {});
    this.activeCat = 'All';
    this.renderLearnHub();
    this.renderCoachStrip('Opening');
    this.bindVideoDialog();
    this.bindLearnChat();
  }

  bindVideoDialog() {
    const dlg = $('#videoDialog');
    if (!dlg) return;
    dlg.addEventListener('close', () => { $('#vidFrameWrap').innerHTML = ''; });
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

  formatMd(text) {
    return esc(text)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code class="chat-code">$1</code>')
      .replace(/\n/g, '<br>');
  }

  bindLearnChat() {
    const form = $('#lChatForm');
    const chips = $('#lChatChips');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const inp = $('#lChatInput');
        const q = inp.value.trim();
        if (!q) return;
        inp.value = '';
        this.askLearnBot(q);
      };
    }
    if (chips) {
      chips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-lq]');
        if (b) this.askLearnBot(b.dataset.lq);
      });
    }
  }

  askLearnBot(question) {
    const msgs = $('#lChatMsgs');
    if (!msgs) return;
    msgs.insertAdjacentHTML('beforeend', `<div class="cmsg user">${esc(question)}</div>`);
    const reply = answerLearnQuestion(question);
    msgs.insertAdjacentHTML('beforeend', `<div class="cmsg bot">${this.formatMd(reply)}</div>`);
    msgs.scrollTop = msgs.scrollHeight;
  }

  renderLearnHub() {
    const catsEl = $('#lCats');
    const gridEl = $('#lGrid');
    const tipsEl = $('#lTips');
    const gamesEl = $('#lFamousGames');
    if (!catsEl || !gridEl || !tipsEl) return;

    catsEl.innerHTML = CATEGORIES.map((c) => {
      const n = c === 'All' ? VIDEOS.length : VIDEOS.filter((v) => v.category === c).length;
      return `<button type="button" class="pill-btn ${c === this.activeCat ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)} <span class="cat-num">${n}</span></button>`;
    }).join('');
    catsEl.onclick = (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      this.activeCat = b.dataset.cat;
      catsEl.querySelectorAll('.pill-btn').forEach((x) => x.classList.toggle('active', x === b));
      this.renderVideoCards();
    };
    this.renderVideoCards();

    if (gamesEl) {
      gamesEl.innerHTML = FAMOUS_GAMES.map((g) => `
        <article class="fg-card">
          <div class="fg-top">
            <span class="eco-code">${esc(g.year)}</span>
            <span class="muted small">${esc(g.result)}</span>
          </div>
          <h3>${esc(g.title)}</h3>
          <div class="fg-players">${esc(g.players)}</div>
          <div class="fg-opening">${esc(g.opening)}</div>
          <p class="fg-summary">${esc(g.summary)}</p>
          <div class="fg-lesson"><b>Lesson:</b> ${esc(g.lesson)}</div>
          <div class="fg-actions">
            <button type="button" class="primary mini-btn" data-analyze-game="${esc(g.id)}">Analyze →</button>
            <button type="button" class="mini-btn" data-ask-game="${esc(g.title)}">Ask AI</button>
          </div>
        </article>`).join('');
      gamesEl.onclick = (e) => {
        const ask = e.target.closest('[data-ask-game]');
        if (ask) {
          this.askLearnBot(`Explain ${ask.dataset.askGame}`);
          $('#lChatCard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return;
        }
        const open = e.target.closest('[data-analyze-game]');
        if (open) {
          const sample = SAMPLE_GAMES.find((s) => s.id === open.dataset.analyzeGame);
          if (sample) this.onAnalyzeGame(sample.pgn, {});
        }
      };
    }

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

  renderCoachStrip(hintCat = 'Openings') {
    const el = $('#aTipsStrip');
    if (!el) return;
    const catMap = { Opening: 'Openings', Middlegame: 'Strategies', Endgame: 'Endgames' };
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
