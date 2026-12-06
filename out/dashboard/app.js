// Token Radar dashboard (model radar-2). Reads window.RADAR from data.js beside this folder
// and renders the ranked board, the model card, the live-token set and a detail view per protocol.
// No network: every number on the page comes from data.js. The page recomputes each row's implied
// value from the row's own figures (TVL x comps x growth x maturity) and shows the arithmetic,
// so the page's code and board.json are visibly the same model.
(function () {
  'use strict';
  var R = window.RADAR, board = document.getElementById('board');
  if (!R || !R.rows) { board.innerHTML = '<p class="err">data.js did not load — open this page from the output folder.</p>'; return; }
  var M = R.model;

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function money(v) { if (v == null || !isFinite(v)) return '—'; var a = Math.abs(v), u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]; for (var i = 0; i < 4; i++) if (a >= u[i][0]) { var n = v / u[i][0]; return '$' + (n >= 100 ? (Math.round(n * 10) / 10) : (Math.round(n * 100) / 100)) + u[i][1]; } return '$' + Math.round(v); }
  function full(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function pct(v, d) { if (v == null || !isFinite(v)) return '—'; return (v > 0 ? '+' : '') + v.toFixed(d == null ? 1 : d) + '%'; }
  function cls(v) { return v == null ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }
  function age(v) { if (v == null) return 'unknown'; return v >= 365 ? (v / 365).toFixed(1) + 'y' : v + 'd'; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function chains(r, n) { var c = r.chains || []; if (!c.length) return '—'; return esc(c.slice(0, n || 2).join(' · ')) + (c.length > (n || 2) ? ' +' + (c.length - (n || 2)) : ''); }

  /* ---------- the model, recomputed on the page ---------- */
  function growthPct(r) { return clamp(r.change_7d == null ? 0 : r.change_7d, M.growth_floor, M.growth_cap); }
  function ageUsed(r) { return r.age_days == null ? M.unknown_age_days : r.age_days; }
  function implied(r) { return Math.max(1, Math.round(r.tvl_usd * r.comps_multiple * r.growth_multiplier * r.maturity_multiplier)); }
  function compsInfo(r) { var m = R.comps[r.category]; if (m != null) return { mult: m, n: R.comps_n[r.category] || 0, src: 'category' }; return { mult: R.comps_overall, n: 0, src: 'market' }; }

  var rows = R.rows.map(function (r) { r._imp = implied(r); return r; });
  var bySlug = {}; rows.forEach(function (r) { bySlug[r.slug] = r; });
  var cats = [], chainsAll = [];
  rows.forEach(function (r) { if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category); (r.chains || []).forEach(function (c) { if (chainsAll.indexOf(c) < 0) chainsAll.push(c); }); });
  cats.sort(); chainsAll.sort();

  /* ---------- state ---------- */
  var st = { q: '', cat: '', chain: '', scope: 'all', min: 0, sort: 'rank', dir: 1 };

  /* ---------- shell ---------- */
  var top3 = rows.slice(0, 3);
  var compsRows = Object.keys(R.comps).map(function (c) { return { c: c, m: R.comps[c], n: R.comps_n[c] || 0 }; }).sort(function (a, b) { return b.m - a.m; });
  var V = R.validation;
  board.innerHTML =
    '<div class="shell">' +
    '<a class="skip" href="#board-table">Skip to the board</a>' +
    '<header class="mast"><div><div class="eyebrow">Token Radar · model ' + esc(R.model_version) + '</div>' +
    '<h1>Pre-token protocols, ranked by implied value</h1>' +
    '<p>Every protocol on the snapshot watchlist, plus the early pre-token radar below it. ' +
    'Implied value is the snapshot&rsquo;s own model — TVL priced off live-token comps — <b>not a price target</b>. ' +
    'As of <b>' + esc(R.as_of) + '</b>, DefiLlama snapshot.</p></div>' +
    '<div class="stats">' +
    '<div class="stat hot"><b>' + R.board_size + '</b><span>ranked</span></div>' +
    '<div class="stat"><b>' + R.watchlist_size + '</b><span>watchlist</span></div>' +
    '<div class="stat"><b>' + R.early_size + '</b><span>early radar</span></div>' +
    '<div class="stat"><b>' + R.live_size + '</b><span>live, set aside</span></div>' +
    '</div></header>' +

    '<section class="top3" aria-label="Top three by implied value">' +
    top3.map(function (r, i) {
      return '<button class="pick' + (i === 0 ? ' first' : '') + '" data-slug="' + esc(r.slug) + '">' +
        '<span class="rank">#' + r.rank + '</span><span class="who"><b>' + esc(r.name) + '</b>' +
        '<span class="cat">' + esc(r.category || 'Uncategorised') + ' · ' + chains(r, 3) + '</span>' +
        '<span class="val">' + money(r._imp) + '</span>' +
        '<span class="meta"><span>TVL <span class="num">' + money(r.tvl_usd) + '</span></span>' +
        '<span>7d <span class="num ' + cls(r.change_7d) + '">' + pct(r.change_7d) + '</span></span>' +
        '<span>Age <span class="num">' + age(r.age_days) + '</span></span></span></span></button>';
    }).join('') + '</section>' +

    '<div class="main"><aside class="card model" aria-label="The model">' +
    '<h2>The model <span class="tag">' + esc(R.model_version) + '</span></h2>' +
    '<div class="formula">implied = <b>TVL</b> × <b>comps</b>[category]<br>' +
    '× (1 + ' + M.growth_weight + ' × clamp(7d, ' + M.growth_floor + '%, +' + M.growth_cap + '%))<br>' +
    '× (' + M.maturity_floor + ' + ' + M.maturity_range + ' × min(age, ' + M.maturity_days + 'd) / ' + M.maturity_days + 'd)<br>' +
    '<i>age unknown → ' + M.unknown_age_days + 'd · at least ' + M.min_comps_per_category + ' comps per category, else the market median</i></div>' +
    '<h3>Comps — median mcap / TVL of live tokens</h3>' +
    '<table><thead><tr><th>Category</th><th>Multiple</th><th>n</th></tr></thead><tbody>' +
    '<tr><td>All categories (market)</td><td><span class="num">' + R.comps_overall.toFixed(4) + '</span></td><td class="num">—</td></tr>' +
    compsRows.map(function (x) { return '<tr><td>' + esc(x.c) + '</td><td><span class="num">' + x.m.toFixed(4) + '</span></td><td class="num">' + x.n + '</td></tr>'; }).join('') +
    '</tbody></table>' +
    '<h3>Held-out validation</h3>' +
    '<div class="val-line"><b>' + V.median_ape_pct + '%</b><span>median error on ' + V.val_n + ' held-out live tokens (fit on ' + V.fit_n + ')</span></div>' +
    '<div class="val-line"><b>' + V.within_2x_pct + '%</b><span>predicted within 2× of the real market cap</span></div>' +
    '<div class="val-line"><b>' + V.within_3x_pct + '%</b><span>predicted within 3× of the real market cap</span></div>' +
    '<p class="note"><b>Honest reading:</b> held-out guesses are typically off by about 2×. Use this board to <b>order</b> protocols and size farm effort — never as a price.</p>' +
    '<p class="note">Coverage: the board holds all ' + R.watchlist_size + ' watchlist slugs. The Watchlist filter below shows exactly those ' + R.watchlist_size + '; Early shows the ' + R.early_size + ' pre-token protocols below the floor.</p>' +
    '</aside>' +

    '<section class="card board" aria-label="Ranked board"><div class="filters">' +
    '<div class="field"><label for="f-q">Search</label><input id="f-q" type="search" placeholder="Name, slug, category, chain…" autocomplete="off"></div>' +
    '<div class="field"><label for="f-cat">Category</label><select id="f-cat"><option value="">All categories</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="f-chain">Chain</label><select id="f-chain"><option value="">All chains</option>' + chainsAll.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label>Scope</label><div class="tabs" role="group" aria-label="Scope">' +
    '<button data-scope="all" aria-pressed="true">All ' + R.board_size + '</button>' +
    '<button data-scope="watchlist" aria-pressed="false">Watchlist ' + R.watchlist_size + '</button>' +
    '<button data-scope="early" aria-pressed="false">Early ' + R.early_size + '</button></div></div>' +
    '<div class="field"><label for="f-min">Min implied ($M)</label><input id="f-min" type="number" min="0" step="1" placeholder="0"></div>' +
    '<span class="count" id="count"></span></div>' +
    '<div class="scope-note">Watchlist = the snapshot&rsquo;s ' + R.watchlist_size + ' watchlist slugs · Early = the ' + R.early_size + ' pre-token protocols below the floor. Click a column to sort; click a row for the full detail and farm plan.</div>' +
    '<div class="table-wrap"><table class="board-t" id="board-table"><thead><tr>' +
    '<th><button data-k="rank">Rank <span class="arr"></span></button></th>' +
    '<th><button data-k="name">Protocol <span class="arr"></span></button></th>' +
    '<th><button data-k="category">Category <span class="arr"></span></button></th>' +
    '<th class="r"><button data-k="tvl">TVL <span class="arr"></span></button></th>' +
    '<th class="r"><button data-k="chg">7d <span class="arr"></span></button></th>' +
    '<th class="r"><button data-k="imp">Implied value <span class="arr"></span></button></th>' +
    '</tr></thead><tbody id="tbody"></tbody></table></div>' +
    '<div class="empty" id="empty" hidden><p>No protocol matches these filters.</p><button id="reset">Clear all filters</button></div>' +
    '</section></div>' +

    '<section class="live" aria-label="Live tokens"><div class="live-head"><div><h2>Live tokens — already trading, never ranked</h2>' +
    '<p>These ' + R.live_size + ' protocols have a token, so the market sets their value. They are the comps the model is calibrated on — shown here with their <b>real market caps</b>, kept out of the ranking on purpose.</p></div></div>' +
    '<div class="card"><div class="table-wrap"><table class="live-t"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th class="r">TVL</th><th class="r">Market cap</th><th class="r">Mcap / TVL</th><th class="r">7d</th></tr></thead><tbody>' +
    R.live.map(function (p, i) {
      return '<tr><td class="num muted">' + (i + 1) + '</td><td class="name"><b>' + esc(p.name) + '</b><span>' + chains(p, 2) + '</span></td>' +
        '<td><span class="chip">' + esc(p.category || 'Uncategorised') + '</span></td>' +
        '<td class="r num">' + money(p.tvl_usd) + '</td><td class="r mcap"><b>' + money(p.mcap_usd) + '</b></td>' +
        '<td class="r num">' + (p.mcap_usd != null && p.tvl_usd > 0 ? (p.mcap_usd / p.tvl_usd).toFixed(2) + '×' : '—') + '</td>' +
        '<td class="r num ' + cls(p.change_7d) + '">' + pct(p.change_7d) + '</td></tr>';
    }).join('') + '</tbody></table></div></div></section>' +

    '<footer class="foot"><b>Token Radar · model ' + esc(R.model_version) + ' · as of ' + esc(R.as_of) + '.</b> ' +
    'Implied value is a model estimate from the snapshot&rsquo;s own figures — TVL, 7-day growth and age — calibrated on live-token comps. ' +
    'It is not a valuation, a price target or investment advice. Farm plans assume a small, dedicated wallet and only funds you can afford to lose; ' +
    'always claim from links the protocol itself publishes.</footer>' +
    '</div>' +
    '<div class="modal" id="modal" hidden><div class="sheet" role="dialog" aria-modal="true" id="sheet"></div></div>';

  /* ---------- filtering + sorting + table ---------- */
  var tbody = $('#tbody'), countEl = $('#count'), emptyEl = $('#empty');
  var sortKey = { rank: function (r) { return r.rank; }, name: function (r) { return r.name.toLowerCase(); }, category: function (r) { return (r.category || '').toLowerCase(); }, tvl: function (r) { return r.tvl_usd; }, chg: function (r) { return r.change_7d == null ? -1e9 : r.change_7d; }, imp: function (r) { return r._imp; } };
  function filtered() {
    var q = st.q.trim().toLowerCase();
    return rows.filter(function (r) {
      if (st.scope === 'watchlist' && !r.watchlist) return false;
      if (st.scope === 'early' && r.watchlist) return false;
      if (st.min > 0 && r._imp < st.min * 1e6) return false;
      if (st.cat && r.category !== st.cat) return false;
      if (st.chain && (r.chains || []).indexOf(st.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function render() {
    var list = filtered().sort(function (a, b) { var k = sortKey[st.sort], x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : a.rank - b.rank) * st.dir; });
    var max = list.length ? list[0]._imp : 1;
    // keep the bar scale honest: scale against the largest implied value in view
    list.forEach(function (r) { if (r._imp > max) max = r._imp; });
    countEl.innerHTML = 'Showing <b>' + list.length + '</b> of ' + rows.length;
    emptyEl.hidden = list.length > 0;
    tbody.innerHTML = list.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (r.rank <= 3 ? 'top' : '') + '" tabindex="0">' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b><span>' + chains(r, 2) + '</span></td>' +
        '<td><span class="chip">' + esc(r.category || 'Uncategorised') + '</span></td>' +
        '<td class="tvl num">' + money(r.tvl_usd) + '</td>' +
        '<td class="chg num ' + cls(r.change_7d) + '">' + pct(r.change_7d) + '</td>' +
        '<td class="imp"><b>' + money(r._imp) + '</b><span class="bar"><i style="width:' + Math.max(2, Math.round(r._imp / max * 100)) + '%"></i></span></td></tr>';
    }).join('');
    document.querySelectorAll('#board-table thead button').forEach(function (b) {
      b.querySelector('.arr').textContent = b.getAttribute('data-k') === st.sort ? (st.dir === 1 ? '▲' : '▼') : '';
      b.parentElement.setAttribute('aria-sort', b.getAttribute('data-k') === st.sort ? (st.dir === 1 ? 'ascending' : 'descending') : 'none');
    });
  }
  $('#f-q').addEventListener('input', function (e) { st.q = e.target.value; render(); });
  $('#f-cat').addEventListener('change', function (e) { st.cat = e.target.value; render(); });
  $('#f-chain').addEventListener('change', function (e) { st.chain = e.target.value; render(); });
  $('#f-min').addEventListener('input', function (e) { st.min = parseFloat(e.target.value) || 0; render(); });
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      st.scope = b.getAttribute('data-scope');
      document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      render();
    });
  });
  document.querySelectorAll('#board-table thead button').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-k');
      if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = (k === 'rank' || k === 'name' || k === 'category') ? 1 : -1; }
      render();
    });
  });
  $('#reset').addEventListener('click', function () {
    st = { q: '', cat: '', chain: '', scope: 'all', min: 0, sort: 'rank', dir: 1 };
    $('#f-q').value = ''; $('#f-cat').value = ''; $('#f-chain').value = ''; $('#f-min').value = '';
    document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-scope') === 'all' ? 'true' : 'false'); });
    render();
  });

  /* ---------- detail view ---------- */
  var modal = $('#modal'), sheet = $('#sheet');
  function stepParts(s) {
    var i = s.indexOf(' Cost: '); if (i < 0) return { text: s, cost: '', time: '' };
    var text = s.slice(0, i), rest = s.slice(i + 7), j = rest.indexOf(' Time: ');
    if (j < 0) return { text: text, cost: rest.replace(/\.$/, ''), time: '' };
    return { text: text, cost: rest.slice(0, j).replace(/\.$/, ''), time: rest.slice(j + 7).replace(/\.$/, '') };
  }
  function openDetail(slug) {
    var r = bySlug[slug]; if (!r) return;
    var ci = compsInfo(r), gp = growthPct(r), au = ageUsed(r);
    var base = r.tvl_usd * r.comps_multiple, afterG = base * r.growth_multiplier, comp = implied(r);
    var delta = (comp - r.implied_value_usd) / r.implied_value_usd * 100;
    sheet.innerHTML =
      '<div class="sheet-head"><div><div class="rankline">Rank #' + r.rank + ' · ' + esc(r.category || 'Uncategorised') + ' · pre-token</div>' +
      '<h2>' + esc(r.name) + '</h2><div class="sub">' + chains(r, 8) + (r.listed_at ? ' · listed ' + esc(r.listed_at) : '') + '</div></div>' +
      '<button class="close" id="close" aria-label="Close detail">✕</button></div>' +
      '<div class="kv">' +
      '<div><span>TVL</span><b>' + full(r.tvl_usd) + '</b><small>' + money(r.tvl_usd) + ' locked</small></div>' +
      '<div><span>7-day growth</span><b class="' + cls(r.change_7d) + '">' + pct(r.change_7d, 2) + '</b><small>clamped to ' + pct(gp, 2) + ' for the model</small></div>' +
      '<div><span>Age</span><b>' + age(r.age_days) + '</b><small>' + (r.age_days == null ? 'unknown — model uses ' + M.unknown_age_days + 'd' : 'listed ' + esc(r.listed_at || '')) + '</small></div>' +
      '<div><span>Comps multiple</span><b>' + r.comps_multiple.toFixed(4) + '×</b><small>' + (ci.src === 'category' ? esc(r.category) + ' median, n=' + ci.n : 'no category comps — market median used') + '</small></div>' +
      '<div><span>Growth × maturity</span><b>' + r.growth_multiplier.toFixed(4) + ' × ' + r.maturity_multiplier.toFixed(4) + '</b><small>age used: ' + au + 'd</small></div>' +
      '<div><span>Implied value</span><b>' + money(comp) + '</b><small>recomputed on this page</small></div>' +
      '</div>' +
      '<div class="sec"><h3>Implied value, step by step</h3><div class="eq">' +
      '<div><span>TVL × comps multiple</span><b>' + money(r.tvl_usd) + ' × ' + r.comps_multiple.toFixed(4) + ' = ' + money(base) + '</b></div>' +
      '<div><span>× growth multiplier (' + pct(gp, 2) + ' × ' + M.growth_weight + ')</span><b>' + money(afterG) + '</b></div>' +
      '<div><span>× maturity multiplier (' + au + 'd)</span><b>' + money(comp) + '</b></div>' +
      '<div class="total"><span>Recomputed implied value</span><b>' + full(comp) + '</b></div>' +
      '<div><span>Board value (board.json)</span><b>' + full(r.implied_value_usd) + ' <span class="delta">Δ ' + (delta >= 0 ? '+' : '') + delta.toFixed(3) + '% — stored multipliers are rounded to 4 decimals</span></b></div>' +
      '</div></div>' +
      '<div class="sec"><h3>Farm plan — 8 steps</h3><ol class="steps">' +
      (r.farm_steps || []).map(function (s) { var p = stepParts(s); return '<li><div><p>' + esc(p.text) + '</p><div class="meta">' + (p.cost ? '<span class="pill cost">Cost: ' + esc(p.cost) + '</span>' : '') + (p.time ? '<span class="pill time">Time: ' + esc(p.time) + '</span>' : '') + '</div></div></li>'; }).join('') +
      '</ol></div>';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#close').focus();
  }
  function closeDetail() { modal.hidden = true; document.body.style.overflow = ''; }
  tbody.addEventListener('click', function (e) { var tr = e.target.closest('tr'); if (tr) openDetail(tr.getAttribute('data-slug')); });
  tbody.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var tr = e.target.closest('tr'); if (tr) openDetail(tr.getAttribute('data-slug')); } });
  document.querySelectorAll('.pick').forEach(function (b) { b.addEventListener('click', function () { openDetail(b.getAttribute('data-slug')); }); });
  modal.addEventListener('click', function (e) { if (e.target === modal) closeDetail(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeDetail(); });
  sheet.addEventListener('click', function (e) { if (e.target.id === 'close') closeDetail(); });

  render();
  board.setAttribute('aria-busy', 'false');
})();
