/* Store page: one tab per job. Packs sit on a counter with a carousel. */
(function (PD) {
  'use strict';
  var shop = PD.shop, el = shop.el, button = shop.button;
  var $ = function (id) { return document.getElementById(id); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  // Without hover nothing holds the rotation, and the buy button would change under the finger.
  var touch = window.matchMedia('(hover: none), (pointer: coarse)');

  PD.mountShell({ active: 'store' });

  // Repainting replaces the button that was just used; give focus back to its successor.
  function refocus(host, selector) {
    var node = $(host).querySelector(selector);
    if (node) node.focus({ preventScroll: true });
  }

  function paintBalance() { $('balance').replaceChildren(el('span', 'pd-muted', 'Balance'), shop.priceTag(shop.coins())); }
  $('reset').addEventListener('click', shop.reset);

  /* ---------- Packs: pick list, carousel and contents ---------- */
  var GROUPS = { tier: shop.tiers, type: shop.packTypes.map(function (t) { return 'type-' + t; }) };
  var ROTATE_MS = 4500;
  var current = shop.tiers[0], qty = 1;
  var shownGroup = null, held = false, timer = null;
  // The tiers rotate on their own until the player pauses them or picks something.
  var paused = PD.store.get('storeRotationPaused', false);

  function group() { return shop.pack(current).type ? 'type' : 'tier'; }
  function neighbor(step) {
    var ids = GROUPS[group()];
    return ids[(ids.indexOf(current) + step + ids.length) % ids.length];
  }

  function show(packId, instant) {
    current = packId;
    paintPick();
    paintStage(instant);
    paintOdds();
  }
  function choose(packId, instant) {
    stop();
    show(packId, instant);
  }

  function paintPick() {
    [$('tiers'), $('types')].forEach(function (host) {
      host.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === current)); });
    });
  }

  function paintTrack(instant) {
    var track = $('track'), name = group(), ids = GROUPS[name];
    if (shownGroup !== name) {
      shownGroup = name;
      track.replaceChildren.apply(track, ids.map(function (id) {
        var slot = button('st-slot');
        slot.tabIndex = -1; // the arrows and the pick list are the keyboard way
        slot.appendChild(shop.packArt(id));
        slot.addEventListener('click', function () { if (id !== current) choose(id, false); });
        return slot;
      }));
    }
    track.classList.toggle('is-instant', Boolean(instant));
    var at = ids.indexOf(current), half = Math.floor(ids.length / 2);
    ids.forEach(function (id, i) {
      var slot = track.children[i];
      var pos = (i - at + ids.length + half) % ids.length - half;
      slot.style.setProperty('--pos', pos);
      slot.dataset.place = pos === 0 ? 'front' : Math.abs(pos) === 1 ? 'side' : 'away';
      slot.firstChild.style.transform = '';
    });
  }

  function paintStage(instant) {
    var pack = shop.pack(current), cost = pack.price * qty, poor = cost > shop.coins();
    paintTrack(instant);
    $('pack-name').textContent = pack.name;
    $('pack-pitch').textContent = pack.pitch;
    $('keep').replaceChildren(el('span', null, 'Buy and keep'), shop.priceTag(cost));
    $('keep').setAttribute('aria-disabled', String(poor));
    $('open').setAttribute('aria-disabled', String(poor));
    $('reason').textContent = poor ? shop.shortMessage(cost) : '';
    paintPause();
  }

  function paintOdds() {
    $('odds').replaceChildren(el('h2', null, shop.packSize + ' cards inside'), shop.contents(current));
  }

  function paintPause() {
    var toggle = $('pause');
    toggle.hidden = group() !== 'tier' || reduced.matches || touch.matches;
    toggle.replaceChildren(PD.icon(paused ? 'play' : 'pause'));
    toggle.setAttribute('aria-label', paused ? 'Rotate packs' : 'Pause rotation');
  }

  function canRotate() {
    return !paused && !held && !reduced.matches && !touch.matches && !document.hidden && group() === 'tier' &&
      !$('p-packs').hidden && !document.querySelector('dialog[open]');
  }
  // Restarting the clock gives a full turn after the pointer leaves.
  function arm() {
    clearInterval(timer);
    timer = setInterval(function () { if (canRotate()) show(neighbor(1), false); }, ROTATE_MS);
  }
  function stop() {
    paused = true;
    paintPause();
  }

  $('pause').addEventListener('click', function () {
    paused = !paused;
    PD.store.set('storeRotationPaused', paused);
    paintPause();
    arm();
  });
  // Reading the pack or its odds holds the rotation.
  [$('zone'), $('odds')].forEach(function (area) {
    area.addEventListener('pointerenter', function (event) { if (event.pointerType === 'mouse') held = true; });
    area.addEventListener('pointerleave', function () { held = false; arm(); });
    area.addEventListener('focusin', function () { held = true; });
    area.addEventListener('focusout', function () { held = false; arm(); });
  });
  // A touch screen with a mouse too: the first tap on the counter ends the rotation.
  $('zone').addEventListener('pointerdown', function (event) { if (event.pointerType === 'touch') stop(); });
  reduced.addEventListener('change', paintPause);
  touch.addEventListener('change', paintPause);

  function chevron(path) {
    var icon = PD.icon('close');
    icon.innerHTML = '<path d="' + path + '"/>';
    return icon;
  }
  $('prev').appendChild(chevron('m15 18-6-6 6-6'));
  $('next').appendChild(chevron('m9 18 6-6-6-6'));
  // event.detail is 0 for keyboard activation, which should not wait for an animation.
  $('prev').addEventListener('click', function (event) { choose(neighbor(-1), event.detail === 0); });
  $('next').addEventListener('click', function (event) { choose(neighbor(1), event.detail === 0); });

  shop.tiers.forEach(function (id) {
    var item = el('li'), b = button();
    b.dataset.id = id;
    var name = el('span');
    name.append(shop.pack(id).short, el('small', null, shop.percent(shop.odds(id).atLeast['Rare Holo EX']) + ' EX chance'));
    b.append(name, shop.priceTag(shop.pack(id).price));
    b.addEventListener('click', function (event) { choose(id, event.detail === 0); });
    item.appendChild(b);
    $('tiers').appendChild(item);
  });
  shop.packTypes.forEach(function (type) {
    var b = button();
    b.dataset.id = 'type-' + type;
    b.dataset.type = type;
    b.setAttribute('aria-label', shop.pack('type-' + type).name);
    b.append(PD.typeIcon(type, 32), el('span', null, shop.capital(type)));
    b.addEventListener('click', function (event) { choose('type-' + type, event.detail === 0); });
    $('types').appendChild(b);
  });

  $('type-price').append(shop.priceTag(shop.pack('type-' + shop.packTypes[0]).price), ' each');

  $('qty').appendChild(shop.segmented('Quantity', [[1, '\u00d71'], [5, '\u00d75'], [10, '\u00d710']], qty, function (value) {
    qty = value;
    stop();
    paintStage(true);
  }));
  [$('keep'), $('open')].forEach(function (b) {
    b.addEventListener('click', function () {
      stop();
      if (b.getAttribute('aria-disabled') !== 'true') shop.buyPacks(current, qty, b === $('open'));
    });
  });

  // The front pack leans toward the pointer.
  function flatten() {
    var art = $('track').querySelector('[data-place="front"] .shop-pack');
    $('track').classList.remove('is-tilting');
    if (art) art.style.transform = '';
  }
  $('track').addEventListener('pointermove', function (event) {
    if (!finePointer.matches || reduced.matches) return;
    var front = event.target.closest('[data-place="front"]');
    if (!front) { flatten(); return; }
    var r = front.getBoundingClientRect();
    var x = (event.clientX - r.left) / r.width - 0.5, y = (event.clientY - r.top) / r.height - 0.5;
    $('track').classList.add('is-tilting');
    front.firstChild.style.transform = 'rotateX(' + (-y * 14).toFixed(2) + 'deg) rotateY(' + (x * 18).toFixed(2) + 'deg)';
  });
  $('track').addEventListener('pointerleave', flatten);

  /* ---------- Single cards: one featured, the rest in a priced grid ---------- */
  var filter = { type: null, kind: 'all', name: '', page: 0 }, selected = null;
  var PER_PAGE = 12;
  PD.data.types.filter(function (t) { return t !== 'dragon'; }).forEach(function (type) {
    var b = button();
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', shop.capital(type));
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
    var price = shop.singlePrice(card), poor = price > shop.coins();
    var buy = button('pd-btn pd-btn--primary');
    buy.append(el('span', null, 'Buy'), shop.priceTag(price));
    buy.setAttribute('aria-disabled', String(poor));
    buy.addEventListener('click', function () {
      if (poor) return;
      shop.buyCard(card, function () { refocus('feature', '.pd-btn'); });
    });
    var see = button('shop-link', 'Attacks and details');
    see.addEventListener('click', function () { shop.cardDialog(card); });
    see.style.justifySelf = 'center';
    $('feature').replaceChildren(PD.renderCard(card, { size: 'lg', interactive: false }), el('p', 'pd-muted', 'You own ' + shop.owned(card.id)), buy,
      el('p', 'shop-reason', poor ? shop.shortMessage(price) : ''), see);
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
      var node = PD.renderCard(card, { size: 'md' });
      node.addEventListener('click', function () { feature(card); });
      item.append(node, shop.priceTag(shop.singlePrice(card)));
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
        refocus('backs', '[aria-pressed="true"]');
      });
      var status = shop.backStatus(back.id), note = el('span');
      if (status === 'buy') note.appendChild(shop.priceTag(back.price));
      else note.textContent = { equipped: 'In use', owned: 'Owned', locked: 'Locked' }[status];
      item.append(b, el('strong', null, back.name), note);
      return item;
    }));

    var back = shop.back(picked), mine = state.backs.indexOf(picked) !== -1;
    var use = el('div', 'st-use'), note = '';
    var action = button('pd-btn pd-btn--primary');
    if (mine) {
      var label = el('label', 'pd-sr-only', 'Use it on');
      label.htmlFor = 'deck';
      var choice = el('select', 'pd-select');
      choice.id = 'deck';
      [{ id: '', name: 'All my decks' }].concat(PD.getDecks()).forEach(function (deck) {
        var option = el('option', null, deck.name);
        option.value = deck.id;
        option.selected = deck.id === deckId;
        choice.appendChild(option);
      });
      choice.addEventListener('change', function () {
        deckId = choice.value;
        paintBacks();
        $('deck').focus();
      });
      var inUse = deckId ? (state.deckBacks[deckId] || state.equipped) === picked : state.equipped === picked && !Object.keys(state.deckBacks).length;
      action.textContent = inUse ? 'In use' : 'Use this back';
      action.disabled = inUse;
      action.addEventListener('click', function () { shop.equipBack(picked, deckId || undefined); });
      use.append(label, choice, action);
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
      action.addEventListener('click', function () { shop.buyBack(picked, function () { refocus('back-stage', '.pd-btn'); }); });
      use.appendChild(action);
    }
    $('back-stage').replaceChildren(shop.fan(picked), el('h2', null, back.name), use, el('p', note ? 'shop-reason' : 'pd-muted', note || 'Your opponent sees it on your hand, deck and Prize cards.'));
  }

  /* ---------- Stored packs: the opening table ---------- */
  // What will be opened lies on a table; a dock picks the kind and one slider sets how many.
  var ALL = GROUPS.tier.concat(GROUPS.type);
  var MAX_SPRITES = 48, RATIO = 1.56; // packs drawn at most; pack height over width
  var leftOut = {}, lastCount = null, focused = null; // leftOut: packs per kind kept off the table
  var panel = $('p-mine'), pile = $('pile'), sprites = {}, dock = {};

  function stored(id) { return shop.state().stash[id] || 0; }
  function chosen(id) { return Math.max(0, stored(id) - (leftOut[id] || 0)); }
  function onTable() { return ALL.reduce(function (sum, id) { return sum + chosen(id); }, 0); }

  function setChosen(id, value) {
    var have = stored(id);
    value = Math.max(0, Math.min(have, value));
    if (value === have) delete leftOut[id]; // packs bought later join on their own
    else leftOut[id] = value ? have - value : Infinity;
    paintMine();
  }

  ALL.forEach(function (id) {
    var item = button('st-dock__item'), art = shop.packArt(id), count = el('strong');
    item.dataset.id = id;
    art.setAttribute('aria-hidden', 'true');
    item.append(art, el('span', 'st-dock__name', shop.pack(id).short), count);
    item.addEventListener('click', function () { focused = id; paintMine(); });
    $('dock').appendChild(item);
    dock[id] = { item: item, count: count };
  });

  function paintDock() {
    ALL.forEach(function (id) {
      var have = stored(id), on = chosen(id), d = dock[id];
      d.item.classList.toggle('is-none', !have);
      d.item.classList.toggle('is-out', have > 0 && !on);
      d.item.setAttribute('aria-pressed', String(id === focused));
      d.item.setAttribute('aria-label', shop.pack(id).name + ': ' + (have ? on + ' of ' + have + ' on the table' : 'none stored'));
      d.count.textContent = have ? on + '/' + have : '0';
    });
  }

  function paintAmount() {
    var pack = shop.pack(focused), have = stored(focused), on = chosen(focused);
    $('pick-name').textContent = pack.name;
    $('pick-amount').hidden = !have;
    $('pick-empty').hidden = !!have;
    if (have) {
      var range = $('pick-range');
      range.max = have;
      range.value = on;
      range.style.setProperty('--fill', (on / have * 100) + '%');
      range.setAttribute('aria-label', pack.name + ' on the table');
      range.setAttribute('aria-valuetext', on + ' of ' + have);
      $('pick-out').textContent = on + ' of ' + have;
      $('pick-less').setAttribute('aria-disabled', String(!on));
      $('pick-more').setAttribute('aria-disabled', String(on === have));
    } else {
      $('pick-buy').replaceChildren(el('span', null, 'Buy'), shop.priceTag(pack.price));
    }
    $('pick-odds').setAttribute('aria-label', 'Odds of the ' + pack.name);
  }

  /* One drawn pack per chosen pack, up to a limit, in overlapping rows that fit the table. */
  function paintPile() {
    var total = onTable(), wanted = [], keep = {};
    ALL.forEach(function (id) {
      var n = chosen(id);
      if (!n) return;
      var shown = total > MAX_SPRITES ? Math.max(1, Math.round(n / total * MAX_SPRITES)) : n;
      for (var i = 0; i < shown; i++) wanted.push({ key: id + ':' + i, id: id });
    });
    wanted.forEach(function (item) { keep[item.key] = true; });
    Object.keys(sprites).forEach(function (key) {
      if (!keep[key]) { sprites[key].remove(); delete sprites[key]; }
    });
    var more = total - wanted.length;
    $('pile-more').textContent = more > 0 ? '+' + shop.fmt(more) + ' more' : '';
    $('pile-empty').textContent = total ? '' : shop.stashCount() ? 'The table is empty. Pick a kind below and add it.' :
      'No packs stored yet. Buy packs and keep them to open them together.';

    var W = pile.clientWidth, H = pile.clientHeight, n = wanted.length;
    if (!n || !W || !H) return; // hidden tab: the resize observer paints it once shown
    var w = Math.min(190, H * 0.9 / RATIO), rows = 1;
    for (; w > 32; w -= 2) {
      rows = Math.ceil(n / (Math.floor((W - w) / (w * 0.55)) + 1));
      if (w * RATIO * (1 + (rows - 1) * 0.5) <= H) break;
    }
    var perRow = Math.ceil(n / rows), h = w * RATIO, top = (H - h * (1 + (rows - 1) * 0.5)) / 2;
    wanted.forEach(function (item, i) {
      var row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow);
      var step = inRow > 1 ? Math.min(w * 1.08, (W - w) / (inRow - 1)) : 0;
      var x = (W - w - step * (inRow - 1)) / 2 + (i % perRow) * step;
      var node = sprites[item.key], isNew = !node;
      if (isNew) {
        node = sprites[item.key] = el('span', 'st-pile__item');
        node.appendChild(shop.packArt(item.id));
      }
      node.style.setProperty('--pack-w', w + 'px');
      node.style.zIndex = i;
      node.style.transform = 'translate(' + x + 'px, ' + (top + row * h * 0.5) + 'px) rotate(' + ((i * 37) % 9 - 4) + 'deg)';
      if (isNew) pile.appendChild(node); // placed before it is rendered, so it does not fly in from a corner
    });
  }

  /* What the packs on the table are likely to give, and the one button that opens them. */
  function paintMega() {
    var total = onTable(), expected = {}, none = {};
    shop.rarities.forEach(function (r) { expected[r] = 0; none[r] = 1; });
    ALL.forEach(function (id) {
      var n = chosen(id);
      if (!n) return;
      var odds = shop.odds(id);
      shop.rarities.forEach(function (r) {
        expected[r] += odds.expected[r] * n;
        none[r] *= Math.pow(1 - odds.atLeast[r], n);
      });
    });

    function figure(n) {
      if (n > 0 && n < 0.05) return '<0.1';
      return shop.fmt(n >= 10 ? Math.round(n) : +n.toFixed(1));
    }
    $('mega-count').textContent = shop.plural(total, 'pack');
    $('mega-note').textContent = total ? shop.plural(total * shop.packSize, 'card') + ' in one go.' : 'Nothing to open yet.';
    $('mega-list').replaceChildren.apply($('mega-list'), ['Rare Holo EX', 'Rare Holo', 'Rare'].map(function (r) {
      var chance = 1 - none[r];
      return shop.rarityRow(r, shop.rarityLabel[r], figure(expected[r]), chance, shop.percent(chance) + ' chance of at least one');
    }));
    $('mega-rest').textContent = 'Plus ' + figure(expected.Common) + ' Common and ' + figure(expected.Uncommon) + ' Uncommon.';
    $('mega-open').textContent = total > 1 ? 'Mega open ' + shop.fmt(total) + ' packs' : total ? 'Open 1 pack' : 'Open packs';
    $('mega-open').setAttribute('aria-disabled', String(!total));
    $('pick-all').setAttribute('aria-disabled', String(total === shop.stashCount()));
    $('pick-none').setAttribute('aria-disabled', String(!total));
  }

  function paintMine() {
    var count = shop.stashCount(), badge = $('mine-count');
    badge.textContent = count;
    badge.classList.remove('is-new');
    if (lastCount !== null && count > lastCount) {
      void badge.offsetWidth; // restart the animation
      badge.classList.add('is-new');
    }
    lastCount = count;
    if (!focused) focused = ALL.filter(function (id) { return stored(id); })[0] || ALL[0];
    paintDock();
    paintAmount();
    paintPile();
    paintMega();
  }

  $('pick-range').addEventListener('input', function () { setChosen(focused, Number(this.value)); });
  $('pick-less').addEventListener('click', function () { setChosen(focused, chosen(focused) - 1); });
  $('pick-more').addEventListener('click', function () { setChosen(focused, chosen(focused) + 1); });
  $('pick-buy').addEventListener('click', function () {
    choose(focused, true);
    $('t-packs').click();
  });
  $('pick-odds').addEventListener('click', function () { shop.oddsDialog(focused); });
  $('pick-all').addEventListener('click', function () {
    leftOut = {};
    paintMine();
  });
  $('pick-none').addEventListener('click', function () {
    ALL.forEach(function (id) { if (stored(id)) leftOut[id] = Infinity; });
    paintMine();
  });
  // The button stays in the page, so focus can return to it after the opening.
  $('mega-open').addEventListener('click', function () {
    var picks = {};
    ALL.forEach(function (id) { if (chosen(id)) picks[id] = chosen(id); });
    if (!Object.keys(picks).length) return;
    leftOut = {};
    focused = null;
    shop.openStash(picks);
  });
  // Keyboard changes are instant; pointer changes move the packs.
  panel.addEventListener('keydown', function () { panel.classList.add('is-instant'); }, true);
  panel.addEventListener('pointerdown', function () { panel.classList.remove('is-instant'); }, true);
  new ResizeObserver(paintPile).observe(pile);
  function paint() { paintBalance(); paintPick(); paintStage(true); paintOdds(); paintCards(); paintBacks(); paintMine(); }
  document.addEventListener('shop:change', paint);
  paint();
  arm();
})(window.PD);
