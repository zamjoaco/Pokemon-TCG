/*
 * Decks screen: deck list (#list) and deck builder (#new, #deck=<id>).
 * Classic script; load after mock-data.js, card.js and shell.js.
 */
(function (PD) {
  'use strict';

  var SIZE = 60;
  var LIMIT = 4;
  var NAME_MAX = 30;
  var SUPERTYPES = [['all', 'All'], ['Pokemon', 'Pokémon'], ['Trainer', 'Trainers'], ['Energy', 'Energy']];
  var GROUPS = [['Pokemon', 'Pokémon'], ['Trainer', 'Trainer'], ['Energy', 'Energy']];
  var STAGES = ['Basic', 'Stage 1', 'Stage 2'];

  var root = document.getElementById('dk-root');
  var live = document.getElementById('dk-live');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var builder = null;      // state of the open builder, null on the list
  var drag = null;         // { id, from: 'collection' | 'deck' } while dragging
  var openDeck = null;     // id of the expanded row on the list
  var listPage = 0;
  var LIST_PAGE = 6;
  var refusal = null;      // toast of the last refused add

  /* ---------- helpers ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, variant, onClick, icon) {
    var b = el('button', 'pd-btn pd-btn--sm' + (variant ? ' pd-btn--' + variant : ''));
    b.type = 'button';
    if (icon) b.appendChild(PD.icon(icon));
    if (label) b.appendChild(el('span', null, label));
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function card(id) { return PD.data.getCard(id); }
  function isBasicEnergy(c) { return c.supertype === 'Energy' && c.subtype === 'Basic'; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function announce(message) {
    live.textContent = '';
    requestAnimationFrame(function () { live.textContent = message; });
  }

  // One running animation per element and channel, so a new one always replaces the old.
  function play(node, frames, options) {
    if (!node || !node.animate) return;
    if (node.dkAnim) node.dkAnim.cancel();
    if (reduced.matches) frames = [{ opacity: 0.4 }, { opacity: 1 }];
    node.dkAnim = node.animate(frames, options);
  }
  function shake(node) {
    play(node, [0, -8, 7, -5, 3, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 360, easing: 'ease-out' });
  }
  function wobble(node) {
    play(node, [0, -9, 8, -5, 2, 0].map(function (r) { return { transform: 'rotate(' + r + 'deg)' }; }), { duration: 380, easing: 'ease-out' });
  }
  function pop(node) {
    play(node, [{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
  }

  function countBy(ids) {
    var counts = new Map();
    ids.forEach(function (id) { counts.set(id, (counts.get(id) || 0) + 1); });
    return counts;
  }
  function copiesByName(ids) {
    var copies = {};
    ids.forEach(function (id) {
      var c = card(id);
      if (c && !isBasicEnergy(c)) copies[c.name] = (copies[c.name] || 0) + 1;
    });
    return copies;
  }
  function status(ids) {
    var result = PD.validateDeck(ids);
    var copies = copiesByName(ids);
    var over = Object.keys(copies).filter(function (name) { return copies[name] > LIMIT; });
    var kind = result.valid ? 'legal' : (result.total > SIZE || over.length ? 'invalid' : 'incomplete');
    return { kind: kind, label: capital(kind), errors: result.errors, total: result.total, over: over };
  }
  var BADGE = { legal: 'pd-badge--success', incomplete: 'pd-badge--neutral', invalid: 'pd-badge--danger' };

  /* ---------- routing ---------- */
  function parseRoute(hash) {
    if (hash === '' || hash === '#' || hash === '#list') return { view: 'list' };
    if (hash === '#new') return { view: 'builder', id: null };
    var copy = /^#copy=(.+)$/.exec(hash);
    if (copy) return { view: 'builder', id: null, from: copy[1] };
    var match = /^#deck=(.+)$/.exec(hash);
    if (match) {
      try { return { view: 'builder', id: decodeURIComponent(match[1]) }; } catch (e) { return { view: 'list' }; }
    }
    return null; // in-page anchors such as the skip link
  }
  function builderHash() { return builder.deck.id ? '#deck=' + encodeURIComponent(builder.deck.id) : builder.newHash; }

  function route() {
    var next = parseRoute(location.hash);
    if (!next) {
      if (!root.firstChild) { showList(); }
      return;
    }
    if (builder) {
      if (location.hash === builderHash()) return;
      if (isDirty()) {
        var target = location.hash || '#list';
        // Push, so the entry just navigated to stays in history.
        history.pushState(null, '', builderHash());
        if (document.querySelector('dialog[open]')) return;
        confirmModal('Leave without saving?', 'Your changes to this deck will be lost.', 'Discard changes', function () {
          closeBuilder();
          location.hash = target;
        });
        return;
      }
      closeBuilder();
    }
    if (next.view === 'list') showList();
    else showBuilder(next.id, next.from);
    window.scrollTo(0, 0);
  }

  function confirmModal(title, body, label, onConfirm) {
    return PD.openModal({
      title: title,
      body: body,
      actions: [
        { label: 'Cancel' },
        { label: label, variant: 'danger', onClick: function (close) { close(); onConfirm(); } }
      ]
    });
  }

  /* =================================================================== */
  /* Deck list                                                           */
  /* =================================================================== */
  function topTypes(ids) {
    var score = {};
    ids.forEach(function (id) {
      var c = card(id);
      if (c && c.types.length) score[c.types[0]] = (score[c.types[0]] || 0) + 1;
    });
    return Object.keys(score).sort(function (a, b) { return score[b] - score[a]; }).slice(0, 3);
  }

  function formatDate(iso) {
    // Seeds are plain days; saved decks carry the full time, shown in the local day.
    var day = iso.length === 10;
    var date = new Date(day ? iso + 'T00:00:00Z' : iso);
    return isNaN(date) ? 'never' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: day ? 'UTC' : undefined });
  }

  function listRow(deck) {
    var state = status(deck.cardIds);
    var open = openDeck === deck.id;
    var item = el('li', 'dk-box');
    item.dataset.deckId = deck.id;

    var head = el('button', 'dk-box__head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(open));
    var types = el('span', 'dk-box__types');
    topTypes(deck.cardIds).forEach(function (t) { types.appendChild(PD.typeIcon(t, 24)); });
    head.append(PD.typeIcon(deck.coverType, 40), el('span', 'dk-box__name', deck.name), types,
      el('span', 'dk-box__count', state.total + '/' + SIZE), el('span', 'pd-badge ' + BADGE[state.kind], state.label),
      el('span', 'dk-box__date', formatDate(deck.updatedAt)));
    head.addEventListener('click', function () {
      openDeck = open ? null : deck.id;
      showList();
      focusDeck(deck.id);
    });
    item.appendChild(head);
    if (!open) return item;

    var body = el('div', 'dk-box__body');
    var preview = el('div', 'dk-box__preview');
    Array.from(new Set(deck.cardIds)).map(card).filter(function (c) { return c && c.supertype === 'Pokemon'; }).slice(0, 6).forEach(function (c) {
      var node = PD.renderCard(c, { size: 'sm', interactive: false });
      preview.appendChild(node);
    });

    var actions = el('div', 'dk-box__actions');
    var edit = el('a', 'pd-btn pd-btn--sm pd-btn--primary', 'Edit');
    edit.href = '#deck=' + encodeURIComponent(deck.id);
    var copy = el('a', 'pd-btn pd-btn--sm', 'Copy and edit');
    copy.href = '#copy=' + encodeURIComponent(deck.id);
    copy.title = 'Opens the builder with these cards. Nothing is created until you save.';
    var remove = button('Delete', 'danger', function () { confirmDelete(deck); });
    actions.append(edit, copy, remove);

    body.append(preview, actions);
    item.appendChild(body);
    return item;
  }

  function showList() {
    root.textContent = '';
    document.title = 'Decks \u00b7 PokéDuelist';
    var decks = PD.getDecks().slice().sort(function (a, b) { return b.updatedAt.localeCompare(a.updatedAt); });
    var head = el('div', 'pd-head');
    head.append(el('h1', 'pd-page-title', 'Your decks'), el('p', 'pd-muted', 'Last updated first'));
    root.appendChild(head);

    if (!decks.length) {
      var inner = el('div', 'pd-empty');
      inner.append(el('h2', null, 'No decks yet'), el('p', null, 'Grab 60 cards from your collection and give them a name. Your first duel is waiting.'));
      root.appendChild(inner);
    } else {
      var pages = Math.ceil(decks.length / LIST_PAGE);
      listPage = Math.min(listPage, pages - 1);
      var list = el('ul', 'dk-shelf');
      decks.slice(listPage * LIST_PAGE, (listPage + 1) * LIST_PAGE).forEach(function (deck) { list.appendChild(listRow(deck)); });
      var pager = el('nav');
      pager.setAttribute('aria-label', 'Deck pages');
      root.append(list, pager);
      PD.renderPager(pager, { page: listPage, pages: pages, onChange: function (page) { listPage = page; showList(); } });
    }

    var add = el('a', 'pd-btn pd-btn--primary pd-btn--lg dk-fab');
    add.href = '#new';
    add.append(PD.icon('plus'), el('span', null, 'New deck'));
    root.appendChild(add);
  }

  function focusDeck(id) {
    var box = Array.prototype.find.call(root.querySelectorAll('.dk-box[data-deck-id]'), function (n) { return n.dataset.deckId === id; });
    if (box) box.querySelector('button').focus({ preventScroll: true });
  }
  function confirmDelete(deck) {
    var index = -1;
    var dialog = PD.openModal({
      title: 'Delete this deck?',
      body: '"' + deck.name + '" will be removed. You can undo right after.',
      actions: [
        { label: 'Keep deck' },
        {
          label: 'Delete deck', variant: 'danger', onClick: function (close) {
            index = PD.getDecks().findIndex(function (d) { return d.id === deck.id; });
            PD.deleteDeck(deck.id);
            showList();
            close();
          }
        }
      ],
      onClose: function () { if (index !== -1) undoToast(deck, index); }
    });
    return dialog;
  }

  function undoToast(deck, index) {
    var toast = PD.toast('Deck deleted.', 'warning');
    var messages = document.querySelectorAll('.pd-toasts .pd-toast__msg');
    var undo = button('Undo', null, function () {
      var decks = PD.getDecks();
      if (!decks.some(function (d) { return d.id === deck.id; })) {
        // Written directly so the deck keeps its place and its last-updated date.
        decks.splice(index, 0, deck);
        PD.store.set('decks', decks);
      }
      toast.close();
      if (!builder) { showList(); focusDeck(deck.id); }
      announce(deck.name + ' restored.');
    });
    undo.classList.add('dk-undo');
    messages[messages.length - 1].appendChild(undo);
    undo.focus(); // focus also pauses the toast timer
  }

  /* =================================================================== */
  /* Builder                                                             */
  /* =================================================================== */
  function snapshot() {
    var d = builder.deck;
    return JSON.stringify([d.name, d.coverType, d.cardIds]);
  }
  function isDirty() { return !!builder && (builder.unsaved || snapshot() !== builder.saved); }

  function onBeforeUnload(event) {
    event.preventDefault();
    event.returnValue = '';
    // The shell fades the page before navigating; bring it back if the user stays.
    var main = document.querySelector('.pd-main');
    if (main) main.classList.remove('pd-leave');
  }

  function closeBuilder() {
    window.removeEventListener('beforeunload', onBeforeUnload);
    cancelTouchDrag();
    builder = null;
    drag = null;
  }

  function showBuilder(id, from) {
    var deck;
    if (id) {
      var found = PD.getDecks().find(function (d) { return d.id === id; });
      if (!found) {
        history.replaceState(null, '', '#list');
        showList();
        PD.toast('That deck is gone.', 'warning');
        return;
      }
      deck = { id: found.id, name: found.name, coverType: found.coverType, cardIds: found.cardIds.slice() };
    } else {
      var source = from && PD.getDecks().find(function (d) { return encodeURIComponent(d.id) === from; });
      deck = source
        ? { id: null, name: source.name.slice(0, NAME_MAX - 5) + ' copy', coverType: source.coverType, cardIds: source.cardIds.slice() }
        : { id: null, name: 'New deck', coverType: 'fire', cardIds: [] };
    }
    builder = {
      deck: deck,
      newHash: source ? '#copy=' + from : '#new',
      slots: new Map(),
      rows: new Map(),
      filter: { query: '', supertype: 'all', types: new Set() },
      celebrated: false,
      ready: false,
      pane: 'collection'
    };
    // A copy is unsaved work from the start: it shows as unsaved and asks before being left.
    builder.saved = snapshot();
    builder.unsaved = !!source;
    renderBuilder();
    refresh();
    builder.ready = true;
    document.title = (id ? deck.name : 'New deck') + ' · PokéDuelist';
  }

  function renderBuilder() {
    var ui = builder.ui = {};
    root.textContent = '';
    var view = ui.view = el('div', 'dk-builder');
    view.dataset.pane = builder.pane;

    var top = el('div', 'dk-top');
    var back = el('a', 'pd-btn pd-btn--sm', 'All decks');
    back.href = '#list';
    top.append(back, el('h1', 'dk-title', 'Deck builder'), renderToolbar());

    var switcher = el('div', 'dk-switch pd-tablist');
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', 'Show pane');
    ui.paneButtons = {};
    [['collection', 'Collection'], ['deck', 'Deck']].forEach(function (p) {
      var b = el('button', 'pd-tab', p[1]);
      b.type = 'button';
      b.dataset.pane = p[0];
      b.setAttribute('aria-pressed', String(p[0] === builder.pane));
      b.addEventListener('click', function () { setPane(p[0]); });
      ui.paneButtons[p[0]] = b;
      switcher.appendChild(b);
      // On narrow screens the other pane is hidden, so its switch button accepts the drop.
      wireDrop(b, p[0] === 'deck' ? 'collection' : 'deck');
    });

    var panes = el('div', 'dk-panes');
    panes.append(renderCollection(), renderDeck());
    view.append(top, switcher, panes);
    root.appendChild(view);
  }

  function setPane(pane) {
    builder.pane = pane;
    builder.ui.view.dataset.pane = pane;
    Object.keys(builder.ui.paneButtons).forEach(function (key) {
      builder.ui.paneButtons[key].setAttribute('aria-pressed', String(key === pane));
    });
  }

  function renderToolbar() {
    var ui = builder.ui;
    var bar = el('div', 'dk-toolbar');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Deck actions');
    ui.save = button('Save', 'primary', save, 'check');
    ui.dirty = el('span', 'dk-dirty pd-badge', 'Unsaved');
    ui.revert = button('Revert', null, revert);
    bar.append(
      ui.dirty, ui.save, ui.revert,
      button('Sort', null, sortDeck),
      button('Auto-fill energy', null, autoFill),
      button('Test hand', null, testHand),
      button('Clear', 'danger', clearDeck)
    );
    return bar;
  }

  /* ---------- collection pane ---------- */
  function renderCollection() {
    var ui = builder.ui;
    var pane = ui.collection = el('section', 'pd-panel dk-collection');
    pane.setAttribute('aria-labelledby', 'dk-col-title');
    var title = el('h2', 'dk-pane-title', 'Your cards');
    title.id = 'dk-col-title';
    ui.summary = el('p', 'pd-muted dk-summary');

    var search = el('div', 'pd-search');
    var input = ui.search = el('input', 'pd-input');
    input.type = 'search';
    input.placeholder = 'Search by name';
    input.setAttribute('aria-label', 'Search your cards by name');
    input.addEventListener('input', function () { builder.filter.query = input.value.trim().toLowerCase(); applyFilter(); });
    search.append(PD.icon('search'), input);

    var segmented = el('div', 'dk-segmented');
    segmented.setAttribute('role', 'group');
    segmented.setAttribute('aria-label', 'Card kind');
    SUPERTYPES.forEach(function (s) {
      var b = el('button', 'dk-segment', s[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(s[0] === 'all'));
      b.addEventListener('click', function () {
        builder.filter.supertype = s[0];
        Array.prototype.forEach.call(segmented.children, function (n) { n.setAttribute('aria-pressed', String(n === b)); });
        applyFilter();
      });
      segmented.appendChild(b);
    });

    var chips = el('div', 'dk-types');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Filter by type');
    PD.data.types.forEach(function (type) {
      var chip = el('button', 'pd-chip dk-typechip');
      chip.type = 'button';
      chip.dataset.type = type;
      chip.title = capital(type);
      chip.setAttribute('aria-label', capital(type));
      chip.setAttribute('aria-pressed', 'false');
      chip.appendChild(PD.icon(type));
      chip.addEventListener('click', function () {
        var on = !builder.filter.types.has(type);
        builder.filter.types[on ? 'add' : 'delete'](type);
        chip.setAttribute('aria-pressed', String(on));
        applyFilter();
      });
      chips.appendChild(chip);
    });

    var hint = el('p', 'pd-muted dk-hint', 'Drag a card to the deck, or press Enter. Arrows move, I shows details.');
    hint.id = 'dk-hint';

    var grid = ui.grid = el('div', 'dk-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Cards you own');
    grid.setAttribute('aria-describedby', 'dk-hint');
    PD.data.cards.filter(function (c) { return PD.data.collection[c.id] > 0; }).forEach(function (c) {
      grid.appendChild(collectionSlot(c));
    });
    grid.addEventListener('keydown', gridKeys);
    grid.addEventListener('focusin', function (event) {
      var node = event.target.closest('.pd-card');
      if (node) rove(node);
    });

    ui.none = el('div', 'pd-empty dk-none');
    ui.none.append(el('strong', null, 'No cards match'), button('Reset filters', null, function () {
      input.value = '';
      builder.filter.query = '';
      builder.filter.types.clear();
      Array.prototype.forEach.call(chips.children, function (n) { n.setAttribute('aria-pressed', 'false'); });
      segmented.firstChild.click();
      input.focus();
    }));
    ui.none.hidden = true;

    pane.append(title, ui.summary, search, segmented, chips, hint, ui.none, grid);
    wireDrop(pane, 'deck');
    applyFilter();
    return pane;
  }

  function infoButton(c) {
    var b = el('button', 'dk-info', 'i');
    b.type = 'button';
    b.tabIndex = -1;
    b.setAttribute('aria-label', 'Details of ' + c.name);
    b.addEventListener('click', function () { PD.openCardModal(c); });
    return b;
  }

  function collectionSlot(c) {
    var slot = el('div', 'dk-slot');
    var node = PD.renderCard(c, { size: 'sm', owned: PD.data.collection[c.id], draggable: true });
    var inDeck = el('span', 'dk-slot__in');
    node.addEventListener('click', function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) PD.openCardModal(c);
      else addCard(c.id, node);
    });
    node.addEventListener('dragstart', function () { startDrag(c.id, 'collection'); });
    node.addEventListener('dragend', endDrag);
    wireTouchDrag(node, c.id, 'collection');
    slot.append(node, infoButton(c), inDeck);
    builder.slots.set(c.id, { slot: slot, node: node, inDeck: inDeck, card: c });
    return slot;
  }

  function visibleCards() {
    return Array.from(builder.slots.values()).filter(function (s) { return !s.slot.hidden; }).map(function (s) { return s.node; });
  }
  function rove(current) {
    builder.slots.forEach(function (s) { s.node.tabIndex = s.node === current ? 0 : -1; });
  }
  function gridKeys(event) {
    var node = event.target.closest('.pd-card');
    if (!node) return;
    var nodes = visibleCards();
    var index = nodes.indexOf(node);
    if (event.key.toLowerCase() === 'i' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      PD.openCardModal(card(node.dataset.cardId));
      return;
    }
    var columns = nodes.filter(function (n) { return n.parentNode.offsetTop === nodes[0].parentNode.offsetTop; }).length || 1;
    var next = { ArrowRight: index + 1, ArrowLeft: index - 1, ArrowDown: index + columns, ArrowUp: index - columns, Home: 0, End: nodes.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (next >= 0 && next < nodes.length) nodes[next].focus();
  }

  function applyFilter() {
    var f = builder.filter;
    var shown = 0;
    builder.slots.forEach(function (s) {
      var c = s.card;
      var ok = (!f.query || c.name.toLowerCase().indexOf(f.query) !== -1) &&
        (f.supertype === 'all' || c.supertype === f.supertype) &&
        (!f.types.size || f.types.has(c.types[0]));
      s.slot.hidden = !ok;
      if (ok) shown++;
    });
    builder.ui.none.hidden = shown > 0;
    var nodes = visibleCards();
    if (nodes.length) rove(nodes[0]);
    builder.shown = shown;
    updateSummary();
  }

  function updateSummary() {
    var ids = builder.deck.cardIds;
    var owned = 0;
    builder.slots.forEach(function (s) { owned += PD.data.collection[s.card.id]; });
    builder.ui.summary.textContent = ids.length + ' in deck · ' + Math.max(0, owned - ids.length) + ' available · ' + plural(builder.shown, 'card') + ' shown';
  }

  function updateSlots(counts, names) {
    builder.slots.forEach(function (s, id) {
      var c = s.card;
      var used = counts.get(id) || 0;
      var remaining = Math.max(0, PD.data.collection[id] - used);
      var capped = !isBasicEnergy(c) && (names[c.name] || 0) >= LIMIT;
      var out = remaining === 0 || capped;
      s.node.querySelector('.pd-card__owned').textContent = '×' + remaining;
      s.node.setAttribute('aria-label', c.name + ', ' + remaining + ' available, ' + used + ' in deck');
      s.node.setAttribute('aria-disabled', String(out));
      s.node.draggable = !out;
      s.inDeck.textContent = used ? used + ' in deck' : '';
    });
  }

  /* ---------- deck pane ---------- */
  function renderDeck() {
    var ui = builder.ui;
    var deck = builder.deck;
    var pane = ui.deck = el('section', 'pd-panel pd-panel--white dk-deck');
    pane.setAttribute('aria-labelledby', 'dk-deck-title');
    var title = el('h2', 'pd-sr-only', 'Deck');
    title.id = 'dk-deck-title';

    var head = el('div', 'dk-head');
    var field = el('div', 'pd-field dk-namefield');
    var label = el('label', 'pd-label', 'Deck name');
    label.htmlFor = 'dk-name';
    var name = ui.name = el('input', 'pd-input');
    name.id = 'dk-name';
    name.maxLength = NAME_MAX;
    name.autocomplete = 'off';
    name.value = deck.name;
    name.setAttribute('aria-describedby', 'dk-name-error');
    ui.nameError = el('span', 'pd-error');
    ui.nameError.id = 'dk-name-error';
    name.addEventListener('input', function () { deck.name = name.value; refreshState(); });
    field.append(label, name, ui.nameError);

    var coverField = el('div', 'pd-field');
    var coverLabel = el('label', 'pd-label', 'Cover type');
    coverLabel.htmlFor = 'dk-cover';
    var coverRow = el('div', 'dk-cover');
    ui.coverIcon = el('span', 'dk-cover__icon');
    var select = ui.cover = el('select', 'pd-select');
    select.id = 'dk-cover';
    PD.data.types.forEach(function (type) {
      var option = el('option', null, capital(type));
      option.value = type;
      select.appendChild(option);
    });
    select.value = deck.coverType;
    select.addEventListener('change', function () { deck.coverType = select.value; paintCover(); refreshState(); });
    coverRow.append(ui.coverIcon, select);
    coverField.append(coverLabel, coverRow);
    head.append(field, coverField);
    paintCover();

    var tally = el('div', 'dk-tally');
    var big = el('p', 'dk-counter');
    ui.count = el('span', 'dk-counter__n');
    big.append(ui.count, el('span', 'dk-counter__of', '/' + SIZE));
    var chipWrap = el('span', 'dk-statuswrap');
    ui.status = el('span', 'dk-status');
    chipWrap.appendChild(ui.status);
    ui.statusWrap = chipWrap;
    var progress = ui.progress = el('div', 'pd-progress dk-progress');
    progress.setAttribute('aria-label', 'Deck size');
    tally.append(big, chipWrap, progress);

    var checks = el('ul', 'dk-checks');
    checks.setAttribute('aria-label', 'Deck rules');
    ui.checks = [['size', '60 cards'], ['copies', 'Max 4 copies per name (basic Energy exempt)'], ['basic', 'At least 1 Basic Pokémon']].map(function (rule) {
      var item = el('li', 'dk-check');
      var mark = el('span', 'dk-check__mark');
      var text = el('span', 'dk-check__text');
      var message = el('span', 'dk-check__msg');
      var state = el('span', 'pd-sr-only');
      text.append(el('strong', null, rule[1]), state, message);
      item.append(mark, text);
      checks.appendChild(item);
      return { key: rule[0], item: item, mark: mark, message: message, state: state, ok: null };
    });

    var list = ui.list = el('div', 'dk-list');
    ui.emptyDeck = el('div', 'pd-empty');
    ui.emptyDeck.append(el('strong', null, 'Your deck is empty'), el('p', null, 'Drop cards here, or pick one in your collection and press Enter.'));
    list.appendChild(ui.emptyDeck);
    ui.groups = {};
    GROUPS.forEach(function (g) {
      var section = el('section', 'dk-group');
      var h = el('h3', 'dk-group__title');
      var total = el('span', 'pd-badge pd-badge--info');
      h.append(el('span', null, g[1]), total);
      var ul = el('ul', 'dk-rows');
      section.append(h, ul);
      section.hidden = true;
      list.appendChild(section);
      ui.groups[g[0]] = { section: section, total: total, ul: ul };
    });

    pane.append(title, head, tally, checks, list, renderStats());
    wireDrop(pane, 'collection');
    return pane;
  }

  function paintCover() {
    var ui = builder.ui;
    ui.coverIcon.textContent = '';
    ui.coverIcon.appendChild(PD.typeIcon(builder.deck.coverType, 40));
  }

  function deckRow(c) {
    var row = el('li', 'dk-row');
    row.dataset.type = c.supertype === 'Trainer' ? 'trainer' : c.types[0];
    var main = el('button', 'dk-row__main');
    main.type = 'button';
    main.draggable = true;
    var icon = el('span', 'pd-type');
    icon.dataset.type = row.dataset.type;
    icon.appendChild(PD.icon(row.dataset.type));
    var text = el('span', 'dk-row__text');
    text.append(el('span', 'dk-row__name', c.name), el('span', 'dk-row__sub', c.stage || c.subtype));
    main.append(icon, text);
    main.addEventListener('click', function () { PD.openCardModal(c); });
    main.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey) return;
      if (event.key === 'Delete' || event.key === 'Backspace' || event.key === '-') { event.preventDefault(); removeCard(c.id); }
      else if (event.key === '+' || event.key === '=') { event.preventDefault(); addCard(c.id, row); }
      else if (event.key.toLowerCase() === 'i') { event.preventDefault(); PD.openCardModal(c); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        var all = Array.from(builder.ui.list.querySelectorAll('.dk-row__main'));
        var next = all[all.indexOf(main) + (event.key === 'ArrowDown' ? 1 : -1)];
        if (next) next.focus();
      }
    });
    main.addEventListener('dragstart', function (event) {
      event.dataTransfer.setData('text/plain', c.id);
      event.dataTransfer.effectAllowed = 'copyMove';
      startDrag(c.id, 'deck');
    });
    main.addEventListener('dragend', endDrag);
    wireTouchDrag(main, c.id, 'deck');

    var minus = button('', 'icon', function () { removeCard(c.id); }, 'minus');
    minus.setAttribute('aria-label', 'Remove one ' + c.name);
    var count = el('span', 'dk-row__count');
    var plus = button('', 'icon', function () { addCard(c.id, row); }, 'plus');
    plus.setAttribute('aria-label', 'Add one ' + c.name);
    row.append(main, minus, count, plus);
    return { row: row, main: main, count: count, plus: plus, card: c, n: 0 };
  }

  function updateRows(counts, names) {
    var ui = builder.ui;
    var focused = document.activeElement;
    var order = Array.from(ui.list.querySelectorAll('.dk-row'));
    var lostAt = -1;

    builder.rows.forEach(function (r, id) {
      if (counts.has(id)) return;
      if (r.row.contains(focused)) lostAt = order.indexOf(r.row);
      r.row.remove();
      builder.rows.delete(id);
    });

    var position = { Pokemon: 0, Trainer: 0, Energy: 0 };
    var totals = { Pokemon: 0, Trainer: 0, Energy: 0 };
    counts.forEach(function (n, id) {
      var c = card(id);
      if (!c) return;
      var r = builder.rows.get(id);
      var fresh = !r;
      if (fresh) { r = deckRow(c); builder.rows.set(id, r); }
      var ul = ui.groups[c.supertype].ul;
      var at = ul.children[position[c.supertype]++];
      // Only move nodes that are out of place: moving a focused node blurs it.
      if (at !== r.row) ul.insertBefore(r.row, at || null);
      totals[c.supertype] += n;
      r.count.textContent = '×' + n;
      r.main.setAttribute('aria-label', c.name + ', ' + n + (n === 1 ? ' copy' : ' copies') +'. Delete removes one, plus adds one');
      var capped = !isBasicEnergy(c) && names[c.name] >= LIMIT;
      r.plus.setAttribute('aria-disabled', String(capped || n >= PD.data.collection[id]));
      r.row.classList.toggle('is-over', !isBasicEnergy(c) && names[c.name] > LIMIT);
      if (builder.ready && r.n !== n) {
        if (fresh) play(r.row, [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        else pop(r.count);
      }
      r.n = n;
    });

    GROUPS.forEach(function (g) {
      var group = ui.groups[g[0]];
      group.section.hidden = totals[g[0]] === 0;
      group.total.textContent = totals[g[0]];
    });
    ui.emptyDeck.hidden = builder.deck.cardIds.length > 0;

    if (lostAt !== -1) {
      var rows = ui.list.querySelectorAll('.dk-row__main');
      var next = rows[Math.min(lostAt, rows.length - 1)];
      if (next) next.focus();
      else ui.name.focus();
    }
  }

  /* ---------- stats ---------- */
  function chart(title, bars) {
    var box = el('figure', 'dk-chart');
    box.appendChild(el('figcaption', null, title));
    var plot = el('ul', 'dk-bars');
    var items = bars.map(function (b) {
      var item = el('li', 'dk-bar');
      if (b.type) item.dataset.type = b.type;
      var value = el('span', 'dk-bar__value', '0');
      var track = el('span', 'dk-bar__track');
      var fill = el('span', 'dk-bar__fill');
      track.appendChild(fill);
      var label = el('span', 'dk-bar__label');
      if (b.type) {
        label.appendChild(PD.typeIcon(b.type, 22));
      } else label.textContent = b.label;
      item.append(value, track, label);
      plot.appendChild(item);
      return { value: value, fill: fill };
    });
    box.appendChild(plot);
    return {
      el: box,
      set: function (values) {
        var max = Math.max.apply(null, values.concat(1));
        values.forEach(function (v, i) {
          items[i].value.textContent = v;
          items[i].fill.style.transform = 'scaleY(' + (v / max) + ')';
        });
      }
    };
  }

  function renderStats() {
    var ui = builder.ui;
    var box = el('section', 'dk-stats');
    box.appendChild(el('h3', null, 'Deck stats'));
    ui.kinds = chart('Card kinds', [{ label: 'Pokémon' }, { label: 'Trainer' }, { label: 'Energy' }]);
    ui.stages = chart('Pokémon stages', [{ label: 'Basic' }, { label: 'Stage 1' }, { label: 'Stage 2' }]);
    ui.energies = chart('Energy by type', PD.data.types.map(function (t) { return { type: t, label: capital(t) }; }));
    ui.energies.el.classList.add('dk-chart--wide');
    var stat = function (label) {
      var s = el('div', 'pd-stat');
      var value = el('span', 'pd-stat__value', '–');
      s.append(value, el('span', 'pd-stat__label', label));
      return { el: s, value: value };
    };
    ui.hp = stat('Average HP');
    ui.retreat = stat('Average retreat cost');
    box.append(ui.kinds.el, ui.stages.el, ui.energies.el, ui.hp.el, ui.retreat.el);
    return box;
  }

  function updateStats() {
    var ui = builder.ui;
    var cards = builder.deck.cardIds.map(card).filter(Boolean);
    var of = function (test) { return cards.filter(test).length; };
    ui.kinds.set(GROUPS.map(function (g) { return of(function (c) { return c.supertype === g[0]; }); }));
    ui.stages.set(STAGES.map(function (s) { return of(function (c) { return c.stage === s; }); }));
    ui.energies.set(PD.data.types.map(function (t) { return of(function (c) { return c.supertype === 'Energy' && c.types[0] === t; }); }));
    var pokemon = cards.filter(function (c) { return c.supertype === 'Pokemon'; });
    var average = function (key, digits) {
      if (!pokemon.length) return '–';
      return (pokemon.reduce(function (sum, c) { return sum + c[key]; }, 0) / pokemon.length).toFixed(digits);
    };
    ui.hp.value.textContent = average('hp', 0);
    ui.retreat.value.textContent = average('retreat', 1);
  }

  /* ---------- refresh ---------- */
  // Name, cover, dirty flag and toolbar only.
  function refreshState() {
    var ui = builder.ui;
    var name = builder.deck.name.trim();
    var error = name ? '' : 'Give your deck a name.';
    ui.name.setAttribute('aria-invalid', String(!!error));
    ui.nameError.textContent = error;
    var dirty = isDirty();
    ui.dirty.classList.toggle('is-on', dirty);
    ui.dirty.setAttribute('aria-hidden', String(!dirty));
    ui.save.disabled = !!error || (!dirty && !!builder.deck.id);
    ui.revert.disabled = !dirty;
    window[dirty ? 'addEventListener' : 'removeEventListener']('beforeunload', onBeforeUnload);
  }

  function refresh() {
    var ui = builder.ui;
    var ids = builder.deck.cardIds;
    var counts = countBy(ids);
    var names = copiesByName(ids);
    updateSlots(counts, names);
    updateRows(counts, names);
    updateSummary();
    updateStats();

    var state = status(ids);
    if (ui.count.textContent !== String(state.total)) {
      ui.count.textContent = state.total;
      if (builder.ready) pop(ui.count);
    }
    ui.paneButtons.deck.textContent = 'Deck ' + state.total + '/' + SIZE;
    PD.setProgress(ui.progress, state.total, SIZE);
    ui.progress.classList.toggle('pd-progress--danger', state.total > SIZE);
    ui.status.className = 'dk-status dk-status--' + state.kind;
    ui.status.textContent = state.label;

    var find = function (start) { return state.errors.filter(function (e) { return e.indexOf(start) === 0; }); };
    var errors = { size: find('A deck needs'), copies: find('Only 4 copies'), basic: find('Add at least one') };
    ui.checks.forEach(function (check) {
      var messages = errors[check.key];
      var ok = messages.length === 0;
      check.message.textContent = messages.join(' ');
      if (ok !== check.ok) {
        check.item.classList.toggle('is-ok', ok);
        check.mark.textContent = '';
        check.mark.appendChild(PD.icon(ok ? 'check' : 'close'));
        check.state.textContent = ok ? ': passed. ' : ': not met. ';
        if (builder.ready) pop(check.mark);
        check.ok = ok;
      }
    });

    if (state.kind === 'legal') {
      if (builder.ready && !builder.celebrated) celebrate();
      builder.celebrated = true;
    }
    refreshState();
  }

  function celebrate() {
    var wrap = builder.ui.statusWrap;
    pop(wrap);
    announce('Your deck is legal and ready to duel.');
    PD.toast('Deck is legal. Ready to duel!', 'success');
    if (reduced.matches) return;
    for (var i = 0; i < 12; i++) {
      var spark = el('span', 'dk-spark');
      spark.setAttribute('aria-hidden', 'true');
      spark.appendChild(PD.icon(i % 2 ? 'colorless' : 'fairy'));
      wrap.appendChild(spark);
      var angle = (i / 12) * Math.PI * 2;
      var distance = i % 2 ? 56 : 80;
      var animation = spark.animate([
        { transform: 'translate(0, 0) scale(0.6)', opacity: 1 },
        { transform: 'translate(' + Math.cos(angle) * distance + 'px, ' + Math.sin(angle) * distance * 0.7 + 'px) scale(1.1) rotate(120deg)', opacity: 0 }
      ], { duration: 700, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
      animation.onfinish = spark.remove.bind(spark);
    }
  }

  /* ---------- deck changes ---------- */
  function refuse(source, rowName, message) {
    // Repeated attempts replace the toast instead of piling up.
    if (refusal) refusal.close();
    refusal = PD.toast(message, 'warning');
    announce(message);
    if (source) wobble(source);
    builder.rows.forEach(function (r) { if (r.card.name === rowName) shake(r.row); });
  }

  // `source` is the element the user acted on; it wobbles when the card is refused.
  function addCard(id, source) {
    var c = card(id);
    if (!c) return false;
    var ids = builder.deck.cardIds;
    if (!isBasicEnergy(c) && (copiesByName(ids)[c.name] || 0) >= LIMIT) {
      refuse(source, c.name, 'Only 4 copies of ' + c.name + ' are allowed.');
      return false;
    }
    if ((countBy(ids).get(id) || 0) >= (PD.data.collection[id] || 0)) {
      refuse(source, c.name, 'All your copies of ' + c.name + ' are already in the deck.');
      return false;
    }
    ids.push(id);
    refresh();
    announce('Added ' + c.name + '. ' + ids.length + ' of ' + SIZE + ' cards.');
    return true;
  }

  function removeCard(id) {
    var ids = builder.deck.cardIds;
    var index = ids.lastIndexOf(id);
    if (index === -1) return;
    // Keep the first copy in place so the row does not jump in the list.
    ids.splice(index, 1);
    refresh();
    announce('Removed ' + card(id).name + '. ' + ids.length + ' of ' + SIZE + ' cards.');
  }

  /* ---------- toolbar actions ---------- */
  function save() {
    if (!builder || builder.ui.save.disabled) return;
    builder.deck.name = builder.deck.name.trim();
    builder.ui.name.value = builder.deck.name;
    var d = builder.deck;
    var saved = PD.saveDeck({ id: d.id, name: d.name, coverType: d.coverType, cardIds: d.cardIds.slice() });
    d.id = saved.id;
    builder.saved = snapshot();
    builder.unsaved = false;
    history.replaceState(null, '', builderHash());
    document.title = d.name + ' · PokéDuelist';
    refreshState();
    PD.toast(status(d.cardIds).kind === 'legal' ? 'Deck saved.' : 'Draft saved. It is not legal yet.', 'success');
  }

  function replaceDeck(values) {
    builder.deck.name = values[0];
    builder.deck.coverType = values[1];
    builder.deck.cardIds = values[2];
    builder.ui.name.value = values[0];
    builder.ui.cover.value = values[1];
    paintCover();
    refresh();
  }

  function revert() {
    confirmModal('Revert changes?', 'The deck goes back to how it was last saved.', 'Revert', function () {
      replaceDeck(JSON.parse(builder.saved));
      announce('Deck reverted.');
    });
  }

  function clearDeck() {
    if (!builder.deck.cardIds.length) { PD.toast('The deck is already empty.'); return; }
    confirmModal('Clear the deck?', 'All cards leave the deck. Nothing is saved until you press Save.', 'Clear deck', function () {
      builder.deck.cardIds = [];
      refresh();
      announce('Deck cleared.');
    });
  }

  function sortDeck() {
    var typeIndex = function (c) { return PD.data.types.indexOf(c.types[0]); };
    var kind = { Pokemon: 0, Trainer: 1, Energy: 2 };
    builder.deck.cardIds.sort(function (a, b) {
      var x = card(a), y = card(b);
      return kind[x.supertype] - kind[y.supertype] || typeIndex(x) - typeIndex(y) || x.number - y.number;
    });
    refresh();
    announce('Deck sorted by kind, type and number.');
  }

  function autoFill() {
    var ids = builder.deck.cardIds;
    var need = SIZE - ids.length;
    if (need <= 0) { PD.toast('The deck already has ' + ids.length + ' cards.'); return; }
    var basics = {};
    PD.data.cards.forEach(function (c) { if (isBasicEnergy(c)) basics[c.types[0]] = c.id; });
    var weight = {};
    ids.forEach(function (id) {
      card(id).attacks.forEach(function (attack) {
        attack.cost.forEach(function (type) { if (basics[type]) weight[type] = (weight[type] || 0) + 1; });
      });
    });
    if (!Object.keys(weight).length) weight[basics[builder.deck.coverType] ? builder.deck.coverType : 'grass'] = 1;

    var used = countBy(ids);
    var given = {};
    var added = 0;
    while (added < need) {
      var best = null;
      Object.keys(weight).forEach(function (type) {
        var id = basics[type];
        if ((used.get(id) || 0) >= PD.data.collection[id]) return;
        if (best === null || (given[type] || 0) / weight[type] < (given[best] || 0) / weight[best]) best = type;
      });
      if (best === null) break;
      ids.push(basics[best]);
      used.set(basics[best], (used.get(basics[best]) || 0) + 1);
      given[best] = (given[best] || 0) + 1;
      added++;
    }
    refresh();
    var message = added ? 'Added ' + added + ' basic Energy.' : 'No basic Energy left to add.';
    PD.toast(message, added === need ? 'success' : 'warning');
    announce(message);
  }

  function testHand() {
    var ids = builder.deck.cardIds;
    if (ids.length < 7) { PD.toast('Add at least 7 cards to draw a hand.', 'warning'); return; }
    var body = el('div', 'dk-hand');
    var note = el('p', 'dk-hand__note');
    note.setAttribute('role', 'status');
    var table = el('ul', 'dk-hand__cards');
    body.append(table, note);

    function deal() {
      var deck = ids.slice();
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = deck[i]; deck[i] = deck[j]; deck[j] = swap;
      }
      var hand = deck.slice(0, 7).map(card);
      var basic = hand.some(function (c) { return c.supertype === 'Pokemon' && c.stage === 'Basic'; });
      table.textContent = '';
      hand.forEach(function (c, index) {
        var item = el('li');
        var node = PD.renderCard(c, { size: 'sm' });
        node.addEventListener('click', function () { PD.openCardModal(c); });
        item.appendChild(node);
        table.appendChild(item);
        play(item, [{ opacity: 0, transform: 'translate(40px, -48px) rotate(14deg) scale(0.92)' }, { opacity: 1, transform: 'none' }],
          { duration: 300, delay: index * 50, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
      });
      note.className = 'dk-hand__note' + (basic ? ' is-ok' : '');
      note.textContent = basic ? 'Nice, you have a Basic Pokémon to start with.' : 'Mulligan: no Basic Pokémon in this hand. Shuffle and draw again.';
    }
    deal();
    PD.openModal({
      title: 'Opening hand',
      body: body,
      className: 'dk-handmodal',
      actions: [{ label: 'Close' }, { label: 'Draw again', variant: 'primary', onClick: deal }]
    });
  }

  /* =================================================================== */
  /* Drag and drop                                                       */
  /* =================================================================== */
  function startDrag(id, from) {
    drag = { id: id, from: from };
    if (builder) builder.ui.view.dataset.drag = from;
  }
  function endDrag() {
    drag = null;
    if (!builder) return;
    delete builder.ui.view.dataset.drag;
    builder.ui.view.querySelectorAll('.is-target').forEach(function (n) { n.classList.remove('is-target'); });
  }
  // Dropping a collection card on a deck target adds it; a deck card on a collection target removes it.
  function applyDrop(from, id) {
    if (from === 'collection') addCard(id, builder.slots.has(id) ? builder.slots.get(id).node : null);
    else removeCard(id);
  }
  function wireDrop(node, accepts) {
    node.dataset.accepts = accepts;
    node.addEventListener('dragover', function (event) {
      if (!drag || drag.from !== accepts) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = accepts === 'deck' ? 'move' : 'copy';
      node.classList.add('is-target');
    });
    node.addEventListener('dragleave', function (event) {
      if (!node.contains(event.relatedTarget)) node.classList.remove('is-target');
    });
    node.addEventListener('drop', function (event) {
      if (!drag || drag.from !== accepts) return;
      event.preventDefault();
      var id = drag.id;
      endDrag();
      applyDrop(accepts, id);
    });
  }

  /* Touch and pen: press and hold to pick a card up, so a swipe still scrolls. */
  var HOLD = 220;
  var touch = null;

  function wireTouchDrag(node, id, from) {
    var draggableBefore;
    node.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse') return;
      if (touch || !event.isPrimary) return;
      draggableBefore = node.draggable;
      node.draggable = false; // the native touch drag would compete with this one
      if (node.getAttribute('aria-disabled') === 'true') { node.draggable = draggableBefore; return; }
      touch = { node: node, id: id, from: from, pointer: event.pointerId, x: event.clientX, y: event.clientY, restore: draggableBefore, active: false };
      touch.timer = setTimeout(pickUp, HOLD);
      document.addEventListener('pointermove', touchMove);
      document.addEventListener('pointerup', touchEnd);
      document.addEventListener('pointercancel', cancelTouchDrag);
    });
    node.addEventListener('contextmenu', function (event) { if (touch) event.preventDefault(); });
  }

  function pickUp() {
    var t = touch;
    t.active = true;
    startDrag(t.id, t.from);
    var ghost = t.ghost = el('div', 'dk-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.appendChild(PD.renderCard(card(t.id), { size: 'sm', interactive: false }));
    document.body.appendChild(ghost);
    placeGhost(t.x, t.y);
  }
  function placeGhost(x, y) {
    touch.ghost.style.transform = 'translate3d(' + (x - 48) + 'px, ' + (y - 100) + 'px, 0)';
  }
  function targetAt(x, y) {
    var node = document.elementFromPoint(x, y);
    var target = node && node.closest('[data-accepts]');
    return target && target.dataset.accepts === touch.from ? target : null;
  }
  function touchMove(event) {
    if (!touch || event.pointerId !== touch.pointer) return;
    if (!touch.active) {
      if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 8) cancelTouchDrag();
      return;
    }
    placeGhost(event.clientX, event.clientY);
    var target = targetAt(event.clientX, event.clientY);
    builder.ui.view.querySelectorAll('.is-target').forEach(function (n) { if (n !== target) n.classList.remove('is-target'); });
    if (target) target.classList.add('is-target');
  }
  function touchEnd(event) {
    if (!touch || event.pointerId !== touch.pointer) return;
    var t = touch;
    if (!t.active) { cancelTouchDrag(); return; }
    var target = targetAt(event.clientX, event.clientY);
    // Swallow the click that follows a drag.
    var swallow = function (e) { e.preventDefault(); e.stopPropagation(); };
    document.addEventListener('click', swallow, true);
    setTimeout(function () { document.removeEventListener('click', swallow, true); }, 60);
    cancelTouchDrag(!target);
    if (target) applyDrop(t.from, t.id);
  }
  function cancelTouchDrag(flyBack) {
    var t = touch;
    if (!t) return;
    touch = null;
    clearTimeout(t.timer);
    t.node.draggable = t.restore;
    document.removeEventListener('pointermove', touchMove);
    document.removeEventListener('pointerup', touchEnd);
    document.removeEventListener('pointercancel', cancelTouchDrag);
    if (t.active) endDrag();
    var ghost = t.ghost;
    if (!ghost) return;
    if (flyBack === true && !reduced.matches && t.node.isConnected) {
      var box = t.node.getBoundingClientRect();
      ghost.classList.add('is-returning');
      ghost.style.transform = 'translate3d(' + box.left + 'px, ' + box.top + 'px, 0)';
      setTimeout(function () { ghost.remove(); }, 220);
    } else ghost.remove();
  }
  // Blocks page scrolling only while a card is being carried.
  document.addEventListener('touchmove', function (event) {
    if (touch && touch.active) event.preventDefault();
  }, { passive: false });

  /* ---------- global ---------- */
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') cancelTouchDrag(true);
    if (builder && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      if (!document.querySelector('dialog[open]')) save();
    }
  });
  window.addEventListener('hashchange', route);
  route();
})(window.PD = window.PD || {});
