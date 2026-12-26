/*
 * Friends drawer: the friend list with presence, and one chat per friend.
 * Classic script; load after shell.js. PD.mountShell calls PD.mountFriends(nav).
 */
(function (PD) {
  'use strict';

  var STATUS = {
    online: { order: 0, label: 'Online' },
    match: { order: 1, label: 'In a match' },
    offline: { order: 2, label: 'Offline' }
  };
  // ponytail: canned answers so the demo shows incoming messages; the real chat needs the backend.
  var REPLIES = ['Sounds good!', 'Give me five minutes.', 'Ha, nice one.', 'Let\u2019s play after this.'];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function iconButton(icon, label, className) {
    var node = el('button', 'friends__icon' + (className ? ' ' + className : ''));
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.appendChild(PD.icon(icon));
    return node;
  }

  function when(iso) {
    var date = new Date(iso);
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function statusText(friend) {
    return STATUS[friend.status].label + (friend.lastSeen ? ' \u00b7 ' + friend.lastSeen : '');
  }

  function face(friend) {
    var node = el('span', 'friend__face friend__face--' + friend.status);
    var mark = el('i', 'presence presence--' + friend.status);
    mark.setAttribute('aria-hidden', 'true');
    node.append(PD.avatar(friend.avatar, 40), mark);
    return node;
  }

  function identity(friend) {
    var node = el('span', 'friend__text');
    node.append(el('strong', null, friend.name), el('span', 'friend__status friend__status--' + friend.status, statusText(friend)));
    return node;
  }

  PD.mountFriends = function (nav) {
    var friends = PD.data.friends.slice().sort(function (a, b) {
      return STATUS[a.status].order - STATUS[b.status].order || a.name.localeCompare(b.name);
    });
    var state = PD.store.get('friends', null);
    if (!state) {
      state = { chats: {}, unread: {} };
      friends.forEach(function (f) {
        state.chats[f.id] = f.messages;
        state.unread[f.id] = f.unread;
      });
    }
    function save() { PD.store.set('friends', state); }

    var current = null; // friend whose chat is shown
    var replying = {};  // friend ids with an answer on the way

    /* ---------- Sidebar button ---------- */
    var toggle = el('button', 'pd-nav__link friends-toggle');
    toggle.type = 'button';
    toggle.setAttribute('popovertarget', 'pd-friends');
    var badge = el('b', 'friends__count friends-toggle__badge');
    badge.setAttribute('aria-hidden', 'true');
    toggle.append(PD.icon('users'), el('span', null, 'Friends'), badge);
    var wrap = el('span');
    wrap.appendChild(toggle);
    nav.appendChild(wrap);

    /* ---------- Drawer ---------- */
    var panel = el('section', 'friends');
    panel.id = 'pd-friends';
    panel.setAttribute('popover', '');
    panel.setAttribute('aria-label', 'Friends');

    function closeButton() {
      var node = iconButton('close', 'Close friends', 'friends__close');
      node.setAttribute('popovertarget', 'pd-friends');
      node.setAttribute('popovertargetaction', 'hide');
      return node;
    }

    var listView = el('div', 'friends__view');
    var listHead = el('header', 'friends__head');
    var online = friends.filter(function (f) { return f.status === 'online'; }).length;
    listHead.append(el('h2', null, 'Friends'), el('span', 'friends__online', online + ' online'), closeButton());
    var list = el('ul', 'friends__list');
    listView.append(listHead, list);

    var chatView = el('div', 'friends__view');
    chatView.hidden = true;
    var chatHead = el('header', 'friends__head friends__head--chat');
    var back = iconButton('back', 'Back to friends');
    var who = el('h2', 'friends__who');
    chatHead.append(back, who, closeButton());
    var log = el('div', 'chat__log');
    log.setAttribute('role', 'log');
    log.tabIndex = 0;
    var note = el('p', 'chat__note');
    note.setAttribute('aria-live', 'polite');
    var form = el('form', 'chat__form');
    var input = el('input', 'pd-input');
    input.maxLength = 200;
    input.autocomplete = 'off';
    var send = el('button', 'pd-btn', 'Send');
    send.type = 'submit';
    form.append(input, send);
    chatView.append(chatHead, log, note, form);

    panel.append(listView, chatView);
    document.body.appendChild(panel);

    function renderBadge() {
      var total = friends.reduce(function (sum, f) { return sum + (state.unread[f.id] || 0); }, 0);
      badge.textContent = total;
      badge.hidden = !total;
      toggle.setAttribute('aria-label', total ? 'Friends, ' + total + (total === 1 ? ' unread message' : ' unread messages') : 'Friends');
    }

    function renderList() {
      list.replaceChildren.apply(list, friends.map(function (f) {
        var row = el('button', 'friend');
        row.type = 'button';
        row.dataset.id = f.id;
        row.append(face(f), identity(f));
        var unread = state.unread[f.id];
        if (unread) {
          var count = el('b', 'friends__count', unread);
          count.setAttribute('aria-hidden', 'true');
          row.append(count, el('span', 'pd-sr-only', unread + ' unread'));
        }
        row.addEventListener('click', function () { openChat(f); });
        var item = el('li');
        item.appendChild(row);
        return item;
      }));
      renderBadge();
    }

    function bubble(friend, message) {
      var mine = message.from === 'me';
      var node = el('p', 'msg' + (mine ? ' msg--me' : ''));
      var time = el('time', null, when(message.at));
      time.dateTime = message.at;
      node.append(el('span', 'pd-sr-only', (mine ? 'You' : friend.name) + ': '), el('span', null, message.text), time);
      return node;
    }

    function renderNote() {
      var text = '';
      if (replying[current.id]) text = current.name + ' is typing\u2026';
      else if (current.status === 'match') text = current.name + ' is in a match and may answer later.';
      else if (current.status === 'offline') text = current.name + ' is offline and will see this later.';
      note.textContent = text;
      note.hidden = !text;
    }

    function toBottom() { log.scrollTop = log.scrollHeight; }

    function markRead(friend) {
      state.unread[friend.id] = 0;
      save();
      renderList();
    }

    function append(friend, message) {
      var empty = log.querySelector('.chat__empty');
      if (empty) empty.remove();
      var node = bubble(friend, message);
      node.classList.add('is-new');
      log.appendChild(node);
      toBottom();
    }

    function openChat(friend) {
      current = friend;
      who.replaceChildren(face(friend), identity(friend));
      log.setAttribute('aria-label', 'Conversation with ' + friend.name);
      var messages = state.chats[friend.id] || [];
      log.replaceChildren.apply(log, messages.length
        ? messages.map(function (m) { return bubble(friend, m); })
        : [el('p', 'chat__empty', 'No messages yet. Say hi to ' + friend.name + '.')]);
      input.value = '';
      input.placeholder = 'Message ' + friend.name;
      input.setAttribute('aria-label', 'Message ' + friend.name);
      renderNote();
      listView.hidden = true;
      chatView.hidden = false;
      markRead(friend);
      toBottom();
      // On touch, focusing the field would open the keyboard over the conversation.
      (window.matchMedia('(pointer: fine)').matches ? input : back).focus();
    }

    function post(friend, from, text) {
      var message = { from: from, text: text, at: new Date().toISOString() };
      (state.chats[friend.id] = state.chats[friend.id] || []).push(message);
      if (current === friend) append(friend, message);
      // Read only if the person is looking at this chat right now.
      if (from === 'them' && !(current === friend && panel.matches(':popover-open'))) {
        state.unread[friend.id] = (state.unread[friend.id] || 0) + 1;
      }
      save();
      renderList();
    }

    function answer(friend) {
      if (friend.status !== 'online' || replying[friend.id]) return;
      replying[friend.id] = true;
      renderNote();
      setTimeout(function () {
        replying[friend.id] = false;
        post(friend, 'them', REPLIES[state.chats[friend.id].length % REPLIES.length]);
        if (current) renderNote();
      }, 1600);
    }

    back.addEventListener('click', function () {
      var id = current.id;
      current = null;
      chatView.hidden = true;
      listView.hidden = false;
      list.querySelector('[data-id="' + id + '"]').focus();
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = input.value.trim();
      input.focus();
      if (!text) return;
      input.value = '';
      post(current, 'me', text);
      answer(current);
    });

    // The drawer keeps the open chat (and the draft) when it is closed and opened again.
    panel.addEventListener('toggle', function (event) {
      if (event.newState !== 'open' || !current) return;
      markRead(current);
      toBottom();
    });

    renderList();
  };
})(window.PD = window.PD || {});
