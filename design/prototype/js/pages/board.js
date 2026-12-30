/*
 * Match board mock. A scripted demo match to judge layout and interaction.
 * The rules here are only enough to show the states: the real ones live in the backend engine.
 */
(function (PD) {
  'use strict';

  var stage = document.getElementById('stage');
  var live = document.getElementById('live');
  var PREVIOUS = { 'Kakuna': 'Weedle', 'Beedrill': 'Kakuna', 'Braixen': 'Fennekin', 'Delphox': 'Braixen', 'Magcargo': 'Slugma', 'Frogadier': 'Froakie', 'Greninja': 'Frogadier', 'Raichu': 'Pikachu', 'Trevenant': 'Phantump' };
  var LOG_ICONS = { draw: 'decks', energy: 'zap', attack: 'lobby', bench: 'plus', evolve: 'sprout', tool: 'gear', trainer: 'trainer', 'switch': 'users', ko: 'close', burned: 'flame', poisoned: 'droplet', paralyzed: 'zap', asleep: 'moon', confused: 'help', end: 'check' };
  // Color of each condition tag; the word and the icon say the same.
  var CONDITION_TYPES = { burned: 'fire', poisoned: 'psychic', paralyzed: 'lightning', asleep: 'metal', confused: 'fairy' };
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
  // kind picks the icon in the log; amount is damage.
  var log = [
    { turn: 5, kind: 'attack', text: 'Delphox used Blaze Ball on Greninja.', amount: 30 },
    { turn: 6, kind: 'energy', text: 'Nova attached Water Energy to Greninja.' },
    { turn: 7, kind: 'paralyzed', text: 'Greninja is Paralyzed, Burned and Poisoned.' },
    { turn: 7, kind: 'draw', text: 'You drew a card.' }
  ];
  // The ranked arena changes along the match, so its demo starts from the first turn.
  if (document.body.dataset.mode === 'ranked') {
    game.turn = 1;
    me.prizes = foe.prizes = 6;
    me.discard = foe.discard = 0;
    [me.active, foe.active].concat(me.bench, foe.bench).forEach(function (m) { m.damage = 0; m.entered = 1; m.rotation = null; m.burned = m.poisoned = false; });
    log = [{ turn: 1, kind: 'draw', text: 'You drew a card.' }];
  }
  // The lobby says who the duel is against; opened directly, the board keeps the demo opponent.
  Object.assign(foe, PD.store.get('duel', {}));
  PD.store.remove('duel'); // used once, so a later direct visit does not inherit this opponent
  if (log[1]) log[1].text = foe.name + ' attached Water Energy to Greninja.';
  // Outside the stage, so a re-render does not cut its animations short.
  var overlay = el('div', 'bd-overlay');
  overlay.setAttribute('aria-hidden', 'true'); // #live already announces each event
  var notices = overlay.appendChild(el('div', 'bd-notices'));
  stage.parentNode.appendChild(overlay);
  var arena = document.createElement('video');
  arena.className = 'bd-backdrop';
  arena.muted = arena.loop = arena.playsInline = true;
  stage.parentNode.prepend(arena);
  var lastKey = null; // card that opened the menu, to give focus back to it
  var shownHp = new Map(); // bar width last drawn for each Pokemon, so it can animate from there
  // { label, valid: [mon|'bench'|'stadium'], apply(target) }, or { label, valid: [], hand: [card], apply(card) } to pick from the hand
  var targeting = null;
  var menu = null;
  var logOpen = false;
  var held = -1; // place in the hand of the card being played
  var busy = false; // a play or a turn is being shown: no other play starts until it ends
  var handOpen = false; // the pointer or the keyboard is on the hand

  // Turns alternate and the demo starts on your turn 7.
  function isMyTurn(turn) { return turn % 2 === 1; }

  // Not a timer: on a slow first paint it would run out before the animation is seen.
  function removeWhenDone(node) {
    node.addEventListener('animationend', function (event) { if (event.target === node) node.remove(); });
  }

  function say(text, kind, amount) {
    log.push({ turn: game.turn, text: text, kind: kind, amount: amount });
    live.textContent = text;
    var notice = el('p', null, text);
    notices.appendChild(notice);
    while (notices.children.length > 2) notices.firstChild.remove();
    removeWhenDone(notice);
  }

  /* Comic splash that opens a turn. It never blocks the pointer. */
  function splash() {
    // The ranked arena listens to this (board-ranked.js)
    document.dispatchEvent(new CustomEvent('pd:turn', { detail: { turn: game.turn, prizesTaken: 6 - Math.min(me.prizes, foe.prizes) } }));
    var isMe = isMyTurn(game.turn);
    var word = isMe ? 'Your turn!' : foe.name + '\u2019s turn!';
    var points = [];
    for (var i = 0; i < 44; i++) {
      // Alternate long and short spikes; the sine keeps them uneven but the same every time.
      var reach = i % 2 ? 0.7 : 0.9 + 0.1 * Math.sin(i * 2.3);
      var angle = Math.PI * i / 22;
      points.push(Math.round(370 + 360 * reach * Math.cos(angle)) + ',' + Math.round(170 + 165 * reach * Math.sin(angle)));
    }
    var shape = '<polygon points="' + points.join(' ') + '" ';
    var box = el('div', 'bd-splash bd-splash--' + (isMe ? 'me' : 'foe'));
    box.innerHTML = '<svg viewBox="0 0 740 340"><defs><pattern id="bd-dots" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="7" cy="7" r="3.4" fill="#16120f" opacity=".28"/></pattern></defs>' +
      shape + 'fill="#16120f" transform="translate(10 12)"/>' +
      shape + 'fill="#f4f1e8" stroke="#16120f" stroke-width="7" stroke-linejoin="round"/>' +
      '<g transform="translate(370 170) scale(.86) translate(-370 -170)">' + shape + 'style="fill:var(--burst)"/>' + shape + 'fill="url(#bd-dots)"/></g>' +
      '<g class="bd-splash__word"><text x="370" y="206" transform="rotate(-4 370 170) skewX(-8) translate(26 0)" fill="#fff" stroke="#16120f" stroke-width="18"></text></g>' +
      '<g transform="rotate(-4 200 60)"><rect x="126" y="38" width="148" height="44" fill="#f4f1e8" stroke="#16120f" stroke-width="5"/><text x="200" y="70" font-size="30" fill="#16120f"></text></g></svg>';
    var texts = box.querySelectorAll('text');
    texts[0].textContent = word.toUpperCase();
    texts[0].style.fontSize = Math.min(108, 1120 / word.length) + 'px'; // long names still fit
    texts[1].textContent = 'TURN ' + game.turn;
    overlay.appendChild(box);
    removeWhenDone(box);
  }

  function clearConditions(m) { m.rotation = null; m.burned = m.poisoned = false; }
  function stuck(m) { return m.rotation === 'asleep' || m.rotation === 'paralyzed'; }
  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function conditions(m) { return [m.rotation, m.burned && 'burned', m.poisoned && 'poisoned'].filter(Boolean); }

  function mine() { return [me.active].concat(me.bench).filter(Boolean); }
  // Copies of a card are the same object, so the one that was picked up is known by its place in the hand.
  function inHand(c) { return me.hand[held] === c ? held : me.hand.indexOf(c); }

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
    if (!game.mine) return 'Wait for your turn.';
    return busy ? 'Wait for the current play to finish.' : '';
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
      return { label: 'Attach', block: block || (game.attached ? 'You already attached an Energy this turn.' : ''), targets: targets, show: async function (ghost, t) {
        await tuck(ghost, t, -1);
        t.energy.push(c.types[0]); game.attached = true;
        render();
        pop(monNode(t).querySelector('.bd-mon__energy').lastChild);
        say('You attached ' + c.name + ' to ' + t.card.name + '.', 'energy');
      } };
    }
    if (c.supertype === 'Pokemon' && c.stage === 'Basic') {
      return { label: 'Put on Bench', block: block || (me.bench.length >= 5 ? 'Your Bench is full.' : ''), targets: ['bench'], direct: true, show: async function (ghost) {
        await travel(ghost, place(stage.querySelector('[data-key="spot' + me.bench.length + '"]')), 560);
        var fresh = mon(c.name, { entered: game.turn });
        me.bench.push(fresh);
        render();
        flash(monNode(fresh));
        say('You put ' + c.name + ' on your Bench.', 'bench');
      } };
    }
    if (c.supertype === 'Pokemon') {
      var base = mine().filter(function (m) { return m.card.name === PREVIOUS[c.name]; });
      targets = base.filter(function (m) { return m.entered < game.turn; });
      var why = !base.length ? 'You have no ' + PREVIOUS[c.name] + ' in play.' : !targets.length ? PREVIOUS[c.name] + ' entered play this turn.' : '';
      return { label: 'Evolve', block: block || why, targets: targets, show: async function (ghost, t) {
        var from = t.card.name;
        await travel(ghost, place(monNode(t)), 560);
        t.card = c; t.entered = game.turn; clearConditions(t);
        render();
        flash(monNode(t));
        say(from + ' evolved into ' + c.name + '.', 'evolve');
      } };
    }
    if (c.subtype === 'Tool') {
      targets = mine().filter(function (m) { return !m.tool; });
      return { label: 'Attach', block: block || (targets.length ? '' : 'All your Pokémon already have a Tool.'), targets: targets, show: async function (ghost, t) {
        await tuck(ghost, t, 1);
        t.tool = c.name;
        render();
        pop(monNode(t).querySelector('.bd-tag'));
        say('You attached ' + c.name + ' to ' + t.card.name + '.', 'tool');
      } };
    }
    if (c.subtype === 'Stadium') {
      return { label: 'Play Stadium', block: block, targets: ['stadium'], direct: true, show: async function (ghost) {
        await travel(ghost, place(stage.querySelector('.bd-stadium > :first-child')), 560);
        game.stadium = c;
        render();
        flash(stage.querySelector('.bd-stadium .pd-card'));
        say('You played ' + c.name + '.', 'trainer');
      } };
    }
    return { label: 'Play ' + c.subtype, block: block || (c.subtype === 'Supporter' && game.supporter ? 'You already played a Supporter this turn.' : ''), targets: ['stadium'], direct: true, anywhere: true, show: async function (ghost) {
      // Held up in the middle so both players can read it, then discarded, and only then it takes effect.
      await travel(ghost, { x: 655, y: 300, w: 200 }, 480);
      say('You played ' + c.name + '.', 'trainer');
      await wait(850);
      await travel(ghost, place(pile('me', 2)), 460);
      me.discard += 1;
      if (c.subtype === 'Supporter') game.supporter = true;
      render();
      ghost.remove();
      if (c.name === 'Professor Sycamore') {
        await discardHand();
        await deal(['Fire Energy', 'Slugma', 'Great Ball', 'Delphox', 'Fire Energy', 'Super Potion', 'Weedle'].map(card));
      }
    } };
  }

  // at: where the card was dropped; without it, the card leaves from the hand.
  function play(c, target, at) {
    var action = playAction(c);
    targeting = null;
    menu = null;
    if (action.block) { render(); PD.toast(action.block); return; }
    var from = at || Object.assign(place(stage.querySelector('.bd-hand').children[inHand(c)]), { w: 128 });
    run(async function () {
      me.hand.splice(inHand(c), 1);
      held = -1;
      handOpen = false; // fold, so the place it goes to is in view
      render();
      var ghost = lift(c, from);
      await action.show(ghost, target);
      ghost.remove();
      await wait(250);
    });
  }

  function startPlay(c) {
    var action = playAction(c);
    if (action.direct) return play(c);
    choose(action.label + ' ' + c.name + ': choose a Pokémon', action.targets, function (t) { play(c, t); });
  }

  // The plus on a free Bench spot: which cards of the hand could go there.
  function pickForBench() {
    var fits = me.hand.filter(function (c) { return c.supertype === 'Pokemon' && c.stage === 'Basic'; });
    var block = turnBlock() || (fits.length ? '' : 'You have no Basic Pokémon in your hand.');
    if (block) { PD.toast(block); return; }
    targeting = { label: 'Choose a Basic Pokémon for your Bench', valid: [], hand: fits, apply: function (c) { play(c); } };
    menu = null;
    render();
    stage.querySelector('.bd-hand .is-target').focus({ preventScroll: true });
  }

  /* ---------- Moving cards ----------
   * Nothing jumps from one place to another. A copy of the card (lift) travels over the scene and the state
   * changes when it arrives. With reduced motion there is no travel, but the pauses stay. */
  function wait(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }
  function moves() { return PD.settings().animations && !PD.reducedMotion.matches; }

  // Downloaded only if it is going to be seen.
  function playArena() {
    if (!moves()) { arena.pause(); return; }
    if (!arena.src) arena.src = 'media/arena-loop.mp4';
    arena.play().catch(function () { /* autoplay blocked: the still stays */ });
  }

  async function run(steps) {
    busy = true;
    try { await steps(); } finally { busy = false; }
    if (game.over) return;
    render();
    // The control that started it may be gone: leave the keyboard on a stable one.
    if (document.activeElement === document.body) stage.querySelector('[data-key="end"]').focus({ preventScroll: true });
  }

  // Center and width of a node in scene units.
  function place(node) {
    var box = node.getBoundingClientRect();
    var base = stage.getBoundingClientRect();
    var scale = base.width / 1310;
    return { x: (box.left + box.width / 2 - base.left) / scale, y: (box.top + box.height / 2 - base.top) / scale, w: box.width / scale, h: box.height / scale };
  }

  function monNode(m) {
    var spot = Array.from(stage.querySelectorAll('.bd-mon')).find(function (node) { return node.target === m; });
    return spot.querySelector('.bd-mon__card');
  }
  function pile(side, nth) { return stage.querySelector('.bd-piles--' + side + ' .bd-pile:nth-child(' + nth + ')'); }

  function pose(at) { return 'translate(' + (at.x - 64) + 'px,' + (at.y - 89.4) + 'px) scale(' + at.w / 128 + ')'; }

  // Without a card it is a card back.
  function lift(c, at) {
    var ghost = c ? PD.renderCard(c, { size: 'md', interactive: false }) : el('div', 'bd-back');
    ghost.classList.add('bd-ghost');
    ghost.at = at;
    ghost.style.transform = pose(at);
    overlay.appendChild(ghost);
    return ghost;
  }

  async function travel(ghost, to, ms, fade) {
    var from = ghost.at;
    ghost.at = to;
    ghost.style.transform = pose(to);
    if (!moves()) return wait(ms / 2);
    await ghost.animate([{ transform: pose(from), opacity: 1 }, { transform: pose(to), opacity: fade ? 0 : 1 }], { duration: ms, easing: 'cubic-bezier(0.5, 0, 0.15, 1)' }).finished;
    if (fade) ghost.style.opacity = 0;
  }

  // An attached card rests on the Pokémon and slides under its edge: side -1 is the top, 1 the bottom.
  async function tuck(ghost, m, side) {
    var on = place(monNode(m));
    await travel(ghost, { x: on.x, y: on.y, w: on.w * 0.8 }, 520);
    await wait(160);
    await travel(ghost, { x: on.x, y: on.y + side * on.h / 2, w: 24 }, 280, true);
  }

  function pop(node) {
    if (node && moves()) node.animate([{ transform: 'scale(2)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }
  function flash(node) {
    if (moves()) node.animate([{ transform: 'scale(1.1)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 420, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }

  // A Pokémon that changes between Bench and Active slides from its old place.
  async function slide(m, from) {
    var node = monNode(m);
    var to = place(node);
    if (!moves()) return wait(250);
    node.style.zIndex = 11;
    await node.animate([{ transform: 'translate(' + (from.x - to.x) + 'px,' + (from.y - to.y) + 'px) scale(' + from.w / to.w + ')' }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(0.5, 0, 0.15, 1)' }).finished;
    node.style.zIndex = '';
  }

  // The attacker charges; the damage lands at the far end of the charge.
  async function charge(attacker, target, land) {
    // The 3D trainer gives the order (trainers-3d/main.js)
    document.dispatchEvent(new CustomEvent('pd:attack', { detail: { side: attacker === me.active ? 'me' : 'foe' } }));
    var push = attacker === me.active ? 'translate(90px,-60px)' : 'translate(-90px,60px)';
    if (moves()) {
      var node = monNode(attacker);
      node.style.zIndex = 11;
      await node.animate([{ transform: 'none' }, { transform: push }], { duration: 240, easing: 'cubic-bezier(0.6, 0, 0.9, 0.4)' }).finished;
    } else await wait(200);
    land();
    render();
    if (!moves()) return;
    monNode(attacker).animate([{ transform: push }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    monNode(target).animate([0, 9, -8, 5, -3, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 360 });
  }

  function handEnd() {
    var hand = place(stage.querySelector('.bd-hand'));
    return { x: hand.x + Math.min(340, me.hand.length * 44), y: hand.y + 45, w: 128 };
  }

  // From the deck to your hand, one after the other.
  function deal(cards) {
    return Promise.all(cards.map(async function (c, i) {
      await wait(i * 150);
      me.deck -= 1;
      render();
      await toHand(c, place(pile('me', 1)));
    }));
  }
  async function toHand(c, from) {
    var ghost = lift(null, from);
    await travel(ghost, handEnd(), 480);
    me.hand.push(c);
    render();
    ghost.remove();
  }
  async function toFoeHand(from) {
    var ghost = lift(null, from);
    await travel(ghost, Object.assign(place(stage.querySelector('.bd-foe-hand')), { w: 34 }), 480);
    foe.hand += 1;
    render();
    ghost.remove();
  }

  async function discardHand() {
    var nodes = Array.from(stage.querySelector('.bd-hand').children);
    var ghosts = me.hand.map(function (c, i) { return lift(c, Object.assign(place(nodes[i]), { w: 128 })); });
    me.hand = [];
    render();
    await Promise.all(ghosts.map(async function (ghost, i) {
      await wait(i * 80);
      await travel(ghost, place(pile('me', 2)), 420);
      me.discard += 1;
      render();
      ghost.remove();
    }));
    await wait(250);
  }

  // A Knocked Out Active goes to its owner's discard pile.
  async function fall(player, side) {
    var ghost = lift(player.active.card, place(monNode(player.active)));
    player.active = null;
    render();
    await travel(ghost, place(pile(side, 2)), 560);
    player.discard += 1;
    render();
    ghost.remove();
    await wait(250);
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
        targeting = null;
        run(async function () {
          var front = place(monNode(active));
          var back = place(monNode(next));
          active.energy.splice(0, active.card.retreat);
          clearConditions(active);
          me.bench.splice(me.bench.indexOf(next), 1, active);
          me.active = next;
          game.retreated = true;
          say(active.card.name + ' retreated. ' + next.card.name + ' is now Active.', 'switch');
          render();
          await Promise.all([slide(next, back), slide(active, front)]);
        });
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
  function hurt(target, amount, reason) {
    target.damage = Math.min(target.card.hp, target.damage + amount);
    if (!amount) return;
    var hit = el('div', 'bd-hit bd-hit--' + (target === me.active ? 'me' : 'foe'), '\u2212' + amount);
    if (reason) hit.appendChild(el('small', null, reason));
    // Poison and burn land together: the second one comes later and below the first.
    var before = overlay.querySelectorAll('.' + hit.classList[1]).length;
    hit.style.animationDelay = before * 300 + 'ms';
    hit.style.marginTop = before * 92 + 'px';
    overlay.appendChild(hit);
    removeWhenDone(hit);
  }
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
    run(async function () {
      render();
      say(me.active.card.name + ' used ' + attack.name + (damage ? ' on ' + foe.active.card.name : '') + '.', 'attack', damage);
      await charge(me.active, foe.active, function () { hurt(foe.active, damage); });
      await wait(900);
      if (await knockOutFoe()) return;
      await betweenTurns();
    });
  }

  // True when the knockout ended the match.
  async function knockOutFoe() {
    var fallen = foe.active;
    if (fallen.damage < fallen.card.hp) return false;
    say(fallen.card.name + ' was Knocked Out. You take a Prize card.', 'ko');
    await fall(foe, 'foe');
    for (var i = 0; i < prizesFor(fallen) && me.prizes; i++) {
      me.prizes -= 1;
      render();
      await toHand(card('Great Ball'), Object.assign(place(stage.querySelector('.bd-plate--me .bd-prizes')), { w: 18 }));
    }
    if (!me.prizes || !foe.bench.length) {
      finish(true, me.prizes ? foe.name + ' has no Pok\u00e9mon left.' : 'You took your last Prize card.');
      return true;
    }
    var next = foe.bench[0];
    var from = place(monNode(next));
    foe.active = foe.bench.shift();
    say(foe.name + ' sends ' + next.card.name + ' to the Active spot.', 'switch');
    render();
    await slide(next, from);
    await wait(400);
    return false;
  }

  // Poisoned, then Burned, then Asleep, as the rules order it.
  async function checkup(m) {
    if (m.poisoned) { hurt(m, 10, 'Poisoned'); say(m.card.name + ' is Poisoned.', 'poisoned', 10); render(); await wait(600); }
    if (m.burned) { hurt(m, 20, 'Burned'); say(m.card.name + ' is Burned.', 'burned', 20); render(); await wait(600); }
    if (m.rotation === 'asleep') { m.rotation = null; say(m.card.name + ' woke up (heads).', 'asleep'); render(); await wait(600); }
  }

  async function betweenTurns() {
    game.phase = 3;
    // Paralysis ends after its owner's turn, and only mine just finished.
    if (me.active.rotation === 'paralyzed') me.active.rotation = null;
    render();
    await wait(400);
    await checkup(me.active);
    await checkup(foe.active);
    await wait(300);
    if (await knockOutFoe()) return;
    if (await knockedOut()) return;
    await foeTurn();
  }

  async function foeTurn() {
    game.turn += 1;
    game.phase = 0;
    live.textContent = foe.name + '\u2019s turn.';
    render();
    splash();
    await wait(1600);
    foe.deck -= 1;
    render();
    say(foe.name + ' drew a card.', 'draw');
    await toFoeHand(place(pile('foe', 1)));
    game.phase = 1;
    render();
    await wait(700);
    var attack = foe.active.card.attacks[0];
    var damage = parseInt(attack.damage, 10) || 0;
    game.phase = 2;
    if (stuck(foe.active)) {
      say(foe.active.card.name + ' is ' + foe.active.rotation + ' and cannot attack.', foe.active.rotation);
      if (foe.active.rotation === 'paralyzed') foe.active.rotation = null;
      render();
    } else {
      render();
      say(foe.active.card.name + ' used ' + attack.name + (damage ? ' on ' + me.active.card.name : '') + '.', 'attack', damage);
      await charge(foe.active, me.active, function () { hurt(me.active, damage); });
    }
    await wait(1000);
    if (await knockedOut()) return;
    await afterFoe();
  }

  // The checkup also runs after the opponent's turn.
  async function afterFoe() {
    game.phase = 3;
    render();
    await checkup(me.active);
    await checkup(foe.active);
    if (await knockOutFoe()) return;
    if (await knockedOut()) return;
    await myTurn();
  }

  // My Active, when it has no HP left. True when that ended the match.
  async function knockedOut() {
    var fallen = me.active;
    if (fallen.damage < fallen.card.hp) return false;
    say(fallen.card.name + ' was Knocked Out. ' + foe.name + ' takes a Prize card.', 'ko');
    await fall(me, 'me');
    for (var i = 0; i < prizesFor(fallen) && foe.prizes; i++) {
      foe.prizes -= 1;
      render();
      await toFoeHand(Object.assign(place(stage.querySelector('.bd-plate--foe .bd-prizes')), { w: 18 }));
    }
    if (!foe.prizes || !me.bench.length) {
      finish(false, foe.prizes ? 'You have no Pokémon left.' : foe.name + ' took the last Prize card.');
      return true;
    }
    var next = await new Promise(function (chosen) {
      choose('Choose your new Active Pokémon', me.bench, chosen);
      targeting.forced = true;
      render();
    });
    var from = place(monNode(next));
    targeting = null;
    me.bench.splice(me.bench.indexOf(next), 1);
    me.active = next;
    say(next.card.name + ' is now Active.', 'switch');
    render();
    await slide(next, from);
    await wait(400);
    return false;
  }

  async function myTurn() {
    game.turn += 1;
    game.mine = true;
    game.phase = 0;
    game.attached = game.supporter = game.retreated = false;
    live.textContent = 'Your turn.';
    render();
    splash();
    await wait(1600);
    say('You drew a card.', 'draw');
    await deal([card('Fire Energy')]);
    game.phase = 1;
  }

  /* ---------- Drawing ---------- */
  function activate(entry, anchor) {
    if (entry.hand) held = Number(anchor.dataset.key.slice(4));
    // Touch has no hover: the first tap unfolds the hand.
    if (entry.hand && !stage.querySelector('.bd-hand.is-open') && !targeting) { setHand(true); return; }
    if (targeting) {
      if (targeting.hand && targeting.hand.indexOf(entry.hand) >= 0) { targeting.apply(entry.hand); return; }
      var target = entry.mon;
      if (target && targeting.valid.indexOf(target) >= 0) targeting.apply(target);
      return;
    }
    if (busy && game.mine) return;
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
      held = Number(key.slice(4));
      var action = playAction(dragCard);
      menu = null;
      var open = stage.querySelector('.bd-menu');
      if (open) open.remove();
      if (action.block) { PD.toast(action.block); return; }
      // Highlight in place: re-rendering would cancel the drag.
      targeting = { label: '', valid: action.targets, card: dragCard, apply: function (t, at) { play(dragCard, t, at); } };
      stage.classList.add('is-targeting');
      // Fold the hand so it does not cover the Bench. Moving the dragged card right now would cancel the drag.
      setTimeout(function () { setHand(false); }, 0);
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
      if (!targeting || !targeting.card) return;
      var base = stage.getBoundingClientRect();
      var scale = base.width / 1310;
      targeting.apply(target, { x: (event.clientX - base.left) / scale, y: (event.clientY - base.top) / scale, w: 128 });
    });
    if (targeting && targeting.valid.indexOf(target) >= 0) node.classList.add('is-target');
    return node;
  }

  function monView(m, className, width, key) {
    var box = el('div', 'bd-mon ' + className);
    var frame = el('div', 'bd-mon__card');
    frame.appendChild(sized(m.card, width, key, { mon: m }));
    var energy = el('div', 'bd-mon__energy');
    m.energy.forEach(function (type) { energy.appendChild(PD.typeIcon(type)); });
    frame.appendChild(energy);
    var info = el('div', 'bd-mon__info');
    var left = m.card.hp - m.damage;
    var hp = el('div', 'bd-mon__hp');
    if (width > 100) hp.appendChild(el('span', null, m.card.name));
    hp.appendChild(el('span', null, left + '/' + m.card.hp));
    var bar = el('div', 'bd-bar' + (left <= m.card.hp * 0.35 ? ' is-low' : ''));
    var share = 100 * left / m.card.hp;
    // The first one stays behind for a moment and shows how much was lost.
    ['bd-bar__lost', ''].forEach(function (name) {
      var fill = el('i', name);
      fill.style.width = (shownHp.has(m) ? shownHp.get(m) : share) + '%';
      fill.dataset.to = share;
      bar.appendChild(fill);
    });
    shownHp.set(m, share);
    var tags = el('div', 'bd-mon__tags');
    if (m.tool) tags.appendChild(el('span', 'bd-tag', width > 100 ? m.tool : 'Tool'));
    conditions(m).forEach(function (name) {
      var tag = el('span', 'bd-tag bd-tag--condition', capital(name));
      tag.dataset.type = CONDITION_TYPES[name];
      if (LOG_ICONS[name]) tag.prepend(PD.icon(LOG_ICONS[name]));
      tags.appendChild(tag);
    });
    info.append(hp, bar, tags);
    box.append(frame, info);
    return dropSpot(box, m);
  }

  function benchView(side, list, className, width) {
    var row = el('div', 'bd-bench ' + className);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', side + ' Bench');
    row.appendChild(el('span', 'bd-bench__label', list === me.bench ? 'Your bench' : foe.name + '\u2019s bench'));
    for (var i = 0; i < 5; i++) {
      if (list[i]) row.appendChild(monView(list[i], '', width, side + i));
      else if (list === me.bench) row.appendChild(dropSpot(freeSpot(i), 'bench'));
      else row.appendChild(el('div', 'bd-slot bd-slot--bench'));
    }
    return row;
  }

  function freeSpot(i) {
    var spot = el('button', 'bd-slot bd-slot--bench');
    spot.type = 'button';
    spot.dataset.key = 'spot' + i;
    spot.setAttribute('aria-label', 'Free Bench spot: show the cards you can put here');
    spot.setAttribute('aria-pressed', !!(targeting && targeting.hand));
    spot.appendChild(PD.icon('plus'));
    spot.addEventListener('click', function () {
      if (targeting) cancel();
      else pickForBench();
    });
    return spot;
  }

  // Deck and discard. The pile gets thinner as it runs out.
  function pilesView(player, className) {
    var box = el('dl', 'bd-piles ' + className);
    var owner = player === me ? 'Your' : player.name + '\u2019s';
    box.setAttribute('aria-label', owner + ' deck and discard pile');
    box.dataset.owner = owner + ' cards';
    [['Deck', player.deck, 'bd-back'], ['Discard', player.discard, '']].forEach(function (pair) {
      var layers = Math.min(5, Math.ceil(pair[1] / 9));
      var pile = el('div', 'bd-pile' + (pair[2] ? '' : ' bd-pile--discard') + (layers ? '' : ' is-none'));
      var stack = el('dd');
      pile.style.setProperty('--top', Math.max(0, layers - 1));
      for (var i = 0; i < layers; i++) {
        var sheet = el('i', pair[2]);
        sheet.style.setProperty('--n', i);
        stack.appendChild(sheet);
      }
      stack.appendChild(el('b', null, pair[1]));
      pile.append(el('dt', null, pair[0]), stack);
      box.appendChild(pile);
    });
    return box;
  }

  // old: the hand on screen. The new one starts as it was, and settleHand moves it to its new state.
  function handView(old) {
    var n = me.hand.length;
    var hand = el('div', 'bd-hand');
    hand.setAttribute('role', 'group');
    hand.setAttribute('aria-label', 'Your hand, ' + n + ' cards');
    // Open, the cards spread until they fill the 810px between the plate and End turn.
    var step = Math.min(116, (810 - 128) / Math.max(1, n - 1));
    hand.style.setProperty('--step-open', step + 'px');
    hand.style.setProperty('--step-closed', Math.min(88, step) + 'px');
    if (targeting) handOpen = false;
    hand.picks = (targeting && targeting.hand) || [];
    if (old) hand.className = old.className;
    hand.cards = me.hand.slice();
    var seen = 0;
    me.hand.forEach(function (c, i) {
      var node = sized(c, 128, 'hand' + i, { hand: c }, c);
      node.style.setProperty('--i', i);
      // It starts where it was in the old hand and settleHand slides it to its place.
      var before = old ? old.cards.indexOf(c, seen) : -1;
      if (before >= 0) seen = before + 1;
      node.style.setProperty('--k', before >= 0 ? before - (old.cards.length - 1) / 2 : i - (n - 1) / 2);
      node.classList.toggle('is-target', !!old && old.picks.indexOf(c) >= 0);
      hand.appendChild(node);
    });
    return hand;
  }

  function settleHand() {
    var hand = stage.querySelector('.bd-hand');
    hand.classList.toggle('is-picking', hand.picks.length > 0);
    Array.from(hand.children).forEach(function (node, i, all) { node.style.setProperty('--k', i - (all.length - 1) / 2); });
    // Leaving the pick, the marks stay on until the next render: without is-picking they do not show.
    if (hand.picks.length) me.hand.forEach(function (c, i) { hand.children[i].classList.toggle('is-target', hand.picks.indexOf(c) >= 0); });
    setHand(handOpen);
  }

  function setHand(open) {
    handOpen = open;
    var hand = stage.querySelector('.bd-hand');
    // While a card of the hand has its menu open, or one is being picked, it stays unfolded.
    if (hand) hand.classList.toggle('is-open', open || !!(menu && menu.entry.hand) || !!(targeting && targeting.hand));
  }

  function plate(player, className) {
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
    if (isMyTurn(game.turn) === isMe && !game.over) name.appendChild(el('span', 'pd-badge', 'Turn'));
    var prizes = el('div', 'bd-prizes');
    prizes.setAttribute('role', 'img');
    prizes.setAttribute('aria-label', player.prizes + ' Prize cards left to win');
    for (var i = 0; i < 6; i++) prizes.appendChild(el('span', 'bd-prize' + (i < player.prizes ? '' : ' is-taken')));
    var left = el('small', null, 'left to win');
    left.prepend(el('b', null, player.prizes + (player.prizes === 1 ? ' Prize' : ' Prizes')));
    prizes.appendChild(left);
    box.append(name, prizes);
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
  function openSettings() {
    var body = el('div', 'pd-stack');
    PD.settingsFields(body, function (next) { stage.parentNode.classList.toggle('no-motion', !next.animations || next.performance); playArena(); });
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
    var skin = '#e0b08a';
    var hair = '#3a2a22';
    var body = back ?
      // Seen from behind: backpack, neck, ears, hair and cap
      '<path d="M45 62h30q5 0 5 6v30q0 7-7 7H47q-7 0-7-7V68q0-6 5-6z" fill="#d9a441"/><path d="M48 82h24v15H48zM54 62v-5h12v5" fill="#b9832b"/>' +
      '<path d="M53 46h14v13H53z" fill="' + skin + '"/><circle cx="41" cy="40" r="4" fill="' + skin + '"/><circle cx="79" cy="40" r="4" fill="' + skin + '"/>' +
      '<path d="M44 36q0 13 7 14h18q7-1 7-14z" fill="' + hair + '"/>' +
      '<path d="M40 38C38 18 47 8 60 8s22 10 20 30q-20 6-40 0z" fill="' + coat + '"/><path d="M60 9v31" fill="none"/>' :
      '<path d="M50 55l10 15 10-15z" fill="#e9e6de"/><path d="M60 70v41" fill="none"/>' +
      '<path d="M41 32q-1 24 19 25 20-1 19-25z" fill="' + skin + '"/><path d="M41 28l-3 16 7-3 2-9h26l2 9 7 3-3-16z" fill="' + hair + '"/>' +
      '<path d="M40 28C40 14 48 8 60 8s20 6 20 20z" fill="' + coat + '"/><path d="M36 33q24-14 48 0-24-4-48 0z" fill="#e9e6de"/>' +
      '<path d="M53 39v4M67 39v4M56 50q4 2 8 0" fill="none"/>';
    // The platform is part of the trainer, not of the backdrop, so the feet are on it in any window.
    figure.innerHTML = '<img class="bd-platform" src="img/platform-' + (back ? 'me' : 'foe') + '.svg" alt=""><svg viewBox="0 0 120 170" aria-hidden="true">' +
      '<ellipse cx="60" cy="160" rx="46" ry="7" fill="#000" opacity=".4"/>' +
      '<g stroke="#16120f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M42 104h36l5 47H65l-5-28-5 28H37z" fill="#2b3346"/>' +
      '<path d="M37 149h18v11H32q0-8 5-11zM65 149h18q5 3 5 11H65z" fill="#e9e6de"/>' +
      '<circle cx="25" cy="110" r="6" fill="' + skin + '"/><circle cx="95" cy="110" r="6" fill="' + skin + '"/>' +
      '<path d="M42 59q-12 2-15 17l-7 28 11 4 13-26zM78 59q12 2 15 17l7 28-11 4-13-26z" fill="' + coat + '"/>' +
      '<path d="M42 58q18-7 36 0l4 50q-22 7-44 0z" fill="' + coat + '"/>' +
      '<path d="M66 55l12 3 4 50-14 4z" fill="#000" stroke="none" opacity=".2"/>' + body + '</g></svg>';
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
    var toggle = button('', 'pd-btn--sm bd-turn' + (isMyTurn(game.turn) ? '' : ' is-foe'), function () { logOpen = !logOpen; render(); });
    toggle.textContent = 'Turn ' + game.turn + ' \u00b7 ' + (isMyTurn(game.turn) ? 'You' : foe.name) + ' \u00b7 ' + PHASES[game.phase];
    toggle.dataset.key = 'log';
    toggle.setAttribute('aria-expanded', logOpen);
    var gear = button('', 'pd-btn--sm pd-btn--icon', openSettings);
    gear.dataset.key = 'settings';
    gear.setAttribute('aria-label', 'Settings');
    gear.appendChild(PD.icon('gear'));
    box.append(gear, toggle);
    return box;
  }

  // What the rules allow once per turn, and whether you still have it.
  function onceView() {
    var list = el('ul', 'bd-once');
    list.setAttribute('aria-label', 'Once per turn');
    [['Energy', game.attached], ['Supporter', game.supporter], ['Retreat', game.retreated]].forEach(function (pair) {
      var item = el('li', pair[1] ? 'is-used' : '', pair[0]);
      item.prepend(PD.icon(pair[1] ? 'check' : 'circle'));
      item.appendChild(el('span', 'pd-sr-only', pair[1] ? ': used' : ': available'));
      list.appendChild(item);
    });
    return list;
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
    var turns = el('div', 'bd-log__turns');
    turns.tabIndex = 0;
    turns.setAttribute('role', 'region');
    turns.setAttribute('aria-label', 'Events by turn, newest first');
    var list = null;
    log.slice().reverse().forEach(function (entry, i, all) {
      if (!i || all[i - 1].turn !== entry.turn) {
        var head = el('h3', null, 'Turn ' + entry.turn + ' \u00b7 ' + (isMyTurn(entry.turn) ? 'You' : foe.name));
        if (entry.turn === game.turn) head.appendChild(el('small', null, 'Now'));
        list = el('ol', 'bd-log__list');
        turns.append(head, list);
      }
      var item = el('li', entry.kind === 'ko' ? 'is-key' : '');
      item.append(PD.icon(LOG_ICONS[entry.kind]), el('span', null, entry.text));
      if (entry.amount) {
        var amount = el('em', null, '\u2212' + entry.amount);
        amount.setAttribute('aria-label', entry.amount + ' damage');
        item.appendChild(amount);
      }
      list.appendChild(item);
    });
    aside.append(phases, turns);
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
    var oldHand = stage.querySelector('.bd-hand');
    stage.replaceChildren();

    var rival = el('button', 'bd-rival');
    rival.type = 'button';
    rival.dataset.key = 'rival';
    rival.setAttribute('aria-label', foe.name + ': view profile');
    rival.addEventListener('click', foeProfile);
    rival.appendChild(trainer('bd-trainer--foe', '#3f6fb5', false));
    stage.append(rival, trainer('bd-trainer--me', '#cf3a22', true));
    stage.append(plate(foe, 'bd-plate--foe'), plate(me, 'bd-plate--me'), pilesView(foe, 'bd-piles--foe'), pilesView(me, 'bd-piles--me'));
    stage.append(benchView('Opponent', foe.bench, 'bd-bench--foe', 72), benchView('Your', me.bench, 'bd-bench--me', 80));
    if (foe.active) stage.appendChild(monView(foe.active, 'bd-mon--active bd-mon--foe-active', 128, 'foe-active'));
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
    backs.style.setProperty('--step', Math.min(24, 150 / Math.max(1, foe.hand - 1)) + 'px');
    for (var i = 0; i < foe.hand; i++) {
      var back = el('i', 'bd-back');
      back.style.setProperty('--k', i - (foe.hand - 1) / 2);
      backs.appendChild(back);
    }
    backs.appendChild(el('span', null, foe.hand + ' in hand'));
    stage.appendChild(backs);
    stage.appendChild(handView(oldHand));
    if (targeting && targeting.label) {
      var prompt = el('div', 'bd-prompt', targeting.label);
      if (!targeting.forced) prompt.appendChild(button('Cancel (Esc)', 'pd-btn--sm', cancel));
      stage.appendChild(prompt);
    }

    var end = button(game.over ? 'Back to lobby' : isMyTurn(game.turn) ? 'End turn' : 'Their turn', 'pd-btn--primary pd-btn--lg bd-end', function () {
      if (game.over) { window.location.href = 'lobby.html'; return; }
      menu = null; targeting = null; game.mine = false; say('You ended your turn.', 'end'); run(betweenTurns);
    });
    end.dataset.key = 'end';
    end.disabled = !game.over && (!game.mine || busy || !!targeting);
    if (isMyTurn(game.turn) && !game.over) stage.appendChild(onceView());
    stage.appendChild(end);

    if (menu) menuView();
    if (logOpen) stage.appendChild(logView());
    // A menu that is open keeps the focus on its first option.
    if (focused && !menu) {
      var again = stage.querySelector('[data-key="' + focused + '"]:not(:disabled)') || stage.querySelector('.bd-hand .pd-card');
      if (again) again.focus({ preventScroll: true });
    }
    void stage.offsetWidth; // commit the old bar widths, hand and dimming so the change transitions
    stage.classList.toggle('is-targeting', !!targeting);
    settleHand();
    stage.querySelectorAll('[data-to]').forEach(function (fill) { fill.style.width = fill.dataset.to + '%'; });
  }

  function cancel() {
    if (targeting && targeting.forced) return;
    var picking = targeting && targeting.hand;
    targeting = null;
    menu = null;
    render();
    // Back to the plus that started it, so the hand folds again.
    if (picking) stage.querySelector('.bd-bench--me button.bd-slot').focus({ preventScroll: true });
  }

  // Corners of each platform that face the large circle of the arena, from the top left of its trainer (see board-arena.css).
  var ME_CORNERS = [[65, 144], [130, 144], [168, 163], [170, 174], [189, 183], [192, 204]];
  var FOE_CORNERS = [[-16, 130], [-17, 145], [-9, 167], [46, 182], [59, 196], [115, 196], [152, 168]];

  // Moves a trainer away from the center until the platform is off the circle: first to the side, then up or down.
  // A window has spare room in one of the two, never in both.
  function offCircle(corners, x, y, circle, away, roomX, roomY) {
    function touches() {
      return corners.some(function (c) { return Math.hypot((x + c[0] - circle.x) / circle.rx, (y + c[1] - circle.y) / circle.ry) < 1; });
    }
    for (; roomX > 0 && touches(); roomX -= 2) x += 2 * away;
    for (; roomY > 0 && touches(); roomY -= 2) y -= 2 * away;
    return { x: x, y: y };
  }

  function fit() {
    var scale = Math.min(window.innerWidth / 1310, window.innerHeight / 714);
    stage.parentNode.style.setProperty('--scale', scale);
    // Empty band under the scene in tall windows: the hand still sits on the window edge.
    stage.parentNode.style.setProperty('--edge', (window.innerHeight / scale - 714) / 2 + 'px');
    // The same at each side in wide windows
    stage.parentNode.style.setProperty('--side', (window.innerWidth / scale - 1310) / 2 + 'px');
    // The arena art is 1262x848 with its halfway line at 455.5. Pin that line to the scene's (y 340) and cover the window from there.
    var line = window.innerHeight / 2 + (340 - 357) * scale;
    var art = Math.max(window.innerWidth / 1262, line / 455.5, (window.innerHeight - line) / 392.5);
    stage.parentNode.style.setProperty('--arena-w', 1262 * art + 'px');
    stage.parentNode.style.setProperty('--arena-x', (window.innerWidth - 1262 * art) / 2 + 'px');
    stage.parentNode.style.setProperty('--arena-y', line - 455.5 * art + 'px');
    // The circle of the art in scene units, with its painted line and a small gap. It grows with the art, the platforms do not.
    var ratio = art / scale;
    var circle = { x: 655 - ratio, y: 340 + 28.5 * ratio, rx: 462 * ratio, ry: 192 * ratio };
    var edge = (window.innerHeight / scale - 714) / 2;
    var side = (window.innerWidth / scale - 1310) / 2;
    var out = Math.min(side, 200);
    var mine = offCircle(ME_CORNERS, 47 - out, 329, circle, -1, side - out, edge);
    var theirs = offCircle(FOE_CORNERS, 1124 + out, 117, circle, 1, side - out, edge);
    stage.style.setProperty('--me-x', mine.x + 'px');
    stage.style.setProperty('--me-y', mine.y + 'px');
    stage.style.setProperty('--foe-x', theirs.x + 'px');
    stage.style.setProperty('--foe-y', theirs.y + 'px');
  }

  document.addEventListener('pointermove', function (event) {
    if (event.pointerType !== 'mouse') return;
    var over = !!event.target.closest('.bd-hand');
    if (over !== handOpen && !(over && targeting)) setHand(over);
  });
  document.documentElement.addEventListener('pointerleave', function () { if (handOpen) setHand(false); });
  document.addEventListener('pointerdown', function (event) {
    if (handOpen && !event.target.closest('.bd-hand, .bd-menu')) setHand(false);
  });
  stage.addEventListener('focusin', function (event) {
    var inHand = !!event.target.closest('.bd-hand');
    if (inHand ? !busy && event.target.matches(':focus-visible') : handOpen && !stage.querySelector('.bd-hand:hover')) setHand(inHand);
  });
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
  stage.parentNode.classList.toggle('no-motion', !PD.settings().animations || PD.settings().performance);
  playArena();
  PD.reducedMotion.addEventListener('change', playArena);
  render();
  splash();
})(window.PD = window.PD || {});
