/*
 * Lobby page: battle banner, quests, paged rooms and the mock matchmaking flow.
 * Test states: lobby.html?demo=empty (no rooms, no legal decks) and ?demo=long (very long names).
 */
(function (PD) {
  'use strict';

  var demo = new URLSearchParams(window.location.search).get('demo');
  var LONG = 'Maximiliano Bartholomew Featherstonehaugh the Third';
  var MODES = [
    { key: 'casual', name: 'Quick match', hint: 'Just for fun' },
    { key: 'ranked', name: 'Ranked', hint: 'Climb the ladder' },
    { key: 'friendly', name: 'Friendly room', hint: 'Invite a friend' }
  ];
  var NEWS = [
    'Double XP weekend starts Friday at 18:00.',
    'Nova reached Gold I with a Lightning deck.',
    'New quest rotation every day at midnight.',
    'Ranked season 3 ends in 9 days.'
  ];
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

  /* ---------- Battle banner ---------- */
  $('battle-avatar').appendChild(PD.avatar(getProfile().avatar, 96));
  var ready = PD.getDecks().filter(function (d) { return PD.validateDeck(d.cardIds).valid; }).length;
  $('battle-deck').textContent = ready + (ready === 1 ? ' deck' : ' decks') + ' ready for battle';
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
  $('ticker-toggle').addEventListener('click', function () {
    newsPaused = !newsPaused;
    this.setAttribute('aria-pressed', String(newsPaused));
    this.textContent = newsPaused ? 'Play' : 'Pause';
    this.setAttribute('aria-label', newsPaused ? 'Resume news' : 'Pause news');
  });
  setInterval(function () {
    if (newsPaused || document.hidden) return;
    var node = $('ticker');
    node.classList.add('is-out');
    setTimeout(function () {
      newsIndex = (newsIndex + 1) % NEWS.length;
      node.textContent = node.title = NEWS[newsIndex];
      node.classList.remove('is-out');
    }, 220);
  }, 5000);

  /* ---------- Quests ---------- */
  function renderQuests() {
    var claimed = PD.store.get('claimedQuests', []);
    var claimable = QUESTS.filter(function (q) { return q.progress >= q.goal && claimed.indexOf(q.id) === -1; }).length;
    $('quests-ready').hidden = !claimable;
    $('quests-ready').textContent = claimable + ' to claim';
    $('quests').replaceChildren.apply($('quests'), QUESTS.map(function (quest) {
      var done = quest.progress >= quest.goal;
      var taken = claimed.indexOf(quest.id) !== -1;
      var item = el('li', 'quest');
      var text = el('div', 'quest__text');
      text.append(el('span', null, quest.text), el('span', 'quest__count', quest.progress + ' / ' + quest.goal));
      var bar = el('div', 'pd-progress');
      bar.setAttribute('aria-label', quest.text);
      PD.setProgress(bar, quest.progress, quest.goal);

      var label = taken ? 'Claimed' : (done ? 'Claim ' : '') + '+' + quest.reward;
      var claim = button(label, 'pd-btn--sm' + (done && !taken ? ' pd-btn--primary' : ''), function () {
        var list = PD.store.get('claimedQuests', []);
        if (list.indexOf(quest.id) !== -1) return;
        PD.store.set('claimedQuests', list.concat(quest.id));
        PD.setProfile({ coins: PD.getProfile().coins + quest.reward });
        renderQuests();
        PD.toast('+' + quest.reward + ' coins added!', 'success');
        $('quests-title').tabIndex = -1;
        $('quests-title').focus({ preventScroll: true });
      });
      claim.disabled = !done || taken;
      if (!taken) claim.prepend(PD.icon('coin'));
      claim.setAttribute('aria-label', taken ? quest.text + ': reward claimed' : (done ? 'Claim ' : 'Reward: ') + quest.reward + ' coins, ' + quest.text);
      item.append(text, claim, bar);
      return item;
    }));
  }
  renderQuests();

  /* ---------- Play flow ---------- */
  function legalDecks() {
    var decks = PD.getDecks().map(function (deck) {
      var result = PD.validateDeck(deck.cardIds);
      var valid = result.valid && demo !== 'empty';
      return { id: deck.id, name: demo === 'long' ? deck.name + ' ' + LONG : deck.name, coverType: deck.coverType, total: result.total, valid: valid, reason: result.errors[0] || 'Not available.' };
    });
    return decks;
  }

  function choice(name, value, checked, title, hint, lead) {
    var label = el('label', 'choice');
    var input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    input.checked = checked;
    var text = el('span');
    text.append(el('strong', null, title), el('small', null, hint));
    label.append(input);
    if (lead) label.appendChild(lead);
    label.appendChild(text);
    return label;
  }

  function fieldset(legend, className) {
    var node = el('fieldset', 'choices ' + (className || ''));
    node.appendChild(el('legend', 'pd-label', legend));
    return node;
  }

  /* options: { opponent?: {name, avatar, level}, mode?: string } */
  function openPlay(options) {
    options = options || {};
    var timer = null;
    var selected = { mode: options.mode || 'casual', deckId: null };
    var body = el('div');
    var modal = PD.openModal({ title: 'Choose your duel', body: body, className: 'lobby-play', onClose: function () { clearTimeout(timer); } });
    var heading = modal.el.querySelector('h2');
    // Closing must stop a pending search at once, not after the exit transition.
    new MutationObserver(function () {
      if (!modal.el.classList.contains('is-open')) clearTimeout(timer);
    }).observe(modal.el, { attributes: true, attributeFilter: ['class'] });

    function setup() {
      heading.textContent = options.opponent ? 'Join ' + options.opponent.name : 'Choose your duel';
      body.replaceChildren();
      var decks = legalDecks();
      var firstLegal = decks.find(function (d) { return d.valid; });
      if (!decks.some(function (d) { return d.id === selected.deckId && d.valid; })) selected.deckId = firstLegal ? firstLegal.id : null;

      if (!options.opponent) {
        var modes = fieldset('Mode', 'choices--row');
        MODES.forEach(function (mode) {
          modes.appendChild(choice('mode', mode.key, mode.key === selected.mode, mode.name, mode.hint));
        });
        body.appendChild(modes);
      }

      var list = fieldset('Deck');
      decks.forEach(function (deck) {
        var item = choice('deck', deck.id, deck.id === selected.deckId, deck.name,
          deck.valid ? deck.total + ' cards, ready' : 'Not legal: ' + deck.reason, PD.typeIcon(deck.coverType, 32));
        item.querySelector('input').disabled = !deck.valid;
        list.appendChild(item);
      });
      body.appendChild(list);

      if (!firstLegal) {
        var note = el('p', 'pd-error', 'You need a legal 60-card deck to play. ');
        var link = el('a', null, 'Build one');
        link.href = 'decks.html';
        note.appendChild(link);
        body.appendChild(note);
      }

      var go = button(options.opponent ? 'Join duel' : 'Find match', 'pd-btn--primary pd-btn--lg', function () {
        var mode = body.querySelector('input[name="mode"]:checked');
        if (mode) selected.mode = mode.value;
        selected.deckId = body.querySelector('input[name="deck"]:checked').value;
        search();
      });
      go.disabled = !firstLegal;
      var end = el('div', 'modal-end');
      end.appendChild(go);
      body.appendChild(end);
    }

    function search() {
      var friendly = selected.mode === 'friendly' && !options.opponent;
      heading.textContent = friendly ? 'Waiting for your friend' : 'Searching for opponent…';
      var view = el('div', 'searching');
      var radar = el('div', 'radar');
      radar.appendChild(PD.avatar(getProfile().avatar, 72));
      var status = el('p', null, options.opponent ? 'Connecting to the room…' : friendly ? 'Share room code 4821.' : modeName(selected.mode) + ' queue. This takes a few seconds.');
      status.setAttribute('role', 'status');
      var cancel = button('Cancel', 'pd-btn--danger', function () {
        clearTimeout(timer);
        setup();
        body.querySelector('input:checked').focus();
      });
      view.append(radar, status, cancel);
      body.replaceChildren(view);
      cancel.focus();
      timer = setTimeout(found, options.opponent ? 1400 : 3200);
    }

    function fighter(className, player, line) {
      var node = el('div', 'fighter ' + className);
      node.append(PD.avatar(player.avatar, 84), el('strong', null, player.name), el('span', null, 'Level ' + player.level), el('span', 'pd-badge pd-badge--neutral', line));
      return node;
    }

    function found() {
      var me = getProfile();
      var foe = options.opponent || { name: demo === 'long' ? LONG : 'Nova', avatar: 'volt', level: 17 };
      var deck = legalDecks().find(function (d) { return d.id === selected.deckId; });
      heading.textContent = 'Match found!';
      var versus = el('div', 'versus');
      var vs = el('span', 'versus__vs', 'VS');
      versus.append(fighter('', me, deck ? deck.name : 'Your deck'), vs, fighter('fighter--foe', foe, modeName(selected.mode)));
      var note = el('p', 'pd-muted', 'The duel board is not part of this prototype yet.');
      note.setAttribute('role', 'status');
      var back = button('Back to lobby', 'pd-btn--primary', modal.close);
      var end = el('div', 'modal-end');
      end.appendChild(back);
      body.replaceChildren(versus, note, end);
      back.focus({ preventScroll: true });
    }

    setup();
  }

  $('play').addEventListener('click', function () { openPlay(); });

  /* ---------- Rooms ---------- */
  function rooms() {
    if (demo === 'empty') return PD.store.get('myRooms', []);
    var all = PD.store.get('myRooms', []).concat(PD.data.rooms);
    if (demo !== 'long') return all;
    return all.map(function (room) { return Object.assign({}, room, { name: room.name + ' ' + LONG, host: LONG }); });
  }

  function askCode(room, onValid) {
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
    var submit = button('Unlock', 'pd-btn--primary');
    submit.type = 'submit';
    var end = el('div', 'modal-end');
    end.appendChild(submit);
    form.append(el('p', null, 'Demo: any 4 digits work, except 0000.'), label, input, error, end);
    var modal = PD.openModal({ title: 'Private room', body: form });
    var done = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (done) return;
      var ok = /^\d{4}$/.test(input.value) && input.value !== '0000';
      error.textContent = ok ? '' : 'That code does not open this room.';
      if (!ok) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      done = true;
      modal.close();
      setTimeout(onValid, 180); // let the first dialog finish closing
    });
    input.focus();
  }

  function roomItem(room) {
    var item = el('li', 'room');
    var text = el('div');
    text.style.minWidth = '0';
    var tags = el('div', 'room__tags');
    tags.append(el('span', 'pd-badge pd-badge--' + (room.mode === 'ranked' ? 'info' : 'neutral'), modeName(room.mode)),
      el('span', 'pd-badge pd-badge--neutral', room.players + '/' + room.capacity + ' players'));
    if (room.status === 'private') {
      var lock = el('span', 'pd-badge');
      lock.append(PD.icon('lock'), el('span', null, 'Private'));
      tags.appendChild(lock);
    }
    var title = el('h3', null, room.name);
    title.title = room.name;
    var age = room.minutesAgo ? room.minutesAgo + ' min ago' : 'just now';
    var meta = el('p', 'room__meta', room.mine ? 'Your room · ' + age : room.host + ' · Lv ' + room.hostLevel + ' · ' + age);
    text.append(title, meta, tags);

    var action;
    if (room.mine) {
      action = button('Close', 'pd-btn--sm pd-btn--danger', function () {
        PD.store.set('myRooms', PD.store.get('myRooms', []).filter(function (r) { return r.id !== room.id; }));
        renderRooms();
        $('create-room').focus();
        PD.toast('Room closed.', 'info');
      });
    } else {
      action = button('Join', 'pd-btn--sm', function () {
        var join = function () {
          openPlay({ mode: room.mode, opponent: { name: room.host, avatar: room.hostAvatar, level: room.hostLevel } });
        };
        if (room.status === 'private') askCode(room, join);
        else join();
      });
    }
    action.setAttribute('aria-label', (room.mine ? 'Close room ' : 'Join ' + (room.status === 'private' ? 'private room ' : '')) + room.name);
    item.append(PD.avatar(room.mine ? getProfile().avatar : room.hostAvatar), text, action);
    return item;
  }

  /* Stands in for GET /rooms?page=&size=: the server pages the list, the client only asks for one page. */
  var PAGE_SIZE = 4;
  var roomPage = 0;
  function fetchRooms(page) {
    var all = rooms();
    var pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, pages - 1));
    return { items: all.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), page: page, pages: pages };
  }

  function renderRooms(newId) {
    var result = fetchRooms(newId ? 0 : roomPage);
    roomPage = result.page;
    var host = $('rooms');
    host.replaceChildren();
    PD.renderPager($('rooms-pager'), { page: result.page, pages: result.pages, onChange: function (page) { roomPage = page; renderRooms(); } });
    if (!result.items.length) {
      var empty = el('li', 'pd-empty');
      empty.append(el('h3', null, 'No open rooms'), el('p', null, 'Be the first: create one and invite a friend.'));
      host.appendChild(empty);
      return;
    }
    result.items.forEach(function (room) {
      var item = roomItem(room);
      if (room.id === newId) item.classList.add('is-new');
      host.appendChild(item);
    });
  }
  renderRooms();
  $('create-room').addEventListener('click', function () {
    var form = el('form', 'modal-form');
    form.noValidate = true;
    var nameLabel = el('label', 'pd-label', 'Room name');
    nameLabel.htmlFor = 'room-name';
    var name = el('input', 'pd-input');
    name.id = 'room-name';
    name.maxLength = 30;
    name.autocomplete = 'off';
    name.placeholder = 'Sunday duels';
    name.setAttribute('aria-describedby', 'room-name-error');
    var error = el('span', 'pd-error');
    error.id = 'room-name-error';
    var modeLabel = el('label', 'pd-label', 'Mode');
    modeLabel.htmlFor = 'room-mode';
    var mode = el('select', 'pd-select');
    mode.id = 'room-mode';
    MODES.forEach(function (m) {
      var option = el('option', null, m.name);
      option.value = m.key;
      mode.appendChild(option);
    });
    var check = el('label', 'modal-check');
    var secret = el('input');
    secret.type = 'checkbox';
    check.append(secret, el('span', null, 'Private (friends need a code)'));
    var submit = button('Create', 'pd-btn--primary');
    submit.type = 'submit';
    var end = el('div', 'modal-end');
    end.appendChild(submit);
    form.append(nameLabel, name, error, modeLabel, mode, check, end);
    var modal = PD.openModal({ title: 'Create room', body: form });
    var done = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (done) return;
      var value = name.value.trim();
      if (value.length < 3) {
        error.textContent = 'Give the room a name with 3 characters or more.';
        name.setAttribute('aria-invalid', 'true');
        name.focus();
        return;
      }
      done = true;
      var room = { id: 'mine-' + Date.now().toString(36), mine: true, name: value, mode: mode.value, status: secret.checked ? 'private' : 'open', players: 1, capacity: 2, minutesAgo: 0 };
      PD.store.set('myRooms', [room].concat(PD.store.get('myRooms', [])).slice(0, 3));
      renderRooms(room.id);
      modal.close();
      PD.toast(secret.checked ? 'Private room ready. Code: 4821.' : 'Room created. Waiting for a rival.', 'success');
    });
    name.focus();
  });
})(window.PD);
