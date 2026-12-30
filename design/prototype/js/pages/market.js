/*
 * Market mockup: players sell, trade and auction cards to each other. Synthetic data.
 * In the real app the server holds cards and coins, keeps the auction clock and settles
 * every exchange; here localStorage stands in for it.
 */
(function (PD) {
  'use strict';
  var shop = PD.shop, el = shop.el, button = shop.button, fmt = shop.fmt, plural = shop.plural;
  var $ = function (id) { return document.getElementById(id); };

  var FEE = 0.05;          // share of the coins the seller does not receive
  var MAX_LISTINGS = 10;
  var MAX_OFFER_CARDS = 3;
  var SNIPE_MS = 2 * 60000; // a late bid gives everyone this long to answer
  var HOUR = 3600000;

  var PEOPLE = {
    Nova: ['volt', 17], Kai: ['ripple', 22], Mika: ['sprout', 3],
    Theo: ['dusk', 31], Ari: ['ember', 9], Juno: ['ripple', 12]
  };

  function cardId(name) { return PD.data.cards.filter(function (c) { return c.name === name; })[0].id; }
  function card(id) { return PD.data.cardsById[id]; }
  function owned(id) { return PD.data.collection[id] || 0; }
  function coins() { return PD.getProfile().coins; }
  function fee(amount) { return Math.floor(amount * FEE); }
  function tradable(c) { return !(c.supertype === 'Energy' && c.subtype === 'Basic'); }
  function step(amount) { return Math.max(10, Math.round(amount * 0.05 / 10) * 10); }
  function minBid(l) { return l.bidder ? l.bid + step(l.bid) : l.price; }

  // Sample finish levels (ADR-016): a copy that has one never leaves the collection.
  var LEVELLED = {};
  LEVELLED[cardId('Rhydon')] = 1;
  LEVELLED[cardId('Beedrill')] = 1;

  // What may be listed or offered (ADR-023): copies with no finish level that no saved deck
  // uses. Decks share copies, so the one using most of a card sets how many stay.
  // `extra` counts copies a pending offer of mine holds and would give back.
  // shortcut: sample decks do not say which copies they use, so a levelled copy in a deck counts twice.
  // The real rule is normal copies minus the most any collection deck uses of them.
  function holding(id, extra) {
    var most = 0, decks = [], why = [];
    PD.getDecks().forEach(function (deck) {
      var n = deck.cardIds.filter(function (c) { return c === id; }).length;
      if (n > most) { most = n; decks = [deck.name]; } else if (n && n === most) decks.push(deck.name);
    });
    var have = owned(id) + (extra || 0), levelled = Math.min(LEVELLED[id] || 0, have);
    if (most) why.push('used by ' + (decks.length > 2 ? decks[0] + ' and ' + (decks.length - 1) + ' more decks' : decks.join(' and ')));
    if (levelled) why.push(levelled < have ? levelled + ' with a finish level' : have === 1 ? 'has a finish level' : 'all have a finish level');
    return { free: Math.max(0, have - levelled - most), why: why.join(' · ') };
  }
  function free(id) { return holding(id).free; }
  function kept(id) { return !free(id); }
  // "You have 4", "1 of 4 free · used by Blaze Rush" or, when none can leave, only the reason.
  function giveNote(id) {
    var h = holding(id), have = owned(id);
    if (h.free === have) return 'You have ' + have;
    return h.free ? h.free + ' of ' + have + ' free · ' + h.why : shop.capital(h.why);
  }

  /* ---------- State ---------- */
  var state;

  function seed() {
    var now = Date.now(), n = 0;
    function listing(seller, name, kind, extra) {
      return Object.assign({ id: 'l' + (++n), seller: seller, card: cardId(name), qty: 1, kind: kind, price: 0, status: 'active', offers: [], endsAt: now + (48 - n) * HOUR }, extra);
    }
    function auction(seller, name, start, bid, bidder, bids, left, buyout) {
      return listing(seller, name, 'auction', { price: start, bid: bid, bidder: bidder, bids: bids, endsAt: now + left, buyout: buyout || 0 });
    }
    var listings = [
      auction('Kai', 'Yveltal', 200, 420, 'Mika', 6, 2.25 * HOUR, 1400),
      listing('Nova', 'Trevenant', 'sale', { price: 650 }),
      listing('Mika', 'Raichu', 'trade', { want: cardId('Snorlax') }),
      auction('Theo', 'Venusaur-EX', 600, 1350, 'Juno', 11, 100000),
      listing('Ari', 'Goomy', 'sale', { price: 90, qty: 2 }),
      listing('Juno', 'Doublade', 'trade', { want: cardId('Honedge') }),
      listing('Kai', 'Greninja', 'sale', { price: 720 }),
      auction('Nova', 'Rhydon', 80, 0, null, 0, 23 * HOUR),
      listing('Theo', 'Blastoise-EX', 'trade', { want: cardId('Venusaur-EX') }),
      listing('Mika', 'Xerneas', 'sale', { price: 540 }),
      listing('Ari', 'Emolga', 'sale', { price: 110 }),
      listing('Juno', 'Professor Sycamore', 'sale', { price: 240, qty: 3 }),
      auction('Ari', 'Delphox', 150, 300, 'Juno', 4, 11 * HOUR, 310),
      listing('Theo', 'Rainbow Energy', 'trade', { want: cardId('Shadow Circle') }),
      listing('me', 'Honedge', 'sale', { price: 120, qty: 2, offers: [
        { id: 'o1', from: 'Mika', coins: 90, cards: [] },
        { id: 'o2', from: 'Nova', coins: 0, cards: [cardId('Goomy')] }
      ] }),
      auction('me', 'Rhyhorn', 100, 260, 'Ari', 4, 5 * HOUR),
      listing('me', 'Snorlax', 'sale', { price: 300, status: 'sold', note: 'Theo bought it. You received 285 coins after the fee.' })
    ];
    var greninja = listings[6], pikachu = cardId('Pikachu');
    state = { delta: {}, listings: [], offers: [] };
    // What the player has listed or offered is already set aside. The store or a deck may have
    // taken the coins or the copies before the first visit: the demo only uses what is spare.
    state.listings = listings.filter(function (l) {
      if (l.seller !== 'me' || l.status !== 'active') return true;
      if (free(l.card) < l.qty) return false;
      move(l.card, -l.qty);
      return true;
    });
    if (coins() >= 400 && free(pikachu)) {
      state.offers.push({ id: 'p1', listing: greninja.id, coins: 400, cards: [pikachu], status: 'waiting' });
      move(pikachu, -1);
      pay(400);
    }
    save();
  }

  function save() {
    PD.store.set('market', state);
    PD.syncCollection();
  }
  function move(id, n) { state.delta[id] = (state.delta[id] || 0) + n; }
  function pay(amount) { PD.setProfile({ coins: coins() - amount }); }

  function find(id) { return state.listings.filter(function (l) { return l.id === id; })[0]; }
  function pending(listingId) {
    return state.offers.filter(function (o) { return o.listing === listingId && o.status === 'waiting'; })[0];
  }
  // Copies of a card that an offer of mine is holding.
  function offered(offer, id) { return offer ? offer.cards.filter(function (c) { return c === id; }).length : 0; }
  // Gives back what an offer had set aside.
  function release(offer, status) {
    offer.status = status;
    pay(-offer.coins);
    offer.cards.forEach(function (id) { move(id, 1); });
  }

  /* ---------- Small pieces ---------- */
  function timeLeft(endsAt) {
    var s = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    if (h) return h + 'h ' + m + 'm';
    return m >= 10 ? m + 'm' : m + 'm ' + (s % 60) + 's';
  }
  function clock(l) {
    var node = el('span', 'mk-clock');
    node.dataset.listing = l.id;
    node.append(PD.icon('clock'), el('span'));
    tickClock(node);
    return node;
  }
  function tickClock(node) {
    var l = find(node.dataset.listing);
    if (!l) return;
    var soon = l.endsAt - Date.now() < SNIPE_MS;
    node.classList.toggle('is-soon', soon);
    node.lastChild.textContent = (soon ? 'Ending: ' : 'Ends in ') + timeLeft(l.endsAt);
  }
  function note(icon, text) {
    var node = el('span', 'mk-note');
    node.append(PD.icon(icon), el('span', null, text));
    return node;
  }
  function person(name, sub) {
    var row = el('div', 'mk-person'), text = el('span');
    text.append(el('strong', null, name), el('small', null, sub || 'Level ' + PEOPLE[name][1]));
    row.append(PD.avatar(PEOPLE[name][0], 36), text);
    return row;
  }
  function thumb(id) {
    var node = PD.renderCard(card(id), { size: 'sm', interactive: false });
    node.classList.add('mk-thumb');
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  // "200 coins and Pikachu", as text plus little cards.
  function goods(amount, ids) {
    var box = el('div', 'mk-goods');
    if (amount) box.appendChild(shop.priceTag(amount));
    ids.forEach(function (id) {
      var item = el('span', 'mk-goods__card');
      item.append(thumb(id), el('span', null, card(id).name));
      box.appendChild(item);
    });
    return box;
  }
  function goodsText(amount, ids) {
    var parts = amount ? [fmt(amount) + ' coins'] : [];
    return parts.concat(ids.map(function (id) { return card(id).name; })).join(' and ');
  }
  function lines(pairs) {
    var box = el('dl', 'st-receipt');
    pairs.forEach(function (pair) {
      var row = el('div'), value = el('dd');
      value.append(pair[1]);
      row.append(el('dt', null, pair[0]), value);
      box.appendChild(row);
    });
    return box;
  }
  function action(label, variant, onClick, focusKey) {
    var node = button('pd-btn' + (variant ? ' ' + variant : ''), label);
    node.dataset.focus = focusKey || label;
    node.addEventListener('click', function () {
      if (node.getAttribute('aria-disabled') !== 'true') onClick();
    });
    return node;
  }
  function link(label, onClick) {
    var node = button('shop-link', label);
    node.dataset.focus = label;
    node.addEventListener('click', onClick);
    return node;
  }
  function confirm(title, text, label, run) {
    var accepted = false;
    PD.openModal({
      title: title,
      body: text,
      actions: [
        { label: 'Cancel' },
        { label: label, variant: 'primary', onClick: function (close) { accepted = true; close(); } }
      ],
      // Runs after the dialog closes and focus is back on the button that opened it.
      onClose: function () { if (accepted) run(); }
    });
  }
  // On phones the counter sits under the list: bring it into view when something is chosen.
  function reveal(id) {
    if (window.matchMedia('(max-width: 700px)').matches) $(id).scrollIntoView({ block: 'start' });
  }

  /* ---------- Browse ---------- */
  var filter = { mode: 'all', type: null, name: '', missing: false, page: 0 };
  var PER_PAGE = 10, chosen = null;

  function visible() {
    return state.listings.filter(function (l) {
      var c = card(l.card);
      return l.status === 'active' && l.seller !== 'me' &&
        (filter.mode === 'all' || l.kind === filter.mode) &&
        (!filter.type || c.types.indexOf(filter.type) !== -1) &&
        (!filter.name || c.name.toLowerCase().indexOf(filter.name) !== -1) &&
        (!filter.missing || !owned(l.card));
    });
  }

  function tile(l) {
    var item = el('li'), c = card(l.card);
    var node = PD.renderCard(c, { size: 'md' });
    node.dataset.focus = 'tile-' + l.id;
    node.setAttribute('aria-pressed', String(l.id === chosen));
    node.addEventListener('click', function () { chosen = l.id; paint(); reveal('listing'); });
    if (l.qty > 1) node.appendChild(el('span', 'pd-card__owned', '×' + l.qty));
    var meta = el('div', 'mk-meta');
    if (l.kind === 'sale') meta.append(shop.priceTag(l.price), el('span', 'pd-muted', 'Buy now'));
    else if (l.kind === 'trade') meta.append(note('market', card(l.want).name), el('span', 'pd-muted', 'Trade'));
    else {
      var bid = el('span', 'mk-bid');
      bid.append(PD.icon('gavel'), shop.priceTag(l.bidder ? l.bid : l.price));
      meta.append(bid, clock(l));
    }
    item.append(node, meta);
    return item;
  }

  function paintBrowse() {
    var found = visible();
    var pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
    filter.page = Math.min(filter.page, pages - 1);
    var shown = found.slice(filter.page * PER_PAGE, (filter.page + 1) * PER_PAGE);
    if (!shown.some(function (l) { return l.id === chosen; })) chosen = shown[0] ? shown[0].id : null;
    $('listings').replaceChildren.apply($('listings'), shown.map(tile));
    $('listings-none').hidden = found.length > 0;
    PD.renderPager($('pager'), { page: filter.page, pages: pages, onChange: function (page) { filter.page = page; paint(); } });
    paintListing(chosen && find(chosen));
  }

  // Card and who sells it, side by side, so the terms below stay in view.
  function hero(l, who) {
    var c = card(l.card), top = el('div', 'mk-hero');
    var big = PD.renderCard(c, { size: 'md' });
    big.setAttribute('aria-label', 'Show details of ' + c.name);
    big.title = 'Show details';
    big.dataset.focus = 'hero';
    big.addEventListener('click', function () { PD.openCardModal(c); });
    var facts = el('div', 'mk-facts');
    facts.appendChild(el('h2', null, c.name));
    facts.appendChild(el('p', 'pd-muted', c.rarity + (l.qty > 1 ? ' · ' + l.qty + ' copies' : '')));
    if (who) facts.appendChild(who);
    var n = owned(l.card);
    facts.appendChild(el('span', n ? 'st-have' : 'st-have is-none', 'You have ' + n));
    top.append(big, facts);
    return top;
  }

  function paintListing(l) {
    var host = $('listing');
    if (!l) { host.replaceChildren(); return; }
    var box = el('div', 'st-pay');
    var mine = pending(l.id);
    if (l.kind === 'auction') paintBidding(box, l);
    else {
      // Buying or trading withdraws my own offer first, so what it holds counts as available.
      if (l.kind === 'sale') {
        var back = mine ? mine.coins : 0;
        var short = l.price - back > coins();
        box.appendChild(lines([['Price', shop.priceTag(l.price)]].concat(short ? [] : [['Balance after', fmt(coins() + back - l.price)]])));
        if (short) box.appendChild(el('p', 'shop-reason', shop.shortMessage(l.price - back)));
        var buy = action('Buy now', 'pd-btn--primary pd-btn--lg', function () { buyNow(l, l.price); });
        buy.setAttribute('aria-disabled', String(short));
        box.appendChild(buy);
      } else {
        var want = card(l.want), held = offered(mine, l.want), has = owned(l.want) + held, give = holding(l.want, held);
        var wanted = el('div', 'mk-wanted'), text = el('span');
        text.append(el('small', null, 'The seller asks for'), el('strong', null, want.name), el('small', null, 'You have ' + has));
        wanted.append(thumb(l.want), text);
        box.appendChild(wanted);
        var why = !has ? 'You have no ' + want.name + ' to give.' : !give.free ? shop.capital(give.why) + '.' : '';
        if (why) box.appendChild(el('p', 'shop-reason', why + ' Make an offer instead.'));
        var trade = action('Trade for it', 'pd-btn--primary pd-btn--lg', function () { tradeNow(l); });
        trade.setAttribute('aria-disabled', String(!give.free));
        box.appendChild(trade);
      }
      if (mine) {
        var sent = el('p', 'mk-sent');
        sent.append(PD.icon('check'), el('span', null, 'You offered ' + goodsText(mine.coins, mine.cards) + '.'));
        box.append(sent, action('Withdraw offer', '', function () { withdraw(mine); }));
      } else {
        box.appendChild(action('Make an offer', '', function () { offerForm(l); }));
      }
    }
    box.appendChild(link('Message ' + l.seller, function () { chat(l); }));
    host.replaceChildren(hero(l, person(l.seller)), box);
  }

  function paintBidding(box, l) {
    var leading = l.bidder === 'me';
    var head = el('div', 'mk-current');
    var figure = shop.priceTag(l.bidder ? l.bid : l.price);
    head.append(el('small', null, l.bidder ? 'Current bid' : 'Starting price'), figure, clock(l));
    var who = !l.bidder ? 'No bids yet.' : leading ? 'You lead.' : l.bidder + ' leads.';
    box.append(head, el('p', leading ? 'mk-sent' : 'pd-muted', (l.bids ? plural(l.bids, 'bid') + '. ' : '') + who));

    var next = minBid(l), held = leading ? l.bid : 0;
    // The buy out price is the ceiling: when the next bid would pass it, only buying is left.
    var bidding = !l.buyout || next <= l.buyout;
    if (bidding) paintBidField(box, l, next, held);
    else box.appendChild(el('p', 'pd-muted', 'The next bid would pass the buy out price.'));
    if (l.buyout) {
      var short = l.buyout - held > coins();
      if (short && !bidding) box.appendChild(el('p', 'shop-reason', shop.shortMessage(l.buyout - held)));
      var out = action('Buy out for ' + fmt(l.buyout), bidding ? '' : 'pd-btn--primary pd-btn--lg', function () { buyNow(l, l.buyout); }, 'buyout');
      out.setAttribute('aria-disabled', String(short));
      box.appendChild(out);
    }
  }

  function paintBidField(box, l, next, held) {
    var raise = l.bidder === 'me' ? 'Raise my bid' : 'Place bid';
    var range = 'Your bid, ' + fmt(next) + (l.buyout ? ' to ' + fmt(l.buyout) : ' or more');
    var field = el('label', 'mk-field');
    // What is wrong with a bid takes the caption's place, so the counter does not grow.
    var caption = el('span');
    caption.setAttribute('aria-live', 'polite');
    var input = el('input', 'pd-input');
    input.type = 'number';
    input.min = next;
    if (l.buyout) input.max = l.buyout;
    input.step = 10;
    input.value = next;
    input.dataset.focus = 'bid-input';
    field.append(caption, input);
    var place = action(raise, 'pd-btn--primary pd-btn--lg', function () { placeBid(l, Math.floor(Number(input.value))); }, 'place-bid');
    function check() {
      var value = Math.floor(Number(input.value));
      var short = value - held > coins();
      var low = !(value >= next);
      var over = l.buyout > 0 && value > l.buyout;
      var wrong = low ? 'The next bid starts at ' + fmt(next) + ' coins.'
        : over ? 'No bid can go above ' + fmt(l.buyout) + ' coins.'
          : short ? shop.shortMessage(value - held) : '';
      caption.textContent = wrong || range;
      caption.className = wrong ? 'shop-reason' : '';
      place.textContent = l.buyout > 0 && value === l.buyout ? 'Bid and buy' : raise;
      place.setAttribute('aria-disabled', String(low || over || short));
    }
    input.addEventListener('input', check);
    box.append(field, place);
    check();
  }

  /* ---------- Exchanges ---------- */
  // A dialog can outlive its listing: check again before anything changes hands.
  function refused(l) {
    settle(); // closes it here if its time ran out since the last tick
    if (l.status === 'active') return false;
    paint();
    PD.toast('That listing has closed. Nothing was charged or traded.', 'error');
    return true;
  }

  function buyNow(l, price) {
    var name = card(l.card).name;
    var text = 'Buy ' + name + (l.qty > 1 ? ' ×' + l.qty : '') + ' from ' + l.seller + ' for ' + fmt(price) + ' coins?' +
      (pending(l.id) ? ' Your offer on it is withdrawn.' : '');
    confirm('Confirm purchase', text, 'Buy for ' + fmt(price) + ' coins', function () {
      if (refused(l)) return;
      var mine = pending(l.id);
      var held = l.bidder === 'me' ? l.bid : 0;
      // The coins may have been spent in another tab while the dialog was open.
      var missing = price - held - (mine ? mine.coins : 0);
      if (missing > coins()) { paint(); PD.toast(shop.shortMessage(missing), 'error'); return; }
      if (mine) release(mine, 'withdrawn');
      pay(price - held);
      move(l.card, l.qty);
      l.status = 'sold';
      // A bought out auction shows in My offers as won, at that price.
      if (l.kind === 'auction') { l.bid = l.myBid = price; l.bidder = 'me'; }
      save();
      paint();
      PD.toast(name + ' is in your collection.', 'success');
    });
  }

  function tradeNow(l) {
    var give = card(l.want).name, get = card(l.card).name;
    var text = 'Give your ' + give + ' to ' + l.seller + ' and receive ' + get + '?' +
      (pending(l.id) ? ' Your offer on it is withdrawn.' : '') + ' This cannot be undone.';
    confirm('Confirm trade', text, 'Trade ' + give, function () {
      if (refused(l)) return;
      var mine = pending(l.id);
      // A deck saved in another tab may have taken the copy meanwhile.
      if (!holding(l.want, offered(mine, l.want)).free) { paint(); PD.toast('Your ' + give + ' cannot be traded now. Nothing was traded.', 'error'); return; }
      if (mine) release(mine, 'withdrawn');
      move(l.want, -1);
      move(l.card, l.qty);
      l.status = 'sold';
      save();
      paint();
      PD.toast(get + ' is in your collection.', 'success');
    });
  }

  function placeBid(l, value) {
    var now = Date.now();
    if (l.status !== 'active' || now >= l.endsAt) { PD.toast('That auction is over.', 'error'); return; }
    // A bid that reaches the buy out price is a purchase.
    if (l.buyout && value >= l.buyout) { buyNow(l, l.buyout); return; }
    // The second click of a double click lands on "Raise my bid" and would outbid myself.
    if (l.bidder === 'me' && now - l.bidAt < 600) return;
    var held = l.bidder === 'me' ? l.bid : 0;
    if (value - held > coins()) { paint(); PD.toast(shop.shortMessage(value - held), 'error'); return; }
    pay(value - held);
    l.bidAt = now;
    l.bid = value;
    l.myBid = value;
    l.bidder = 'me';
    l.bids += 1;
    var extended = l.endsAt - now < SNIPE_MS;
    if (extended) l.endsAt = now + SNIPE_MS;
    save();
    paint();
    PD.toast(extended ? 'You lead. A late bid: the clock is back to 2 minutes.' : 'You lead. ' + fmt(value) + ' coins are set aside.', 'success');
    // Demo only: someone answers once, so the outbid state can be seen.
    if (!l.answered) setTimeout(function () { outbid(l); }, 9000);
  }

  function outbid(l) {
    // After "Reset demo" the timer still holds the old listing.
    if (find(l.id) !== l || l.status !== 'active' || l.bidder !== 'me' || l.answered || Date.now() >= l.endsAt) return;
    var rival = l.seller === 'Theo' ? 'Kai' : 'Theo';
    // The demo rival never bids up to the buy out price.
    if (l.buyout && l.bid + step(l.bid) >= l.buyout) return;
    pay(-l.bid);
    l.bid += step(l.bid);
    l.bidder = rival;
    l.bids += 1;
    l.answered = true;
    if (l.endsAt - Date.now() < SNIPE_MS) l.endsAt = Date.now() + SNIPE_MS;
    save();
    paint();
    PD.toast(rival + ' outbid you on ' + card(l.card).name + '. Your coins are back.', 'warning');
  }

  function withdraw(offer) {
    release(offer, 'withdrawn');
    save();
    paint();
    PD.toast('Offer withdrawn. What you put up is back.', 'info');
  }

  // Closes auctions and listings whose time ran out. Returns true when something changed.
  function settle() {
    var changed = false;
    state.listings.forEach(function (l) {
      if (l.status !== 'active' || Date.now() < l.endsAt) return;
      changed = true;
      var name = card(l.card).name;
      var sold = l.kind === 'auction' && l.bidder;
      l.status = sold ? 'sold' : 'expired';
      var offer = pending(l.id);
      if (offer) release(offer, 'expired');
      if (l.seller === 'me') {
        if (sold) {
          pay(-(l.bid - fee(l.bid)));
          l.note = l.bidder + ' won it. You received ' + fmt(l.bid - fee(l.bid)) + ' coins after the fee.';
        } else {
          move(l.card, l.qty);
          l.note = 'Nobody took it. ' + name + ' is back in your collection.';
        }
        PD.toast(l.note, 'info');
      } else if (sold && l.bidder === 'me') {
        move(l.card, l.qty);
        PD.toast('You won ' + name + '.', 'success');
      }
    });
    if (changed) save();
    return changed;
  }

  /* ---------- My listings and my offers: rows on the left, the chosen one on the right ---------- */
  var ROWS = 5;
  var list = { selling: { page: 0, chosen: null }, offers: { page: 0, chosen: null } };

  function paintRows(key, items, make, empty) {
    var view = list[key], host = $(key);
    var pages = Math.max(1, Math.ceil(items.length / ROWS));
    view.page = Math.min(view.page, pages - 1);
    var shown = items.slice(view.page * ROWS, (view.page + 1) * ROWS);
    if (!shown.some(function (i) { return i.id === view.chosen; })) view.chosen = shown[0] ? shown[0].id : null;
    host.replaceChildren.apply(host, shown.length ? shown.map(function (entry) {
      var item = el('li'), row = button('mk-row'), parts = make(entry);
      row.dataset.focus = key + '-' + entry.id;
      row.setAttribute('aria-pressed', String(entry.id === view.chosen));
      var text = el('span', 'mk-row__text');
      text.append(el('strong', null, parts.title), el('small', null, parts.terms));
      row.append(thumb(parts.card), text, parts.status);
      row.addEventListener('click', function () { view.chosen = entry.id; paint(); reveal(key === 'selling' ? 'mine' : 'offer'); });
      item.appendChild(row);
      return item;
    }) : [el('li', 'pd-muted mk-empty', empty)]);
    PD.renderPager($(key + '-pager'), { page: view.page, pages: pages, onChange: function (page) { view.page = page; paint(); } });
    return items.filter(function (i) { return i.id === view.chosen; })[0];
  }

  function badge(text, tone) { return el('span', 'pd-badge' + (tone ? ' pd-badge--' + tone : ''), text); }

  function terms(l) {
    if (l.kind === 'sale') return fmt(l.price) + ' coins';
    if (l.kind === 'trade') return 'Wants ' + card(l.want).name;
    return l.bidder ? 'Auction, ' + fmt(l.bid) + ' coins' : 'Auction from ' + fmt(l.price) + ' coins';
  }

  function paintSelling() {
    var rank = { active: 0, sold: 1, expired: 2, cancelled: 3 };
    var mine = state.listings.filter(function (l) { return l.seller === 'me'; })
      .sort(function (a, b) { return rank[a.status] - rank[b.status]; });
    var current = paintRows('selling', mine, function (l) {
      var status;
      if (l.status !== 'active') status = badge(l.status, l.status === 'sold' ? 'success' : 'neutral');
      else if (l.kind === 'auction') status = clock(l);
      else status = l.offers.length ? badge(plural(l.offers.length, 'offer')) : badge('No offers', 'neutral');
      return { card: l.card, title: card(l.card).name + (l.qty > 1 ? ' ×' + l.qty : ''), terms: terms(l), status: status };
    }, 'Nothing listed yet. Sell a card to put it in the showcase.');
    var waiting = mine.reduce(function (sum, l) { return sum + (l.status === 'active' ? l.offers.length : 0); }, 0);
    $('selling-count').textContent = waiting;
    $('selling-count').hidden = !waiting;
    paintMineDetail(current);
  }

  function paintMineDetail(l) {
    var host = $('mine');
    if (!l) { host.replaceChildren(); return; }
    var parts = [hero(l, el('p', 'mk-terms', terms(l)))];
    if (l.status !== 'active') {
      parts.push(el('p', 'pd-muted', l.note || 'You took this listing back.'));
      host.replaceChildren.apply(host, parts);
      return;
    }
    var box = el('div', 'st-pay');
    if (l.kind === 'auction') {
      var head = el('div', 'mk-current');
      head.append(el('small', null, l.bidder ? 'Current bid' : 'Starting price'), shop.priceTag(l.bidder ? l.bid : l.price), clock(l));
      parts.push(head, el('p', 'pd-muted', l.bidder ? plural(l.bids, 'bid') + '. ' + l.bidder + ' leads.' : 'No bids yet.'));
      if (l.bidder) parts.push(lines([['Fee', fmt(fee(l.bid))], ['You would receive', fmt(l.bid - fee(l.bid))]]));
    } else {
      var offers = el('ul', 'mk-offers');
      l.offers.forEach(function (o) {
        var item = el('li'), answers = el('div', 'mk-answers');
        answers.append(
          action('Accept', 'pd-btn--sm', function () { accept(l, o); }, 'accept-' + o.id),
          link('Reject', function () { reject(l, o); })
        );
        item.append(person(o.from), goods(o.coins, o.cards), answers);
        offers.appendChild(item);
      });
      parts.push(l.offers.length ? offers : el('p', 'pd-muted', 'No offers yet. You can wait or take the card back.'));
    }
    var cancel = action('Take it back', '', function () { takeBack(l); });
    if (l.bidder) {
      cancel.setAttribute('aria-disabled', 'true');
      box.appendChild(el('p', 'pd-muted', 'An auction with bids cannot be cancelled.'));
    }
    box.appendChild(cancel);
    parts.push(box);
    host.replaceChildren.apply(host, parts);
  }

  function accept(l, o) {
    var gain = o.coins - fee(o.coins);
    var text = 'Give ' + card(l.card).name + (l.qty > 1 ? ' ×' + l.qty : '') + ' to ' + o.from + ' for ' + goodsText(o.coins, o.cards) + '?' +
      (o.coins ? ' After the ' + Math.round(FEE * 100) + '% fee you receive ' + fmt(gain) + ' coins.' : '') +
      (l.offers.length > 1 ? ' The other offers are rejected.' : '');
    confirm('Accept this offer', text, 'Accept offer', function () {
      if (refused(l)) return;
      pay(-gain);
      o.cards.forEach(function (id) { move(id, 1); });
      l.status = 'sold';
      l.note = 'Traded to ' + o.from + ' for ' + goodsText(o.coins, o.cards) + '.';
      l.offers = [];
      save();
      paint();
      PD.toast(l.note, 'success');
    });
  }

  function reject(l, o) {
    l.offers = l.offers.filter(function (x) { return x !== o; });
    save();
    paint();
    PD.toast('Offer from ' + o.from + ' rejected.', 'info');
  }

  function takeBack(l) {
    var name = card(l.card).name;
    function run() {
      if (refused(l)) return;
      move(l.card, l.qty);
      l.status = 'cancelled';
      l.offers = [];
      save();
      paint();
      PD.toast(name + ' is back in your collection.', 'info');
    }
    if (!l.offers.length) { run(); return; }
    // The offers cannot be brought back, so ask first.
    confirm('Take it back', 'Take back ' + name + '? ' + plural(l.offers.length, 'offer') + ' will be rejected. This cannot be undone.', 'Take it back', run);
  }

  /* Offers sent and auctions bid on, together: both have something of mine set aside. */
  function myEntries() {
    var sent = state.offers.map(function (o) { return { id: o.id, listing: find(o.listing), offer: o }; });
    var bids = state.listings.filter(function (l) { return l.myBid; }).map(function (l) { return { id: 'bid-' + l.id, listing: l }; });
    return sent.concat(bids);
  }
  function entryState(e) {
    var l = e.listing;
    if (e.offer) {
      return {
        waiting: ['Waiting', ''], withdrawn: ['Withdrawn', 'neutral'], expired: ['Expired', 'neutral'], rejected: ['Rejected', 'danger']
      }[e.offer.status];
    }
    if (l.status === 'sold') return l.bidder === 'me' ? ['Won', 'success'] : ['Lost', 'neutral'];
    return l.bidder === 'me' ? ['Leading', 'success'] : ['Outbid', 'danger'];
  }

  function paintOffers() {
    var entries = myEntries();
    var current = paintRows('offers', entries, function (e) {
      var tone = entryState(e);
      return {
        card: e.listing.card,
        title: card(e.listing.card).name,
        terms: e.offer ? 'You offered ' + goodsText(e.offer.coins, e.offer.cards) + ' to ' + e.listing.seller : 'Your bid: ' + fmt(e.listing.myBid) + ' coins',
        status: badge(tone[0], tone[1])
      };
    }, 'No offers or bids yet. Find a card in Browse.');
    var open = entries.filter(function (e) {
      return e.offer ? e.offer.status === 'waiting' : e.listing.status === 'active';
    }).length;
    $('offers-count').textContent = open;
    $('offers-count').hidden = !open;

    var host = $('offer');
    if (!current) { host.replaceChildren(); return; }
    var l = current.listing, parts = [hero(l, person(l.seller))], box = el('div', 'st-pay');
    if (current.offer) {
      var o = current.offer, waiting = o.status === 'waiting';
      parts.push(el('p', 'mk-label', waiting ? 'Set aside for this offer' : 'Your offer, returned to you'), goods(o.coins, o.cards));
      if (waiting) box.appendChild(action('Withdraw offer', '', function () { withdraw(o); }));
    } else {
      var tone = entryState(current);
      parts.push(lines([['Your bid', fmt(l.myBid)], ['Highest bid', fmt(l.bid)]]));
      if (l.status === 'active') {
        parts.push(clock(l));
        box.appendChild(action(tone[0] === 'Outbid' ? 'Bid again' : 'Open the auction', 'pd-btn--primary pd-btn--lg', function () {
          filter = { mode: 'auction', type: null, name: '', missing: false, page: 0 };
          resetFilters();
          chosen = l.id;
          $('t-browse').click();
          paint();
        }));
      }
    }
    box.appendChild(link('Message ' + l.seller, function () { chat(l); }));
    parts.push(box);
    host.replaceChildren.apply(host, parts);
  }

  /* ---------- Forms ---------- */
  function picker(label, ids, onChange, noteFor, blocked) {
    var wrap = el('div', 'mk-field');
    var caption = el('span', null, label);
    var select = el('select', 'pd-select pick');
    select.setAttribute('aria-label', label);
    var face = button();
    face.appendChild(document.createElement('selectedcontent'));
    select.appendChild(face);
    select.addEventListener('change', function () { onChange(select.value); });
    wrap.append(caption, select);
    // Filled once it is in the page, so the picker can copy the chosen option into its button.
    wrap.fill = function (value) {
      select.querySelectorAll('option').forEach(function (o) { o.remove(); });
      ids.forEach(function (id) {
        var c = card(id);
        var option = PD.pickOption(id, c.name, PD.typeIcon(c.types[0] || 'trainer', 32), noteFor(id));
        // The plain fallback lowercases the note, which would lowercase deck names.
        if (!option.firstElementChild) option.textContent = c.name + ' (' + noteFor(id) + ')';
        option.disabled = !!blocked && blocked(id);
        option.selected = id === value;
        select.appendChild(option);
      });
    };
    return wrap;
  }
  function numberField(label, value, onInput) {
    var field = el('label', 'mk-field', label);
    var input = el('input', 'pd-input');
    input.type = 'number';
    input.min = 0;
    input.max = 99999;
    input.value = value;
    input.addEventListener('input', function () { onInput(Math.max(0, Math.min(99999, Math.floor(Number(input.value)) || 0))); });
    field.appendChild(input);
    return field;
  }
  function byRarity(a, b) { return shop.rarities.indexOf(card(b).rarity) - shop.rarities.indexOf(card(a).rarity); }
  // Rarest first; the cards that have to stay go last and cannot be picked.
  function mineToGive() {
    var mine = PD.data.cards.filter(function (c) { return tradable(c) && owned(c.id) > 0; }).map(function (c) { return c.id; }).sort(byRarity);
    return mine.filter(free).concat(mine.filter(kept));
  }

  function offerForm(l) {
    var draft = { coins: 0, cards: [] };
    var body = el('div', 'mk-form');
    var chosenList = el('ul', 'mk-chips');
    var error = el('p', 'shop-reason');
    error.setAttribute('role', 'alert');
    var summary = el('p', 'pd-muted');
    var ids = mineToGive();
    var add = picker('Add a card, up to ' + MAX_OFFER_CARDS, [''].slice(1).concat(ids), function (id) {
      var used = draft.cards.filter(function (c) { return c === id; }).length;
      var none = used >= free(id);
      if (draft.cards.length < MAX_OFFER_CARDS && !none) draft.cards.push(id);
      refresh();
      if (none) error.textContent = 'No other copy of ' + card(id).name + ' is free.';
    }, giveNote, kept);

    function refresh() {
      chosenList.replaceChildren.apply(chosenList, draft.cards.map(function (id, i) {
        var item = el('li'), remove = button('mk-chip');
        remove.setAttribute('aria-label', 'Remove ' + card(id).name);
        remove.append(el('span', null, card(id).name), PD.icon('close'));
        remove.addEventListener('click', function () { draft.cards.splice(i, 1); refresh(); });
        item.appendChild(remove);
        return item;
      }));
      error.textContent = draft.coins > coins() ? shop.shortMessage(draft.coins) : '';
      summary.textContent = draft.coins || draft.cards.length
        ? goodsText(draft.coins, draft.cards) + ' will be set aside until ' + l.seller + ' answers.'
        : 'Offer coins, cards or both.';
    }

    var asked = l.kind === 'sale' ? fmt(l.price) + ' coins' : card(l.want).name;
    body.append(el('p', null, l.seller + ' asks ' + asked + ' for ' + card(l.card).name + '.'),
      numberField('Coins', 0, function (value) { draft.coins = value; refresh(); }), add, chosenList, summary, error);
    refresh();

    var sent = false;
    PD.openModal({
      title: 'Make an offer',
      body: body,
      className: 'mk-modal',
      // Repaint once focus is back on "Make an offer", so it moves to the chosen card.
      onClose: function () {
        if (!sent) return;
        paint();
        PD.toast('Offer sent to ' + l.seller + '.', 'success');
      },
      actions: [
        { label: 'Cancel' },
        { label: 'Send offer', variant: 'primary', onClick: function (close) {
          if (refused(l)) { close(); return; }
          if (!draft.coins && !draft.cards.length) { error.textContent = 'Add coins or a card before sending.'; return; }
          if (draft.coins > coins()) { error.textContent = shop.shortMessage(draft.coins); return; }
          pay(draft.coins);
          draft.cards.forEach(function (id) { move(id, -1); });
          state.offers.unshift({ id: 'p' + Date.now(), listing: l.id, coins: draft.coins, cards: draft.cards, status: 'waiting' });
          save();
          sent = true;
          close();
        } }
      ]
    });
    add.fill('');
  }

  function sellForm() {
    var active = state.listings.filter(function (l) { return l.seller === 'me' && l.status === 'active'; }).length;
    if (active >= MAX_LISTINGS) { PD.toast('You have ' + MAX_LISTINGS + ' active listings, the most allowed. Take one back first.', 'error'); return; }
    var ids = mineToGive();
    if (!ids.some(free)) { PD.toast('You have no card that can be listed.', 'error'); return; }
    var wanted = PD.data.cards.filter(tradable).map(function (c) { return c.id; }).sort(byRarity);
    var draft = { card: ids[0], qty: 1, mode: 'sale', ask: 'coins', price: 100, want: wanted[0], buyout: 0, hours: 24 };
    var body = el('div', 'mk-form'), rest = el('div', 'mk-form');
    var summary = el('p', 'pd-muted'), error = el('p', 'shop-reason');
    error.setAttribute('role', 'alert');

    var qty = numberField('Copies', 1, function (value) { draft.qty = value; refresh(); });
    qty.querySelector('input').min = 1;
    var mine = picker('Card to sell', ids, function (id) {
      draft.card = id;
      draft.qty = 1;
      qty.querySelector('input').value = 1;
      refresh();
    }, giveNote, kept);
    var head = el('div', 'mk-form__row');
    head.append(mine, qty);

    var mode = shop.segmented('How to sell', [['sale', 'Sell or trade'], ['auction', 'Auction']], draft.mode, function (value) {
      draft.mode = value;
      draw();
    });

    function draw() {
      rest.replaceChildren();
      if (draft.mode === 'sale') {
        rest.appendChild(shop.segmented('What you want', [['coins', 'For coins'], ['card', 'For a card']], draft.ask, function (value) {
          draft.ask = value;
          draw();
        }));
        if (draft.ask === 'coins') {
          rest.appendChild(numberField('Price for the whole listing', draft.price, function (value) { draft.price = value; refresh(); }));
        } else {
          var want = picker('Card you want', wanted, function (id) { draft.want = id; refresh(); }, function (id) { return 'You have ' + owned(id); });
          rest.appendChild(want);
          want.fill(draft.want);
        }
      } else {
        var row = el('div', 'mk-form__row mk-form__row--even');
        row.append(
          numberField('Starting price', draft.price, function (value) { draft.price = value; refresh(); }),
          numberField('Buy out, 0 for none', draft.buyout, function (value) { draft.buyout = value; refresh(); })
        );
        var time = el('div', 'mk-field');
        time.append(el('span', null, 'Lasts'), shop.segmented('Lasts', [[1, '1 h'], [12, '12 h'], [24, '24 h'], [48, '48 h']], draft.hours, function (value) { draft.hours = value; }));
        rest.append(row, time);
      }
      refresh();
    }

    function problem() {
      var most = free(draft.card);
      if (draft.qty < 1 || draft.qty > most) return most === 1 ? 'You can list only 1 copy.' : 'You can list 1 to ' + most + ' copies.';
      if (draft.mode === 'sale' && draft.ask === 'card') return draft.want === draft.card ? 'Ask for a different card.' : '';
      if (draft.price < 1) return 'Set a price of at least 1 coin.';
      if (draft.mode === 'auction' && draft.buyout && draft.buyout <= draft.price) return 'The buy out price has to be higher than the starting price.';
      return '';
    }
    function refresh() {
      qty.querySelector('input').max = free(draft.card);
      if (draft.mode === 'sale' && draft.ask === 'card') summary.textContent = 'You receive ' + card(draft.want).name + '. No coins change hands.';
      else summary.textContent = 'Market fee ' + Math.round(FEE * 100) + '%. ' + (draft.mode === 'auction' ? 'At the starting price' : 'When it sells') + ' you receive ' + fmt(draft.price - fee(draft.price)) + ' coins.';
      error.textContent = '';
    }

    body.append(head, mode, rest, summary, error);
    PD.openModal({
      title: 'Sell a card',
      body: body,
      className: 'mk-modal',
      actions: [
        { label: 'Cancel' },
        { label: 'Publish', variant: 'primary', onClick: function (close) {
          var wrong = problem();
          if (wrong) { error.textContent = wrong; return; }
          var kind = draft.mode === 'auction' ? 'auction' : draft.ask === 'card' ? 'trade' : 'sale';
          var listing = {
            id: 'u' + Date.now(), seller: 'me', card: draft.card, qty: draft.qty, kind: kind, status: 'active', offers: [],
            price: kind === 'trade' ? 0 : draft.price, want: draft.want,
            bid: 0, bidder: null, bids: 0, buyout: kind === 'auction' ? draft.buyout : 0,
            endsAt: Date.now() + (kind === 'auction' ? draft.hours : 48) * HOUR
          };
          move(draft.card, -draft.qty);
          state.listings.unshift(listing);
          save();
          close();
          list.selling = { page: 0, chosen: listing.id };
          $('t-selling').click();
          paint();
          PD.toast(card(draft.card).name + ' is in the market.', 'success');
        } }
      ]
    });
    mine.fill(draft.card);
    draw();
  }

  /* ---------- Chat with a seller ---------- */
  var talks = {};
  function chat(l) {
    var seller = l.seller;
    var talk = talks[l.id] = talks[l.id] || []; // the chat belongs to the listing (ADR-023)
    var body = el('div', 'mk-form');
    var log = el('ul', 'mk-chat');
    log.setAttribute('aria-live', 'polite');
    var form = el('form', 'mk-chat__send');
    var input = el('input', 'pd-input');
    input.maxLength = 280;
    input.placeholder = 'Write to ' + seller;
    input.setAttribute('aria-label', 'Message to ' + seller);
    var send = button('pd-btn pd-btn--sm', 'Send');
    send.type = 'submit';
    form.append(input, send);
    var safety = el('div', 'mk-safety');
    safety.append(
      el('small', null, 'Only an offer moves cards or coins. Never agree to give first.'),
      link('Report', function () { PD.toast('Report sent to the moderators.', 'info'); }),
      link('Block ' + seller, function () { PD.toast(seller + ' is blocked.', 'info'); })
    );

    function draw() {
      log.replaceChildren.apply(log, talk.length ? talk.map(function (m) {
        return el('li', m.me ? 'is-mine' : '', m.text);
      }) : [el('li', 'mk-chat__empty', 'Ask about ' + card(l.card).name + ' before you offer.')]);
      log.scrollTop = log.scrollHeight;
    }
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      talk.push({ me: true, text: text });
      input.value = '';
      draw();
      setTimeout(function () {
        talk.push({ me: false, text: 'Send me an offer and I will look at it.' });
        draw();
      }, 900);
    });

    body.append(log, form, safety);
    PD.openModal({ title: seller + ' · ' + card(l.card).name, body: body, className: 'mk-modal' });
    draw();
    input.focus();
  }

  /* ---------- Page ---------- */
  function paintBalance() {
    var held = state.offers.reduce(function (sum, o) { return sum + (o.status === 'waiting' ? o.coins : 0); }, 0) +
      state.listings.reduce(function (sum, l) { return sum + (l.status === 'active' && l.bidder === 'me' ? l.bid : 0); }, 0);
    var parts = [el('span', 'pd-muted', 'Balance'), shop.priceTag(coins())];
    if (held) parts.push(el('span', 'mk-held', fmt(held) + ' set aside'));
    $('balance').replaceChildren.apply($('balance'), parts);
  }

  // Repainting replaces the control that was just used; focus goes back to its successor.
  function paint() {
    var panel = document.activeElement.closest && document.activeElement.closest('[role="tabpanel"]');
    var key = document.activeElement.dataset.focus;
    paintBalance();
    paintBrowse();
    paintSelling();
    paintOffers();
    if (panel && key) {
      // When the control is gone (an accepted offer), focus stays on the chosen card or row.
      var next = panel.querySelector('[data-focus="' + key + '"]') || panel.querySelector('.mk-row[aria-pressed="true"], .mk-grid [aria-pressed="true"]');
      if (next) next.focus({ preventScroll: true });
    }
  }

  function resetFilters() {
    $('f-name').value = '';
    $('f-missing').checked = false;
    $('f-types').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    var modes = ['all', 'sale', 'trade', 'auction'];
    $('f-mode').querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-pressed', String(modes[i] === filter.mode)); });
  }

  PD.mountShell({ active: 'market' });
  state = PD.store.get('market', null);
  if (!state) seed();

  $('f-mode').appendChild(shop.segmented('Kind of listing', [['all', 'All'], ['sale', 'Buy'], ['trade', 'Trade'], ['auction', 'Auctions']], 'all', function (mode) {
    filter.mode = mode;
    filter.page = 0;
    paint();
  }));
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
      paint();
    });
    $('f-types').appendChild(b);
  });
  $('f-name').addEventListener('input', function (event) {
    filter.name = event.target.value.trim().toLowerCase();
    filter.page = 0;
    paint();
  });
  $('f-missing').addEventListener('change', function (event) {
    filter.missing = event.target.checked;
    filter.page = 0;
    paint();
  });
  $('sell').addEventListener('click', sellForm);
  $('reset').addEventListener('click', function () {
    shop.reset();
    seed();
    paint();
  });
  // Another tab changed the market: this one would write its old copy over it.
  window.addEventListener('storage', function (event) { if (event.key === 'pd:market') location.reload(); });

  settle();
  paint();
  setInterval(function () {
    if (settle()) paint();
    else document.querySelectorAll('.mk-clock').forEach(tickClock);
  }, 1000);
})(window.PD);
