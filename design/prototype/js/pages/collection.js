/* My Collection screen: filters kept in the URL hash, scrolling grid and paged binder views, card detail. */
(function (PD) {
  'use strict';

  PD.mountShell({ active: 'collection' });

  var cards = PD.data.cards.slice().sort(function (a, b) { return a.number - b.number; });
  var owned = PD.data.collection;
  var RARITIES = ['Common', 'Uncommon', 'Rare', 'Rare Holo', 'Rare Holo EX'];
  var KINDS = ['all', 'Pokemon', 'Trainer'];
  var POCKETS = 9;

  var reducedMotion = PD.reducedMotion;
  var singlePage = window.matchMedia('(max-width: 900px)');

  function $(id) { return document.getElementById(id); }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function count(card) { return owned[card.id] || 0; }

  /* ---------- State and hash ---------- */
  function defaults() { return { q: '', types: [], kind: 'all' }; }

  function readHash() {
    var params = new URLSearchParams(location.hash.slice(1));
    var next = defaults();
    next.q = (params.get('q') || '').slice(0, 60);
    next.types = (params.get('types') || '').split(',').filter(function (t) { return PD.data.types.indexOf(t) !== -1; });
    if (KINDS.indexOf(params.get('kind')) !== -1) next.kind = params.get('kind');
    return next;
  }

  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.types.length) params.set('types', state.types.join(','));
    if (state.kind !== 'all') params.set('kind', state.kind);
    var hash = params.toString();
    var url = location.pathname + location.search + (hash ? '#' + hash : '');
    try { history.replaceState(null, '', url); } catch (e) { location.replace('#' + hash); }
  }

  var state = readHash();
  var view = PD.store.get('collection-view', 'grid') === 'binder' ? 'binder' : 'grid';
  var visible = [];
  var spread = 0;

  function matches(card) {
    if (state.q && card.name.toLowerCase().indexOf(state.q.trim().toLowerCase()) === -1) return false;
    if (state.types.length && !card.types.some(function (t) { return state.types.indexOf(t) !== -1; })) return false;
    return state.kind === 'all' || card.supertype === state.kind;
  }

  /* ---------- Grid: every matching card in one scrolling page ---------- */
  var grid = $('grid');
  var cells = {};

  cards.forEach(function (card) {
    var n = count(card);
    var cell = el('li');
    var node = PD.renderCard(card, n ? { owned: n } : { missing: true });
    node.addEventListener('click', function () { openDetail(card); });
    cell.appendChild(node);
    cells[card.id] = cell;
    grid.appendChild(cell);
  });

  function renderGrid() {
    var shown = {};
    visible.forEach(function (card) { shown[card.id] = true; });
    cards.forEach(function (card) { cells[card.id].hidden = !shown[card.id]; });
  }

  /* ---------- Binder: the matching cards, in number order, nine to a sheet side ---------- */
  var book = $('book');
  var pockets = {};
  var faces = [];       // the resting pages on screen
  var turning = null;   // the sheet in the air, if any
  var bookKey = null;
  var relayout = false;
  var pageTotal = 1;
  var STRIPS = 8;       // slices of the turning sheet, so it can bend
  var STEPS = 24;       // keyframes per slice
  var TURN_MS = 720;
  var LAG = 0.4;        // how far the free edge trails the spine

  function pocketFor(card) {
    if (pockets[card.id]) return pockets[card.id];
    var node;
    if (count(card)) node = PD.renderCard(card, { size: 'sm', owned: count(card) });
    else {
      node = el('button', 'col-silhouette');
      node.type = 'button';
      node.dataset.cardId = card.id;
      node.setAttribute('aria-label', 'Number ' + card.number + ', ' + card.name + ', not in your collection');
      node.append(el('strong', null, String(card.number)), el('span', null, card.name));
    }
    node.addEventListener('click', function () { openDetail(card); });
    pockets[card.id] = node;
    return node;
  }

  // A page past either end of the list is a sheet of empty sleeves.
  function buildPage(index, side) {
    var page = el('div', 'col-page col-page--' + side);
    var list = index < 0 ? [] : visible.slice(index * POCKETS, index * POCKETS + POCKETS);
    for (var i = 0; i < POCKETS; i++) {
      var pocket = el('div', 'col-pocket');
      if (list[i]) pocket.appendChild(pocketFor(list[i]));
      page.appendChild(pocket);
    }
    page.dataset.page = index;
    return page;
  }

  function perSpread() { return singlePage.matches ? 1 : 2; }
  function spreadCount() { return Math.ceil(pageTotal / perSpread()); }
  function spreadOf(card) { return Math.floor(Math.floor(visible.indexOf(card) / POCKETS) / perSpread()); }

  function buildBook() {
    pageTotal = Math.max(1, Math.ceil(visible.length / POCKETS)); // an empty search keeps one blank spread
    spread = Math.min(spread, spreadCount() - 1);
    book.classList.toggle('is-single', perSpread() === 1);
    syncSpread();
  }

  function setPages(pages) {
    book.textContent = '';
    faces = pages;
    pages.forEach(function (page) { book.appendChild(page); });
  }

  function labels() {
    var first = spread * perSpread();
    var last = Math.min(first + perSpread(), pageTotal);
    $('pageno').textContent = (last > first + 1 ? 'Pages ' + (first + 1) + '\u2013' + last : 'Page ' + (first + 1)) + ' of ' + pageTotal;
    $('prev').setAttribute('aria-disabled', String(spread === 0));
    $('next').setAttribute('aria-disabled', String(spread >= spreadCount() - 1));
    // Sheets stacked under each side show only while there are any.
    book.classList.toggle('has-before', spread > 0);
    book.classList.toggle('has-after', spread < spreadCount() - 1);
  }

  // Shows the current spread at rest, dropping any sheet in the air.
  function syncSpread() {
    if (turning) {
      turning.master.onfinish = null;
      turning.animations.forEach(function (animation) { animation.cancel(); });
      turning = null;
    }
    var first = spread * perSpread();
    setPages(perSpread() === 2 ? [buildPage(first, 'left'), buildPage(first + 1, 'right')] : [buildPage(first, 'right')]);
    labels();
  }

  /* ---------- Page turn: compositor keyframes, so it stays smooth and can run backwards ---------- */
  // One face of one strip: a window onto a page, holding only the pockets that show through it.
  function stripFace(page, offset, width, pageWidth, back) {
    var face = el('div', 'col-face' + (back ? ' col-face--back' : ''));
    var copy = page.cloneNode(false);
    copy.style.width = pageWidth + 'px';
    copy.style.left = -offset + 'px';
    page.slots.forEach(function (slot) {
      var shows = slot.left < offset + width + 12 && slot.right > offset - 12; // 12px: badges overhang
      var pocket = slot.node.cloneNode(shows);
      if (!shows) pocket.style.visibility = 'hidden';
      copy.appendChild(pocket);
    });
    face.appendChild(copy);
    return face;
  }

  // Remembers where each pocket sits, while the page is in the document.
  function measure(page) {
    book.appendChild(page);
    page.slots = Array.prototype.map.call(page.children, function (node) {
      return { node: node, left: node.offsetLeft, right: node.offsetLeft + node.offsetWidth };
    });
    var width = page.offsetWidth;
    page.remove();
    return width;
  }

  function easeInOut(t) { return (1 - Math.cos(Math.PI * t)) / 2; }

  function startTurn(from, to) {
    var per = perSpread();
    var forward = to > from;
    var near = Math.min(from, to) * per;  // first page of the earlier spread
    var far = Math.max(from, to) * per;   // first page of the later one
    book.textContent = '';
    var front = buildPage(per === 2 ? near + 1 : near, 'right');
    var back = buildPage(per === 2 ? far : -1, 'left');
    var width = measure(front);
    measure(back);
    // Under the sheet: the page it uncovers and the one it is about to cover.
    setPages(per === 2 ? [buildPage(near, 'left'), buildPage(far + 1, 'right')] : [buildPage(far, 'right')]);
    faces.forEach(function (page) { page.inert = true; });

    var sheet = el('div', 'col-sheet');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.inert = true;
    var parent = sheet;
    var step = width / STRIPS;
    var strips = [];
    for (var i = 0; i < STRIPS; i++) {
      var strip = el('div', 'col-strip');
      var w = step + (i < STRIPS - 1 ? 1 : 0); // a pixel of overlap hides the seams
      strip.style.width = w + 'px';
      strip.style.left = (i ? step : 0) + 'px';
      var a = stripFace(front, i * step, w, width, false);
      var b = stripFace(back, width - i * step - w, w, width, true);
      // Two gradients per face blend the light from this slice into the next one.
      [a, b].forEach(function (face) { face.append(el('i', 'col-shade col-shade--in'), el('i', 'col-shade col-shade--out')); });
      strip.append(a, b);
      parent.appendChild(strip);
      strips.push(strip);
      parent = strip;
    }
    book.appendChild(sheet);

    var transforms = strips.map(function () { return []; });
    var light = strips.map(function () { return { in: [], out: [] }; });
    for (var k = 0; k <= STEPS; k++) {
      var t = k / STEPS;
      var previous = 0;
      var shade = 0;
      for (var s = 0; s < STRIPS; s++) {
        var local = easeInOut(Math.max(0, Math.min(1, t * (1 + LAG) - LAG * s / (STRIPS - 1))));
        var angle = -180 * (forward ? local : 1 - local);
        transforms[s].push({ transform: (s ? '' : 'translateZ(2px) ') + 'rotateY(' + (angle - previous).toFixed(2) + 'deg)' });
        var next = Math.sin(-angle * Math.PI / 180) * 0.42;
        light[s].in.push({ opacity: s ? shade : next });
        light[s].out.push({ opacity: next });
        previous = angle;
        shade = next;
      }
    }

    var timing = { duration: TURN_MS, fill: 'both' };
    var animations = [];
    strips.forEach(function (strip, i) {
      animations.push(strip.animate(transforms[i], timing));
      Array.prototype.forEach.call(strip.querySelectorAll(':scope > .col-face'), function (face) {
        var shades = face.querySelectorAll(':scope > .col-shade');
        // The back face is mirrored, so its gradients trade places.
        var mirrored = face.classList.contains('col-face--back');
        animations.push(shades[0].animate(mirrored ? light[i].out : light[i].in, timing));
        animations.push(shades[1].animate(mirrored ? light[i].in : light[i].out, timing));
      });
    });

    turning = { from: from, to: to, animations: animations, master: animations[0] };
    turning.master.onfinish = syncSpread;
  }

  function turn(step) {
    var next = Math.max(0, Math.min(spreadCount() - 1, spread + step));
    if (next === spread) return;
    var hadFocus = book.contains(document.activeElement);
    var from = spread;
    spread = next;
    if (turning && next === turning.from) {
      // Changed their mind mid-turn: the same sheet goes back from where it is.
      turning.from = turning.to;
      turning.to = next;
      turning.animations.forEach(function (animation) { animation.reverse(); });
      labels();
    } else {
      syncSpread();
      if (!reducedMotion.matches) {
        startTurn(from, next);
        labels();
      }
    }
    if (hadFocus) book.focus({ preventScroll: true });
  }

  $('prev').addEventListener('click', function () { turn(-1); });
  $('next').addEventListener('click', function () { turn(1); });
  singlePage.addEventListener('change', function () {
    var firstPage = spread * (singlePage.matches ? 2 : 1);
    spread = Math.floor(firstPage / perSpread());
    if (view === 'binder') buildBook();
    else relayout = true; // rebuilt for the new layout when the binder is opened
  });
  // The strips are cut to the page size, so a resize lands the sheet.
  window.addEventListener('resize', function () { if (turning) syncSpread(); });

  /* ---------- Render ---------- */
  function render() {
    visible = cards.filter(matches);
    // A pending search means the box holds newer text than the state.
    if (document.activeElement !== $('search') && !searchTimer) $('search').value = state.q;
    [['types', function (v) { return state.types.indexOf(v) !== -1; }],
      ['kind', function (v) { return v === state.kind; }],
      ['view-switch', function (v) { return v === view; }]].forEach(function (group) {
      Array.prototype.forEach.call($(group[0]).children, function (b) { b.setAttribute('aria-pressed', String(group[1](b.dataset.value))); });
    });
    $('count').textContent = visible.length + ' of ' + cards.length + ' cards';

    var none = !visible.length;
    $('empty').hidden = !none;
    if (none) $('empty-text').textContent = state.q.trim()
      ? 'Nothing matches \u201c' + state.q.trim() + '\u201d with these filters.'
      : 'No card matches these filters.';
    grid.hidden = none || view !== 'grid';
    $('ghosts').hidden = !none || view !== 'grid';
    $('binder').hidden = view !== 'binder';
    document.querySelector('.col-pageno').style.visibility = none ? 'hidden' : '';
    renderGrid();
    if (view === 'binder') {
      // A different set of matches rebinds the book from its first page; otherwise keep the place.
      var key = visible.map(function (card) { return card.id; }).join();
      if (key !== bookKey) {
        bookKey = key;
        spread = 0;
        buildBook();
      } else if (relayout) buildBook();
      relayout = false;
      $('found').textContent = visible.length < cards.length ? ' \u00b7 ' + visible.length + ' matching' : '';
    }
  }

  /* ---------- Filter motion: only what arrives or changes place moves ---------- */
  var EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  var EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

  // Calls fn(node, slot) for every card in the open pages of the binder.
  function eachOpenPocket(fn) {
    faces.forEach(function (face) {
      if (face.inert) return;
      var side = Number(face.dataset.page) - spread * perSpread();
      Array.prototype.forEach.call(face.children, function (pocket, i) {
        if (pocket.firstChild) fn(pocket.firstChild, side + ':' + i);
      });
    });
  }

  // Where each card is on screen now, keyed by card id.
  function snapshot() {
    var from = {};
    if (view === 'grid' && !grid.hidden) visible.forEach(function (card) { from[card.id] = cells[card.id].getBoundingClientRect(); });
    if (view === 'binder' && !$('binder').hidden) eachOpenPocket(function (node, slot) { from[node.dataset.cardId] = slot; });
    return from;
  }

  function enter(node, order, travel) {
    if (PD.settings().performance) return;
    node.animate(
      [{ opacity: 0, transform: reducedMotion.matches ? 'none' : travel }, { opacity: 1, transform: 'none' }],
      { duration: 380, delay: reducedMotion.matches ? 0 : Math.min(order, 17) * 35, easing: EASE_OUT, fill: 'backwards' }
    );
  }

  function stop(node) { node.getAnimations().forEach(function (animation) { animation.cancel(); }); }

  function animateResults(from) {
    var order = 0;
    if (view === 'binder') {
      // New and moved cards drop into their sleeves from the open top.
      eachOpenPocket(function (node, slot) {
        stop(node);
        if (from[node.dataset.cardId] !== slot) enter(node, order++, 'translateY(-24%)');
      });
      return;
    }
    visible.forEach(function (card) {
      var cell = cells[card.id];
      stop(cell);
      var box = cell.getBoundingClientRect();
      if (box.top > window.innerHeight || box.bottom < 0) return;
      var old = from[card.id];
      if (!old) { enter(cell, order++, 'translateY(18px) scale(0.92)'); return; }
      var x = old.left - box.left;
      var y = old.top - box.top;
      if ((x || y) && !reducedMotion.matches) {
        cell.animate([{ transform: 'translate(' + x + 'px, ' + y + 'px)' }, { transform: 'none' }], { duration: 420, easing: EASE_IN_OUT });
      }
    });
  }

  function update(patch) {
    var from = snapshot();
    Object.assign(state, patch);
    writeHash();
    render();
    // Filtering from the pinned toolbar starts the new results at their top.
    var hidden = $('results').getBoundingClientRect().top - document.querySelector('.col-toolbar').offsetHeight;
    if (view === 'grid' && hidden < 0) window.scrollBy(0, hidden);
    if (visible.length) animateResults(from);
  }

  var searchTimer = null;
  function clearFilters() {
    clearTimeout(searchTimer);
    searchTimer = null;
    $('search').value = '';
    update(defaults());
  }

  /* ---------- Controls ---------- */
  $('search-box').prepend(PD.icon('search'));
  $('empty-art').appendChild(PD.icon('search'));
  $('search').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { searchTimer = null; update({ q: $('search').value }); }, 150);
  });

  PD.data.types.forEach(function (type) {
    var button = el('button', 'col-type');
    button.type = 'button';
    button.dataset.value = type;
    button.title = capital(type);
    button.setAttribute('aria-label', capital(type));
    var icon = PD.typeIcon(type);
    icon.setAttribute('aria-hidden', 'true');
    button.appendChild(icon);
    button.addEventListener('click', function () {
      var has = state.types.indexOf(type) !== -1;
      update({ types: has ? state.types.filter(function (t) { return t !== type; }) : state.types.concat(type) });
    });
    $('types').appendChild(button);
  });

  $('kind').addEventListener('click', function (event) {
    var b = event.target.closest('button');
    if (b) update({ kind: b.dataset.value });
  });
  $('empty-clear').addEventListener('click', function () { clearFilters(); $('search').focus(); });

  $('view-switch').addEventListener('click', function (event) {
    var b = event.target.closest('button');
    if (!b || b.dataset.value === view) return;
    view = b.dataset.value;
    PD.store.set('collection-view', view);
    render();
    window.scrollTo(0, 0);
    if (!reducedMotion.matches) $('results').animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200 });
  });

  // The set summary behaves as a dropdown: click outside or Escape closes it.
  document.addEventListener('click', function (event) { if (!$('set').contains(event.target)) $('set').open = false; });
  $('set').addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { $('set').open = false; $('set').querySelector('summary').focus(); }
  });


  window.addEventListener('hashchange', function () {
    // Plain anchors such as the skip link are not filter state.
    if (location.hash && location.hash.indexOf('=') === -1) return;
    clearTimeout(searchTimer);
    searchTimer = null;
    state = readHash();
    render();
  });

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    var typing = /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName);
    if (event.key === '/' && !typing) {
      event.preventDefault();
      $('search').focus();
    } else if (!typing && view === 'binder' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      turn(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  /* ---------- Card detail ---------- */
  var detail = null;

  function ownedBlock(card) {
    var box = el('div', 'col-owned');
    var n = count(card);
    box.appendChild(el('h3', null, n ? 'You own ' + n + (n === 1 ? ' copy' : ' copies') : 'Not in your collection yet'));
    var used = PD.getDecks().map(function (deck) {
      return { deck: deck, copies: deck.cardIds.filter(function (id) { return id === card.id; }).length };
    }).filter(function (entry) { return entry.copies; });
    if (!used.length) {
      box.appendChild(el('p', null, 'Not used in any deck.'));
      return box;
    }
    box.appendChild(el('p', null, 'Used in decks'));
    var list = el('ul', 'col-decks');
    used.forEach(function (entry) {
      var item = el('li');
      var link = el('a', null, entry.deck.name);
      link.href = 'decks.html#deck=' + encodeURIComponent(entry.deck.id);
      item.append(link, el('strong', null, '×' + entry.copies));
      list.appendChild(item);
    });
    box.appendChild(list);
    return box;
  }

  function originFor(card) {
    return view === 'grid' ? cells[card.id].firstChild : pocketFor(card);
  }

  function openDetail(card, instant) {
    var modal = PD.openCardModal(card);
    detail = modal;
    var index = visible.indexOf(card);
    if (instant) modal.el.classList.add('col-instant');
    if (!count(card)) modal.el.querySelector('.pd-detail .pd-card').classList.add('is-missing');
    modal.el.querySelector('.pd-detail__info').prepend(ownedBlock(card));

    var bar = el('div', 'col-step');
    function stepButton(label, step) {
      var b = el('button', 'pd-btn pd-btn--sm', label);
      b.type = 'button';
      b.dataset.step = step;
      b.addEventListener('click', function () { move(step); });
      return b;
    }
    bar.append(stepButton('Previous', -1), el('span', null, (index + 1) + ' of ' + visible.length), stepButton('Next', 1));
    modal.el.appendChild(bar);

    function move(step) {
      if (!modal.el.classList.contains('is-open') || visible.length < 2) return;
      var next = visible[(index + step + visible.length) % visible.length];
      var focused = document.activeElement && document.activeElement.dataset.step;
      // Swap without replaying the entrance: drop this dialog, then open the neighbour.
      modal.el.close();
      modal.el.remove();
      if (view === 'binder') {
        spread = spreadOf(next);
        syncSpread();
      }

      // The grid follows the dialog, so closing it lands on the card just viewed.
      if (view === 'grid') originFor(next).scrollIntoView({ block: 'nearest' });
      originFor(next).focus({ preventScroll: true });
      openDetail(next, true);
      if (focused) detail.el.querySelector('[data-step="' + focused + '"]').focus();
    }

    modal.el.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    });
  }

  /* ---------- Set summary ---------- */
  function renderSummary() {
    var unique = cards.filter(count).length;
    var copies = cards.reduce(function (sum, c) { return sum + count(c); }, 0);
    $('set-total').textContent = 'XY1 set: ' + unique + ' / ' + cards.length + ' (' + Math.floor(unique / cards.length * 100) + '%)';
    $('total-copies').textContent = copies.toLocaleString('en-US') + ' copies in total';
    PD.setProgress($('set-progress'), unique, cards.length);

    RARITIES.forEach(function (rarity) {
      var all = cards.filter(function (c) { return c.rarity === rarity; });
      var missing = all.filter(function (c) { return !count(c); });
      var row = el('div', 'col-rarity');
      var head = el('p', 'col-rarity__head');
      head.append(el('strong', null, rarity), el('span', null, (all.length - missing.length) + ' of ' + all.length));
      row.append(head, el('p', 'col-rarity__missing', missing.length ? 'Missing: ' + missing.map(function (c) { return c.name; }).join(', ') : 'Complete'));
      $('rarity-list').appendChild(row);
    });
  }

  renderSummary();
  render();
})(window.PD);