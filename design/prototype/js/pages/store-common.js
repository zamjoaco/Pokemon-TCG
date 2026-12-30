/*
 * Store mockup logic: pack catalog, odds, original pack and card back art, purchases
 * and pack opening. Synthetic data. In the real app prices, draws and balances belong
 * to the server; here Math.random stands in for it.
 */
(function (PD) {
  'use strict';

  var shop = PD.shop = {};
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PACK_SIZE = 11;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function button(className, text) {
    var node = el('button', className, text);
    node.type = 'button';
    return node;
  }
  function fmt(n) { return n.toLocaleString('en-US'); }
  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function plural(n, word) { return fmt(n) + ' ' + word + (n === 1 ? '' : 's'); }
  shop.el = el;
  shop.button = button;
  shop.fmt = fmt;
  shop.capital = capital;
  shop.plural = plural;

  /* ---------- Catalog ---------- */
  var RARITIES = ['Common', 'Uncommon', 'Rare', 'Rare Holo', 'Rare Holo EX'];
  var LABEL = { 'Common': 'Common', 'Uncommon': 'Uncommon', 'Rare': 'Rare', 'Rare Holo': 'Holo', 'Rare Holo EX': 'EX' };
  var SINGLE_PRICE = { 'Common': 40, 'Uncommon': 100, 'Rare': 250, 'Rare Holo': 600, 'Rare Holo EX': 1500 };
  shop.rarities = RARITIES;
  shop.rarityLabel = LABEL;
  shop.packSize = PACK_SIZE;

  // XY1 has no Dragon cards, so there is no Dragon pack.
  shop.packTypes = ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'darkness', 'metal', 'fairy', 'colorless'];

  function slot(n, common, uncommon, rare, holo, ex) {
    var weights = {};
    [common, uncommon, rare, holo, ex].forEach(function (w, i) { if (w) weights[RARITIES[i]] = w; });
    return { n: n, weights: weights };
  }

  var PACKS = {
    basic: { id: 'basic', name: 'Basic pack', short: 'Basic', price: 100, tier: 1, pitch: 'Mostly commons. One rare slot.',
      slots: [slot(7, 1), slot(3, 0, 1), slot(1, 0, 0, 0.80, 0.17, 0.03)] },
    intermediate: { id: 'intermediate', name: 'Intermediate pack', short: 'Intermediate', price: 250, tier: 2, pitch: 'Two rare slots with better odds.',
      slots: [slot(5, 1), slot(4, 0, 1), slot(2, 0, 0, 0.62, 0.30, 0.08)] },
    pro: { id: 'pro', name: 'Pro pack', short: 'Pro', price: 600, tier: 3, pitch: 'Four rare slots, one always Holo or EX.',
      slots: [slot(3, 1), slot(4, 0, 1), slot(3, 0, 0, 0.45, 0.40, 0.15), slot(1, 0, 0, 0, 0.70, 0.30)] }
  };
  shop.packTypes.forEach(function (type) {
    PACKS['type-' + type] = { id: 'type-' + type, name: capital(type) + ' pack', short: capital(type), price: 200, type: type,
      pitch: 'Only ' + capital(type) + ' cards, plus Trainers in the uncommon slots.',
      slots: [slot(6, 1), slot(4, 0, 1), slot(1, 0, 0, 0.70, 0.25, 0.05)] };
  });
  shop.tiers = ['basic', 'intermediate', 'pro'];
  shop.pack = function (id) { return PACKS[id]; };

  function poolFor(pack) {
    var byRarity = {};
    PD.data.cards.forEach(function (card) {
      var fits = !pack.type || card.types.indexOf(pack.type) !== -1 || (card.supertype === 'Trainer' && card.rarity === 'Uncommon');
      if (fits) (byRarity[card.rarity] = byRarity[card.rarity] || []).push(card);
    });
    return byRarity;
  }

  // A rarity the pool lacks passes its weight down to the next one it has, so a thin
  // type pool never inflates the odds of the better cards.
  function usableWeights(weights, pool) {
    var out = {};
    Object.keys(weights).forEach(function (r) {
      var from = RARITIES.indexOf(r);
      var target = RARITIES.slice(0, from + 1).reverse().filter(function (x) { return pool[x]; })[0] ||
        RARITIES.slice(from).filter(function (x) { return pool[x]; })[0];
      out[target] = (out[target] || 0) + weights[r];
    });
    return out;
  }

  /* -> { slots: [{n, weights}], atLeast: {rarity: p}, expected: {rarity: cards} }, all per pack. */
  shop.odds = function (packId) {
    var pack = PACKS[packId], pool = poolFor(pack);
    var slots = pack.slots.map(function (s) { return { n: s.n, weights: usableWeights(s.weights, pool) }; });
    var atLeast = {}, expected = {}, orBetter = {}, orBetterExpected = {};
    RARITIES.forEach(function (r, rank) {
      var none = 1, cards = 0, noneUp = 1, cardsUp = 0;
      slots.forEach(function (s) {
        none *= Math.pow(1 - (s.weights[r] || 0), s.n);
        cards += s.n * (s.weights[r] || 0);
        var up = RARITIES.slice(rank).reduce(function (sum, x) { return sum + (s.weights[x] || 0); }, 0);
        noneUp *= Math.pow(Math.max(0, 1 - up), s.n);
        cardsUp += s.n * up;
      });
      atLeast[r] = 1 - none;
      expected[r] = cards;
      orBetter[r] = 1 - noneUp;
      orBetterExpected[r] = cardsUp;
    });
    return { slots: slots, atLeast: atLeast, expected: expected, orBetter: orBetter, orBetterExpected: orBetterExpected };
  };
  shop.percent = function (p) {
    if (p >= 0.9995) return '100%';
    var v = p * 100;
    return (v >= 10 ? Math.round(v) : +v.toFixed(1)) + '%';
  };

  function draw(packId) {
    var pack = PACKS[packId], pool = poolFor(pack), out = [];
    pack.slots.forEach(function (s) {
      var weights = usableWeights(s.weights, pool);
      for (var i = 0; i < s.n; i++) {
        var roll = Math.random(), rarity = null;
        Object.keys(weights).some(function (r) { rarity = r; roll -= weights[r]; return roll <= 0; });
        out.push(pool[rarity][Math.floor(Math.random() * pool[rarity].length)]);
      }
    });
    return out;
  }

  /* ---------- State ---------- */
  function load() {
    var saved = PD.store.get('shop', null);
    return saved || { stash: { basic: 6, intermediate: 3, pro: 1, 'type-fire': 2, 'type-water': 1 }, extra: {}, backs: ['arena'], equipped: 'arena', deckBacks: {} };
  }
  function save(state) {
    PD.store.set('shop', state);
    PD.syncCollection();
    document.dispatchEvent(new CustomEvent('shop:change'));
  }
  shop.state = load;
  shop.coins = function () { return PD.getProfile().coins; };
  shop.owned = function (cardId) { return PD.data.collection[cardId] || 0; };
  shop.stashCount = function () {
    var stash = load().stash;
    return Object.keys(stash).reduce(function (sum, id) { return sum + stash[id]; }, 0);
  };
  function spend(amount) { PD.setProfile({ coins: shop.coins() - amount }); }
  // The store and the market share coins and cards, so a demo reset clears both.
  shop.reset = function () {
    PD.store.remove('market');
    PD.store.remove('shop');
    PD.syncCollection();
    PD.setProfile({ coins: PD.data.profile.coins });
    document.dispatchEvent(new CustomEvent('shop:change'));
  };

  function short(cost) { return 'You need ' + fmt(cost - shop.coins()) + ' more coins. Win matches to earn them.'; }
  shop.shortMessage = short;

  /* ---------- Buying ---------- */
  // Coins do not come back, so big purchases ask first.
  var CONFIRM_FROM = 600;
  function confirmSpend(cost, what, action) {
    if (cost < CONFIRM_FROM) { action(); return; }
    var accepted = false;
    PD.openModal({
      title: 'Confirm purchase',
      body: what + ' for ' + fmt(cost) + ' coins. You will have ' + fmt(shop.coins() - cost) + ' left.',
      actions: [
        { label: 'Cancel', onClick: function (close) { close(); } },
        { label: 'Buy for ' + fmt(cost) + ' coins', variant: 'primary', onClick: function (close) { accepted = true; close(); } }
      ],
      // Runs after the dialog closes and focus is back on the button that opened it.
      onClose: function () { if (accepted) action(); }
    });
  }

  shop.buyPacks = function (packId, qty, openNow) {
    var pack = PACKS[packId], cost = pack.price * qty;
    if (cost > shop.coins()) { PD.toast(short(cost), 'error'); return; }
    confirmSpend(cost, plural(qty, pack.name), function () {
      spend(cost);
      var state = load();
      state.stash[packId] = (state.stash[packId] || 0) + qty;
      save(state);
      if (openNow) {
        var selection = {};
        selection[packId] = qty;
        shop.openStash(selection);
      } else {
        PD.toast(plural(qty, pack.name) + ' stored. Open them whenever you want.', 'success');
      }
    });
  };
  shop.singlePrice = function (card) {
    return card.supertype === 'Energy' && card.subtype === 'Basic' ? null : SINGLE_PRICE[card.rarity];
  };

  shop.buyCard = function (card, done) {
    var cost = shop.singlePrice(card);
    if (cost > shop.coins()) { PD.toast(short(cost), 'error'); return; }
    confirmSpend(cost, card.name, function () {
      spend(cost);
      var state = load();
      state.extra[card.id] = (state.extra[card.id] || 0) + 1;
      save(state);
      PD.toast(card.name + ' added to your collection. You own ' + shop.owned(card.id) + '.', 'success');
      if (done) done();
    });
  };
  /* Card detail with the buy action. */
  shop.cardDialog = function (card, done) {
    var price = shop.singlePrice(card);
    var modal = PD.openCardModal(card);
    var info = modal.el.querySelector('.pd-detail__info');
    var bar = el('div', 'shop-buyline');
    bar.appendChild(el('span', 'pd-muted', 'You have ' + shop.owned(card.id)));
    var buy = button('pd-btn pd-btn--primary');
    if (price === null) {
      bar.appendChild(el('span', 'pd-muted', 'Basic Energy is unlimited and is not sold.'));
    } else {
      buy.append(el('span', null, 'Buy'), shop.priceTag(price));
      if (price > shop.coins()) {
        buy.setAttribute('aria-disabled', 'true');
        bar.appendChild(el('span', 'shop-reason', short(price)));
      }
      buy.addEventListener('click', function () {
        if (buy.getAttribute('aria-disabled') === 'true') return;
        shop.buyCard(card, function () {
          buy.setAttribute('aria-disabled', 'true'); // one purchase per click
          modal.close();
          if (done) setTimeout(done, 200); // after the modal has gone
        });
      });
      bar.appendChild(buy);
    }
    info.appendChild(bar);
  };

  shop.priceTag = function (amount) {
    var tag = el('span', 'shop-price');
    tag.append(PD.icon('coin'), el('span', null, fmt(amount)));
    tag.setAttribute('aria-label', fmt(amount) + ' coins');
    return tag;
  };

  /* ---------- Small controls ---------- */
  shop.segmented = function (label, pairs, current, onChange) {
    var group = el('div', 'shop-seg');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    pairs.forEach(function (pair) {
      var b = button('shop-seg__btn', pair[1]);
      b.setAttribute('aria-pressed', String(pair[0] === current));
      b.addEventListener('click', function () {
        group.querySelectorAll('button').forEach(function (other) { other.setAttribute('aria-pressed', String(other === b)); });
        onChange(pair[0]);
      });
      group.appendChild(b);
    });
    return group;
  };

  /* ---------- What a pack holds, by rarity only ---------- */
  function slotName(weights) {
    var keys = Object.keys(weights);
    if (keys.length > 1 && keys[0] === 'Rare') return 'Rare or better';
    return keys.map(function (r) { return LABEL[r]; }).join(' or ');
  }
  function perPack(expected, chance) {
    if (expected >= 1) {
      var n = +expected.toFixed(1);
      return n + ' per pack' + (n % 1 ? ' on average' : '');
    }
    return chance > 0.6 ? 'In most packs' : 'About 1 pack in ' + Math.round(1 / chance);
  }

  // The 11 cards as slots, each painted with the rarities it can turn into, and the same in words.
  shop.composition = function (packId) {
    var odds = shop.odds(packId);
    var strip = el('div', 'shop-strip');
    strip.setAttribute('aria-hidden', 'true');
    odds.slots.forEach(function (s) {
      for (var i = 0; i < s.n; i++) {
        var mini = el('span', 'shop-mini');
        Object.keys(s.weights).forEach(function (r) {
          var part = el('span');
          part.dataset.rarity = LABEL[r];
          part.style.flexGrow = s.weights[r];
          mini.appendChild(part);
        });
        strip.appendChild(mini);
      }
    });
    var words = odds.slots.map(function (s) { return s.n + ' ' + slotName(s.weights); });
    return [strip, el('p', 'shop-strip__text', words.join(' \u00b7 '))];
  };

  shop.contents = function (packId) {
    var odds = shop.odds(packId);
    var box = el('div', 'shop-inside');

    // The three best rarities in the pack, best first; the lower two include anything better.
    var rows = RARITIES.filter(function (r) { return odds.atLeast[r] > 0; }).reverse().slice(0, 3).map(function (r, i) {
      var upward = i > 0 && r !== 'Common';
      var chance = upward ? odds.orBetter[r] : odds.atLeast[r];
      var count = upward ? odds.orBetterExpected[r] : odds.expected[r];
      return shop.rarityRow(r, LABEL[r] + (upward ? ' or better' : ''), shop.percent(chance), chance, perPack(count, chance));
    });
    var list = el('ul', 'shop-rarities');
    list.append.apply(list, rows);

    box.append.apply(box, shop.composition(packId));
    box.append(el('p', 'shop-inside__label', 'Chance of at least one in a pack'), list);
    var missing = RARITIES.filter(function (r) { return !odds.atLeast[r]; }).map(function (r) { return LABEL[r]; });
    if (missing.length) box.appendChild(el('p', 'shop-inside__missing', 'Not in this pack: ' + missing.join(', ')));
    return box;
  };

  /* One rarity: its name, a big figure, a chance bar and a short note. */
  shop.rarityRow = function (rarity, label, figure, chance, note) {
    var row = el('li', chance ? '' : 'is-none');
    row.dataset.rarity = LABEL[rarity];
    var bar = el('span', 'shop-meter');
    bar.setAttribute('aria-hidden', 'true');
    var fill = el('span');
    fill.style.width = (chance * 100) + '%';
    bar.appendChild(fill);
    row.append(el('span', 'shop-rarity', label), el('strong', null, figure), bar, el('small', null, note));
    return row;
  };
  /* ---------- Original pack art ---------- */
  var uid = 0;
  function svg(viewBox, markup) {
    var node = document.createElementNS(SVG_NS, 'svg');
    node.setAttribute('viewBox', viewBox);
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = markup; // static markup built from constants only
    return node;
  }
  var TIER_FOIL = { 1: ['#8d969d', '#41474d', '#23272b'], 2: ['#6aa9a4', '#22514f', '#112726'], 3: ['#c0452f', '#5c1a11', '#160c0a'] };

  function crimp() {
    var d = 'M0 6', x;
    for (x = 0; x < 100; x += 5) d += 'L' + (x + 2.5) + ' 0L' + (x + 5) + ' 6';
    d += 'L100 150';
    for (x = 100; x > 0; x -= 5) d += 'L' + (x - 2.5) + ' 156L' + (x - 5) + ' 150';
    return d + 'Z';
  }
  var PACK_PATH = crimp();

  shop.packArt = function (packId) {
    var pack = PACKS[packId], n = ++uid;
    var node = el('span', 'shop-pack');
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', pack.name + ', ' + PACK_SIZE + ' cards');
    var stops, emblem, ink = '#fff';
    if (pack.type) {
      node.dataset.type = pack.type;
      stops = '<stop offset="0" style="stop-color:var(--type-color)"/><stop offset="0.55" style="stop-color:color-mix(in srgb,var(--type-color) 55%,#101112)"/><stop offset="1" style="stop-color:color-mix(in srgb,var(--type-color) 25%,#0b0c0d)"/>';
      var path = PD.icon(pack.type).querySelector('path').getAttribute('d');
      emblem = '<path transform="translate(32 42) scale(1.5)" d="' + path + '" fill-rule="evenodd" style="fill:var(--type-color)"/>';
    } else {
      var foil = TIER_FOIL[pack.tier];
      stops = '<stop offset="0" stop-color="' + foil[0] + '"/><stop offset="0.5" stop-color="' + foil[1] + '"/><stop offset="1" stop-color="' + foil[2] + '"/>';
      if (pack.tier === 3) ink = '#e6cf95';
      var diamonds = { 1: [50], 2: [42, 58], 3: [36, 50, 64] }[pack.tier];
      emblem = diamonds.map(function (cx) { return '<path d="M' + cx + ' 49l6.5 11-6.5 11-6.5-11z" fill="' + ink + '"/>'; }).join('');
    }
    var size = pack.short.length > 9 ? 13.5 : 18;
    node.appendChild(svg('0 0 100 156',
      '<defs><linearGradient id="pf' + n + '" x1="0" y1="0" x2="0.55" y2="1">' + stops + '</linearGradient>' +
      '<clipPath id="pc' + n + '"><path d="' + PACK_PATH + '"/></clipPath></defs>' +
      '<g clip-path="url(#pc' + n + ')"><rect width="100" height="156" fill="url(#pf' + n + ')"/>' +
      '<path d="M-10 118L70 -6h16L6 130z" fill="#fff" opacity="0.13"/>' +
      '<path d="M22 162L110 30v24L38 162z" fill="#fff" opacity="0.07"/>' +
      '<rect width="100" height="16" fill="#000" opacity="0.28"/><rect y="140" width="100" height="16" fill="#000" opacity="0.28"/>' +
      '<path d="M0 11h100M0 145h100" stroke="#fff" stroke-opacity="0.35" stroke-width="0.6" stroke-dasharray="1.6 1.6"/></g>' +
      '<path d="M27 34h53v44l-8 8H20V42z" fill="#0e0f10" opacity="0.82"/>' + emblem +
      '<g font-family="\'Saira Condensed\',\'Arial Narrow\',sans-serif" font-weight="800" text-anchor="middle" fill="#fff">' +
      '<text x="50" y="112" font-size="' + size + '" letter-spacing="0.6" fill="' + ink + '">' + pack.short.toUpperCase() + '</text>' +
      '<text x="50" y="126" font-size="8" letter-spacing="1.4" opacity="0.85">XY1 \u00b7 11 CARDS</text></g>'));
    return node;
  };

  /* ---------- Original card backs ---------- */
  function grid(step, draw) {
    var out = '', x, y;
    for (y = 0; y <= 88; y += step) for (x = 0; x <= 63; x += step) out += draw(x, y);
    return out;
  }
  var BACKS = [
    { id: 'arena', name: 'Arena', price: 0, bg: '#15171a', art: function () { return '<path d="M31.5 24l15 20-15 20-15-20z" fill="#9e2f1f"/><path d="M31.5 33l8 11-8 11-8-11z" fill="#e9e6de"/>'; } },
    { id: 'steel', name: 'Steel plate', price: 300, bg: '#3b434b', art: function () { return '<path d="M0 30l63-22M0 56l63-22M0 82l63-22" stroke="#a9bccd" stroke-width="5" opacity="0.55"/><path d="M31.5 32l12 7v10l-12 7-12-7V39z" fill="#15171a" stroke="#a9bccd" stroke-width="2"/>'; } },
    { id: 'forge', name: 'Ember forge', price: 600, bg: '#2a0f0a', art: function () { return [26, 19, 12].map(function (r, i) { return '<path d="M31.5 ' + (44 - r) + 'l' + r * 0.87 + ' ' + r / 2 + 'v' + r + 'l' + (-r * 0.87) + ' ' + r / 2 + 'l' + (-r * 0.87) + ' ' + (-r / 2) + 'v' + (-r) + 'z" fill="none" stroke="' + ['#7a2416', '#c4472a', '#ff7a2f'][i] + '" stroke-width="3"/>'; }).join('') + '<circle cx="31.5" cy="44" r="4" fill="#ffd9a8"/>'; } },
    { id: 'tide', name: 'Tide', price: 600, bg: '#0d2438', art: function () { var out = ''; for (var y = 10; y < 90; y += 11) out += '<path d="M-4 ' + y + 'q9 -8 18 0t18 0t18 0t18 0" fill="none" stroke="#49a6f7" stroke-width="2.4" opacity="' + (y > 30 && y < 60 ? 1 : 0.4) + '"/>'; return out; } },
    { id: 'circuit', name: 'Volt circuit', price: 600, bg: '#1d1a08', art: function () { return '<path d="M8 10v18h12v14M55 10v12H42v20M8 78V62h14V50M55 78V66H42V52M20 42h23v10H20z" fill="none" stroke="#ffd522" stroke-width="1.8"/><g fill="#ffd522"><circle cx="8" cy="10" r="2.6"/><circle cx="55" cy="10" r="2.6"/><circle cx="8" cy="78" r="2.6"/><circle cx="55" cy="78" r="2.6"/></g>'; } },
    { id: 'verdant', name: 'Verdant', price: 600, bg: '#12261a', art: function () { return grid(14, function (x, y) { return '<path d="M' + x + ' ' + y + 'q7 1 7 8q-7 -1 -7 -8z" fill="#63c84f" opacity="0.35"/>'; }) + '<path d="M31.5 26q17 12 0 36q-17 -24 0 -36z" fill="#63c84f"/><path d="M31.5 32v34" stroke="#12261a" stroke-width="1.8"/>'; } },
    { id: 'nightfall', name: 'Nightfall', price: 900, bg: '#141828', art: function () { return grid(13, function (x, y) { return '<circle cx="' + (x + (y % 2) * 5) + '" cy="' + y + '" r="0.8" fill="#a9bccd" opacity="0.6"/>'; }) + '<path d="M38 28a17 17 0 1 0 8 26a14 14 0 0 1-8-26z" fill="#e2ded2"/>'; } },
    { id: 'prism', name: 'Rose prism', price: 900, bg: '#3a1228', art: function () { return '<path d="M0 0l31.5 44L0 88z" fill="#ff94c8" opacity="0.28"/><path d="M63 0L31.5 44 63 88z" fill="#ff94c8" opacity="0.16"/><path d="M0 0h63L31.5 44z" fill="#ff94c8" opacity="0.5"/><path d="M31.5 28l13 16-13 16-13-16z" fill="#ffd9ec"/>'; } },
    { id: 'gilded', name: 'Gilded champion', price: null, unlock: 'Reward for reaching Master rank', bg: '#17130a', art: function () { return '<path d="M9 14h45v52L31.5 76 9 66z" fill="none" stroke="#b59a62" stroke-width="2.4"/><path d="M19 52l-3-20 9 8 6.500-13 6.500 13 9-8-3 20z" fill="#b59a62"/>'; } }
  ];
  shop.backs = BACKS;
  shop.back = function (id) { return BACKS.filter(function (b) { return b.id === id; })[0]; };

  shop.backArt = function (id) {
    var back = shop.back(id);
    var node = el('span', 'shop-back');
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', back.name + ' card back');
    node.appendChild(svg('0 0 63 88',
      '<rect width="63" height="88" fill="' + back.bg + '"/>' + back.art() +
      '<rect x="3.5" y="3.5" width="56" height="81" rx="2" fill="none" stroke="#e9e6de" stroke-opacity="0.45"/>'));
    return node;
  };

  /* Five backs held like a hand, for previews. */
  shop.fan = function (id) {
    var fan = el('div', 'shop-fan');
    fan.setAttribute('aria-hidden', 'true');
    for (var i = -2; i <= 2; i++) {
      var back = shop.backArt(id);
      back.style.setProperty('--i', i);
      fan.appendChild(back);
    }
    return fan;
  };

  /* -> 'equipped' | 'owned' | 'locked' | 'buy' */
  shop.backStatus = function (id) {
    var state = load();
    if (state.equipped === id) return 'equipped';
    if (state.backs.indexOf(id) !== -1) return 'owned';
    return shop.back(id).price === null ? 'locked' : 'buy';
  };
  shop.buyBack = function (id, done) {
    var back = shop.back(id);
    if (back.price > shop.coins()) { PD.toast(short(back.price), 'error'); return; }
    confirmSpend(back.price, back.name + ' card back', function () {
      spend(back.price);
      var state = load();
      state.backs.push(id);
      save(state);
      PD.toast(back.name + ' card back is yours.', 'success');
      if (done) done();
    });
  };
  shop.equipBack = function (id, deckId) {
    var state = load();
    if (deckId) state.deckBacks[deckId] = id;
    else { state.equipped = id; state.deckBacks = {}; }
    save(state);
    PD.toast(shop.back(id).name + (deckId ? ' set for that deck.' : ' set for all your decks.'), 'success');
  };

  /* ---------- Opening ---------- */
  shop.openStash = function (selection) {
    var state = load(), ids = [];
    Object.keys(selection).forEach(function (id) {
      var qty = Math.min(selection[id], state.stash[id] || 0);
      for (var i = 0; i < qty; i++) ids.push(id);
      if (qty) state.stash[id] -= qty;
    });
    if (!ids.length) return;
    // The result is committed before anything animates, so closing early loses nothing.
    var seen = {}, pulls = [];
    ids.forEach(function (id) {
      draw(id).forEach(function (card) {
        var isNew = !seen[card.id] && !shop.owned(card.id);
        seen[card.id] = true;
        state.extra[card.id] = (state.extra[card.id] || 0) + 1;
        pulls.push({ card: card, isNew: isNew });
      });
    });
    save(state);
    showOpening(ids, pulls);
  };

  function rank(card) { return RARITIES.indexOf(card.rarity); }

  function flipCard(pull, width, count) {
    var node = button('shop-flip');
    node.style.setProperty('--fw', width);
    node.dataset.rarity = LABEL[pull.card.rarity];
    node.setAttribute('aria-label', 'Hidden card, reveal');
    var inner = el('span', 'shop-flip__inner');
    var backFace = el('span', 'shop-flip__back');
    backFace.appendChild(shop.backArt(load().equipped));
    var front = el('span', 'shop-flip__front');
    var card = PD.renderCard(pull.card, { size: 'md', interactive: false });
    card.style.setProperty('--card-w', width);
    front.appendChild(card);
    var tags = el('span', 'shop-flip__tags');
    if (pull.isNew) tags.appendChild(el('span', 'pd-badge pd-badge--success', 'New'));
    if (rank(pull.card) >= 3) tags.appendChild(el('span', 'pd-badge', LABEL[pull.card.rarity]));
    if (count > 1) tags.appendChild(el('span', 'pd-badge pd-badge--neutral', '\u00d7' + count));
    front.appendChild(tags);
    inner.append(backFace, front);
    node.appendChild(inner);
    node.reveal = function (instant) {
      if (node.classList.contains('is-up')) return false;
      if (instant) node.classList.add('is-instant');
      node.classList.add('is-up');
      node.setAttribute('aria-label', pull.card.name + ', ' + LABEL[pull.card.rarity] + (pull.isNew ? ', new' : '') + (count > 1 ? ', ' + count + ' copies' : '') + '. Show details');
      return true;
    };
    node.addEventListener('click', function (event) {
      // event.detail is 0 for keyboard activation, which should not wait for an animation.
      if (node.reveal(event.detail === 0 || PD.settings().performance)) node.dispatchEvent(new CustomEvent('shop:reveal', { bubbles: true }));
      else PD.openCardModal(pull.card);
    });
    return node;
  }

  function showOpening(ids, pulls) {
    var mega = ids.length > 1;
    var opener = document.activeElement;
    var dialog = el('dialog', 'shop-open');
    dialog.setAttribute('aria-label', mega ? 'Mega opening' : 'Opening ' + PACKS[ids[0]].name);
    var head = el('div', 'shop-open__head');
    var title = el('h2', null, mega ? 'Mega opening' : PACKS[ids[0]].name);
    var status = el('p', 'pd-muted');
    status.setAttribute('aria-live', 'polite');
    var actions = el('div', 'shop-open__actions');
    head.append(title, status, actions);
    var stage = el('div', 'shop-open__stage');
    dialog.append(head, stage);
    var timers = [];

    function close() {
      timers.forEach(clearTimeout);
      dialog.close();
      dialog.remove();
      document.dispatchEvent(new CustomEvent('shop:change'));
      if (opener && opener.isConnected && opener.focus) opener.focus();
    }
    var done = button('pd-btn pd-btn--sm', 'Close');
    done.addEventListener('click', close);
    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });

    /* Sealed: the pack (or the pile) and one button. */
    var sealed = el('div', 'shop-sealed');
    var pile = el('div', 'shop-pile');
    ids.slice(0, 7).forEach(function (id, i, shown) {
      var art = shop.packArt(id);
      art.style.setProperty('--i', i - (shown.length - 1) / 2);
      pile.appendChild(art);
    });
    var tear = button('pd-btn pd-btn--primary pd-btn--lg', mega ? 'Open all ' + ids.length + ' packs' : 'Tear it open');
    sealed.append(pile, tear);
    stage.appendChild(sealed);
    status.textContent = mega ? plural(ids.length, 'pack') + ', ' + plural(pulls.length, 'card') : PACK_SIZE + ' cards inside';
    actions.appendChild(done);

    tear.addEventListener('click', function (event) {
      var instant = event.detail === 0 || PD.settings().performance;
      sealed.classList.add('is-torn');
      tear.disabled = true;
      timers.push(setTimeout(function () { (mega ? showSummary : showPack)(instant); }, instant ? 0 : 420));
    });

    function cascade(cards, instant) {
      cards.forEach(function (card, i) {
        if (instant) card.reveal(true);
        else timers.push(setTimeout(function () { card.reveal(); count(); }, i * 70));
      });
      count();
    }
    var flips = [];
    function count() {
      if (mega) return;
      var up = flips.filter(function (f) { return f.classList.contains('is-up'); }).length;
      status.textContent = up + ' of ' + flips.length + ' revealed';
      var all = actions.querySelector('[data-all]');
      if (all) all.hidden = up === flips.length;
    }

    function showPack() {
      var row = el('div', 'shop-deal');
      // Best card last, so the reveal builds up.
      flips = pulls.slice().sort(function (a, b) { return rank(a.card) - rank(b.card); }).map(function (pull, i) {
        var flip = flipCard(pull, 'var(--deal-w)', 1);
        flip.style.setProperty('--i', i);
        row.appendChild(flip);
        return flip;
      });
      stage.replaceChildren(row);
      var all = button('pd-btn pd-btn--sm pd-btn--primary', 'Reveal all');
      all.dataset.all = 'true';
      all.addEventListener('click', function (event) { cascade(flips, event.detail === 0 || PD.settings().performance); });
      actions.prepend(all);
      var left = load().stash[ids[0]] || 0;
      if (left) {
        var again = button('pd-btn pd-btn--sm', 'Open next (' + left + ' stored)');
        again.addEventListener('click', function () {
          close();
          var selection = {};
          selection[ids[0]] = 1;
          shop.openStash(selection);
        });
        actions.insertBefore(again, done);
      }
      row.addEventListener('shop:reveal', count);
      count();
      row.firstChild.focus({ preventScroll: true });
    }

    function showSummary(instant) {
      var unique = {}, list = [];
      pulls.forEach(function (pull) {
        var key = pull.card.id;
        if (!unique[key]) { unique[key] = { card: pull.card, isNew: false, n: 0 }; list.push(unique[key]); }
        unique[key].n++;
        if (pull.isNew) unique[key].isNew = true;
      });
      list.sort(function (a, b) { return rank(b.card) - rank(a.card) || b.n - a.n; });
      var best = list.filter(function (u) { return rank(u.card) >= 3; });
      var rest = list.filter(function (u) { return rank(u.card) < 3; });
      var news = list.filter(function (u) { return u.isNew; }).length;
      var bestCopies = best.reduce(function (s, u) { return s + u.n; }, 0);
      status.textContent = plural(pulls.length, 'card') + ' \u00b7 ' + news + ' new \u00b7 ' + bestCopies + ' Holo or EX \u00b7 all saved to your collection';

      var wrap = el('div', 'shop-summary');
      if (best.length) {
        wrap.appendChild(el('h3', null, 'Best pulls'));
        var bestRow = el('div', 'shop-summary__best');
        var bestFlips = best.map(function (u) { var f = flipCard(u, '148px', u.n); bestRow.appendChild(f); return f; });
        wrap.appendChild(bestRow);
      }
      wrap.appendChild(el('h3', null, 'Everything else'));
      var restRow = el('div', 'shop-summary__rest');
      rest.forEach(function (u) {
        var f = flipCard(u, '96px', u.n);
        f.reveal(true);
        restRow.appendChild(f);
      });
      wrap.appendChild(restRow);
      stage.replaceChildren(wrap);
      if (best.length) cascade(bestFlips, instant);
      done.textContent = 'Done';
      done.focus({ preventScroll: true });
    }

    document.body.appendChild(dialog);
    dialog.showModal();
    tear.focus({ preventScroll: true });
  }

})(window.PD = window.PD || {});
