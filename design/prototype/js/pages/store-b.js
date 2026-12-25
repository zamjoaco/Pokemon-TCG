/* Store option B: the Store only sells; a new Bag section keeps packs and card backs. */
(function (PD) {
  'use strict';
  var shop = PD.shop, el = shop.el, button = shop.button;
  var $ = function (id) { return document.getElementById(id); };
  var isBag = !!$('piles');

  shop.mountNav('b', isBag ? 'bag' : 'store');
  shop.headEnd($('head-end'), 'b');
  if (isBag) bag(); else store();

  function store() {
    /* ---------- Packs: one row each, odds unfold in place ---------- */
    var typeChoice = 'fire';
    function row(packId, typed) {
      var pack = shop.pack(packId), odds = shop.odds(packId);
      var item = el('li', 'sb-row'), top = el('div', 'sb-row__top');
      var text = el('div');
      text.append(el('h2', null, typed ? 'Type pack: ' + pack.short : pack.name), el('p', null, pack.pitch));
      if (typed) {
        var types = el('div', 'shop-types');
        types.setAttribute('role', 'group');
        types.setAttribute('aria-label', 'Element of the pack');
        shop.packTypes.forEach(function (type) {
          var b = button();
          b.setAttribute('aria-pressed', String(type === typeChoice));
          b.appendChild(PD.typeIcon(type, 26));
          b.addEventListener('click', function () {
            typeChoice = type;
            var next = row('type-' + type, true);
            next.querySelector('details').open = item.querySelector('details').open;
            item.replaceWith(next);
            next.querySelector('.shop-types [aria-pressed="true"]').focus();
          });
          types.appendChild(b);
        });
        text.appendChild(types);
      }
      var chance = el('dl');
      var best = odds.atLeast['Rare Holo EX'] !== undefined ? 'Rare Holo EX' : odds.atLeast['Rare Holo'] !== undefined ? 'Rare Holo' : 'Rare';
      if (odds.atLeast[best] !== undefined) chance.append(el('dt', null, 'At least one ' + shop.rarityLabel[best]), el('dd', null, shop.percent(odds.atLeast[best])));
      var buy = button('pd-btn');
      buy.append(el('span', null, 'Buy'), shop.priceTag(pack.price));
      buy.addEventListener('click', function () { shop.packDialog(packId); });
      top.append(shop.packArt(packId), text, chance, buy);

      var more = el('details', 'pd-disclosure');
      more.name = 'pack-odds';
      var summary = el('summary', null, 'Contents and odds');
      var detail = el('div', 'sb-detail');
      var side = el('div');
      var all = button('shop-link', 'Every card and its chance');
      all.addEventListener('click', function () { shop.oddsDialog(packId); });
      side.append(shop.chances(packId), all);
      detail.append(shop.slotList(packId), side);
      more.append(summary, detail);
      item.append(top, more);
      return item;
    }
    shop.tiers.forEach(function (id) { $('v-packs').appendChild(row(id)); });
    $('v-packs').appendChild(row('type-' + typeChoice, true));

    /* ---------- Single cards: a price list with one large preview ---------- */
    var filter = { type: '', kind: '', name: '', page: 0 }, selected = null;
    var PER_PAGE = 9;
    PD.data.types.filter(function (t) { return t !== 'dragon'; }).forEach(function (type) {
      var option = el('option', null, shop.capital(type));
      option.value = type;
      $('f-type').appendChild(option);
    });
    ['type', 'kind', 'name'].forEach(function (key) {
      $('f-' + key).addEventListener('input', function (event) {
        filter[key] = event.target.value.trim().toLowerCase();
        filter.page = 0;
        paintCards();
      });
    });

    function preview(card) {
      selected = card;
      var see = button('shop-link', 'Attacks and details');
      see.addEventListener('click', function () { shop.cardDialog(card); });
      $('preview').replaceChildren(PD.renderCard(card, { size: 'lg', interactive: false }), see);
      $('rows').querySelectorAll('tr').forEach(function (tr) {
        tr.toggleAttribute('data-selected', tr.dataset.id === card.id);
      });
    }

    function paintCards() {
      var found = PD.data.cards.filter(function (card) {
        return shop.singlePrice(card) !== null &&
          (!filter.type || card.types.indexOf(filter.type) !== -1) &&
          (!filter.kind || card.supertype.toLowerCase() === filter.kind) &&
          (!filter.name || card.name.toLowerCase().indexOf(filter.name) !== -1);
      });
      var pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
      filter.page = Math.min(filter.page, pages - 1);
      var shown = found.slice(filter.page * PER_PAGE, (filter.page + 1) * PER_PAGE);
      $('rows').replaceChildren.apply($('rows'), shown.map(function (card) {
        var tr = el('tr');
        tr.dataset.id = card.id;
        var name = button('sb-name');
        name.append(PD.typeIcon(card.types[0] || 'trainer', 24), el('span', null, card.name));
        name.addEventListener('click', function () { preview(card); });
        name.addEventListener('focus', function () { preview(card); });
        var rarity = el('span', 'shop-rarity', shop.rarityLabel[card.rarity]);
        rarity.dataset.rarity = shop.rarityLabel[card.rarity];
        var buy = button('pd-btn pd-btn--sm');
        var price = shop.singlePrice(card);
        buy.append(el('span', null, 'Buy'), shop.priceTag(price));
        buy.setAttribute('aria-label', 'Buy ' + card.name + ' for ' + price + ' coins');
        if (price > shop.coins()) {
          buy.setAttribute('aria-disabled', 'true');
          buy.title = shop.shortMessage(price);
        }
        buy.addEventListener('click', function () {
          preview(card);
          shop.buyCard(card);
        });
        [name, rarity, el('span', null, String(shop.owned(card.id))), buy].forEach(function (content) {
          var td = el('td');
          td.appendChild(content);
          tr.appendChild(td);
        });
        tr.addEventListener('pointerenter', function () { preview(card); });
        return tr;
      }));
      $('cards-none').hidden = found.length > 0;
      PD.renderPager($('pager'), { page: filter.page, pages: pages, onChange: function (page) { filter.page = page; paintCards(); } });
      var keep = shown.indexOf(selected) !== -1 ? selected : shown[0];
      if (keep) preview(keep); else $('preview').replaceChildren();
    }

    /* ---------- Card backs for sale ---------- */
    function paintBacks() {
      $('v-backs').replaceChildren.apply($('v-backs'), shop.backs.filter(function (b) { return b.id !== 'arena'; }).map(function (back) {
        var item = el('li'), status = shop.backStatus(back.id);
        var action = button('pd-btn pd-btn--sm');
        if (status === 'buy') {
          action.append(el('span', null, 'Buy'), shop.priceTag(back.price));
          if (back.price > shop.coins()) {
            action.setAttribute('aria-disabled', 'true');
            action.title = shop.shortMessage(back.price);
          }
          action.addEventListener('click', function () { shop.buyBack(back.id); });
        } else if (status === 'locked') {
          action.append(PD.icon('lock'), el('span', null, 'Locked'));
          action.disabled = true;
        } else {
          action.textContent = 'In your Bag';
          action.addEventListener('click', function () { PD.go('store-b-bag.html'); });
        }
        item.append(shop.backArt(back.id), el('strong', null, back.name), action);
        if (status === 'locked') item.appendChild(el('small', 'pd-muted', back.unlock));
        return item;
      }));
    }

    var views = ['packs', 'cards', 'backs'];
    var first = views.indexOf(location.hash.slice(1)) !== -1 ? location.hash.slice(1) : 'packs';
    function show(view) { views.forEach(function (v) { $('v-' + v).hidden = v !== view; }); }
    $('view').appendChild(shop.segmented('Store section', [['packs', 'Packs'], ['cards', 'Cards'], ['backs', 'Card backs']], first, show));
    show(first);
    function paint() { paintCards(); paintBacks(); }
    document.addEventListener('shop:change', paint);
    paint();
  }

  function bag() {
    var chosen = {};
    function total() { return Object.keys(chosen).reduce(function (sum, id) { return sum + chosen[id]; }, 0); }

    function paintTotal() {
      var n = total();
      var out = el('strong', null, shop.plural(n, 'pack') + ' \u00b7 ' + shop.plural(n * shop.packSize, 'card'));
      out.setAttribute('aria-live', 'polite');
      var open = button('pd-btn pd-btn--primary pd-btn--lg', n > 1 ? 'Mega open' : 'Open');
      open.disabled = n === 0;
      open.addEventListener('click', function () {
        var selection = chosen;
        chosen = {};
        shop.openStash(selection);
      });
      $('total').replaceChildren(out, open);
    }

    function paintPiles() {
      var stash = shop.state().stash;
      var ids = Object.keys(stash).filter(function (id) { return stash[id] > 0; });
      if (!ids.length) {
        var empty = el('div', 'pd-empty');
        var link = el('a', 'pd-btn', 'Go to the Store');
        link.href = 'store-b.html';
        empty.append(el('h3', null, 'No unopened packs'), el('p', 'pd-muted', 'Packs you buy and store land here.'), link);
        $('piles').replaceChildren(empty);
        $('total').replaceChildren();
        return;
      }
      var list = el('ul', 'bag-piles');
      ids.forEach(function (id) {
        var pack = shop.pack(id);
        chosen[id] = Math.min(chosen[id] === undefined ? stash[id] : chosen[id], stash[id]);
        var item = el('li'), stack = button('bag-stack');
        stack.setAttribute('aria-label', 'Contents and odds of ' + pack.name);
        for (var i = Math.min(stash[id], 4) - 1; i >= 0; i--) {
          var art = shop.packArt(id);
          art.style.setProperty('--i', i);
          art.setAttribute('aria-hidden', 'true');
          stack.appendChild(art);
        }
        stack.appendChild(el('span', 'pd-badge', '\u00d7' + stash[id]));
        stack.addEventListener('click', function () { shop.oddsDialog(id); });
        item.append(stack, el('strong', null, pack.short), shop.stepper(pack.name + ' to open', chosen[id], stash[id], function (value) { chosen[id] = value; paintTotal(); }));
        list.appendChild(item);
      });
      $('piles').replaceChildren(list);
      paintTotal();
    }

    function paintBacks() {
      var state = shop.state();
      $('preview').replaceChildren(shop.fan(state.equipped));
      $('backs').replaceChildren.apply($('backs'), shop.backs.filter(function (b) { return state.backs.indexOf(b.id) !== -1; }).map(function (back) {
        var item = el('li'), label = el('label'), radio = el('input');
        radio.type = 'radio';
        radio.name = 'back';
        radio.checked = state.equipped === back.id;
        radio.addEventListener('change', function () {
          shop.equipBack(back.id);
          $('backs').querySelector('input:checked').focus();
        });
        var art = shop.backArt(back.id);
        art.setAttribute('aria-hidden', 'true');
        label.append(radio, art, el('strong', null, back.name), el('span', null, radio.checked ? 'In use' : ''));
        item.appendChild(label);
        return item;
      }));
    }

    function paint() { paintPiles(); paintBacks(); }
    document.addEventListener('shop:change', paint);
    paint();
  }
})(window.PD);
