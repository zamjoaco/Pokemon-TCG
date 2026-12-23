/* My Collection screen: filters kept in the URL hash, paged grid and binder views, card detail. */
(function (PD) {
  'use strict';

  PD.mountShell({ active: 'collection' });

  var cards = PD.data.cards.slice().sort(function (a, b) { return a.number - b.number; });
  var owned = PD.data.collection;
  var RARITIES = ['Common', 'Uncommon', 'Rare', 'Rare Holo', 'Rare Holo EX'];
  var KINDS = ['all', 'Pokemon', 'Trainer'];
  var POCKETS = 9;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
  var gridPage = 0;
  var pageSize = 10;
  var spread = 0;

  function matches(card) {
    if (state.q && card.name.toLowerCase().indexOf(state.q.trim().toLowerCase()) === -1) return false;
    if (state.types.length && !card.types.some(function (t) { return state.types.indexOf(t) !== -1; })) return false;
    return state.kind === 'all' || card.supertype === state.kind;
  }

  /* ---------- Grid: as many cards as fit the screen, the rest on further pages ---------- */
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

  function measureGrid() {
    var gap = 16;
    var height = Math.max(200, window.innerHeight - (grid.getBoundingClientRect().top + window.scrollY) - 84);
    var rows = Math.max(1, Math.floor((height + gap) / (210 + gap)));
    var cardWidth = Math.floor(Math.min(190, (height - (rows - 1) * gap) / rows * 63 / 88));
    var width = grid.clientWidth || $('results').clientWidth;
    var cols = Math.max(2, Math.floor((width + gap) / (cardWidth + gap)));
    cardWidth = Math.min(cardWidth, Math.floor((width - (cols - 1) * gap) / cols));
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', ' + cardWidth + 'px)';
    // A phone shows too few per screen to page by the fold, so it scrolls a short page instead.
    if (window.innerWidth <= 700) rows = Math.max(rows, 4);
    pageSize = cols * rows;
  }

  function renderGrid() {
    var pages = Math.max(1, Math.ceil(visible.length / pageSize));
    gridPage = Math.min(gridPage, pages - 1);
    var shown = {};
    visible.slice(gridPage * pageSize, (gridPage + 1) * pageSize).forEach(function (card) { shown[card.id] = true; });
    cards.forEach(function (card) { cells[card.id].hidden = !shown[card.id]; });
    PD.renderPager($('grid-pager'), { page: gridPage, pages: view === 'grid' && visible.length ? pages : 1, onChange: function (page) { gridPage = page; renderGrid(); } });
  }

  /* ---------- Binder: every numbered pocket stays in place; filters dim what does not match ---------- */
  var book = $('book');
  var pockets = {};
  var faces = [];
  var leaves = [];
  var pageTotal = Math.ceil(cards.length / POCKETS);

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

  function buildPage(index, side) {
    var page = el('div', 'col-page col-page--' + side);
    var list = cards.slice(index * POCKETS, index * POCKETS + POCKETS);
    for (var i = 0; i < POCKETS; i++) {
      var pocket = el('div', 'col-pocket');
      if (list[i]) pocket.appendChild(pocketFor(list[i]));
      page.appendChild(pocket);
    }
    page.dataset.page = index;
    faces.push(page);
    return page;
  }

  function perSpread() { return singlePage.matches ? 1 : 2; }
  function spreadCount() { return Math.ceil(pageTotal / perSpread()); }
  function spreadOf(card) { return Math.floor(Math.floor(cards.indexOf(card) / POCKETS) / perSpread()); }

  // Every leaf stays mounted, so a new click just retargets the running CSS transitions.
  function buildBook() {
    var per = perSpread();
    var total = spreadCount();
    spread = Math.min(spread, total - 1);
    book.textContent = '';
    book.classList.toggle('is-single', per === 1);
    faces = [];
    leaves = [];

    if (per === 2) book.append(buildPage(0, 'left'), buildPage(total * 2 - 1, 'right'));
    else book.append(buildPage(total - 1, 'right'));

    for (var i = 0; i < total - 1; i++) {
      var leaf = el('div', 'col-leaf' + (i < spread ? ' is-turned' : ''));
      leaf.style.setProperty('--front-z', (total - i) + 'px');
      leaf.style.setProperty('--back-z', -(i + 1) + 'px');
      if (per === 2) leaf.append(buildPage(2 * i + 1, 'right'), buildPage(2 * i + 2, 'left'));
      else {
        var back = el('div', 'col-page col-page--left');
        back.setAttribute('aria-hidden', 'true');
        leaf.append(buildPage(i, 'right'), back);
      }
      leaves.push(leaf);
      book.appendChild(leaf);
    }
    syncSpread();
  }

  function syncSpread() {
    var per = perSpread();
    var first = spread * per;
    leaves.forEach(function (leaf, i) { leaf.classList.toggle('is-turned', i < spread); });
    faces.forEach(function (face) {
      var page = Number(face.dataset.page);
      face.inert = page < first || page >= first + per;
    });
    var last = Math.min(first + per, pageTotal);
    $('pageno').textContent = (last > first + 1 ? 'Pages ' + (first + 1) + '\u2013' + last : 'Page ' + (first + 1)) + ' of ' + pageTotal;
    $('prev').setAttribute('aria-disabled', String(spread === 0));
    $('next').setAttribute('aria-disabled', String(spread >= spreadCount() - 1));
  }

  function markPockets() {
    var shown = {};
    visible.forEach(function (card) { shown[card.id] = true; });
    cards.forEach(function (card) { pocketFor(card).classList.toggle('is-dim', !shown[card.id]); });
    var pages = [];
    visible.forEach(function (card) {
      var page = Math.floor(cards.indexOf(card) / POCKETS) + 1;
      if (pages.indexOf(page) === -1) pages.push(page);
    });
    $('found').textContent = visible.length < cards.length
      ? ' \u00b7 ' + visible.length + ' matching on page' + (pages.length === 1 ? ' ' : 's ') + pages.join(', ')
      : '';
  }

  function turn(step) {
    var next = Math.max(0, Math.min(spreadCount() - 1, spread + step));
    if (next === spread) return;
    var hadFocus = book.contains(document.activeElement);
    spread = next;
    syncSpread();
    if (hadFocus) book.focus({ preventScroll: true });
  }

  $('prev').addEventListener('click', function () { turn(-1); });
  $('next').addEventListener('click', function () { turn(1); });
  singlePage.addEventListener('change', function () {
    var firstPage = spread * (singlePage.matches ? 2 : 1);
    spread = Math.floor(firstPage / perSpread());
    if (view === 'binder') { buildBook(); markPockets(); }
    else faces = []; // rebuilt for the new layout when the binder is opened
  });

  /* ---------- Render ---------- */
  function render() {
    visible = cards.filter(matches);
    if (document.activeElement !== $('search')) $('search').value = state.q;
    [['types', function (v) { return state.types.indexOf(v) !== -1; }],
      ['kind', function (v) { return v === state.kind; }],
      ['view-switch', function (v) { return v === view; }]].forEach(function (group) {
      Array.prototype.forEach.call($(group[0]).children, function (b) { b.setAttribute('aria-pressed', String(group[1](b.dataset.value))); });
    });
    $('count').textContent = visible.length + ' of ' + cards.length + ' cards';

    var none = !visible.length;
    $('empty').hidden = !none;
    grid.hidden = none || view !== 'grid';
    $('binder').hidden = none || view !== 'binder';
    if (view === 'grid' && !none) measureGrid();
    renderGrid();
    if (view === 'binder' && !none) {
      if (!faces.length) buildBook();
      spread = spreadOf(visible[0]);
      syncSpread();
      markPockets();
    }
  }

  function update(patch) {
    Object.assign(state, patch);
    gridPage = 0;
    writeHash();
    render();
  }

  var searchTimer = null;
  function clearFilters() {
    clearTimeout(searchTimer);
    $('search').value = '';
    update(defaults());
  }

  /* ---------- Controls ---------- */
  $('search-box').prepend(PD.icon('search'));
  $('search').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { update({ q: $('search').value }); }, 150);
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
    if (!reducedMotion.matches) $('results').animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200 });
  });

  // The set summary behaves as a dropdown: click outside or Escape closes it.
  document.addEventListener('click', function (event) { if (!$('set').contains(event.target)) $('set').open = false; });
  $('set').addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { $('set').open = false; $('set').querySelector('summary').focus(); }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (view === 'grid' && visible.length) { measureGrid(); renderGrid(); } }, 150);
  });

  window.addEventListener('hashchange', function () {
    // Plain anchors such as the skip link are not filter state.
    if (location.hash && location.hash.indexOf('=') === -1) return;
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
      link.href = 'decks.html';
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
      } else {
        gridPage = Math.floor(visible.indexOf(next) / pageSize);
        renderGrid();
      }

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
  // Fonts change the height above the grid, so measure once they are in.
  render();
  if (document.fonts) document.fonts.ready.then(render);
})(window.PD);