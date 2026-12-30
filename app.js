(function () {
  'use strict';

  var ANIMALS = window.ANIMALS || [];
  var byId = {};
  ANIMALS.forEach(function (a) { byId[a.id] = a; });

  var GROUPS = [
    ['all', 'All'],
    ['mammal', 'Mammals'],
    ['bird', 'Birds'],
    ['reptile', 'Reptiles & frogs'],
    ['insect', 'Insects'],
    ['ocean', 'Ocean']
  ];
  var TABS = ['animals', 'soundboard', 'facts', 'credits'];
  var LICENCES = {
    'cc0': ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    'cc-by': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    'cc-by-sa': ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    'pd': ['Public domain', '']
  };

  function $(id) { return document.getElementById(id); }

  // Small element builder. Text always goes in as text, never as HTML.
  function el(tag, props) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k === 'on') Object.keys(props.on).forEach(function (e) { node.addEventListener(e, props.on[e]); });
      else if (props[k] !== null && props[k] !== undefined) node.setAttribute(k, props[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) node.append(arguments[i]);
    return node;
  }
  function svg(cls, inner) {
    var t = document.createElement('template');
    t.innerHTML = '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
    return t.content.firstChild;
  }
  var ICON = {
    play: '<path d="M8 5.200v13.600a.8.8 0 0 0 1.200.7l11-6.800a.8.8 0 0 0 0-1.400l-11-6.800a.8.8 0 0 0-1.200.7z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2.500"/>',
    ring: '<circle cx="12" cy="12" r="10.700" pathLength="100"/>',
    heart: '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"/>',
    down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
    close: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>'
  };

  /* ---------- Saved sounds ---------- */
  var KEY = 'animal-sounds:saved';
  var saved = (function () {
    try {
      var list = JSON.parse(localStorage.getItem(KEY));
      if (!Array.isArray(list)) return [];
      return list.filter(function (id, i) { return byId[id] && list.indexOf(id) === i; });
    } catch (e) { return []; }
  })();
  function store(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } }

  function toggleSaved(id) {
    var i = saved.indexOf(id);
    if (i < 0) saved.push(id); else saved.splice(i, 1);
    if (!store(KEY, JSON.stringify(saved))) notice('Saved for now, but this browser will forget it when you close the page.');
    $('live').textContent = byId[id].name + (i < 0 ? ' added to your soundboard' : ' removed from your soundboard');
    syncSaved();
    renderBoard();
  }
  function syncSaved() {
    document.querySelectorAll('[data-save]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(saved.indexOf(b.dataset.save) >= 0));
    });
    $('count').hidden = !saved.length;
    $('count').textContent = saved.length;
  }

  /* ---------- Playback: one sound at a time ---------- */
  var audio = new Audio();
  audio.preload = 'auto';
  var current = null;
  var frame = 0;

  function mark(id, on) {
    document.querySelectorAll('[data-play="' + id + '"]').forEach(function (b) {
      b.classList.toggle('playing', on);
      b.setAttribute('aria-label', (on ? 'Stop ' : 'Play ') + byId[id].name);
      if (!on) b.style.removeProperty('--p');
    });
  }
  function tick() {
    if (!current) return;
    var p = audio.duration ? audio.currentTime / audio.duration : 0;
    document.querySelectorAll('[data-play="' + current + '"]').forEach(function (b) { b.style.setProperty('--p', p.toFixed(4)); });
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    audio.pause();
    if (current) mark(current, false);
    current = null;
  }
  function play(id) {
    if (current === id) return stop();
    stop();
    current = id;
    mark(id, true);
    var src = 'sounds/' + id + '.mp3';
    if (audio.getAttribute('src') !== src) audio.setAttribute('src', src);
    try { audio.currentTime = 0; } catch (e) {}
    var started = audio.play();
    if (started) started.catch(function (e) {
      if (e.name === 'AbortError' || current !== id) return; // another button was pressed first
      stop();
      notice('The ' + byId[id].name + ' sound couldn’t play. Try again, or check that the sounds folder is next to this page.');
    });
    frame = requestAnimationFrame(tick);
  }
  audio.addEventListener('ended', stop);

  var noticeTimer;
  function notice(text) {
    var n = $('notice');
    n.textContent = text;
    n.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { n.hidden = true; }, 6000);
  }

  // Browsers won't download a file from a page opened straight from disk; they play it
  // instead. In that case the same MP3 is read from a small script in offline/.
  function saveFromDisk(a) {
    var s = el('script', { src: 'offline/' + a.id + '.js' });
    s.onload = function () {
      var raw = atob(window.SOUND_FILE), bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      var link = el('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })), download: a.name + '.mp3' });
      document.body.append(link);
      link.click();
      setTimeout(function () { URL.revokeObjectURL(link.href); link.remove(); }, 10000);
      window.SOUND_FILE = null;
      s.remove();
    };
    s.onerror = function () { s.remove(); notice('The ' + a.name + ' sound couldn’t be saved. You can copy it from the sounds folder instead.'); };
    document.head.append(s);
  }

  /* ---------- Shared pieces ---------- */
  function photoButton(a, eager) {
    var img = el('img', {
      src: 'photos/' + a.id + '.jpg', alt: '', width: a.w, height: a.h,
      loading: eager ? 'eager' : 'lazy', decoding: 'async', draggable: 'false'
    });
    if (a.focus) img.style.objectPosition = a.focus;
    var b = el('button', {
      class: 'photo' + (current === a.id ? ' playing' : ''), type: 'button', 'data-play': a.id,
      'aria-label': (current === a.id ? 'Stop ' : 'Play ') + a.name,
      on: { click: function () { play(a.id); } }
    }, img, el('span', { class: 'play' }, svg('ring', ICON.ring), svg('i go', ICON.play), svg('i stop', ICON.stop)));
    return b;
  }

  /* ---------- Animals ---------- */
  var filter = { group: 'all', text: '' };
  var cards = [];

  function renderGrid() {
    ANIMALS.forEach(function (a, i) {
      var li = el('li', { 'data-id': a.id },
        photoButton(a, i < 6),
        el('div', { class: 'meta' },
          el('div', { class: 'name' }, el('h2', { text: a.name }), el('p', { class: 'latin', lang: 'la', text: a.latin })),
          el('button', {
            class: 'icon-btn act', type: 'button', 'data-save': a.id, 'aria-pressed': 'false',
            'aria-label': 'Save ' + a.name + ' to soundboard', title: 'Save to soundboard',
            on: { click: function () { toggleSaved(a.id); } }
          }, svg('', ICON.heart)),
          el('a', {
            class: 'icon-btn act', href: 'sounds/' + a.id + '.mp3', download: a.name + '.mp3',
            'aria-label': 'Download ' + a.name + ' sound', title: 'Download sound',
            on: { click: function (e) { if (location.protocol === 'file:') { e.preventDefault(); saveFromDisk(a); } } }
          }, svg('', ICON.down))));
      cards.push({ a: a, li: li, hay: (a.name + ' ' + (a.also || '') + ' ' + a.latin).toLowerCase() });
      $('grid').append(li);
    });
  }
  function applyFilter() {
    var words = filter.text.toLowerCase().trim().split(/\s+/).filter(Boolean);
    var n = 0;
    cards.forEach(function (c) {
      var show = (filter.group === 'all' || c.a.group === filter.group) &&
        words.every(function (w) { return c.hay.indexOf(w) >= 0; });
      c.li.hidden = !show;
      if (show) n++;
    });
    document.querySelectorAll('.chip').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.group === filter.group));
    });
    $('grid').hidden = !n;
    $('no-match').hidden = !!n;
    $('no-match-title').textContent = 'No animals match “' + filter.text.trim() + '”';
    $('results').textContent = n + (n === 1 ? ' animal' : ' animals');
  }

  /* ---------- Soundboard ---------- */
  function renderBoard() {
    var board = $('board');
    board.textContent = '';
    saved.forEach(function (id, i) {
      var a = byId[id];
      var pad = photoButton(a, true);
      pad.append(el('span', { class: 'label', text: a.name }));
      board.append(el('li', { class: 'pad' }, pad, el('button', {
        class: 'icon-btn remove', type: 'button', 'aria-label': 'Remove ' + a.name + ' from soundboard', title: 'Remove',
        on: { click: function () {
          if (current === id) stop();
          toggleSaved(id);
          // Keep keyboard focus nearby after the pad disappears.
          var rest = board.querySelectorAll('.remove');
          (rest[Math.min(i, rest.length - 1)] || $('h-soundboard')).focus();
        } }
      }, svg('', ICON.close))));
    });
    board.hidden = $('board-lede').hidden = !saved.length;
    $('board-empty').hidden = !!saved.length;
  }

  /* ---------- Fun facts ---------- */
  var featured = null;
  function sourceLink(a) {
    return el('a', { class: 'src', href: a.factSource, target: '_blank', rel: 'noopener', text: 'Read more', 'aria-label': 'Read more about the ' + a.name + ' on Wikipedia' });
  }
  function renderFeature(focusButton) {
    var pool = ANIMALS.filter(function (a) { return a !== featured; });
    featured = pool[Math.floor(Math.random() * pool.length)];
    if (!featured) return;
    var next = el('button', { class: 'btn', type: 'button', text: 'Another fact', on: { click: function () { renderFeature(true); } } });
    $('feature').textContent = '';
    $('feature').append(photoButton(featured, true), el('div', {},
      el('p', { class: 'who', text: featured.name }),
      el('p', { class: 'fact', text: featured.fact }), next));
    if (focusButton) {
      next.focus({ preventScroll: true });
      $('live').textContent = featured.name + ': ' + featured.fact;
    }
  }
  function renderFacts() {
    ANIMALS.forEach(function (a) {
      $('facts-list').append(el('li', {}, photoButton(a),
        el('div', {}, el('h3', { text: a.name }), el('p', { text: a.fact }), sourceLink(a))));
    });
  }

  /* ---------- Credits ---------- */
  function credit(label, c) {
    var lic = LICENCES[c.license] || [c.license, ''];
    return el('span', {}, label + ': ', el('a', { href: c.url, target: '_blank', rel: 'noopener', text: c.by }), ', ',
      (c.licenseUrl || lic[1]) ? el('a', { href: c.licenseUrl || lic[1], target: '_blank', rel: 'noopener', text: c.licenseName || lic[0] }) : (c.licenseName || lic[0]));
  }
  function renderCredits() {
    ANIMALS.forEach(function (a) {
      $('credits-list').append(el('li', {}, el('b', { text: a.name }), credit('Sound', a.sound), credit('Photo', a.photo)));
    });
  }

  /* ---------- Moving between pages ---------- */
  var built = {};
  function show(first) {
    var tab = location.hash.slice(1);
    if (tab === 'main') return;
    if (TABS.indexOf(tab) < 0) tab = 'animals';
    if (!first) stop();
    // The long lists are only built when someone opens them.
    if (!built[tab]) {
      built[tab] = true;
      if (tab === 'facts') { renderFeature(); renderFacts(); }
      if (tab === 'credits') renderCredits();
    }
    TABS.forEach(function (t) {
      var v = $('view-' + t);
      v.hidden = t !== tab;
      v.classList.toggle('enter', t === tab && !first);
    });
    document.querySelectorAll('[data-tab]').forEach(function (a) {
      if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = { animals: 'Animal Sounds', soundboard: 'Your soundboard | Animal Sounds', facts: 'Fun facts | Animal Sounds', credits: 'Credits | Animal Sounds' }[tab];
    if (!first) {
      window.scrollTo(0, 0);
      $('h-' + tab).focus({ preventScroll: true });
    }
  }

  /* ---------- Light and dark ---------- */
  function syncTheme() {
    var dark = document.documentElement.dataset.theme === 'dark';
    $('theme').setAttribute('aria-pressed', String(dark));
    $('theme').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101012' : '#ffffff';
  }
  $('theme').addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store('animal-sounds:theme', next);
    syncTheme();
  });

  /* ---------- Start ---------- */
  $('total').textContent = ANIMALS.length;
  GROUPS.forEach(function (g) {
    $('chips').append(el('button', {
      class: 'chip', type: 'button', 'data-group': g[0], 'aria-pressed': 'false', text: g[1],
      on: { click: function () { filter.group = g[0]; applyFilter(); } }
    }));
  });
  $('search').addEventListener('input', function (e) {
    filter.text = e.target.value;
    // Searching looks through every animal, not just the chosen type.
    if (filter.text.trim()) filter.group = 'all';
    applyFilter();
  });
  $('reset').addEventListener('click', function () {
    filter = { group: 'all', text: '' };
    $('search').value = '';
    applyFilter();
    $('search').focus();
  });
  document.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); $('main').focus(); });
  window.addEventListener('hashchange', function () { show(false); });

  renderGrid();
  applyFilter();
  syncSaved();
  renderBoard();
  syncTheme();
  show(true);
})();
