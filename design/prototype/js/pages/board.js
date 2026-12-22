/*
 * Match board mock. A scripted demo match to judge layout and interaction.
 * The rules here are only enough to show the states: the real ones live in the backend engine.
 */
(function (PD) {
  'use strict';

  var stage = document.getElementById('stage');
  var live = document.getElementById('live');
  var PREVIOUS = { 'Kakuna': 'Weedle', 'Beedrill': 'Kakuna', 'Braixen': 'Fennekin', 'Delphox': 'Braixen', 'Magcargo': 'Slugma', 'Frogadier': 'Froakie', 'Greninja': 'Frogadier', 'Raichu': 'Pikachu', 'Trevenant': 'Phantump' };
  var PHASES = ['Draw', 'Main', 'Attack', 'Between turns'];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function card(name) { return PD.data.cards.find(function (c) { return c.name === name; }); }
  function mon(name, extra) { return Object.assign({ card: card(name), damage: 0, energy: [], tool: null, rotation: null, burned: false, poisoned: false, entered: 1 }, extra); }

  var me = {
    name: PD.getProfile().name, prizes: 4, deck: 31, discard: 9,
    active: mon('Delphox', { damage: 30, energy: ['fire', 'fire'], burned: true }),
    bench: [mon('Fennekin'), mon('Slugma', { energy: ['fire'] }), mon('Pikachu', { entered: 7 })],
    hand: ['Fire Energy', 'Braixen', 'Raichu', 'Froakie', 'Muscle Band', 'Shadow Circle', 'Professor Sycamore'].map(card)
  };
  var foe = {
    name: 'Nova', avatar: 'volt', level: 17, rank: 'Gold I', wins: 58, losses: 40, favorite: 'water', prizes: 3, deck: 27, discard: 14, hand: 5,
    active: mon('Greninja', { damage: 30, energy: ['water'], rotation: 'paralyzed', burned: true, poisoned: true }),
    bench: [mon('Froakie'), mon('Phantump', { energy: ['psychic'] }), mon('Honedge', { damage: 20 })]
  };
  var game = { turn: 7, phase: 1, mine: true, attached: false, supporter: false, retreated: false, stadium: null, over: false };
  var log = [
    { turn: 6, text: 'Nova attached Water Energy to Greninja.' },
    { turn: 6, text: 'Delphox used Blaze Ball: Greninja took 30 damage.' },
    { turn: 6, text: 'Greninja is Paralyzed, Burned and Poisoned.' },
    { turn: 7, text: 'You drew a card.' }
  ];
  // The lobby says who the duel is against; opened directly, the board keeps the demo opponent.
  Object.assign(foe, PD.store.get('duel', {}));
  log[0].text = foe.name + ' attached Water Energy to Greninja.';
  var notices = el('div', 'bd-notices');
  notices.setAttribute('aria-hidden', 'true'); // #live already announces each event
  stage.parentNode.appendChild(notices);
  var lastKey = null; // card that opened the menu, to give focus back to it
  var shownHp = new Map(); // bar width last drawn for each Pokemon, so it can animate from there
  var targeting = null; // { label, valid: [mon|'bench'|'stadium'], apply(target) }
  var menu = null;
  var logOpen = false;

  function say(text) {
    log.push({ turn: game.turn, text: text });
    live.textContent = text;
    var notice = el('p', null, text);
    notices.appendChild(notice);
    while (notices.children.length > 3) notices.firstChild.remove();
    setTimeout(function () { notice.remove(); }, 2600);
  }

  function clearConditions(m) { m.rotation = null; m.burned = m.poisoned = false; }
  function stuck(m) { return m.rotation === 'asleep' || m.rotation === 'paralyzed'; }
  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function conditions(m) { return [m.rotation, m.burned && 'burned', m.poisoned && 'poisoned'].filter(Boolean); }

  function mine() { return [me.active].concat(me.bench).filter(Boolean); }
  function drop(cardData) { me.hand.splice(me.hand.indexOf(cardData), 1); }

  // Why a cost cannot be paid, or '' when it can.
  function missing(cost, energy) {
    var pool = energy.slice();
    var short = null;
    cost.filter(function (t) { return t !== 'colorless'; }).forEach(function (type) {
      var at = pool.indexOf(type);
      if (at < 0) short = type;
      else pool.splice(at, 1);
    });
    if (short) return 'You need more ' + short + ' Energy.';
    var lack = cost.length - energy.length;
    return lack > 0 ? 'You need ' + lack + ' more Energy.' : '';
  }

  function turnBlock() {
    if (game.over) return 'The match is over.';
    return game.mine ? '' : 'Wait for your turn.';
  }

  /* ---------- What each card can do ---------- */
  function choose(label, valid, apply) {
    targeting = { label: label, valid: valid, apply: apply };
    menu = null;
    render();
    var first = stage.querySelector('.is-target button, button.is-target, .is-target');
    if (first) first.focus();
  }

  function playAction(c) {
    var block = turnBlock();
    var targets;
    if (c.supertype === 'Energy') {
      targets = mine();
      return { label: 'Attach', block: block || (game.attached ? 'You already attached an Energy this turn.' : ''), targets: targets, apply: function (t) {
        t.energy.push(c.types[0]); game.attached = true; drop(c); say('You attached ' + c.name + ' to ' + t.card.name + '.');
      } };
    }
    if (c.supertype === 'Pokemon' && c.stage === 'Basic') {
      return { label: 'Put on Bench', block: block || (me.bench.length >= 5 ? 'Your Bench is full.' : ''), targets: ['bench'], direct: true, apply: function () {
        me.bench.push(mon(c.name, { entered: game.turn })); drop(c); say('You put ' + c.name + ' on your Bench.');
      } };
    }
    if (c.supertype === 'Pokemon') {
      var base = mine().filter(function (m) { return m.card.name === PREVIOUS[c.name]; });
      targets = base.filter(function (m) { return m.entered < game.turn; });
      var why = !base.length ? 'You have no ' + PREVIOUS[c.name] + ' in play.' : !targets.length ? PREVIOUS[c.name] + ' entered play this turn.' : '';
      return { label: 'Evolve', block: block || why, targets: targets, apply: function (t) {
        var from = t.card.name;
        t.card = c; t.entered = game.turn; clearConditions(t); drop(c); say(from + ' evolved into ' + c.name + '.');
      } };
    }
    if (c.subtype === 'Tool') {
      targets = mine().filter(function (m) { return !m.tool; });
      return { label: 'Attach', block: block || (targets.length ? '' : 'All your Pokémon already have a Tool.'), targets: targets, apply: function (t) {
        t.tool = c.name; drop(c); say('You attached ' + c.name + ' to ' + t.card.name + '.');
      } };
    }
    if (c.subtype === 'Stadium') {
      return { label: 'Play Stadium', block: block, targets: ['stadium'], direct: true, apply: function () {
        game.stadium = c; drop(c); say('You played ' + c.name + '.');
      } };
    }
    return { label: 'Play ' + c.subtype, block: block || (c.subtype === 'Supporter' && game.supporter ? 'You already played a Supporter this turn.' : ''), targets: ['stadium'], direct: true, anywhere: true, apply: function () {
      drop(c);
      if (c.name === 'Professor Sycamore') {
        me.discard += me.hand.length + 1;
        me.hand = ['Fire Energy', 'Slugma', 'Great Ball', 'Delphox', 'Fire Energy', 'Super Potion', 'Weedle'].map(card);
        me.deck -= 7;
      } else me.discard += 1;
      if (c.subtype === 'Supporter') game.supporter = true;
      say('You played ' + c.name + '.');
    } };
  }

  function play(c, target) {
    var action = playAction(c);
    action.apply(target);
    targeting = null;
    menu = null;
    render();
  }

  function startPlay(c) {
    var action = playAction(c);
    if (action.direct) return play(c);
    choose(action.label + ' ' + c.name + ': choose a Pokémon', action.targets, function (t) { play(c, t); });
  }

  function retreatOption() {
    var active = me.active;
    var block = turnBlock() ||
      (game.retreated ? 'You already retreated this turn.' :
        stuck(active) ? 'A Pokémon that is ' + active.rotation + ' cannot retreat.' :
        !me.bench.length ? 'Your Bench is empty.' :
        active.energy.length < active.card.retreat ? 'You need ' + (active.card.retreat - active.energy.length) + ' more Energy.' : '');
    return { title: 'Retreat', note: 'Discards ' + active.card.retreat + ' Energy', block: block, run: function () {
      choose('Retreat: choose your new Active', me.bench, function (next) {
        active.energy.splice(0, active.card.retreat);
        clearConditions(active);
        me.bench.splice(me.bench.indexOf(next), 1, active);
        me.active = next;
        game.retreated = true;
        targeting = null;
        say(active.card.name + ' retreated. ' + next.card.name + ' is now Active.');
        render();
      });
    } };
  }

  function options(entry) {
    var list = [];
    if (entry.hand) {
      var action = playAction(entry.hand);
      list.push({ title: action.label, block: action.block, run: function () { startPlay(entry.hand); } });
    } else if (entry.mon === me.active) {
      me.active.card.attacks.forEach(function (attack) {
        var blocked = turnBlock() ||
          (stuck(me.active) ? me.active.card.name + ' is ' + me.active.rotation + '.' : missing(attack.cost, me.active.energy));
        list.push({ title: attack.name, cost: attack.cost, damage: attack.damage, note: attack.text, block: blocked, run: function () { strike(attack); } });
      });
      list.push(retreatOption());
    }
    return list;
  }

  /* ---------- Turn flow ---------- */
  function hurt(target, amount) { target.damage = Math.min(target.card.hp, target.damage + amount); }
  function prizesFor(target) { return target.card.subtype === 'EX' ? 2 : 1; }

  function finish(won, reason) {
    game.over = true;
    render();
    PD.openModal({ title: won ? 'Victory' : 'Defeat', body: reason, actions: [
      { label: 'Back to lobby', variant: 'primary', onClick: function () { window.location.href = 'lobby.html'; } },
      { label: 'Play again', onClick: function () { window.location.reload(); } }
    ] });
  }

  function strike(attack) {
    var damage = parseInt(attack.damage, 10) || 0;
    if (attack.name === 'Blaze Ball') damage += 20 * me.active.energy.filter(function (t) { return t === 'fire'; }).length;
    if (damage && me.active.tool === 'Muscle Band') damage += 20;
    if (foe.active.card.weakness && foe.active.card.weakness.type === me.active.card.types[0]) damage *= 2;
    menu = null;
    game.phase = 2;
    game.mine = false;
    hurt(foe.active, damage);
    say(me.active.card.name + ' used ' + attack.name + (damage ? ': ' + foe.active.card.name + ' took ' + damage + ' damage.' : '.'));
    if (knockOutFoe()) return;
    render();
    setTimeout(betweenTurns, 900);
  }

  // True when the knockout ended the match.
  function knockOutFoe() {
    var fallen = foe.active;
    if (!fallen || fallen.damage < fallen.card.hp) return false;
    me.prizes = Math.max(0, me.prizes - prizesFor(fallen));
    foe.discard += 1;
    for (var i = 0; i < prizesFor(fallen); i++) me.hand.push(card('Great Ball'));
    foe.active = foe.bench.shift() || null;
    say(fallen.card.name + ' was Knocked Out. You took a Prize card.');
    if (me.prizes && foe.active) return false;
    finish(true, me.prizes ? foe.name + ' has no Pok\u00e9mon left.' : 'You took your last Prize card.');
    return true;
  }

  // Poisoned, then Burned, then Asleep, as the rules order it.
  function checkup(m) {
    if (m.poisoned) { hurt(m, 10); say(m.card.name + ' is Poisoned: 10 damage.'); }
    if (m.burned) { hurt(m, 20); say(m.card.name + ' is Burned: 20 damage.'); }
    if (m.rotation === 'asleep') { m.rotation = null; say(m.card.name + ' woke up (heads).'); }
  }

  function betweenTurns() {
    game.phase = 3;
    // Paralysis ends after its owner's turn, and only mine just finished.
    if (me.active.rotation === 'paralyzed') me.active.rotation = null;
    checkup(me.active);
    checkup(foe.active);
    if (knockOutFoe()) return;
    render();
    if (me.active.damage >= me.active.card.hp) return knockedOut(foeTurn);
    setTimeout(foeTurn, 900);
  }

  function foeTurn() {
    var attack = foe.active.card.attacks[0];
    var damage = parseInt(attack.damage, 10) || 0;
    game.phase = 2;
    if (stuck(foe.active)) {
      say(foe.active.card.name + ' is ' + foe.active.rotation + ' and cannot attack.');
      if (foe.active.rotation === 'paralyzed') foe.active.rotation = null;
    } else {
      hurt(me.active, damage);
      say(foe.name + ': ' + foe.active.card.name + ' used ' + attack.name + (damage ? ', ' + damage + ' damage.' : '.'));
    }
    render();
    setTimeout(function () {
      if (me.active.damage >= me.active.card.hp) return knockedOut(myTurn);
      myTurn();
    }, 900);
  }

  function knockedOut(then) {
    var fallen = me.active;
    foe.prizes = Math.max(0, foe.prizes - prizesFor(fallen));
    me.discard += 1;
    me.active = null;
    say(fallen.card.name + ' was Knocked Out.');
    if (!foe.prizes || !me.bench.length) return finish(false, foe.prizes ? 'You have no Pokémon left.' : foe.name + ' took the last Prize card.');
    choose('Choose your new Active Pokémon', me.bench, function (next) {
      me.bench.splice(me.bench.indexOf(next), 1);
      me.active = next;
      targeting = null;
      say(next.card.name + ' is now Active.');
      render();
      setTimeout(then, 600);
    });
    targeting.forced = true;
    render();
  }

  function myTurn() {
    game.turn += 1;
    game.mine = true;
    game.phase = 1;
    game.attached = game.supporter = game.retreated = false;
    me.deck -= 1;
    me.hand.push(card('Fire Energy'));
    say('Your turn. You drew a card.');
    render();
  }

  /* ---------- Drawing ---------- */
  function activate(entry, anchor) {
    if (targeting) {
      var target = entry.mon;
      if (target && targeting.valid.indexOf(target) >= 0) targeting.apply(target);
      return;
    }
    // Nothing to do with this card: go straight to reading it.
    if (!options(entry).length) { menu = null; render(); PD.openCardModal(entry.hand || entry.mon.card); return; }
    var box = anchor.getBoundingClientRect();
    var base = stage.getBoundingClientRect();
    var scale = base.width / 1310;
    lastKey = anchor.dataset.key;
    menu = { entry: entry, key: anchor.dataset.key, x: (box.left - base.left) / scale, y: (box.top - base.top) / scale, w: box.width / scale };
    render();
    var first = stage.querySelector('.bd-option:not([aria-disabled]), .bd-eye');
    if (first) first.focus();
  }

  function sized(c, width, key, entry, dragCard) {
    var node = PD.renderCard(c, { size: 'md', draggable: !!dragCard });
    node.style.setProperty('--card-w', width + 'px');
    node.dataset.key = key;
    node.addEventListener('click', function () { activate(entry, node); });
    if (dragCard) node.addEventListener('dragstart', function () {
      var action = playAction(dragCard);
      menu = null;
      var open = stage.querySelector('.bd-menu');
      if (open) open.remove();
      if (action.block) { PD.toast(action.block); return; }
      // Highlight in place: re-rendering would cancel the drag.
      targeting = { label: '', valid: action.targets, card: dragCard, apply: function (t) { play(dragCard, t); } };
      stage.classList.add('is-targeting');
      stage.querySelectorAll('[data-drop]').forEach(function (spot) {
        if (action.anywhere || action.targets.indexOf(spot.target) >= 0) spot.classList.add('is-target');
      });
    });
    if (dragCard) node.addEventListener('dragend', function () {
      if (targeting && targeting.card) { targeting = null; render(); }
    });
    return node;
  }

  function dropSpot(node, target) {
    node.setAttribute('data-drop', '');
    node.target = target;
    node.addEventListener('dragover', function (event) { if (node.classList.contains('is-target')) event.preventDefault(); });
    node.addEventListener('drop', function (event) {
      event.preventDefault();
      if (targeting && targeting.card) targeting.apply(target);
    });
    if (targeting && targeting.valid.indexOf(target) >= 0) node.classList.add('is-target');
    return node;
  }

  function monView(m, className, width, key) {
    var box = el('div', 'bd-mon ' + className);
    var frame = el('div', 'bd-mon__card');
    // Only the card turns: energy, HP and tags stay upright.
    var turn = el('div', 'bd-mon__turn');
    if (m.rotation) frame.dataset.rotation = m.rotation;
    turn.appendChild(sized(m.card, width, key, { mon: m }));
    // Decorative: every condition is also written below the card.
    conditions(m).forEach(function (name) {
      var fx = el('div', 'bd-fx bd-fx--' + name);
      fx.setAttribute('aria-hidden', 'true');
      for (var p = 0; p < 3; p++) fx.appendChild(el('i', null, name === 'asleep' ? 'Z' : name === 'confused' ? '?' : ''));
      turn.appendChild(fx);
    });
    frame.appendChild(turn);
    var energy = el('div', 'bd-mon__energy');
    m.energy.forEach(function (type) { energy.appendChild(PD.typeIcon(type)); });
    frame.appendChild(energy);
    var info = el('div', 'bd-mon__info');
    var left = m.card.hp - m.damage;
    var hp = el('div', 'bd-mon__hp');
    if (width > 100) hp.appendChild(el('span', null, m.card.name));
    hp.appendChild(el('span', null, left + '/' + m.card.hp));
    var bar = el('div', 'bd-bar' + (left <= m.card.hp * 0.35 ? ' is-low' : ''));
    var fill = el('i');
    var share = 100 * left / m.card.hp;
    fill.style.width = (shownHp.has(m) ? shownHp.get(m) : share) + '%';
    fill.dataset.to = share;
    shownHp.set(m, share);
    bar.appendChild(fill);
    var tags = el('div', 'bd-mon__tags');
    if (m.tool) tags.appendChild(el('span', 'bd-tag', width > 100 ? m.tool : 'Tool'));
    conditions(m).forEach(function (name) { tags.appendChild(el('span', 'bd-tag bd-tag--condition', capital(name))); });
    info.append(hp, bar, tags);
    box.append(frame, info);
    return dropSpot(box, m);
  }

  function benchView(side, list, className, width) {
    var row = el('div', 'bd-bench ' + className);
    row.setAttribute('aria-label', side + ' Bench');
    row.appendChild(el('span', 'bd-bench__label', list === me.bench ? 'Your bench' : foe.name + '\u2019s bench'));
    for (var i = 0; i < 5; i++) {
      if (list[i]) row.appendChild(monView(list[i], '', width, side + i));
      else if (list === me.bench) row.appendChild(dropSpot(el('div', 'bd-slot', 'Bench'), 'bench'));
      else row.appendChild(el('div', 'bd-slot', 'Bench'));
    }
    return row;
  }

  function plate(player, className, hand) {
    var isMe = player === me;
    var box = el('section', 'bd-plate ' + className);
    box.setAttribute('aria-label', isMe ? 'You' : player.name);
    var name = el(isMe ? 'div' : 'button', 'bd-plate__name');
    name.appendChild(PD.avatar(isMe ? PD.getProfile().avatar : player.avatar, 32));
    name.appendChild(el('span', null, isMe ? 'You' : player.name));
    if (!isMe) {
      name.type = 'button';
      name.dataset.key = 'foe-profile';
      name.setAttribute('aria-label', player.name + ': view profile');
      name.addEventListener('click', foeProfile);
    }
    if (game.mine === isMe && !game.over) name.appendChild(el('span', 'pd-badge', 'Turn'));
    var prizes = el('div', 'bd-prizes');
    prizes.setAttribute('role', 'img');
    prizes.setAttribute('aria-label', player.prizes + ' Prize cards left');
    for (var i = 0; i < 6; i++) prizes.appendChild(el('span', 'bd-prize' + (i < player.prizes ? '' : ' is-taken')));
    prizes.appendChild(el('small', null, player.prizes + ' prizes left'));
    var counts = el('dl', 'bd-counts');
    [['In hand', hand], ['In deck', player.deck], ['Discarded', player.discard]].forEach(function (pair) {
      var item = el('div');
      item.append(el('dt', null, pair[0]), el('dd', null, pair[1]));
      counts.appendChild(item);
    });
    box.append(name, prizes, counts);
    return box;
  }

  function foeProfile() {
    var body = el('div', 'bd-profile');
    var facts = el('dl', 'bd-counts');
    // A bot only has a level: no rank, record or favorite type.
    var rows = [['Level', foe.level]];
    if (!foe.bot) rows.push(['Rank', foe.rank], ['Wins', foe.wins], ['Losses', foe.losses]);
    rows.forEach(function (pair) {
      var item = el('div');
      item.append(el('dt', null, pair[0]), el('dd', null, pair[1]));
      facts.appendChild(item);
    });
    var favorite = el('p', 'pd-row', 'Favorite type');
    favorite.appendChild(PD.typeIcon(foe.favorite));
    body.append(PD.avatar(foe.avatar, 80), facts);
    if (!foe.bot) body.appendChild(favorite);
    PD.openModal({ title: foe.name, body: body });
  }

  /* ---------- Settings ---------- */
  // ponytail: the mock only stores these; language and volume get wired in the real frontend.
  function settings() { return Object.assign({ language: 'en', music: 60, effects: 80, animations: true }, PD.store.get('settings', {})); }

  function openSettings() {
    var current = settings();
    var body = el('div', 'pd-stack');
    function field(label, control, key, prop) {
      var row = el('label', 'bd-setting');
      control[prop] = current[key];
      control.addEventListener('change', function () {
        var next = settings();
        next[key] = control[prop];
        PD.store.set('settings', next);
        stage.classList.toggle('no-motion', !next.animations);
      });
      row.append(el('span', null, label), control);
      body.appendChild(row);
    }
    var language = el('select', 'pd-select');
    [['es', 'Espa\u00f1ol'], ['en', 'English']].forEach(function (pair) {
      var option = el('option', null, pair[1]);
      option.value = pair[0];
      language.appendChild(option);
    });
    field('Language', language, 'language', 'value');
    [['Music volume', 'music'], ['Effects volume', 'effects']].forEach(function (pair) {
      var range = el('input');
      range.type = 'range';
      range.min = 0;
      range.max = 100;
      field(pair[0], range, pair[1], 'value');
    });
    var motion = el('input');
    motion.type = 'checkbox';
    field('Card animations', motion, 'animations', 'checked');
    var actions = [{ label: 'Back to the duel', variant: 'primary' }];
    if (!game.over) actions.unshift({ label: 'Surrender', variant: 'danger', onClick: function (close) {
      close();
      PD.openModal({ title: 'Surrender the duel?', body: 'It counts as a loss.', actions: [
        { label: 'Surrender', variant: 'danger', onClick: function () { window.location.href = 'lobby.html'; } },
        { label: 'Keep playing' }
      ] });
    } });
    PD.openModal({ title: 'Settings', body: body, actions: actions });
  }

  // Original stand-in figures. The real trainers are customizable 3D models, still to be designed.
  function trainer(className, coat, back) {
    var figure = el('figure', 'bd-trainer ' + className);
    var face = back ? '<path d="M38 30l22-18 22 18-4 22-18 8-18-8z" fill="#232834"/>' :
      '<path d="M42 30l18-14 18 14-3 22-15 10-15-10z" fill="#e0b08a"/><path d="M38 32l6-22 34 4 6 20-22-10z" fill="#232834"/><path d="M50 36h6v4h-6zM66 36h6v4h-6z" fill="#16120f"/>';
    figure.innerHTML = '<svg viewBox="0 0 120 170" aria-hidden="true">' +
      '<ellipse cx="60" cy="162" rx="52" ry="7" fill="#000" opacity=".4"/>' +
      '<path d="M40 112l-8 50h18l10-40 10 40h18l-8-50z" fill="#181b22"/>' +
      '<path d="M30 68l18-12h24l18 12 8 48-18 4-4-28-2 30H46l-2-30-4 28-18-4z" fill="' + coat + '"/>' +
      '<path d="M60 56h12l18 12 8 48-18 4-4-28-2 30H60z" fill="#000" opacity=".28"/>' +
      face + '</svg>';
    figure.appendChild(el('figcaption', null, '3D model stand-in'));
    return figure;
  }

  function button(label, className, onClick) {
    var node = el('button', 'pd-btn ' + (className || ''), label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  function hud() {
    var box = el('div', 'bd-hud');
    var toggle = button('', 'pd-btn--sm bd-turn' + (game.mine ? '' : ' is-foe'), function () { logOpen = !logOpen; render(); });
    toggle.textContent = 'Turn ' + game.turn + ' \u00b7 ' + (game.mine ? 'You' : foe.name) + ' \u00b7 ' + PHASES[game.phase] + (logOpen ? ' \u25b4' : ' \u25be');
    toggle.dataset.key = 'log';
    toggle.setAttribute('aria-expanded', logOpen);
    var gear = button('', 'pd-btn--sm pd-btn--icon', openSettings);
    gear.dataset.key = 'settings';
    gear.setAttribute('aria-label', 'Settings');
    gear.appendChild(PD.icon('gear'));
    box.append(toggle, gear);
    return box;
  }

  function logView() {
    var aside = el('aside', 'bd-log');
    aside.setAttribute('aria-label', 'Turn and match log');
    var phases = el('ol', 'bd-phases');
    PHASES.forEach(function (name, i) {
      var item = el('li', null, name);
      if (i === game.phase) item.setAttribute('aria-current', 'step');
      phases.appendChild(item);
    });
    var list = el('ol', 'bd-log__list');
    log.slice().reverse().forEach(function (entry) {
      var item = el('li');
      item.append(el('b', null, 'T' + entry.turn), el('span', null, entry.text));
      list.appendChild(item);
    });
    aside.append(phases, list);
    return aside;
  }

  function menuView() {
    var box = el('div', 'bd-menu');
    var name = (menu.entry.hand || menu.entry.mon.card).name;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', name + ' actions');
    var head = el('header');
    var eye = button('', 'pd-btn--sm pd-btn--icon bd-eye', function () {
      var shown = menu.entry.hand || menu.entry.mon.card;
      menu = null;
      render();
      PD.openCardModal(shown);
    });
    eye.setAttribute('aria-label', 'View card');
    eye.appendChild(PD.icon('eye'));
    head.append(el('h2', null, name), eye);
    box.appendChild(head);
    options(menu.entry).forEach(function (option) {
      var row = el('button', 'bd-option');
      row.type = 'button';
      var title = el('span');
      (option.cost || []).forEach(function (type) { title.appendChild(PD.typeIcon(type)); });
      title.appendChild(el('b', null, (option.cost ? ' ' : '') + option.title));
      row.append(title, el('em', null, option.damage || ''));
      var note = option.block || option.note;
      if (note) row.appendChild(el('small', null, note));
      if (option.block) row.setAttribute('aria-disabled', 'true');
      else row.addEventListener('click', function () { option.run(); });
      box.appendChild(row);
    });
    stage.appendChild(box);
    var x = menu.x + menu.w + 10;
    if (x + 252 > 1300) x = menu.x - 262;
    box.style.left = Math.max(8, x) + 'px';
    box.style.top = Math.max(8, Math.min(menu.y, 706 - box.offsetHeight)) + 'px';
  }

  function render() {
    var active = document.activeElement;
    var focused = active && active.dataset ? active.dataset.key : null;
    if (!focused && active && active.closest && active.closest('.bd-menu, .bd-prompt')) focused = lastKey;
    stage.replaceChildren();
    stage.classList.toggle('is-targeting', !!targeting);

    stage.append(el('div', 'bd-platform bd-platform--foe'), el('div', 'bd-platform bd-platform--me'));
    var rival = el('button', 'bd-rival');
    rival.type = 'button';
    rival.dataset.key = 'rival';
    rival.setAttribute('aria-label', foe.name + ': view profile');
    rival.addEventListener('click', foeProfile);
    rival.appendChild(trainer('bd-trainer--foe', '#3f6fb5', false));
    stage.append(rival, trainer('bd-trainer--me', '#cf3a22', true));
    stage.append(plate(foe, 'bd-plate--foe', foe.hand), plate(me, 'bd-plate--me', me.hand.length));
    stage.append(benchView('Opponent', foe.bench, 'bd-bench--foe', 72), benchView('Your', me.bench, 'bd-bench--me', 80));
    if (foe.active) stage.appendChild(monView(foe.active, 'bd-mon--active bd-mon--foe-active', 122, 'foe-active'));
    if (me.active) {
      var ready = game.mine && !targeting && me.active.card.attacks.some(function (a) { return !missing(a.cost, me.active.energy); });
      stage.appendChild(monView(me.active, 'bd-mon--active bd-mon--me-active' + (ready ? ' is-ready' : ''), 128, 'me-active'));
    }

    var stadium = el('div', 'bd-stadium' + (game.stadium ? '' : ' is-empty'));
    stadium.append(game.stadium ? sized(game.stadium, 64, 'stadium', { mon: { card: game.stadium } }) : el('div', 'bd-slot', 'Play here'), el('span', null, 'Stadium'));
    stage.append(dropSpot(stadium, 'stadium'), hud());

    var backs = el('div', 'bd-foe-hand');
    backs.setAttribute('role', 'img');
    backs.setAttribute('aria-label', foe.name + ' holds ' + foe.hand + ' cards');
    for (var i = 0; i < foe.hand; i++) backs.appendChild(el('i'));
    stage.appendChild(backs);
    var hand = el('div', 'bd-hand' + (me.hand.length > 7 ? ' is-crowded' : ''));
    hand.setAttribute('aria-label', 'Your hand');
    me.hand.forEach(function (c, i) { hand.appendChild(sized(c, 100, 'hand' + i, { hand: c }, c)); });
    stage.appendChild(hand);

    if (targeting && targeting.label) {
      var prompt = el('div', 'bd-prompt', targeting.label);
      if (!targeting.forced) prompt.appendChild(button('Cancel (Esc)', 'pd-btn--sm', cancel));
      stage.appendChild(prompt);
    }

    var end = button(game.over ? 'Back to lobby' : 'End turn', 'pd-btn--primary pd-btn--lg bd-end', function () {
      if (game.over) { window.location.href = 'lobby.html'; return; }
      menu = null; targeting = null; game.mine = false; say('You ended your turn.'); betweenTurns();
    });
    end.dataset.key = 'end';
    end.disabled = !game.over && (!game.mine || !!targeting);
    stage.appendChild(end);

    var recent = el('button', 'bd-recent');
    recent.type = 'button';
    recent.dataset.key = 'recent';
    recent.setAttribute('aria-label', 'Latest events, open the match log');
    log.slice(-2).forEach(function (entry) { recent.appendChild(el('span', null, entry.text)); });
    recent.addEventListener('click', function () { logOpen = true; render(); });
    stage.appendChild(recent);

    if (menu) menuView();
    if (logOpen) stage.appendChild(logView());
    // A menu that is open keeps the focus on its first option.
    if (focused && !menu) {
      var again = stage.querySelector('[data-key="' + focused + '"]:not(:disabled)') || stage.querySelector('.bd-hand .pd-card');
      if (again) again.focus({ preventScroll: true });
    }
    void stage.offsetWidth; // commit the old bar widths so the change transitions
    stage.querySelectorAll('[data-to]').forEach(function (fill) { fill.style.width = fill.dataset.to + '%'; });
  }

  function cancel() {
    if (targeting && targeting.forced) return;
    targeting = null;
    menu = null;
    render();
  }

  function fit() {
    stage.style.setProperty('--scale', Math.min(window.innerWidth / 1310, window.innerHeight / 714));
  }

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (menu || targeting) cancel();
    else if (logOpen) { logOpen = false; render(); }
  });
  document.addEventListener('click', function (event) {
    // Nodes removed by a re-render are not "outside".
    if (menu && event.target.isConnected && !event.target.closest('.bd-menu, .pd-card, dialog')) { menu = null; render(); }
  });
  window.addEventListener('resize', function () { menu = null; fit(); render(); });

  fit();
  stage.classList.toggle('no-motion', !settings().animations);
  render();
})(window.PD = window.PD || {});
