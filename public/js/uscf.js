// US Chess integration: player ratings lookup, class badges, interactive rating history
// chart with hover crosshair & timeframe filter, recent events, and tournament finder.
import { $, esc, getJson, store, toast } from './util.js';

const SYSTEMS = { R: 'Regular (OTB)', Q: 'Quick (OTB)', B: 'Blitz (OTB)', OR: 'Online Regular', OQ: 'Online Quick', OB: 'Online Blitz' };
const TITLES = { G: 'GM', IM: 'IM', FM: 'FM', CM: 'CM', WG: 'WGM', WIM: 'WIM', WFM: 'WFM', WCM: 'WCM' };
const STATES = 'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'
  .split(',').map((s) => [s.slice(0, 2), s.slice(3)]);

const FEATURED = [
  { id: '12641216', name: 'Hikaru Nakamura' },
  { id: '12743305', name: 'Fabiano Caruana' },
  { id: '15218438', name: 'Magnus Carlsen' },
];

const titleCase = (s) => String(s || '').toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
const fmtDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—');

function uscfClass(r) {
  if (!r) return '';
  if (r >= 2400) return 'Senior Master';
  if (r >= 2200) return 'National Master';
  if (r >= 2000) return 'Expert';
  if (r >= 1800) return 'Class A';
  if (r >= 1600) return 'Class B';
  if (r >= 1400) return 'Class C';
  if (r >= 1200) return 'Class D';
  return 'Class E / Novice';
}

export class Uscf {
  constructor() {
    this.chartRange = 'all';
    this.bindRatings();
    this.bindTournaments();
    this.renderChip();
  }

