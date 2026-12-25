/* Store option C: a one-screen counter with the stored packs always at hand in a tray. */
(function (PD) {
  'use strict';
  var shop = PD.shop, el = shop.el, button = shop.button;
  var $ = function (id) { return document.getElementById(id); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  shop.mountNav('c', 'store');
  shop.headEnd($('head-end'), 'c');

  var views = ['packs', 'cards', 'backs'];
  $('view').appendChild(shop.segmented('Store section', [['packs', 'Packs'], ['cards', 'Cards'], ['backs', 'Card backs']], 'packs', function (view) {
    views.forEach(function (v) { $('v-' + v).hidden = v !== view; });
  }));

  /* ---------- Packs ---------- */
  var current = 'intermediate', qty = 1;

  function select(packId) {
    current = packId;
    paintPick();
    paintStage();
  }
  function paintPick() {
    $('tiers').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === current)); });
    $('types').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === current)); });
  }
  shop.tiers.forEach(function (id) {
    var item = el('li'), b = button();
    b.dataset.id = id;
    b.append(el('span', null, shop.pack(id).short), shop.priceTag(shop.pack(id).price));
    b.addEventListener('click', function () { select(id); });
    item.appendChild(b);
    $('tiers').appendChild(item);
  });
  shop.packTypes.forEach(function (type) {
    var b = button();
    b.dataset.id = 'type-' + type;
    b.title = shop.pack('type-' + type).name;
    b.appendChild(PD.typeIcon(type, 34));
    b.addEventListener('click', function () { select('type-' + type); });
    $('types').appendChild(b);
  });

  function tiltable(art) {
    var box = el('div', 'sc-tilt');
    box.appendChild(art);
    box.addEventListener('pointermove', function (event) {
      if (!finePointer.matches || reduced.matches) return;
      var r = box.getBoundingClientRect();
      var x = (event.clientX - r.left) / r.width - 0.5, y = (event.clientY - r.top) / r.height - 0.5;
      box.classList.add('is-tilting');
      art.style.transform = 'rotateX(' + (-y * 14).toFixed(2) + 'deg) rotateY(' + (x * 18).toFixed(2) + 'deg)';
    });
    box.addEventListener('pointerleave', function () {
      box.classList.remove('is-tilting');
      art.style.transform = '';
    });
    return box;
  }

  function paintStage() {
    var pack = shop.pack(current);
    var name = el('h2', null, pack.name);
    var pitch = el('p', 'pd-muted', pack.pitch);
    var cost = pack.price * qty, poor = cost > shop.coins();
    var keep = button('pd-btn pd-btn--primary'), open = button('pd-btn');
    keep.append(el('span', null, 'Buy and keep'), shop.priceTag(cost));
    open.textContent = 'Buy and open';
    [keep, open].forEach(function (b, i) {
      b.setAttribute('aria-disabled', String(poor));
      b.addEventListener('click', function () {
        if (poor) return;
        shop.buyPacks(current, qty, i === 1);
      });
    });
    var actions = el('div', 'sc-actions');
    actions.append(keep, open);
    var quantity = shop.segmented('Quantity', [[1, '\u00d71'], [5, '\u00d75'], [10, '\u00d710']], qty, function (value) {
      qty = value;
      paintStage();
      $('stage').querySelector('.shop-seg [aria-pressed="true"]').focus();
    });
    var reason = el('p', 'shop-reason', poor ? shop.shortMessage(cost) : '');
    // The same pack stays in place, so it only animates in when the choice changes.
    var box = $('stage').querySelector('.sc-tilt');
    if (!box || box.dataset.pack !== current) {
      box = tiltable(shop.packArt(current));
      box.dataset.pack = current;
    }
    $('stage').replaceChildren(box, name, pitch, quantity, actions, reason);

    var odds = shop.odds(current);
    var all = button('shop-link', 'All ' + odds.cards.length + ' cards and their odds');
    all.addEventListener('click', function () { shop.oddsDialog(current); });
    var chase = el('div', 'sc-chase');
    chase.appendChild(shop.cardOddsList(odds.cards.slice(0, 4)));
    $('odds').replaceChildren(el('h2', null, shop.packSize + ' cards'), shop.slotList(current), shop.chances(current), el('h2', null, 'Chase cards'), chase, all);
  }

  /* ---------- Single cards: a display case ---------- */
  var filter = { type: null, kind: 'all', name: '', page: 0 }, selected = null;
  var PER_PAGE = 24;
  PD.data.types.filter(function (t) { return t !== 'dragon'; }).forEach(function (type) {
    var b = button();
    b.setAttribute('aria-pressed', 'false');
    b.appendChild(PD.typeIcon(type, 26));
    b.addEventListener('click', function () {
      filter.type = filter.type === type ? null : type;
      $('f-types').querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b && filter.type !== null)); });
      filter.page = 0;
      paintCards();
    });
    $('f-types').appendChild(b);
  });
  $('f-kind').appendChild(shop.segmented('Card kind', [['all', 'All'], ['Pokemon', 'Pok\u00e9mon'], ['Trainer', 'Trainer']], 'all', function (kind) {
    filter.kind = kind;
    filter.page = 0;
    paintCards();
  }));
  $('f-name').addEventListener('input', function (event) {
    filter.name = event.target.value.trim().toLowerCase();
    filter.page = 0;
    paintCards();
  });

  function feature(card) {
    selected = card;
    var price = shop.singlePrice(card);
    var buy = button('pd-btn pd-btn--primary');
    buy.append(el('span', null, 'Buy'), shop.priceTag(price));
    if (price > shop.coins()) buy.setAttribute('aria-disabled', 'true');
    buy.addEventListener('click', function () {
      if (price > shop.coins()) return;
      shop.buyCard(card);
      $('feature').querySelector('.pd-btn').focus();
    });
    var see = button('shop-link', 'Attacks and details');
    see.addEventListener('click', function () { shop.cardDialog(card); });
    see.style.justifySelf = 'center';
    $('feature').replaceChildren(PD.renderCard(card, { size: 'lg', interactive: false }), el('p', 'pd-muted', 'You own ' + shop.owned(card.id)), buy,
      el('p', 'shop-reason', price > shop.coins() ? shop.shortMessage(price) : ''), see);
    $('cards').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cardId === card.id)); });
  }

  function paintCards() {
    var found = PD.data.cards.filter(function (card) {
      return shop.singlePrice(card) !== null &&
        (!filter.type || card.types.indexOf(filter.type) !== -1) &&
        (filter.kind === 'all' || card.supertype === filter.kind) &&
        (!filter.name || card.name.toLowerCase().indexOf(filter.name) !== -1);
    });
    var pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
    filter.page = Math.min(filter.page, pages - 1);
    var shown = found.slice(filter.page * PER_PAGE, (filter.page + 1) * PER_PAGE);
    $('cards').replaceChildren.apply($('cards'), shown.map(function (card) {
      var item = el('li');
      var node = PD.renderCard(card, { size: 'sm' });
      node.addEventListener('click', function () { feature(card); });
      item.appendChild(node);
      return item;
    }));
    $('cards-none').hidden = found.length > 0;
    PD.renderPager($('pager'), { page: filter.page, pages: pages, onChange: function (page) { filter.page = page; paintCards(); } });
    var keep = shown.indexOf(selected) !== -1 ? selected : shown[0];
    if (keep) feature(keep); else $('feature').replaceChildren();
  }

  /* ---------- Card backs, one per deck if wanted ---------- */
  var picked = shop.state().equipped, deckId = '';

  function paintBacks() {
    var state = shop.state();
    $('backs').replaceChildren.apply($('backs'), shop.backs.map(function (back) {
      var item = el('li'), b = button();
      b.setAttribute('aria-pressed', String(back.id === picked));
      b.setAttribute('aria-label', back.name);
      var art = shop.backArt(back.id);
      art.setAttribute('aria-hidden', 'true');
      b.appendChild(art);
      b.addEventListener('click', function () {
        picked = back.id;
        paintBacks();
        $('backs').querySelector('[aria-pressed="true"]').focus();
      });
      var status = shop.backStatus(back.id), note = el('span');
      if (status === 'buy') note.appendChild(shop.priceTag(back.price));
      else note.textContent = { equipped: 'In use', owned: 'Owned', locked: 'Locked' }[status];
      item.append(b, el('strong', null, back.name), note);
      return item;
    }));

    var back = shop.back(picked), mine = state.backs.indexOf(picked) !== -1;
    var use = el('div', 'sc-use'), note = '';
    var action = button('pd-btn pd-btn--primary');
    if (mine) {
      var label = el('label', 'pd-sr-only', 'Use it on');
      label.htmlFor = 'deck';
      var select = el('select', 'pd-select');
      select.id = 'deck';
      [{ id: '', name: 'All my decks' }].concat(PD.getDecks()).forEach(function (deck) {
        var option = el('option', null, deck.name);
        option.value = deck.id;
        option.selected = deck.id === deckId;
        select.appendChild(option);
      });
      select.addEventListener('change', function () {
        deckId = select.value;
        paintBacks();
        $('deck').focus();
      });
      var inUse = deckId ? (state.deckBacks[deckId] || state.equipped) === picked : state.equipped === picked && !Object.keys(state.deckBacks).length;
      action.textContent = inUse ? 'In use' : 'Use this back';
      action.disabled = inUse;
      action.addEventListener('click', function () { shop.equipBack(picked, deckId || undefined); });
      use.append(label, select, action);
    } else if (back.price === null) {
      action.append(PD.icon('lock'), el('span', null, 'Locked'));
      action.disabled = true;
      note = back.unlock;
      use.appendChild(action);
    } else {
      action.append(el('span', null, 'Buy'), shop.priceTag(back.price));
      if (back.price > shop.coins()) {
        action.setAttribute('aria-disabled', 'true');
        note = shop.shortMessage(back.price);
      }
      action.addEventListener('click', function () { shop.buyBack(picked); });
      use.appendChild(action);
    }
    $('back-stage').replaceChildren(shop.fan(picked), el('h2', null, back.name), use, el('p', note ? 'shop-reason' : 'pd-muted', note || 'Your opponent sees it on your hand, deck and Prize cards.'));
  }

  /* ---------- The tray ---------- */
  var excluded = {}, seen = null;

  function paintTray() {
    var stash = shop.state().stash;
    var ids = Object.keys(stash).filter(function (id) { return stash[id] > 0; });
    var total = 0;
    $('tray').replaceChildren.apply($('tray'), ids.map(function (id) {
      var item = el('li'), b = button(), pack = shop.pack(id);
      if (seen && (seen[id] || 0) < stash[id]) item.className = 'is-new';
      var on = !excluded[id];
      if (on) total += stash[id];
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', stash[id] + ' ' + pack.name + ', included in the mega opening');
      b.title = pack.name;
      var art = shop.packArt(id);
      art.setAttribute('aria-hidden', 'true');
      b.append(art, el('span', 'pd-badge', '\u00d7' + stash[id]));
      b.addEventListener('click', function () {
        excluded[id] = !excluded[id];
        paintTray();
        var again = $('tray').querySelector('[title="' + pack.name + '"]');
        if (again) again.focus();
      });
      item.appendChild(b);
      return item;
    }));
    seen = Object.assign({}, stash);
    $('dock-label').textContent = !ids.length ? 'Packs you keep wait here.' : total ? shop.plural(total * shop.packSize, 'card') + ' selected' : 'Tap a pack to include it.';
    var mega = $('mega');
    mega.textContent = total > 1 ? 'Mega open ' + total : 'Open ' + (total || '');
    mega.disabled = total === 0;
  }
  $('mega').addEventListener('click', function () {
    var stash = shop.state().stash, selection = {};
    Object.keys(stash).forEach(function (id) { if (!excluded[id]) selection[id] = stash[id]; });
    shop.openStash(selection);
  });

  function paint() { paintPick(); paintStage(); paintCards(); paintBacks(); paintTray(); }
  document.addEventListener('shop:change', paint);
  paint();
})(window.PD);
