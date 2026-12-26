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

  /* What a purchase costs and what it leaves, on the card and card back counters. */
  function receipt(label, cost) {
    var box = el('dl', 'st-receipt');
    var total = el('div', 'st-receipt__total');
    var amount = el('dd');
    amount.appendChild(shop.priceTag(cost));
    total.append(el('dt', null, label), amount);
    box.appendChild(total);
    if (cost <= shop.coins()) {
      var left = el('div');
      left.append(el('dt', null, 'Balance after'), el('dd', null, shop.fmt(shop.coins() - cost)));
      box.appendChild(left);
    } else {
      box.appendChild(el('p', 'shop-reason', shop.shortMessage(cost)));
    }
    return box;
  }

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

  /* ---------- Single cards: a priced grid, the chosen one on the counter ---------- */
  var filter = { type: null, kind: 'all', name: '', missing: false, page: 0 }, selected = null;
  var PER_PAGE = 10;

  PD.data.types.filter(function (t) { return t !== 'dragon'; }).forEach(function (type) {
    var b = button();
    b.title = shop.capital(type);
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
  $('f-missing').addEventListener('change', function (event) {
    filter.missing = event.target.checked;
    filter.page = 0;
    paintCards();
  });

  // Always says how many copies there are, so "none" is as visible as "three".
  function have(card) {
    var n = shop.owned(card.id);
    return el('span', n ? 'st-have' : 'st-have is-none', 'You have ' + n);
  }

  function feature(card) {
    selected = card;
    var price = shop.singlePrice(card), poor = price > shop.coins();
    var buy = button('pd-btn pd-btn--primary pd-btn--lg', 'Buy card');
    buy.setAttribute('aria-disabled', String(poor));
    buy.addEventListener('click', function () {
      if (poor) return;
      shop.buyCard(card, function () { refocus('feature', '.pd-btn'); });
    });
    var big = PD.renderCard(card, { size: 'lg' });
    big.setAttribute('aria-label', 'Show details of ' + card.name);
    big.title = 'Show details';
    big.addEventListener('click', function () {
      shop.cardDialog(card, function () { refocus('feature', '.pd-card'); });
    });
    var pay = el('div', 'st-pay');
    pay.append(receipt('Price', price), buy);
    $('feature').replaceChildren(big, have(card), pay);
    $('cards').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cardId === card.id)); });
  }
  function paintCards() {
    var found = PD.data.cards.filter(function (card) {
      return shop.singlePrice(card) !== null &&
        (!filter.type || card.types.indexOf(filter.type) !== -1) &&
        (filter.kind === 'all' || card.supertype === filter.kind) &&
        (!filter.name || card.name.toLowerCase().indexOf(filter.name) !== -1) &&
        (!filter.missing || !shop.owned(card.id));
    });
    var pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
    filter.page = Math.min(filter.page, pages - 1);
    var shown = found.slice(filter.page * PER_PAGE, (filter.page + 1) * PER_PAGE);
    $('cards').replaceChildren.apply($('cards'), shown.map(function (card) {
      var item = el('li');
      var price = shop.singlePrice(card), tag = shop.priceTag(price);
      var node = PD.renderCard(card, { size: 'md' });
      node.addEventListener('click', function () { feature(card); });
      if (price > shop.coins()) {
        tag.classList.add('is-short');
        tag.replaceChild(PD.icon('lock'), tag.firstChild);
        tag.setAttribute('aria-label', shop.fmt(price) + ' coins, more than your balance');
      }
      var meta = el('div', 'st-meta');
      meta.append(have(card), tag);
      item.append(node, meta);
      return item;
    }));
    $('cards-none').hidden = found.length > 0;
    PD.renderPager($('pager'), { page: filter.page, pages: pages, onChange: function (page) { filter.page = page; paintCards(); } });
    var keep = shown.indexOf(selected) !== -1 ? selected : shown[0];
    if (keep) feature(keep); else $('feature').replaceChildren();
  }

  /* ---------- Card backs, one per deck if wanted ---------- */
  var picked = shop.state().equipped, deckId = '';

  // The same rich picker as the lobby's. It is built once, so it keeps focus across repaints.
  var choice = el('select', 'pd-select pick');
  choice.id = 'deck';
  var face = button();
  face.appendChild(document.createElement('selectedcontent'));
  choice.appendChild(face);
  choice.addEventListener('change', function () {
    deckId = choice.value;
    paintBacks();
    choice.focus();
  });

  function paintChoice(state) {
    var all = el('span', 'pick__icon');
    all.appendChild(PD.icon('decks'));
    var options = [PD.pickOption('', 'All my decks', all)].concat(PD.getDecks().map(function (deck) {
      var back = shop.back(state.deckBacks[deck.id] || state.equipped);
      return PD.pickOption(deck.id, deck.name, PD.typeIcon(deck.coverType, 32), 'Uses ' + back.name);
    }));
    choice.querySelectorAll('option').forEach(function (o) { o.remove(); });
    options.forEach(function (option) {
      option.selected = option.value === deckId;
      choice.appendChild(option);
    });
  }

  function paintBacks() {
    var state = shop.state();
    $('backs').replaceChildren.apply($('backs'), shop.backs.map(function (back) {
      var item = el('li'), b = button();
      b.setAttribute('aria-pressed', String(back.id === picked));
      var art = shop.backArt(back.id);
      art.setAttribute('aria-hidden', 'true');
      var status = shop.backStatus(back.id), note = el('span', 'st-back__note');
      if (status === 'buy') note.appendChild(shop.priceTag(back.price));
      else note.textContent = { equipped: 'In use', owned: 'Owned', locked: 'Locked' }[status];
      b.append(art, el('strong', null, back.name), note);
      b.addEventListener('click', function () {
        picked = back.id;
        paintBacks();
        refocus('backs', '[aria-pressed="true"]');
      });
      item.appendChild(b);
      return item;
    }));

    var back = shop.back(picked), mine = state.backs.indexOf(picked) !== -1;
    var pay = el('div', 'st-pay'), note = 'Your opponent sees it on your hand, deck and Prize cards.';
    var action = button('pd-btn pd-btn--primary pd-btn--lg');
    var label = null;
    if (mine) {
      label = el('label', 'st-field', 'Use it on');
      label.htmlFor = 'deck';
      var inUse = deckId ? (state.deckBacks[deckId] || state.equipped) === picked : state.equipped === picked && !Object.keys(state.deckBacks).length;
      action.textContent = inUse ? 'In use' : 'Use this back';
      action.disabled = inUse;
      action.addEventListener('click', function () { shop.equipBack(picked, deckId || undefined); });
      pay.append(label, choice, action);
    } else if (back.price === null) {
      action.append(PD.icon('lock'), el('span', null, 'Locked'));
      action.disabled = true;
      note = back.unlock + '.';
      pay.appendChild(action);
    } else {
      action.textContent = 'Buy card back';
      if (back.price > shop.coins()) action.setAttribute('aria-disabled', 'true');
      action.addEventListener('click', function () { shop.buyBack(picked, function () { refocus('back-stage', '.pd-btn'); }); });
      pay.append(receipt('Price', back.price), action);
    }
    $('back-stage').replaceChildren(shop.fan(picked), el('h2', null, back.name), el('p', 'pd-muted', note), pay);
    // Filled once it is in the page, so the picker can copy the chosen option into its button.
    if (mine) paintChoice(state);
  }

  /* ---------- Stored packs: one kind, or a mega opening you set up ---------- */
  var ALL = GROUPS.tier.concat(GROUPS.type);
  var mode = 'one', oneId = null, oneQty = 1, plan = {}, lastCount = null;
  var owned = {}, rows = {};
  var narrow = window.matchMedia('(max-width: 1100px)'), phone = window.matchMedia('(max-width: 700px)');

  function stored(id) { return shop.state().stash[id] || 0; }
  function clamp(value, max) { return Math.max(0, Math.min(max, Math.round(value) || 0)); }
  // What would be opened right now: {packId: amount}.
  function picks() {
    var out = {};
    if (mode === 'one') {
      if (oneId && oneQty) out[oneId] = oneQty;
    } else {
      ALL.forEach(function (id) { if (plan[id]) out[id] = plan[id]; });
    }
    return out;
  }

  /* Minus, a number you can type, plus. */
  function stepper(name, onChange) {
    var less = button('shop-step__btn', '\u2212'), more = button('shop-step__btn', '+');
    var input = el('input', 'st-step__input');
    var value = 0;
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = 4;
    less.addEventListener('click', function () { if (less.getAttribute('aria-disabled') !== 'true') onChange(value - 1); });
    more.addEventListener('click', function () { if (more.getAttribute('aria-disabled') !== 'true') onChange(value + 1); });
    input.addEventListener('change', function () { onChange(Number(input.value)); });
    var node = el('span', 'st-step');
    node.append(less, input, more);
    return {
      node: node,
      paint: function (next, max, label) {
        value = next;
        input.value = next;
        input.setAttribute('aria-label', label || name);
        less.setAttribute('aria-label', 'One less ' + (label || name));
        more.setAttribute('aria-label', 'One more ' + (label || name));
        less.setAttribute('aria-disabled', String(next <= 0));
        more.setAttribute('aria-disabled', String(next >= max));
      }
    };
  }

  function kindName(id) {
    var name = el('span', 'st-kind__name'), note = el('small');
    name.append(shop.pack(id).short, note);
    return { node: name, note: note };
  }

  ALL.forEach(function (id) {
    var pack = shop.pack(id), item = el('li'), pick = button(), count = el('strong', 'st-owned__count');
    var frame = el('span', 'st-owned__art'), art = shop.packArt(id);
    art.setAttribute('aria-hidden', 'true');
    frame.appendChild(art);
    pick.append(frame, el('span', 'st-owned__name', pack.short), count);
    pick.addEventListener('click', function () {
      if (oneId !== id) oneQty = 1;
      oneId = id;
      paintMine();
      // Below the packs on small screens: bring the odds and the button into view.
      if (narrow.matches) $('one-go').scrollIntoView({ block: 'nearest' });
    });
    item.appendChild(pick);
    $(pack.type ? 'own-types' : 'own-tiers').appendChild(item);
    owned[id] = { item: item, pick: pick, count: count };
    var row = el('li', 'st-kind'), rowArt = shop.packArt(id), name = kindName(id);
    rowArt.setAttribute('aria-hidden', 'true');
    var step = stepper(pack.name, function (value) {
      plan[id] = clamp(value, stored(id));
      paintMine();
    });
    row.append(rowArt, name.node, step.node);
    $('kinds').appendChild(row);
    rows[id] = { item: row, note: name.note, step: step };
  });

  var amount = stepper('packs', function (value) {
    oneQty = Math.max(1, clamp(value, stored(oneId)));
    paintMine();
  });
  var allButton = button('pd-btn pd-btn--sm', 'All');
  allButton.addEventListener('click', function () {
    oneQty = stored(oneId);
    paintMine();
  });
  $('one-amount').append(amount.node, allButton);

  $('mine-mode').appendChild(shop.segmented('How to open', [['one', 'One kind'], ['mega', 'Mega opening']], mode, function (value) {
    mode = value;
    paintMine();
  }));
  // The switch belongs to My packs, on the heading line.
  function paintSwitch() { $('mine-mode').hidden = $('p-mine').hidden || !shop.stashCount(); }
  document.addEventListener('pd:tabchange', paintSwitch);
  /* Spreads a group's packs over even rows that each fill the width, so no slot is left empty.
     The group takes height in proportion to its rows. */
  function arrange(groupId, ids) {
    var kept = ids.filter(function (id) { return stored(id); });
    var lines = Math.ceil(kept.length / (phone.matches ? 3 : 5)), at = 0;
    $(groupId).hidden = !lines;
    $(groupId).style.setProperty('--rows', lines);
    for (var line = 0; line < lines; line++) {
      var size = Math.ceil((kept.length - at) / (lines - line));
      kept.slice(at, at + size).forEach(function (id) { owned[id].item.style.setProperty('--per', size); });
      at += size;
    }
  }

  function paintChooser() {
    var kept = ALL.filter(function (id) { return stored(id); });
    var empty = !kept.length, one = mode === 'one';
    if (!stored(oneId)) { oneId = kept[0] || null; oneQty = 1; }
    oneQty = Math.min(oneQty, stored(oneId));
    $('p-mine').dataset.mode = mode;
    $('mine-empty').hidden = !empty;
    $('one').hidden = empty || !one;
    $('plan').hidden = $('odds-counter').hidden = empty || one;
    $('kinds').classList.toggle('is-many', kept.length > 5);
    arrange('own-tier-group', shop.tiers);
    arrange('own-type-group', GROUPS.type);
    ALL.forEach(function (id) {
      var have = stored(id), o = owned[id], r = rows[id];
      plan[id] = clamp(plan[id], have);
      o.item.hidden = r.item.hidden = !have;
      o.count.textContent = '\u00d7' + shop.fmt(have);
      o.pick.setAttribute('aria-pressed', String(id === oneId));
      o.pick.setAttribute('aria-label', shop.pack(id).name + ', ' + shop.fmt(have) + ' stored');
      r.note.textContent = shop.fmt(have) + ' stored';
      r.item.classList.toggle('is-in', plan[id] > 0);
      r.step.paint(plan[id], have);
    });

    // There is one open button: it sits on the board, or at the foot of the mega opening's counter.
    var home = $(one ? 'one-go' : 'mega-pay');
    if ($('mega-open').parentNode !== home) home.appendChild($('mega-open'));
    paintSwitch();

    var all = ALL.every(function (id) { return plan[id] === stored(id); });
    $('pick-all').setAttribute('aria-disabled', String(all));
    $('pick-none').setAttribute('aria-disabled', String(ALL.every(function (id) { return !plan[id]; })));
  }

  /* How many packs a selection is, and the chance of at least one card of each rarity. */
  function summarize(chosen) {
    var total = 0, none = {};
    shop.rarities.forEach(function (r) { none[r] = 1; });
    Object.keys(chosen).forEach(function (id) {
      var odds = shop.odds(id);
      total += chosen[id];
      shop.rarities.forEach(function (r) { none[r] *= Math.pow(1 - odds.atLeast[r], chosen[id]); });
    });
    var atLeast = {};
    shop.rarities.forEach(function (r) { atLeast[r] = 1 - none[r]; });
    return { total: total, atLeast: atLeast };
  }
  // Only the rarities that can actually come out, best first. Small: it informs the choice.
  function paintChance(host, sum) {
    if (!sum.total) { $(host).replaceChildren(); return; }
    var list = el('dl', 'st-chance');
    shop.rarities.slice().reverse().forEach(function (r) {
      if (!sum.atLeast[r]) return;
      var row = el('div');
      row.dataset.rarity = shop.rarityLabel[r];
      row.append(el('dt', 'shop-rarity', shop.rarityLabel[r]), el('dd', null, shop.percent(sum.atLeast[r])));
      list.appendChild(row);
    });
    $(host).replaceChildren(el('p', 'shop-inside__label', 'Chance of at least one'), list);
  }

  function paintOne() {
    var have = stored(oneId), pack = shop.pack(oneId), what = shop.plural(oneQty, pack.short + ' pack');
    $('one-title').textContent = what;
    $('one-note').textContent = shop.plural(oneQty * shop.packSize, 'card') + ' \u00b7 ' + shop.fmt(have) + ' stored';
    amount.paint(oneQty, have, pack.name);
    allButton.setAttribute('aria-pressed', String(oneQty === have));
    paintChance('one-chance', summarize(picks()));
    $('mega-open').textContent = 'Open ' + what;
    $('mega-open').setAttribute('aria-disabled', 'false');
  }
  function paintMega() {
    var sum = summarize(picks()), total = sum.total;
    $('mega-count').textContent = shop.plural(total, 'pack');
    $('mega-note').textContent = total ? shop.plural(total * shop.packSize, 'card') + ' in one go.' : 'Nothing chosen yet.';
    paintChance('mega-chance', sum);
    $('mega-open').textContent = total ? 'Mega open ' + shop.plural(total, 'pack') : 'Mega open';
    $('mega-open').setAttribute('aria-disabled', String(!total));
  }
  function paintMine() {
    var count = shop.stashCount(), badge = $('mine-count');
    badge.textContent = count;
    badge.hidden = !count;
    badge.classList.remove('is-new');
    if (lastCount !== null && count > lastCount) {
      void badge.offsetWidth; // restart the animation
      badge.classList.add('is-new');
    }
    lastCount = count;
    paintChooser();
    if (mode === 'mega') paintMega();
    else if (oneId) paintOne();
  }

  $('mine-shop').addEventListener('click', function () { $('t-packs').click(); });
  $('pick-all').addEventListener('click', function () {
    ALL.forEach(function (id) { plan[id] = stored(id); });
    paintMine();
  });
  $('pick-none').addEventListener('click', function () {
    plan = {};
    paintMine();
  });
  // The button stays in the page, so focus can return to it after the opening.
  $('mega-open').addEventListener('click', function () {
    var chosen = picks();
    if (!Object.keys(chosen).length) return;
    plan = {};
    oneQty = 1;
    shop.openStash(chosen);
  });

  function paint() { paintBalance(); paintPick(); paintStage(true); paintOdds(); paintCards(); paintBacks(); paintMine(); }
  document.addEventListener('shop:change', paint);
  phone.addEventListener('change', paintMine);
  paint();
  arm();
})(window.PD);
