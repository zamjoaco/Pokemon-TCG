/*
 * Lobby page: match setup banner, the quests and history dropdowns and the mock matchmaking flow.
 * Test states: lobby.html?demo=empty (no legal decks) and ?demo=long (very long names).
 */
(function (PD) {
  'use strict';

  var demo = new URLSearchParams(window.location.search).get('demo');
  var LONG = 'Maximiliano Bartholomew Featherstonehaugh the Third';
  var MODES = [
    { key: 'casual', name: 'Quick match' },
    { key: 'ranked', name: 'Ranked' },
    { key: 'friendly', name: 'Friendly room' },
    { key: 'bot', name: 'Bot match' }
  ];
  var NEWS = [
    'Double XP weekend starts Friday at 18:00.',
    'Nova reached Gold I with a Lightning deck.',
    'New quest rotation every day at midnight.',
    'Ranked season 3 ends in 9 days.'
  ];
  var BOTS = {
    easy: { name: 'Easy bot', avatar: 'sprout', level: 5, bot: true },
    medium: { name: 'Medium bot', avatar: 'ripple', level: 15, bot: true },
    hard: { name: 'Hard bot', avatar: 'dusk', level: 30, bot: true }
  };
  var QUESTS = [
    { id: 'q-win', text: 'Win 1 match', progress: 1, goal: 1, reward: 100 },
    { id: 'q-energy', text: 'Attach 20 Energy cards', progress: 13, goal: 20, reward: 80 },
    { id: 'q-evolve', text: 'Evolve 5 Pokémon', progress: 2, goal: 5, reward: 60 }
  ];

  function $(id) { return document.getElementById(id); }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, className, onClick) {
    var node = el('button', 'pd-btn ' + (className || ''), label);
    node.type = 'button';
    if (onClick) node.addEventListener('click', onClick);
    return node;
  }
  function format(n) { return n.toLocaleString('en-US'); }
  function modeName(key) {
    var mode = MODES.find(function (m) { return m.key === key; });
    return mode ? mode.name : key;
  }
  function getProfile() {
    var profile = PD.getProfile();
    if (demo === 'long') profile.name = LONG;
    return profile;
  }

  PD.mountShell({ active: 'lobby' });

  /* ---------- Online counter and news ---------- */
  var online = 1284;
  setInterval(function () {
    if (document.hidden) return;
    online += Math.round(Math.random() * 10 - 4);
    $('online').textContent = format(online);
  }, 4000);

  var newsIndex = 0;
  var newsPaused = false;
  $('ticker').textContent = $('ticker').title = NEWS[0];
  $('ticker-toggle').appendChild(PD.icon('pause'));
  $('ticker-toggle').addEventListener('click', function () {
    newsPaused = !newsPaused;
    this.replaceChildren(PD.icon(newsPaused ? 'play' : 'pause'));
    this.setAttribute('aria-label', newsPaused ? 'Resume news' : 'Pause news');
  });
  setInterval(function () {
    if (newsPaused || document.hidden) return;
    var node = $('ticker');
    node.classList.add('is-out');
    setTimeout(function () {
      newsIndex = (newsIndex + 1) % NEWS.length;
      node.textContent = node.title = NEWS[newsIndex];
      node.classList.replace('is-out', 'is-in');
      void node.offsetWidth; // place the new line below before it rises
      node.classList.remove('is-in');
    }, 220);
  }, 5000);

  /* ---------- Quests ---------- */
  function renderQuests() {
    var claimed = PD.store.get('claimedQuests', []);
    var claimable = QUESTS.filter(function (q) { return q.progress >= q.goal && claimed.indexOf(q.id) === -1; }).length;
    $('quests-ready').hidden = !claimable;
    $('quests-ready').replaceChildren(String(claimable), el('span', null, ' to claim'));
    $('quests').replaceChildren.apply($('quests'), QUESTS.map(function (quest) {
      var done = quest.progress >= quest.goal;
      var taken = claimed.indexOf(quest.id) !== -1;
      var item = el('li', 'quest');
      var text = el('div', 'quest__text');
      text.append(el('span', null, quest.text), el('span', 'quest__count', quest.progress + ' / ' + quest.goal));
      var bar = el('div', 'pd-progress');
      bar.setAttribute('aria-label', quest.text);
      PD.setProgress(bar, quest.progress, quest.goal);

      // Only a claimable reward is a button; the rest is plain text.
      var action;
      if (done && !taken) {
        action = button('Claim +' + quest.reward, 'pd-btn--sm quest__action', function () {
          var list = PD.store.get('claimedQuests', []);
          if (list.indexOf(quest.id) !== -1) return;
          PD.store.set('claimedQuests', list.concat(quest.id));
          PD.setProfile({ coins: PD.getProfile().coins + quest.reward });
          var coins = document.querySelector('.pd-player .pd-coins');
          if (coins) coins.classList.add('is-bumped');
          renderQuests();
          PD.toast('+' + quest.reward + ' coins added!', 'success');
          $('quests-title').focus({ preventScroll: true });
        });
        action.prepend(PD.icon('coin'));
        action.setAttribute('aria-label', 'Claim ' + quest.reward + ' coins, ' + quest.text);
      } else {
        action = el('span', 'quest__reward quest__action');
        action.append(PD.icon(taken ? 'check' : 'coin'), el('span', null, taken ? 'Claimed' : '+' + quest.reward + ' coins'));
      }
      item.append(text, bar, action);
      return item;
    }));
  }
  renderQuests();

  /* ---------- Match setup ---------- */
  var decks = PD.getDecks().map(function (deck) {
    var valid = PD.validateDeck(deck.cardIds).valid && demo !== 'empty';
    return { id: deck.id, name: demo === 'long' ? deck.name + ' ' + LONG : deck.name, cardIds: deck.cardIds, coverType: deck.coverType, valid: valid };
  });
  var saved = PD.store.get('lobbyDeck', null);
  var deck = decks.find(function (d) { return d.valid && d.id === saved; }) || decks.find(function (d) { return d.valid; }) || null;
  var mode = PD.store.get('lobbyMode', 'casual');
  if (!MODES.some(function (m) { return m.key === mode; })) mode = 'casual';

  var level = PD.store.get('lobbyLevel', 'easy');
  if (!BOTS[level]) level = 'easy';

  /* Every way to start a match. */
  var CHOICES = [
    { value: 'casual', name: 'Quick', icon: 'zap' },
    { value: 'ranked', name: 'Ranked', icon: 'diamond' },
    { value: 'friendly', name: 'Friend', icon: 'users' },
    { value: 'bot', name: 'Bot', icon: 'gear' }
  ];
  // Rich options only where the select can draw them; a native list would glue the texts together.
  var rich = window.CSS && CSS.supports('appearance', 'base-select');
  function option(value, name, lead, note) {
    var node = el('option', null, rich ? undefined : name + (note ? ' (' + note.toLowerCase() + ')' : ''));
    node.value = value;
    if (rich) {
      var text = el('span', 'pick__text');
      text.append(el('strong', null, name));
      if (note) text.append(el('small', null, note));
      node.append(lead, text);
    }
    return node;
  }

  /* The deck's three toughest Pokémon, toughest in the middle. */
  function renderFan() {
    var ids = (deck || decks[0] || { cardIds: [] }).cardIds;
    var best = ids.filter(function (id, i) { return ids.indexOf(id) === i; })
      .map(function (id) { return PD.data.getCard(id); })
      .filter(function (card) { return card && card.supertype === 'Pokemon'; })
      .sort(function (a, b) { return b.hp - a.hp; })
      .slice(0, 3);
    if (best.length === 3) best = [best[1], best[0], best[2]];
    $('fan').replaceChildren.apply($('fan'), best.map(function (card) {
      var slot = el('span', 'fan__slot');
      var face = PD.renderCard(card);
      face.addEventListener('click', function () { PD.openCardModal(card); });
      slot.appendChild(face);
      return slot;
    }));
  }

  function renderActions() {
    var friendly = mode === 'friendly';
    document.querySelector('.battle').dataset.mode = mode;
    $('play').textContent = friendly ? 'Create room' : mode === 'bot' ? 'Play vs bot' : 'Find match';
    $('join-code').hidden = !friendly;
    $('play').disabled = $('join-code').disabled = !deck;
  }


  decks.forEach(function (d) {
    var node = option(d.id, d.name, PD.typeIcon(d.coverType, 32), d.valid ? null : 'Not legal');
    node.disabled = !d.valid;
    node.selected = Boolean(deck) && d.id === deck.id;
    $('deck').appendChild(node);
  });
  if (!deck) $('deck').prepend(new Option('No legal deck', '', true, true));
  $('deck').disabled = !deck;
  $('no-deck').hidden = Boolean(deck);
  $('deck').addEventListener('change', function () {
    var id = this.value;
    deck = decks.find(function (d) { return d.id === id; });
    PD.store.set('lobbyDeck', id);
    renderFan();
  });
  CHOICES.forEach(function (choice) {
    var icon = el('span', 'pick__icon');
    icon.appendChild(PD.icon(choice.icon));
    var node = option(choice.value, choice.name, icon);
    node.selected = choice.value === mode;
    $('mode').appendChild(node);
  });
  $('mode').addEventListener('change', function () {
    mode = this.value;
    PD.store.set('lobbyMode', mode);
    renderActions();
  });
  renderFan();
  renderActions();

  /* ---------- Recent matches ---------- */
  function row(avatar, title, detail, end) {
    var item = el('li', 'row');
    var text = el('span', 'row__text');
    var strong = el('strong', null, title);
    strong.title = title;
    text.append(strong, el('small', null, detail));
    item.append(PD.avatar(avatar), text, end);
    return item;
  }

  $('history').replaceChildren.apply($('history'), PD.data.history.slice(0, 3).map(function (match) {
    var won = match.result === 'win';
    var used = decks.find(function (d) { return d.id === match.deckId; });
    var end = el('span', 'row__result' + (won ? '' : ' row__result--loss'), won ? 'Win' : 'Loss');
    end.appendChild(el('small', null, '+' + match.coins + ' coins'));
    return row(match.opponentAvatar, match.opponent, (used ? used.name + ' · ' : '') + match.minutes + ' min', end);
  }));

  /* ---------- Play flow ---------- */
  /* kind: 'queue' (matchmaking), 'host' (own room) or 'join' (a friend's room). */
  function openPlay(kind) {
    var timer = null;
    var clock = null;
    function stop() { clearTimeout(timer); clearInterval(clock); }

    var body = el('div');
    var title = { queue: 'Searching for opponent…', host: 'Waiting for your friend', join: 'Joining room' }[kind];
    var modal = PD.openModal({ title: title, body: body, className: 'lobby-play', onClose: stop });
    var heading = modal.el.querySelector('h2');
    // Closing must stop a pending search at once, not after the exit transition.
    new MutationObserver(function () {
      if (!modal.el.classList.contains('is-open')) stop();
    }).observe(modal.el, { attributes: true, attributeFilter: ['class'] });

    var view = el('div', 'searching');
    var radar = el('div', 'radar');
    radar.appendChild(PD.avatar(getProfile().avatar, 72));
    var status = el('p', null, kind === 'join' ? 'Connecting to the room…' : kind === 'host' ? 'Share room code 4821.' : modeName(mode) + ' with ' + deck.name + '.');
    status.setAttribute('role', 'status');
    var elapsed = el('p', 'pd-muted', '0:00');
    var seconds = 0;
    clock = setInterval(function () {
      seconds += 1;
      elapsed.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }, 1000);
    var cancel = button('Cancel', 'pd-btn--danger', modal.close);
    view.append(radar, status, elapsed, cancel);
    body.appendChild(view);
    cancel.focus();
    timer = setTimeout(found, kind === 'join' ? 1400 : 3200);

    function fighter(className, player, line) {
      var node = el('div', 'fighter ' + className);
      node.append(PD.avatar(player.avatar, 84), el('strong', null, player.name), el('span', null, 'Level ' + player.level), el('span', 'pd-badge pd-badge--neutral', line));
      return node;
    }

    function found() {
      stop();
      var foe = { name: demo === 'long' ? LONG : 'Nova', avatar: 'volt', level: 17 };
      heading.textContent = 'Match found!';
      var versus = el('div', 'versus');
      versus.append(fighter('', getProfile(), deck.name), el('span', 'versus__vs', 'VS'), fighter('fighter--foe', foe, modeName(kind === 'queue' ? mode : 'friendly')));
      var enter = button('Enter the duel', 'pd-btn--primary', function () {
        PD.store.set('duel', { name: foe.name, avatar: foe.avatar, level: foe.level });
        window.location.href = kind === 'queue' && mode === 'ranked' ? 'board-ranked.html' : 'board.html';
      });
      var end = el('div', 'modal-end');
      end.append(button('Back to lobby', '', modal.close), enter);
      body.replaceChildren(versus, end);
      enter.focus({ preventScroll: true });
    }
  }

  /* No queue against a bot: pick how hard it plays and go to the board. The last pick has the focus. */
  function askLevel() {
    var list = el('div', 'levels');
    var modal = PD.openModal({ title: 'Choose difficulty', body: list });
    var buttons = Object.keys(BOTS).map(function (key) {
      var name = key.charAt(0).toUpperCase() + key.slice(1);
      var node = button(name, 'pd-btn--lg' + (key === level ? ' pd-btn--primary' : ''), function () {
        PD.store.set('lobbyLevel', key);
        PD.store.set('duel', BOTS[key]);
        modal.el.remove(); // a page restored by Back must not bring the dialog along
        PD.go('board.html');
      });
      list.appendChild(node);
      return node;
    });
    buttons[Object.keys(BOTS).indexOf(level)].focus();
  }

  function askCode() {
    var form = el('form', 'modal-form');
    form.noValidate = true;
    var label = el('label', 'pd-label', 'Room code (4 digits)');
    label.htmlFor = 'room-code';
    var input = el('input', 'pd-input');
    input.id = 'room-code';
    input.inputMode = 'numeric';
    input.maxLength = 4;
    input.autocomplete = 'off';
    input.setAttribute('aria-describedby', 'room-code-error');
    var error = el('span', 'pd-error');
    error.id = 'room-code-error';
    error.setAttribute('role', 'alert');
    var submit = button('Join', 'pd-btn--primary');
    submit.type = 'submit';
    var end = el('div', 'modal-end');
    end.appendChild(submit);
    form.append(el('p', null, 'Demo: any 4 digits work, except 0000.'), label, input, error, end);
    var modal = PD.openModal({ title: 'Join a friend', body: form });
    var done = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (done) return;
      var ok = /^\d{4}$/.test(input.value) && input.value !== '0000';
      error.textContent = ok ? '' : 'No room with that code. Check it with your friend.';
      if (!ok) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      done = true;
      modal.close();
      setTimeout(function () { openPlay('join'); }, 180); // let the first dialog finish closing
    });
    input.focus();
  }

  $('play').addEventListener('click', function () {
    if (mode !== 'bot') { openPlay(mode === 'friendly' ? 'host' : 'queue'); return; }
    askLevel();
  });
  $('join-code').addEventListener('click', askCode);

})(window.PD);
