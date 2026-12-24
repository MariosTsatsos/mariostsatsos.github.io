/* CoLearning Wiki: reading progress, flashcards, map view and search.
   Everything is saved in this browser only (localStorage). Nothing is sent anywhere.
   Sections: 1 settings, 2 storage, 3 numbers, 4 progress boxes, 5 entry page,
             6 flashcards, 7 main page, 8 study page, 9 search and reset, 10 Christmas logo */
(function () {
  'use strict';

  // ---- 1. Settings
  var POINTS_READ = 10;   // points for an entry marked as read
  var POINTS_CARD = 2;    // points for a flashcard marked "Knew it"
  var LEVELS = 5;         // levels are equal steps between no points and all points
  var XMAS_FROM = [12, 1]; // month and day on which the Christmas logo starts
  var XMAS_TO = [1, 6];    // month and day of its last day
  var root = document.body.getAttribute('data-root') || '';
  var slug = document.body.getAttribute('data-slug') || '';
  var D = window.CW || {entries: []};

  // ---- 2. Storage (this browser only)
  function get(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem('cw.' + key)); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function set(key, value) { try { localStorage.setItem('cw.' + key, JSON.stringify(value)); } catch (e) {} }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function touch() {   // remembers that something was studied today, for the days-in-a-row count
    var days = get('days', []);
    if (days[days.length - 1] !== today()) { days.push(today()); set('days', days.slice(-400)); }
  }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // ---- 3. Numbers
  function totals() {
    var read = get('read', {}), cards = get('cards', {}), nCards = 0, known = 0, nRead = 0;
    D.entries.forEach(function (e) {
      if (read[e.s]) nRead++;
      e.c.forEach(function (_, i) { nCards++; if (cards[e.s + '#' + i] === 'known') known++; });
    });
    var points = POINTS_READ * nRead + POINTS_CARD * known;
    var max = POINTS_READ * D.entries.length + POINTS_CARD * nCards;
    var level = max ? Math.min(LEVELS, 1 + Math.floor((LEVELS - 1) * points / max)) : 1;
    var nextAt = level < LEVELS ? Math.ceil(level * max / (LEVELS - 1)) : max;
    return {read: read, nRead: nRead, nEntries: D.entries.length, known: known, nCards: nCards, points: points, max: max, level: level, nextAt: nextAt};
  }
  function dayNumber(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; }
  function streak() {   // days in a row, ending today
    var days = get('days', []), n = 0, t = dayNumber(today());
    for (var i = days.length - 1; i >= 0; i--) { if (dayNumber(days[i]) === t - n) n++; else break; }
    return n;
  }

  // ---- 4. Progress boxes (sidebar on every page, large box on the main page)
  function bar(part, whole) {
    return '<div class="bar"><i style="width:' + (whole ? Math.round(100 * part / whole) : 0) + '%"></i></div>';
  }
  function renderProgress() {
    var t = totals(), s = streak();
    var mini = document.getElementById('pmini');
    if (mini) {
      mini.innerHTML = '<div>Read ' + t.nRead + ' of ' + t.nEntries + '</div>' + bar(t.nRead, t.nEntries) +
        '<div>Cards known ' + t.known + ' of ' + t.nCards + '</div>' + bar(t.known, t.nCards) +
        '<div>Level ' + t.level + ' of ' + LEVELS + (s > 1 ? ' · ' + s + ' days in a row' : '') + '</div>';
    }
    document.querySelectorAll('#side-entries a').forEach(function (a) { a.classList.toggle('done', !!t.read[a.getAttribute('data-s')]); });
    document.querySelectorAll('#mapsvg .node').forEach(function (n) { n.classList.toggle('read', !!t.read[n.getAttribute('data-s')]); });
    var big = document.getElementById('pbig');
    if (!big) return;
    var next = D.entries.filter(function (e) { return !t.read[e.s]; })[0], last = get('last', null);
    big.innerHTML = '<p><b>Your progress</b> · <span id="plevel">Level ' + t.level + ' of ' + LEVELS + '</span> · <span id="ppoints">' + t.points + ' of ' + t.max + ' points</span>' +
      (t.level < LEVELS ? ' · next level at ' + t.nextAt + ' points' : ' · top level reached') + '</p>' + bar(t.points, t.max) +
      '<p id="pcounts">Read ' + t.nRead + ' of ' + t.nEntries + ' entries · ' + t.known + ' of ' + t.nCards + ' flashcards known' + (s > 1 ? ' · ' + s + ' days in a row' : '') + '</p>' +
      '<p>' + (next ? 'Next to read: <a id="pnext" href="concepts/' + next.s + '.html">' + esc(next.t) + '</a>' : 'Every entry is marked as read.') +
      (last ? ' · Continue: <a id="plast" href="concepts/' + last.s + '.html">' + esc(last.t) + '</a>' : '') + ' · <a href="study.html">Flashcards</a></p>' +
      '<p class="small">Saved in this browser only. <button id="reset" class="btn" type="button">Reset my progress</button></p>';
  }

  // ---- 5. Entry page: "Mark as read" and the bookmark for "Continue"
  function setupEntry() {
    var button = document.getElementById('mark-read');
    if (!slug || !button) return;
    var me = D.entries.filter(function (e) { return e.s === slug; })[0];
    set('last', {s: slug, t: me ? me.t : document.title});
    function paint() {
      var on = !!get('read', {})[slug];
      button.textContent = on ? 'Read ✓ (undo)' : 'Mark as read';
      button.classList.toggle('on', on);
    }
    button.addEventListener('click', function () {
      var read = get('read', {});
      if (read[slug]) delete read[slug]; else { read[slug] = today(); touch(); }
      set('read', read); paint(); renderProgress();
    });
    paint();
  }

  // ---- 6. Flashcards: the two buttons under an answer
  function gradeButtons(key, onDone) {
    var wrap = document.createElement('div');
    wrap.className = 'grade';
    [['known', 'Knew it'], ['again', 'Did not know']].forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + g[0]; b.textContent = g[1];
      b.addEventListener('click', function () {
        var cards = get('cards', {}); cards[key] = g[0]; set('cards', cards); touch(); onDone(g[0]);
      });
      wrap.appendChild(b);
    });
    return wrap;
  }
  function setupCards() {
    document.querySelectorAll('.cards').forEach(function (box) {
      var s = box.getAttribute('data-slug');
      box.querySelectorAll('details.card').forEach(function (card) {
        var key = s + '#' + card.getAttribute('data-i');
        function paint(state) { card.classList.remove('known', 'again'); if (state) card.classList.add(state); }
        paint(get('cards', {})[key]);
        card.querySelector('.ans').appendChild(gradeButtons(key, function (state) { paint(state); renderProgress(); }));
      });
    });
  }

  // ---- 7. Main page: switch between the list and the map
  function setupMain() {
    var list = document.getElementById('view-list'), map = document.getElementById('view-map');
    if (!list || !map) return;
    function show(view) {
      list.hidden = view === 'map'; map.hidden = view !== 'map';
      document.querySelectorAll('.switch .btn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-view') === view); });
      set('view', view);
    }
    document.querySelectorAll('.switch .btn').forEach(function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-view')); });
    });
    show(location.hash === '#map' ? 'map' : get('view', 'list'));
    window.addEventListener('hashchange', function () { if (location.hash === '#map') show('map'); });
    var svg = document.getElementById('mapsvg');   // pointing at a circle highlights its links
    svg.querySelectorAll('.node').forEach(function (n) {
      var s = n.getAttribute('data-s');
      n.addEventListener('mouseenter', function () {
        svg.classList.add('dim'); n.classList.add('hot');
        svg.querySelectorAll('line').forEach(function (l) {
          var a = l.getAttribute('data-a'), b = l.getAttribute('data-b');
          if (a !== s && b !== s) return;
          l.classList.add('hot');
          var other = svg.querySelector('.node[data-s="' + (a === s ? b : a) + '"]');
          if (other) other.classList.add('hot');
        });
      });
      n.addEventListener('mouseleave', function () {
        svg.classList.remove('dim');
        svg.querySelectorAll('.hot').forEach(function (x) { x.classList.remove('hot'); });
      });
    });
  }

  // ---- 8. Study page: one card at a time, across all entries
  function setupStudy() {
    var box = document.getElementById('study');
    if (!box) return;
    var onlyRead = get('onlyread', false), deck = [], at = 0;
    function rank(state) { return state === 'again' ? 0 : state === 'known' ? 2 : 1; }
    function build() {
      var cards = get('cards', {}), read = get('read', {});
      deck = [];
      D.entries.forEach(function (e) {
        if (onlyRead && !read[e.s]) return;
        e.c.forEach(function (c, i) { deck.push({s: e.s, t: e.t, key: e.s + '#' + i, q: c[0], a: c[1], state: cards[e.s + '#' + i]}); });
      });
      deck.sort(function (x, y) { return rank(x.state) - rank(y.state); });
      at = 0;
    }
    function wire() {
      var only = document.getElementById('onlyread'), again = document.getElementById('again');
      if (only) only.addEventListener('change', function () { onlyRead = only.checked; set('onlyread', onlyRead); build(); draw(); });
      if (again) again.addEventListener('click', function () { build(); draw(); });
    }
    function draw() {
      var t = totals();
      var head = '<p class="small">Cards you did not know come first, then new cards, then the ones you knew. <span id="sknown">' + t.known + ' of ' + t.nCards + ' known.</span></p>' +
        '<p class="small"><label><input type="checkbox" id="onlyread"' + (onlyRead ? ' checked' : '') + '> Only entries I have marked as read</label></p>';
      if (!deck.length) { box.innerHTML = head + '<p>No cards to show. Mark an entry as read, or untick the box.</p>'; wire(); return; }
      if (at >= deck.length) { box.innerHTML = head + '<p><b>Deck finished.</b></p><button class="btn" id="again" type="button">Go through the deck again</button>'; wire(); return; }
      var c = deck[at];
      box.innerHTML = head + '<div class="bigcard"><div class="small" id="scount">Card ' + (at + 1) + ' of ' + deck.length + ' · from <a href="concepts/' + c.s + '.html">' + esc(c.t) + '</a></div>' +
        '<div class="q">' + c.q + '</div><div class="a" hidden>' + c.a + '</div><button class="btn" id="show" type="button">Show answer</button></div>';
      wire();
      document.getElementById('show').addEventListener('click', function () {
        var card = box.querySelector('.bigcard');
        card.querySelector('.a').hidden = false; this.remove();
        card.appendChild(gradeButtons(c.key, function () { at++; renderProgress(); draw(); }));
      });
    }
    build(); draw();
  }

  // ---- 9. Search box and "Reset my progress"
  function setupSearch() {
    var q = document.getElementById('q'), hits = document.getElementById('hits');
    if (!q) return;
    function show() {
      var s = q.value.trim().toLowerCase();
      hits.innerHTML = '';
      if (!s) { hits.style.display = 'none'; return; }
      var found = D.entries.filter(function (e) { return (e.t + ' ' + e.sum).toLowerCase().indexOf(s) >= 0; }).slice(0, 8);
      found.forEach(function (e) {
        var li = document.createElement('li'), a = document.createElement('a'), sm = document.createElement('small');
        a.href = root + 'concepts/' + e.s + '.html'; a.textContent = e.t; sm.textContent = e.sum;
        a.appendChild(sm); li.appendChild(a); hits.appendChild(li);
      });
      hits.style.display = found.length ? 'block' : 'none';
    }
    q.addEventListener('input', show); q.addEventListener('focus', show);
    document.addEventListener('click', function (ev) { if (!ev.target.closest('.search')) hits.style.display = 'none'; });
  }
  document.addEventListener('click', function (ev) {
    if (ev.target.id !== 'reset') return;
    if (!window.confirm('Remove your reading progress and flashcard answers from this browser?')) return;
    ['read', 'cards', 'days', 'last', 'view', 'onlyread'].forEach(function (k) { try { localStorage.removeItem('cw.' + k); } catch (e) {} });
    location.reload();
  });

  // ---- 10. Christmas logo: between XMAS_FROM and XMAS_TO the header logo and the browser tab icon change
  function inSeason(d) {
    var n = (d.getMonth() + 1) * 100 + d.getDate();   // 24 December becomes 1224
    var from = XMAS_FROM[0] * 100 + XMAS_FROM[1], to = XMAS_TO[0] * 100 + XMAS_TO[1];
    return from <= to ? (n >= from && n <= to) : (n >= from || n <= to);   // the second form covers a season that runs over New Year
  }
  function setupLogo() {
    if (!inSeason(new Date())) return;
    var swap = {'logo': ['src', 'logo-xmas.svg'], 'icon-svg': ['href', 'logo-xmas.svg'],
                'icon-ico': ['href', 'favicon-xmas.ico'], 'icon-touch': ['href', 'icon-xmas-180.png']};
    Object.keys(swap).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.setAttribute(swap[id][0], root + swap[id][1]);
    });
  }

  setupLogo(); setupSearch(); setupEntry(); setupCards(); setupMain(); setupStudy(); renderProgress();
})();
