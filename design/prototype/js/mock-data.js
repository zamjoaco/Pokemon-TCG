/*
 * Synthetic demo data for the prototype. Stats, texts and ownership are invented.
 * Exposes window.PD.data and window.PD.validateDeck(cardIds).
 *
 * Card shape:
 *   { id, number, set: 'XY1', name, supertype: 'Pokemon'|'Trainer'|'Energy', subtype,
 *     types: string[], hp: number|null, stage: 'Basic'|'Stage 1'|'Stage 2'|null,
 *     rarity: 'Common'|'Uncommon'|'Rare'|'Rare Holo'|'Rare Holo EX',
 *     attacks: [{ name, cost: string[], damage: string, text: string }],
 *     weakness: { type, value } | null, retreat: number, text: string }
 */
(function (PD) {
  'use strict';

  var TYPES = ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'darkness', 'metal', 'fairy', 'dragon', 'colorless'];
  var COST = { G: 'grass', R: 'fire', W: 'water', L: 'lightning', P: 'psychic', F: 'fighting', D: 'darkness', M: 'metal', Y: 'fairy', N: 'dragon', C: 'colorless' };
  var cards = [];
  var idByName = {};

  function add(card) {
    card.number = cards.length + 1;
    card.id = 'xy1-' + card.number;
    card.set = 'XY1';
    cards.push(card);
    idByName[card.name] = card.id;
  }

  // Attack tuple: [name, cost letters, damage, text]
  function pokemon(name, type, hp, stage, rarity, weakness, retreat, attacks) {
    add({
      name: name,
      supertype: 'Pokemon',
      subtype: /-EX$/.test(name) ? 'EX' : stage,
      types: [type],
      hp: hp,
      stage: stage,
      rarity: rarity,
      attacks: attacks.map(function (a) {
        return { name: a[0], cost: a[1].split('').map(function (c) { return COST[c]; }), damage: a[2], text: a[3] || '' };
      }),
      weakness: weakness ? { type: weakness, value: '×2' } : null,
      retreat: retreat,
      text: ''
    });
  }

  function other(supertype, name, subtype, rarity, types, text) {
    add({ name: name, supertype: supertype, subtype: subtype, types: types, hp: null, stage: null, rarity: rarity, attacks: [], weakness: null, retreat: 0, text: text });
  }

  pokemon('Venusaur-EX', 'grass', 180, 'Basic', 'Rare Holo EX', 'fire', 4, [['Poison Powder', 'GCC', '60', 'The Defending Pokémon is now Poisoned.'], ['Jungle Hammer', 'GGCC', '90', 'Heal 30 damage from this Pokémon.']]);
  pokemon('Weedle', 'grass', 50, 'Basic', 'Common', 'fire', 1, [['Multiply', 'G', '', 'Search your deck for a Weedle and put it onto your Bench.']]);
  pokemon('Kakuna', 'grass', 80, 'Stage 1', 'Uncommon', 'fire', 2, [['Stiffen', 'C', '', 'Flip a coin. If heads, prevent all damage done to this Pokémon next turn.']]);
  pokemon('Beedrill', 'grass', 120, 'Stage 2', 'Rare', 'fire', 0, [['Flash Needle', 'G', '40×', 'Flip 3 coins. This attack does 40 damage times the number of heads.']]);
  pokemon('Fennekin', 'fire', 60, 'Basic', 'Common', 'water', 1, [['Will-O-Wisp', 'RC', '20']]);
  pokemon('Braixen', 'fire', 90, 'Stage 1', 'Uncommon', 'water', 1, [['Flare', 'R', '20'], ['Flamethrower', 'RRC', '60', 'Discard an Energy attached to this Pokémon.']]);
  pokemon('Delphox', 'fire', 140, 'Stage 2', 'Rare Holo', 'water', 2, [['Blaze Ball', 'RC', '40+', 'Does 20 more damage for each Fire Energy attached to this Pokémon.']]);
  pokemon('Slugma', 'fire', 70, 'Basic', 'Common', 'water', 3, [['Live Coal', 'R', '10']]);
  pokemon('Magcargo', 'fire', 100, 'Stage 1', 'Uncommon', 'water', 4, [['Lava Plume', 'RCC', '80']]);
  pokemon('Froakie', 'water', 60, 'Basic', 'Common', 'grass', 1, [['Bounce', 'C', '10']]);
  pokemon('Frogadier', 'water', 80, 'Stage 1', 'Uncommon', 'grass', 1, [['Water Drip', 'C', '10'], ['Water Duplicates', 'WC', '', 'Search your deck for up to 3 Frogadier and put them onto your Bench.']]);
  pokemon('Greninja', 'water', 130, 'Stage 2', 'Rare Holo', 'grass', 1, [['Mist Slash', 'W', '50', 'This attack ignores Weakness and Resistance.']]);
  pokemon('Blastoise-EX', 'water', 180, 'Basic', 'Rare Holo EX', 'grass', 4, [['Rapid Spin', 'CCC', '60', 'Switch this Pokémon with 1 of your Benched Pokémon.'], ['Splash Bomb', 'WWCC', '120', 'Flip a coin. If tails, this Pokémon does 30 damage to itself.']]);
  pokemon('Pikachu', 'lightning', 60, 'Basic', 'Common', 'fighting', 1, [['Nuzzle', 'C', '', 'Flip a coin. If heads, the Defending Pokémon is now Paralyzed.'], ['Quick Attack', 'LC', '10+']]);
  pokemon('Raichu', 'lightning', 90, 'Stage 1', 'Rare', 'fighting', 1, [['Circle Circuit', 'LC', '20×', 'Does 20 damage times the number of your Benched Pokémon.']]);
  pokemon('Emolga', 'lightning', 70, 'Basic', 'Uncommon', 'lightning', 0, [['Static Shock', 'L', '20']]);
  pokemon('Phantump', 'psychic', 60, 'Basic', 'Common', 'darkness', 1, [['Ascension', 'C', '', 'Search your deck for a card that evolves from this Pokémon and evolve it.']]);
  pokemon('Trevenant', 'psychic', 110, 'Stage 1', 'Rare Holo', 'darkness', 2, [['Tree Slam', 'PCC', '60', 'Does 20 damage to 2 of your opponent\'s Benched Pokémon.']]);
  pokemon('Rhyhorn', 'fighting', 100, 'Basic', 'Common', 'grass', 3, [['Horn Attack', 'FCC', '50']]);
  pokemon('Rhydon', 'fighting', 120, 'Stage 1', 'Uncommon', 'grass', 3, [['Mega Horn', 'FFCC', '100']]);
  pokemon('Yveltal', 'darkness', 130, 'Basic', 'Rare Holo', 'lightning', 2, [['Oblivion Wing', 'DC', '30', 'Attach a Darkness Energy from your discard pile to a Benched Pokémon.'], ['Darkness Blade', 'DDC', '100', 'Flip a coin. If tails, this Pokémon can\'t attack next turn.']]);
  pokemon('Honedge', 'metal', 60, 'Basic', 'Common', 'fire', 2, [['Cut Up', 'MC', '30']]);
  pokemon('Doublade', 'metal', 90, 'Stage 1', 'Uncommon', 'fire', 2, [['Sword Dance', 'C', '', 'This Pokémon\'s attacks do 40 more damage next turn.'], ['Slash', 'MCC', '60']]);
  pokemon('Spritzee', 'fairy', 60, 'Basic', 'Common', 'metal', 1, [['Sweet Scent', 'Y', '', 'Heal 20 damage from 1 of your Pokémon.']]);
  pokemon('Aromatisse', 'fairy', 90, 'Stage 1', 'Rare Holo', 'metal', 2, [['Fairy Wind', 'YCC', '40']]);
  pokemon('Xerneas', 'fairy', 130, 'Basic', 'Rare Holo', 'metal', 2, [['Geomancy', 'Y', '', 'Choose 2 Benched Pokémon and attach a Fairy Energy to each of them.'], ['Rainbow Spear', 'YYC', '100', 'Discard an Energy attached to this Pokémon.']]);
  pokemon('Goomy', 'dragon', 50, 'Basic', 'Uncommon', 'fairy', 2, [['Bubble', 'WC', '20', 'Flip a coin. If heads, the Defending Pokémon is now Paralyzed.']]);
  pokemon('Fletchling', 'colorless', 60, 'Basic', 'Common', 'lightning', 1, [['Me First', 'C', '', 'Draw a card.'], ['Peck', 'CC', '20']]);
  pokemon('Snorlax', 'colorless', 130, 'Basic', 'Rare', 'fighting', 4, [['Body Slam', 'CCCC', '80', 'Flip a coin. If heads, the Defending Pokémon is now Paralyzed.']]);

  other('Trainer', 'Professor Sycamore', 'Supporter', 'Uncommon', [], 'Discard your hand and draw 7 cards.');
  other('Trainer', 'Shauna', 'Supporter', 'Uncommon', [], 'Shuffle your hand into your deck. Then draw 5 cards.');
  other('Trainer', 'Roller Skates', 'Item', 'Uncommon', [], 'Flip a coin. If heads, draw 3 cards.');
  other('Trainer', 'Great Ball', 'Item', 'Uncommon', [], 'Look at the top 7 cards of your deck. You may take a Pokémon from there into your hand.');
  other('Trainer', 'Super Potion', 'Item', 'Uncommon', [], 'Heal 60 damage from 1 of your Pokémon, then discard an Energy from it.');
  other('Trainer', 'Evosoda', 'Item', 'Uncommon', [], 'Search your deck for a card that evolves from 1 of your Pokémon and evolve it.');
  other('Trainer', 'Muscle Band', 'Tool', 'Uncommon', [], 'The attacks of the Pokémon this card is attached to do 20 more damage.');
  other('Trainer', 'Shadow Circle', 'Stadium', 'Uncommon', [], 'Each Pokémon with any Darkness Energy attached has no Weakness.');

  ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'darkness', 'metal', 'fairy'].forEach(function (type) {
    var label = type.charAt(0).toUpperCase() + type.slice(1);
    other('Energy', label + ' Energy', 'Basic', 'Common', [type], 'Provides 1 ' + label + ' Energy.');
  });
  other('Energy', 'Double Colorless Energy', 'Special', 'Uncommon', ['colorless'], 'Provides 2 Colorless Energy.');
  other('Energy', 'Rainbow Energy', 'Special', 'Rare Holo', ['colorless'], 'Provides 1 Energy of any type. When attached from your hand, put 1 damage counter on that Pokémon.');

  var cardsById = {};
  cards.forEach(function (c) { cardsById[c.id] = c; });

  // Deck list written as { 'Card name': copies }.
  function list(spec) {
    var ids = [];
    Object.keys(spec).forEach(function (name) {
      for (var i = 0; i < spec[name]; i++) ids.push(idByName[name]);
    });
    return ids;
  }

  var decks = [
    { id: 'deck-blaze', name: 'Blaze Rush', coverType: 'fire', updatedAt: '2026-12-20', cardIds: list({ 'Fennekin': 4, 'Braixen': 3, 'Delphox': 3, 'Slugma': 3, 'Magcargo': 2, 'Fletchling': 3, 'Professor Sycamore': 4, 'Shauna': 4, 'Roller Skates': 4, 'Great Ball': 4, 'Muscle Band': 3, 'Super Potion': 3, 'Evosoda': 3, 'Double Colorless Energy': 3, 'Fire Energy': 14 }) },
    { id: 'deck-tide', name: 'Tidal Control', coverType: 'water', updatedAt: '2026-12-18', cardIds: list({ 'Froakie': 4, 'Frogadier': 3, 'Greninja': 3, 'Blastoise-EX': 2, 'Snorlax': 2, 'Professor Sycamore': 4, 'Shauna': 3, 'Great Ball': 4, 'Roller Skates': 3, 'Super Potion': 4, 'Evosoda': 4, 'Double Colorless Energy': 4, 'Water Energy': 20 }) },
    { id: 'deck-thorn', name: 'Thorn Garden', coverType: 'grass', updatedAt: '2026-12-12', cardIds: list({ 'Venusaur-EX': 3, 'Weedle': 4, 'Kakuna': 3, 'Beedrill': 3, 'Professor Sycamore': 4, 'Shauna': 4, 'Great Ball': 4, 'Evosoda': 4, 'Muscle Band': 3, 'Double Colorless Energy': 2, 'Rainbow Energy': 2, 'Grass Energy': 24 }) },
    { id: 'deck-glitter', name: 'Glitter Draft', coverType: 'fairy', updatedAt: '2026-12-21', cardIds: list({ 'Spritzee': 4, 'Aromatisse': 3, 'Xerneas': 3, 'Professor Sycamore': 4, 'Shadow Circle': 2, 'Fairy Energy': 18 }) }
  ];

  // Cards not listed below are owned 4 times (basic energy: 40).
  var overrides = {
    'Venusaur-EX': 3, 'Blastoise-EX': 2, 'Delphox': 3, 'Greninja': 3, 'Magcargo': 2, 'Snorlax': 2, 'Pikachu': 2, 'Raichu': 0,
    'Emolga': 1, 'Phantump': 1, 'Trevenant': 0, 'Rhyhorn': 2, 'Rhydon': 1, 'Yveltal': 0, 'Honedge': 3, 'Doublade': 0,
    'Aromatisse': 3, 'Xerneas': 3, 'Goomy': 0, 'Shadow Circle': 2, 'Rainbow Energy': 2
  };
  var collection = {};
  cards.forEach(function (c) {
    collection[c.id] = c.name in overrides ? overrides[c.name] : (c.supertype === 'Energy' && c.subtype === 'Basic' ? 40 : 4);
  });

  var profile = { name: 'Riley', avatar: 'ember', level: 14, xp: 620, xpToNext: 1000, coins: 2450, rank: 'Gold II', wins: 42, losses: 31, streak: 3, favoriteType: 'fire' };

  function match(id, date, opponent, avatar, deckId, result, minutes, turns, prizesTaken, prizesLost, coins, xp) {
    return { id: id, date: date, opponent: opponent, opponentAvatar: avatar, deckId: deckId, result: result, minutes: minutes, turns: turns, prizesTaken: prizesTaken, prizesLost: prizesLost, coins: coins, xp: xp };
  }
  var history = [
    match('m8', '2026-12-21', 'Nova', 'volt', 'deck-blaze', 'win', 18, 14, 6, 3, 120, 90),
    match('m7', '2026-12-20', 'Kai', 'ripple', 'deck-blaze', 'win', 24, 19, 6, 5, 120, 90),
    match('m6', '2026-12-20', 'Mika', 'sprout', 'deck-tide', 'win', 16, 11, 6, 1, 130, 95),
    match('m5', '2026-12-19', 'Theo', 'dusk', 'deck-tide', 'loss', 29, 22, 4, 6, 30, 35),
    match('m4', '2026-12-17', 'Ari', 'ember', 'deck-thorn', 'win', 21, 16, 6, 4, 120, 90),
    match('m3', '2026-12-15', 'Sol', 'volt', 'deck-blaze', 'loss', 14, 9, 2, 6, 25, 30),
    match('m2', '2026-12-14', 'Juno', 'ripple', 'deck-thorn', 'loss', 33, 25, 5, 6, 35, 40),
    match('m1', '2026-12-12', 'Nova', 'volt', 'deck-thorn', 'win', 19, 13, 6, 2, 120, 90)
  ];

  function badge(id, name, description, icon, unlocked, progress, goal) {
    return { id: id, name: name, description: description, icon: icon, unlocked: unlocked, progress: progress, goal: goal };
  }
  var badges = [
    badge('first-win', 'First Victory', 'Win your first match.', 'colorless', true, 1, 1),
    badge('streak-3', 'On a Roll', 'Win 3 matches in a row.', 'fire', true, 3, 3),
    badge('deck-builder', 'Architect', 'Save a legal 60-card deck.', 'metal', true, 1, 1),
    badge('collector-50', 'Collector', 'Own 50 different cards.', 'grass', false, 42, 50),
    badge('evolver', 'Evolver', 'Evolve 100 Pokémon.', 'psychic', true, 100, 100),
    badge('energizer', 'Energizer', 'Attach 500 Energy cards.', 'lightning', false, 388, 500),
    badge('perfect', 'Flawless', 'Win without losing a prize card.', 'fairy', false, 0, 1),
    badge('veteran', 'Veteran', 'Play 100 matches.', 'fighting', false, 73, 100),
    badge('night-owl', 'Night Owl', 'Win 10 matches after midnight.', 'darkness', false, 6, 10),
    badge('champion', 'Champion', 'Reach the Master rank.', 'dragon', false, 0, 1)
  ];

  function room(id, name, host, avatar, level, mode, deckType, status, minutesAgo) {
    return { id: id, name: name, host: host, hostAvatar: avatar, hostLevel: level, mode: mode, deckType: deckType, status: status, players: 1, capacity: 2, minutesAgo: minutesAgo };
  }
  var rooms = [
    room('r1', 'Friendly fire', 'Nova', 'volt', 17, 'casual', 'fire', 'open', 1),
    room('r2', 'Ranked ladder', 'Kai', 'ripple', 22, 'ranked', 'water', 'open', 2),
    room('r3', 'New players welcome', 'Mika', 'sprout', 3, 'casual', 'grass', 'open', 4),
    room('r4', 'Night duel', 'Theo', 'dusk', 31, 'ranked', 'darkness', 'open', 6),
    room('r5', 'Practice with friends', 'Ari', 'ember', 9, 'casual', 'fairy', 'private', 8),
    room('r6', 'Quick match', 'Juno', 'ripple', 12, 'casual', 'lightning', 'open', 11)
  ];

  // status: 'online' | 'match' | 'offline'; unread counts the newest messages from them.
  function friend(id, name, avatar, status, lastSeen, unread, messages) {
    return { id: id, name: name, avatar: avatar, status: status, lastSeen: lastSeen, unread: unread,
      messages: messages.map(function (m) { return { from: m[0], at: m[1], text: m[2] }; }) };
  }
  var friends = [
    friend('nova', 'Nova', 'volt', 'online', '', 2, [
      ['them', '2026-12-25T21:14:00', 'GG earlier. That Delphox hit hard.'],
      ['me', '2026-12-25T21:16:00', 'Thanks! Rematch tomorrow?'],
      ['them', '2026-12-26T10:02:00', 'Yes. I changed two cards.'],
      ['them', '2026-12-26T10:03:00', 'Bring your water deck.']
    ]),
    friend('mika', 'Mika', 'sprout', 'online', '', 0, [
      ['me', '2026-12-24T19:40:00', 'Welcome to the game!'],
      ['them', '2026-12-24T19:42:00', 'Thanks, still learning how Stadium cards work.']
    ]),
    friend('kai', 'Kai', 'ripple', 'match', '', 0, [
      ['them', '2026-12-23T22:05:00', 'Ranked tonight?']
    ]),
    friend('theo', 'Theo', 'dusk', 'offline', '2 h ago', 0, [
      ['them', '2026-12-19T23:51:00', 'That last Prize was close.']
    ]),
    friend('ari', 'Ari', 'ember', 'offline', 'yesterday', 0, []),
    friend('juno', 'Juno', 'ripple', 'offline', '3 days ago', 0, [])
  ];

  PD.data = {
    friends: friends,
    types: TYPES,
    cards: cards,
    cardsById: cardsById,
    getCard: function (id) { return cardsById[id] || null; },
    collection: collection,
    decks: decks,
    profile: profile,
    history: history,
    badges: badges,
    rooms: rooms
  };

  PD.validateDeck = function (cardIds) {
    var errors = [];
    var copies = {};
    var hasBasic = false;
    cardIds.forEach(function (id) {
      var c = cardsById[id];
      if (!c) { errors.push('Unknown card: ' + id + '.'); return; }
      if (c.supertype === 'Pokemon' && c.stage === 'Basic') hasBasic = true;
      if (!(c.supertype === 'Energy' && c.subtype === 'Basic')) copies[c.name] = (copies[c.name] || 0) + 1;
    });
    if (cardIds.length !== 60) errors.push('A deck needs exactly 60 cards, this one has ' + cardIds.length + '.');
    Object.keys(copies).forEach(function (name) {
      if (copies[name] > 4) errors.push('Only 4 copies of ' + name + ' are allowed, this deck has ' + copies[name] + '.');
    });
    if (!hasBasic) errors.push('Add at least one Basic Pokémon.');
    return { valid: errors.length === 0, total: cardIds.length, errors: errors };
  };
})(window.PD = window.PD || {});