  // ------------------------------------------------------------ ratings
  bindRatings() {
    $('#rForm').onsubmit = (e) => { e.preventDefault(); this.search($('#rQuery').value.trim()); };
    $('#rResults').addEventListener('click', (e) => {
      const r = e.target.closest('.result');
      if (r) this.loadMember(r.dataset.id);
    });
    $('#rQuick').innerHTML = FEATURED.map((f) => `<button type="button" class="pill-btn" data-fid="${f.id}">${esc(f.name)}</button>`).join('');
    $('#rQuick').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fid]');
      if (b) { $('#rQuery').value = b.dataset.fid; this.loadMember(b.dataset.fid); }
    });
    $('#myChip').onclick = () => {
      document.querySelector('.rail-btn[data-tab="ratings"]')?.click();
      this.loadMember(store.get('myUscfId'));
    };
    const mine = store.get('myUscfId');
    if (mine) this.loadMember(mine, { quiet: true });
  }

  async search(q) {
    if (!q) return;
    if (/^\d{6,10}$/.test(q)) return this.loadMember(q);
    const out = $('#rResults');
    out.innerHTML = '<p class="muted"><span class="spinner"></span>Searching US Chess database…</p>';
    try {
      const data = await getJson(`/api/uscf/search?q=${encodeURIComponent(q)}`);
      const items = data.items || [];
      out.innerHTML = items.length ? `<div class="results">${items.map((m) => {
        const reg = (m.ratings || []).find((r) => r.ratingSystem === 'R');
        const t = TITLES[m.fideTitle] ? `<span class="title-badge">${TITLES[m.fideTitle]}</span>` : '';
        return `<button type="button" class="result" data-id="${m.id}">
          <span>${t}<b>${esc(titleCase(`${m.firstName} ${m.lastName}`))}</b> <span class="muted">· ${m.id}${m.stateRep ? ` · ${m.stateRep}` : ''}</span></span>
          <span class="mono">${reg?.rating ? `Regular <b>${reg.rating}</b>` : '<span class="muted">Unrated</span>'}</span>
        </button>`;
      }).join('')}</div>` : '<p class="muted">No members found. Try "First Last" or an 8-digit US Chess ID.</p>';
    } catch (e) { out.innerHTML = `<p class="down">${esc(e.message)}</p>`; }
  }

  async loadMember(id, { quiet } = {}) {
    if (!id) return;
    const el = $('#rProfile');
    if (!quiet) el.innerHTML = '<div class="card"><span class="spinner"></span>Loading official profile from US Chess…</div>';
    try {
      const data = await getJson(`/api/uscf/member/${id}`);
      this.current = data;
      if (store.get('myUscfId') === id) { store.set('myUscfCache', data.member); this.renderChip(); }
      this.renderProfile(data);
      $('#rResults').innerHTML = '';
    } catch (e) { if (!quiet) el.innerHTML = `<div class="card down">${esc(e.message)}</div>`; }
  }

  renderProfile({ member: m, supplements, sections }) {
    const isMine = store.get('myUscfId') === m.id;
    const ratings = Object.keys(SYSTEMS).map((sys) => ({ sys, ...(m.ratings || []).find((r) => r.ratingSystem === sys) }));
    const title = TITLES[m.fideTitle] ? `<span class="title-badge">${TITLES[m.fideTitle]}</span>` : '';
    const regRating = ratings[0]?.rating;
    const active = String(m.status || '').toLowerCase() === 'active';

    $('#rProfile').innerHTML = `
      <div class="card profile-hero">
        <div class="profile-head">
          <div>
            <div class="profile-name-row">
              <h2>${title}${esc(titleCase(`${m.firstName} ${m.lastName}`))}</h2>
              <span class="status-pill ${active ? 'on' : ''}">${esc(m.status || 'Unknown')}</span>
            </div>
            <div class="meta">
              <span>ID <b class="mono">${m.id}</b></span>
              ${m.stateRep ? `<span>State <b>${esc(m.stateRep)}</b></span>` : ''}
              ${m.expirationDate ? `<span>Exp. <b>${fmtDate(m.expirationDate)}</b></span>` : ''}
              ${m.fideId ? `<span>FIDE <b class="mono">${esc(m.fideId)}</b> ${esc(m.fideCountry || '')}</span>` : ''}
              ${m.rank ? `<span>US Rank <b>#${m.rank}</b>${m.stateRank ? ` · State #${m.stateRank}` : ''}</span>` : ''}
            </div>
          </div>
          <div class="btn-row">
            <button type="button" id="rSetMine" class="${isMine ? '' : 'primary'}">${isMine ? '✓ My Profile' : 'Save as My Profile'}</button>
            <a class="btn-link" href="https://www.uschess.org/msa/MbrDtlMain.php?${m.id}" target="_blank" rel="noopener">Official USCF ↗</a>
          </div>
        </div>
        <div class="rating-tiles">
          ${ratings.map((r, i) => `<div class="tile ${i === 0 ? 'main' : ''}">
            <div class="lbl">${SYSTEMS[r.sys]}</div>
            <div class="val mono">${r.rating ?? '<span class="muted">—</span>'}${r.rating && r.isProvisional ? '<span class="small muted">P</span>' : ''}</div>
            <div class="sub">${r.rating ? [i === 0 ? uscfClass(r.rating) : (r.isProvisional ? `Provisional${r.gamesPlayed ? ` (${r.gamesPlayed})` : ''}` : 'Established'), r.floor ? `Floor ${r.floor}` : ''].filter(Boolean).join(' · ') : 'Unrated'}</div>
          </div>`).join('')}
        </div>
        ${regRating ? `<div class="class-note">Regular rating class: <b>${uscfClass(regRating)}</b></div>` : ''}
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Rating History</h3>
          <div class="chart-controls">
            <div class="seg-sm" id="rRange">
              ${[['all', 'All'], ['36', '3Y'], ['12', '1Y']].map(([v, l]) => `<button type="button" data-r="${v}" class="${this.chartRange === v ? 'active' : ''}">${l}</button>`).join('')}
            </div>
            <select id="rSys">${['R', 'Q', 'B', 'OR', 'OQ', 'OB'].map((s) => `<option value="${s}">${SYSTEMS[s]}</option>`).join('')}</select>
          </div>
        </div>
        <div class="chart-wrap">
          <div class="chart" id="rChart"></div>
          <div class="chart-tip" id="rChartTip" hidden></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Recent Rated Events</h3><span class="muted small">${sections.length} entries</span></div>
        ${sections.length ? `<div class="table-wrap"><table><thead><tr><th>Event</th><th>Date</th><th>Section</th><th>Type</th><th>Rating Change</th></tr></thead><tbody>
          ${sections.map((s) => {
            const rr = (s.ratingRecords || [])[0] || {};
            const d = rr.postRating != null && rr.preRating != null ? rr.postRating - rr.preRating : null;
            return `<tr>
              <td><b>${esc(titleCase(s.event?.name))}</b>${s.event?.stateCode ? ` <span class="muted">(${esc(s.event.stateCode)})</span>` : ''}</td>
              <td class="muted">${fmtDate(s.endDate || s.event?.endDate)}</td>
              <td>${esc(s.sectionName || '')}</td>
              <td><span class="mini-pill">${esc(SYSTEMS[rr.ratingSource || s.ratingSystem] || s.ratingSystem || '')}</span></td>
              <td class="mono">${rr.preRating != null ? `${rr.preRating} → <b>${rr.postRating ?? '?'}</b>` : (rr.postRating ?? '—')} ${d != null ? `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${d}</span>` : ''}</td>
            </tr>`;
          }).join('')}</tbody></table></div>` : '<p class="muted">No rated events on record.</p>'}
      </div>`;

    $('#rSetMine').onclick = () => {
      store.set('myUscfId', m.id);
      store.set('myUscfCache', m);
      this.renderChip();
      this.renderProfile({ member: m, supplements, sections });
      toast('Saved as your US Chess profile');
    };
    const sel = $('#rSys');
    const firstWithData = ['R', 'Q', 'B', 'OR', 'OQ', 'OB'].find((s) => supplements.some((x) => x.ratings.some((r) => r.source === s && r.rating)));
    if (firstWithData) sel.value = firstWithData;
    sel.onchange = () => this.renderChart(supplements, sel.value);
    $('#rRange').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-r]');
      if (!b) return;
      this.chartRange = b.dataset.r;
      $('#rRange').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
      this.renderChart(supplements, sel.value);
    });
    this.renderChart(supplements, sel.value);
  }

  renderChart(supplements, sys) {
    let pts = supplements
      .map((s) => ({ d: s.ratingSupplementDate, r: s.ratings.find((x) => x.source === sys)?.rating }))
      .filter((p) => p.r)
      .reverse();
    if (this.chartRange !== 'all') pts = pts.slice(-Number(this.chartRange));
    const el = $('#rChart');
    const tip = $('#rChartTip');
    if (pts.length < 2) {
      el.innerHTML = '<div class="empty-inline">Not enough rating history for this timeframe/system.</div>';
      return;
    }
    const W = 1000; const H = 240; const P = { l: 50, r: 34, t: 18, b: 30 };
    const min = Math.min(...pts.map((p) => p.r));
    const max = Math.max(...pts.map((p) => p.r));
    const lo = Math.floor((min - 25) / 50) * 50;
    const hi = Math.ceil((max + 25) / 50) * 50;
    const x = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
    const y = (r) => P.t + (1 - (r - lo) / (hi - lo || 1)) * (H - P.t - P.b);
    const step = Math.max(50, Math.ceil((hi - lo) / 5 / 50) * 50);
    let grid = '';
    for (let v = lo; v <= hi; v += step) {
      grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,0.06)"/>
        <text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    const labelEvery = Math.max(1, Math.ceil(pts.length / 8));
    const xl = pts.map((p, i) => ((i % labelEvery === 0 && (pts.length - 1 - i) >= Math.ceil(labelEvery * 0.6)) || i === pts.length - 1)
      ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${p.d.slice(0, 7)}</text>` : '').join('');
    const line = pts.map((p, i) => `${x(i)},${y(p.r)}`).join(' ');
    const gid = `rGrad-${sys}`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" id="rSvg">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#78b847" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#78b847" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}${xl}
      <polygon points="${x(0)},${H - P.b} ${line} ${x(pts.length - 1)},${H - P.b}" fill="url(#${gid})"/>
      <polyline points="${line}" fill="none" stroke="#78b847" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <line id="rCross" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" stroke="rgba(255,255,255,0.28)" stroke-dasharray="3 3" visibility="hidden"/>
      <circle id="rDot" cx="0" cy="0" r="5" fill="#78b847" stroke="#0f1216" stroke-width="2" visibility="hidden"/>
    </svg>`;
    const svg = $('#rSvg');
    const cross = $('#rCross');
    const dot = $('#rDot');
    svg.onpointermove = (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const frac = Math.max(0, Math.min(1, (px - P.l) / (W - P.l - P.r)));
      const idx = Math.round(frac * (pts.length - 1));
      const pt = pts[idx];
      cross.setAttribute('x1', x(idx)); cross.setAttribute('x2', x(idx));
      cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(idx)); dot.setAttribute('cy', y(pt.r));
      dot.setAttribute('visibility', 'visible');
      tip.innerHTML = `<span class="mono"><b>${pt.r}</b></span> · ${pt.d.slice(0, 7)}`;
      tip.style.left = `${Math.min(88, Math.max(12, (x(idx) / W) * 100))}%`;
      tip.hidden = false;
    };
    svg.onpointerleave = () => {
      tip.hidden = true;
      cross.setAttribute('visibility', 'hidden');
      dot.setAttribute('visibility', 'hidden');
    };
  }

  renderChip() {
    const m = store.get('myUscfCache');
    const chip = $('#myChip');
    if (!m) { chip.hidden = true; return; }
    const reg = (m.ratings || []).find((r) => r.ratingSystem === 'R');
    chip.hidden = false;
    chip.innerHTML = `<span class="chip-name">${esc(titleCase(m.firstName))}</span><span class="chip-rat mono">${reg?.rating ?? '—'}</span>`;
  }

  // ------------------------------------------------------------ tournaments
  bindTournaments() {
    const sel = $('#tState');
    STATES.forEach(([c, n]) => sel.insertAdjacentHTML('beforeend', `<option value="${c}">${n}</option>`));
    const saved = store.get('tFilters', {});
    if (saved.state) sel.value = saved.state;
    if (saved.zip) $('#tZip').value = saved.zip;
    this.page = 0;
    $('#tForm').onsubmit = (e) => { e.preventDefault(); this.page = 0; this.findTournaments(); };
    $('#tPager').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      this.page += +b.dataset.d;
      this.findTournaments();
      $('#view-tournaments').scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  extractTags(t) {
    const text = `${t.name} ${t.banner} ${t.info}`.toLowerCase();
    const tags = [];
    if (/online|zoom|chess\.com|lichess/.test(text)) tags.push({ label: 'Online', cls: 'tag-online' });
    else tags.push({ label: 'OTB', cls: 'tag-otb' });
    if (/fide/.test(text)) tags.push({ label: 'FIDE', cls: 'tag-fide' });
    if (/grand prix/.test(text)) tags.push({ label: 'Grand Prix', cls: 'tag-gp' });
    if (/scholastic|k-12|youth|junior/.test(text)) tags.push({ label: 'Scholastic', cls: 'tag-schol' });
    if (/blitz/.test(text)) tags.push({ label: 'Blitz', cls: 'tag-blitz' });
    return tags;
  }

  async findTournaments() {
    const params = new URLSearchParams({
      q: $('#tQ').value.trim(), state: $('#tState').value, online: $('#tOnline').value, page: this.page,
    });
    const zip = $('#tZip').value.trim();
    if (zip) { params.set('zip', zip); params.set('miles', $('#tMiles').value); }
    if ($('#tFide').checked) params.set('fide', '1');
    store.set('tFilters', { state: $('#tState').value, zip });
    const out = $('#tResults');
    const meta = $('#tMeta');
    out.innerHTML = '<div class="card"><span class="spinner"></span>Searching upcoming US Chess tournaments…</div>';
    meta.textContent = '';
    $('#tPager').innerHTML = '';
    try {
      const { items, hasNext } = await getJson(`/api/uscf/tournaments?${params}`);
      meta.textContent = items.length ? `Showing ${items.length} events · Page ${this.page + 1}` : '';
      if (!items.length) {
        out.innerHTML = '<div class="card muted">No upcoming tournaments match those filters. Try a wider radius or another state.</div>';
        return;
      }
      out.innerHTML = items.map((t) => {
        const tags = this.extractTags(t);
        const showBanner = t.banner && !tags.some((tg) => tg.label.toLowerCase() === t.banner.trim().toLowerCase());
        return `<article class="t-card">
          <div class="t-tags">
            ${tags.map((tg) => `<span class="t-pill ${tg.cls}">${tg.label}</span>`).join('')}
            ${showBanner ? `<span class="t-banner">${esc(t.banner)}</span>` : ''}
          </div>
          <h3><a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.name)}</a></h3>
          <div class="t-date">${t.dates.map((d) => esc(d.text)).join(' – ') || 'See event details'}</div>
          <div class="t-loc">${esc(t.location || 'Location TBA')}${t.organizer ? ` · <span class="muted">${esc(t.organizer)}</span>` : ''}</div>
          <div class="t-info">${esc(t.info)}</div>
          <div class="t-foot"><a class="btn-link" href="${esc(t.url)}" target="_blank" rel="noopener">Details &amp; Registration ↗</a></div>
        </article>`;
      }).join('');
      $('#tPager').innerHTML = `${this.page > 0 ? '<button type="button" data-d="-1">← Previous</button>' : ''}<span class="muted" style="align-self:center">Page ${this.page + 1}</span>${hasNext ? '<button type="button" data-d="1">Next →</button>' : ''}`;
    } catch (e) { out.innerHTML = `<div class="card down">${esc(e.message)}</div>`; }
  }
}
