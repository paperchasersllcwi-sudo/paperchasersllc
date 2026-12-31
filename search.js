/* Site search. Runs entirely in the visitor's browser; search words are never sent anywhere. */
(function () {
  var row = document.querySelector('.site-header .header-row');
  if (!row) return;
  var index = null, loading = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  var btn = el('button', 'search-toggle');
  btn.type = 'button';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'site-search');
  btn.setAttribute('aria-label', 'Search this site');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span>Search</span>';

  var panel = el('div', 'search-panel');
  panel.id = 'site-search';
  panel.hidden = true;
  var box = el('div', 'wrap');
  var input = el('input', 'search-input');
  input.type = 'search';
  input.placeholder = 'Search articles or subjects, such as eviction or expungement';
  input.setAttribute('aria-label', 'Search articles or subjects');
  var status = el('p', 'search-status');
  status.setAttribute('role', 'status');
  var list = el('ul', 'search-results');
  box.append(input, status, list);
  panel.appendChild(box);

  var menu = row.querySelector('.menu');
  row.insertBefore(btn, row.querySelector('.header-actions') || menu);
  row.parentNode.appendChild(panel);

  function load() {
    if (!loading) {
      loading = fetch('search-index.json')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) { index = data; run(); })
        .catch(function () { loading = null; status.textContent = 'Search is unavailable right now. Please try again.'; });
    }
  }

  function open(show) {
    panel.hidden = !show;
    btn.setAttribute('aria-expanded', String(show));
    if (show) { if (menu) menu.open = false; input.focus(); load(); }
  }

  function snippet(text, word) {
    var at = Math.max(0, text.toLowerCase().indexOf(word) - 60);
    return (at ? '…' : '') + text.slice(at, at + 160).trim() + '…';
  }

  function run() {
    list.textContent = '';
    var words = input.value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; });
    if (!words.length) { status.textContent = ''; return; }
    if (!index) { status.textContent = 'Loading…'; return; }
    var hits = [];
    index.forEach(function (e) {
      var score = 0;
      var all = words.every(function (w) {
        // match from the start of a word, so "owi" does not match "following"
        var re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        var s = (re.test(e.t) ? 20 : 0) + (re.test(e.h) ? 6 : 0) + (re.test(e.d) ? 4 : 0) + (re.test(e.b) ? 1 : 0);
        score += s;
        return s > 0;
      });
      if (all) hits.push({ e: e, score: score + (e.k === 'Article' ? 2 : 0) });
    });
    hits.sort(function (a, b) { return b.score - a.score; });
    status.textContent = hits.length
      ? (hits.length > 12 ? 'Top 12 of ' + hits.length + ' results' : hits.length + (hits.length === 1 ? ' result' : ' results'))
      : 'No results. Try a different or shorter word.';
    hits.slice(0, 12).forEach(function (h) {
      var li = el('li'), a = el('a');
      a.href = h.e.u;
      a.append(el('span', 'search-title', h.e.t), el('span', 'search-kind', h.e.k),
        el('span', 'search-snip', h.e.d || snippet(h.e.b, words[0])));
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  btn.addEventListener('click', function () { open(panel.hidden); });
  input.addEventListener('input', run);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); }
  });
  document.addEventListener('click', function (ev) {
    if (!panel.hidden && !panel.contains(ev.target) && !btn.contains(ev.target)) open(false);
  });
})();
