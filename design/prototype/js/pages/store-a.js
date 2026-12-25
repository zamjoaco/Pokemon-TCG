/* Store option A: everything in the Store, one tab per job. */
(function (PD) {
  'use strict';
  var shop = PD.shop, el = shop.el, button = shop.button;
  var $ = function (id) { return document.getElementById(id); };

  shop.mountNav('a', 'store');
  shop.headEnd($('head-end'), 'a');

  /* ---------- Packs ---------- */
  shop.tiers.forEach(function (id) {
    var pack = shop.pack(id), odds = shop.odds(id);
    var box = el('article', 'sa-tier');
    var info = el('div', 'sa-tier__info');
    var chance = el('p');
    chance.append('At least one EX: ', el('strong', null, shop.percent(odds.atLeast['Rare Holo EX'])));
    var buy = button('pd-btn');
    buy.append(el('span', null, 'Buy'), shop.priceTag(pack.price));
    buy.addEventListener('click', function () { shop.packDialog(id); });
    var see = button('shop-link', 'Contents and odds');
    see.addEventListener('click', function () { shop.oddsDialog(id); });
    info.append(el('h2', null, pack.short), el('p', null, pack.pitch), chance, buy, see);
    box.append(shop.packArt(id), info);
    $('tiers').appendChild(box);
  });

  $('type-price').append(shop.priceTag(shop.pack('type-fire').price), ' each, 11 cards of one type');
  shop.packTypes.forEach(function (type) {
    var id = 'type-' + type, item = el('li'), open = button();
    open.setAttribute('aria-label', 'Buy ' + shop.pack(id).name);
    open.appendChild(shop.packArt(id));
    open.addEventListener('click', function () { shop.packDialog(id); });
    item.appendChild(open);
    $('types').appendChild(item);
  });

  /* ---------- Single cards ---------- */
  var filter = { type: null, kind: 'all', name: '', page: 0 };
  var PER_PAGE = 14;

  PD.data.types.filter(function (t) { return t !== 'dragon'; }).forEach(function (type) {
    var b = button();
    b.setAttribute('aria-pressed', 'false');
    b.appendChild(PD.typeIcon(type, 30));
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

  function paintCards() {
    var found = PD.data.cards.filter(function (card) {
      return shop.singlePrice(card) !== null &&
        (!filter.type || card.types.indexOf(filter.type) !== -1) &&
        (filter.kind === 'all' || card.supertype === filter.kind) &&
        (!filter.name || card.name.toLowerCase().indexOf(filter.name) !== -1);
    });
    var pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
    filter.page = Math.min(filter.page, pages - 1);
    $('cards').replaceChildren.apply($('cards'), found.slice(filter.page * PER_PAGE, (filter.page + 1) * PER_PAGE).map(function (card) {
      var item = el('li');
      var node = PD.renderCard(card, { size: 'md' });
      node.addEventListener('click', function () { shop.cardDialog(card); });
      var line = el('span');
      line.append(shop.priceTag(shop.singlePrice(card)), ' ', el('small', null, 'own ' + shop.owned(card.id)));
      item.append(node, line);
      return item;
    }));
    $('cards-none').hidden = found.length > 0;
    PD.renderPager($('pager'), { page: filter.page, pages: pages, onChange: function (page) { filter.page = page; paintCards(); } });
  }

  /* ---------- Card backs ---------- */
  var picked = shop.state().equipped;
  function stateText(id) {
    var status = shop.backStatus(id);
    if (status === 'equipped') return 'In use';
    if (status === 'owned') return 'Owned';
    if (status === 'locked') return 'Locked';
    return null;
  }
  function paintBacks() {
    $('backs').replaceChildren.apply($('backs'), shop.backs.map(function (back) {
      var item = el('li'), b = button();
      b.setAttribute('aria-pressed', String(back.id === picked));
      var art = shop.backArt(back.id);
      art.setAttribute('aria-hidden', 'true');
      var small = el('small');
      var text = stateText(back.id);
      if (text) small.textContent = text; else small.appendChild(shop.priceTag(back.price));
      b.append(art, el('strong', null, back.name), small);
      b.addEventListener('click', function () {
        picked = back.id;
        paintBacks();
        $('backs').querySelector('[aria-pressed="true"]').focus();
      });
      item.appendChild(b);
      return item;
    }));
    var back = shop.back(picked), status = shop.backStatus(picked);
    var action = button('pd-btn pd-btn--primary');
    if (status === 'equipped') { action.textContent = 'In use'; action.disabled = true; }
    else if (status === 'owned') { action.textContent = 'Use this back'; action.addEventListener('click', function () { shop.equipBack(picked); }); }
    else if (status === 'locked') { action.append(PD.icon('lock'), el('span', null, 'Locked')); action.disabled = true; }
    else {
      action.append(el('span', null, 'Buy'), shop.priceTag(back.price));
      if (back.price > shop.coins()) action.setAttribute('aria-disabled', 'true');
      action.addEventListener('click', function () { shop.buyBack(picked); });
    }
    var note = status === 'locked' ? back.unlock : status === 'buy' && back.price > shop.coins() ? shop.shortMessage(back.price) : 'Your opponent sees it on your hand, deck and Prize cards.';
    $('preview').replaceChildren(shop.fan(picked), el('h2', null, back.name), el('p', 'pd-muted', note), action);
  }

  /* ---------- Stored packs ---------- */
  var chosen = {};
  function paintMine() {
    var stash = shop.state().stash;
    var ids = Object.keys(stash).filter(function (id) { return stash[id] > 0; });
    $('mine-count').textContent = shop.stashCount();
    if (!ids.length) {
      var empty = el('div', 'pd-empty');
      var go = button('pd-btn', 'Browse packs');
      go.addEventListener('click', function () { $('t-packs').click(); });
      empty.append(el('h2', null, 'No stored packs'), el('p', 'pd-muted', 'Choose "Buy and store" to keep packs for a mega opening.'), go);
      $('stash').replaceChildren(empty);
      $('mega').replaceChildren();
      return;
    }
    var list = el('ul', 'sa-stash');
    ids.forEach(function (id) {
      var pack = shop.pack(id);
      chosen[id] = Math.min(chosen[id] === undefined ? stash[id] : chosen[id], stash[id]);
      var row = el('li'), text = el('div');
      text.append(el('strong', null, pack.name), el('small', null, stash[id] + ' stored'));
      var odds = button('shop-link', 'Odds');
      odds.addEventListener('click', function () { shop.oddsDialog(id); });
      row.append(shop.packArt(id), text, odds, shop.stepper(pack.name + ' to open', chosen[id], stash[id], function (value) { chosen[id] = value; paintMega(ids); }));
      list.appendChild(row);
    });
    $('stash').replaceChildren(list);
    paintMega(ids);
  }
  function paintMega(ids) {
    var total = ids.reduce(function (sum, id) { return sum + (chosen[id] || 0); }, 0);
    var out = el('output', null, shop.plural(total, 'pack'));
    out.setAttribute('aria-live', 'polite');
    var open = button('pd-btn pd-btn--primary pd-btn--lg', total > 1 ? 'Mega open' : 'Open');
    open.disabled = total === 0;
    open.addEventListener('click', function () {
      var selection = chosen;
      chosen = {};
      shop.openStash(selection);
    });
    $('mega').replaceChildren(out, el('p', 'pd-muted', total ? shop.plural(total * shop.packSize, 'card') + ' in one go.' : 'Raise a quantity to pick what to open.'), open);
  }

  function paint() { paintCards(); paintBacks(); paintMine(); }
  document.addEventListener('shop:change', paint);
  paint();
})(window.PD);
