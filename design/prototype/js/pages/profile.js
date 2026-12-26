/* Profile page behavior. Uses only PD public API + page-owned DOM. */
(function () {
  'use strict';

  var AVATAR_KEYS = ['ember', 'ripple', 'sprout', 'volt', 'dusk'];
  var AVATAR_LABELS = { ember: 'Ember', ripple: 'Ripple', sprout: 'Sprout', volt: 'Volt', dusk: 'Dusk' };
  var FAVORITES_KEY = 'favoriteCards';
  var MEMBER_SINCE = 'April 2026';
  var HISTORY_PAGE = 5;

  function $(id) { return document.getElementById(id); }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function capital(word) { return word ? word.charAt(0).toUpperCase() + word.slice(1) : ''; }
  function number(n) { return Number(n || 0).toLocaleString('en-US'); }
  function getProfile() { return PD.getProfile(); }
  function getHistory() { return (PD.data.history || []).slice(); }

  PD.mountShell({ active: 'profile' });

  /* ---------- Banner ---------- */
  function renderHero() {
    var profile = getProfile();
    $('profile-avatar').replaceChildren(PD.avatar(profile.avatar || 'ember', 104));
    $('profile-name').textContent = profile.name || 'Trainer';
    $('profile-rank').textContent = profile.rank || 'Rookie';
    $('profile-member').textContent = 'Level ' + profile.level + ' \u00b7 Member since ' + MEMBER_SINCE;
    var fav = $('profile-fav-type');
    fav.replaceChildren();
    if (profile.favoriteType) fav.append(PD.typeIcon(profile.favoriteType, 24), el('span', null, capital(profile.favoriteType) + ' duelist'));
    $('profile-xp-text').textContent = number(profile.xp) + ' / ' + number(profile.xpToNext) + ' XP to next level';
    PD.setProgress($('profile-xp-bar'), profile.xp, profile.xpToNext);
  }
  /* ---------- Edit profile modal ---------- */
  function openEditModal() {
    var profile = getProfile();
    var form = el('form', 'profile-edit-form');
    form.noValidate = true;

    var nameField = el('div', 'pd-field');
    var nameLabel = el('label', 'pd-label', 'Display name');
    nameLabel.setAttribute('for', 'profile-name-input');
    var nameInput = el('input', 'pd-input');
    nameInput.id = 'profile-name-input';
    nameInput.type = 'text';
    nameInput.value = (profile.name || '').slice(0, 20);
    nameInput.maxLength = 20;
    nameInput.autocomplete = 'nickname';
    nameInput.placeholder = 'Your trainer name';
    nameInput.setAttribute('aria-describedby', 'profile-name-help profile-name-error');
    var nameHelp = el('span', 'pd-muted', '2 to 20 characters.');
    nameHelp.id = 'profile-name-help';
    nameHelp.style.fontSize = 'var(--text-sm)';
    var nameError = el('span', 'pd-error');
    nameError.id = 'profile-name-error';
    nameError.setAttribute('role', 'status');
    nameError.setAttribute('aria-live', 'polite');
    nameError.hidden = true;
    nameField.append(nameLabel, nameInput, nameHelp, nameError);

    var avatarField = el('div', 'pd-field');
    var avatarLabel = el('p', 'pd-label', 'Choose your avatar');
    avatarLabel.id = 'avatar-picker-label';
    var picker = el('div', 'profile-avatar-picker');
    picker.setAttribute('role', 'radiogroup');
    picker.setAttribute('aria-labelledby', 'avatar-picker-label');

    var selectedAvatar = AVATAR_KEYS.indexOf(profile.avatar) !== -1 ? profile.avatar : 'ember';

    function buildAvatarOptions() {
      picker.textContent = '';
      AVATAR_KEYS.forEach(function (key) {
        var option = el('button', 'profile-avatar-option');
        option.type = 'button';
        option.setAttribute('role', 'radio');
        option.setAttribute('aria-checked', String(key === selectedAvatar));
        option.dataset.avatar = key;
        option.setAttribute('aria-label', AVATAR_LABELS[key] + ' avatar');
        option.tabIndex = key === selectedAvatar ? 0 : -1;
        option.appendChild(PD.avatar(key, 64));
        option.appendChild(el('span', 'profile-avatar-option__label', AVATAR_LABELS[key]));
        option.addEventListener('click', function () {
          selectedAvatar = key;
          syncAvatarOptions();
          option.focus();
        });
        picker.appendChild(option);
      });
    }

    function syncAvatarOptions() {
      var options = picker.querySelectorAll('[role="radio"]');
      options.forEach(function (opt) {
        var on = opt.dataset.avatar === selectedAvatar;
        opt.setAttribute('aria-checked', String(on));
        opt.tabIndex = on ? 0 : -1;
      });
    }

    function focusSelectedAvatar() {
      var current = picker.querySelector('[role="radio"][aria-checked="true"]') || picker.querySelector('[role="radio"]');
      if (current) current.focus();
    }

    picker.addEventListener('keydown', function (event) {
      var options = Array.prototype.slice.call(picker.querySelectorAll('[role="radio"]'));
      var index = options.indexOf(document.activeElement);
      if (index === -1) return;
      var next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % options.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + options.length) % options.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = options.length - 1;
      if (next === null) return;
      event.preventDefault();
      selectedAvatar = options[next].dataset.avatar;
      syncAvatarOptions();
      options[next].focus();
    });

    buildAvatarOptions();
    avatarField.append(avatarLabel, picker);
    form.append(nameField, avatarField);

    function showNameError(message) {
      nameError.textContent = message;
      nameError.hidden = !message;
      nameInput.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    nameInput.addEventListener('input', function () {
      if (nameInput.getAttribute('aria-invalid') === 'true') {
        validateName();
      }
    });

    function validateName() {
      var value = nameInput.value.trim();
      if (value.length < 2 || value.length > 20) {
        showNameError('Name must be between 2 and 20 characters.');
        return null;
      }
      showNameError('');
      return value;
    }

    var modal = PD.openModal({
      title: 'Edit profile',
      body: form,
      actions: [
        { label: 'Cancel', variant: 'secondary', onClick: function (close) { close(); } },
        { label: 'Save', variant: 'primary', onClick: function (close) {
          var name = validateName();
          if (!name) {
            nameInput.focus();
            return;
          }
          PD.setProfile({ name: name, avatar: selectedAvatar });
          renderHero();
          PD.toast('Profile saved. Looking sharp, ' + name + '!', 'success');
          close();
        } }
      ]
    });

    // focus name after open
    setTimeout(function () { nameInput.focus(); nameInput.select(); }, 40);
    // keep helper around for keyboard selection if focus lands in group
    picker.addEventListener('focusin', function () { syncAvatarOptions(); });

    return modal;
  }

  $('edit-profile-btn').addEventListener('click', openEditModal);

  /* ---------- Record ---------- */
  function bestStreak() {
    var best = 0;
    var run = 0;
    getHistory().reverse().forEach(function (match) {
      run = match.result === 'win' ? run + 1 : 0;
      best = Math.max(best, run);
    });
    return Math.max(best, getProfile().streak || 0);
  }

  function renderScore() {
    var p = getProfile();
    var played = p.wins + p.losses;
    var rows = [
      ['Wins', p.wins], ['Losses', p.losses],
      ['Win rate', (played ? Math.round(p.wins / played * 100) : 0) + '%'],
      ['Matches', played], ['Streak', p.streak], ['Best streak', bestStreak()]
    ];
    $('score').replaceChildren.apply($('score'), rows.map(function (row) {
      var item = el('div');
      item.append(el('dt', null, row[0]), el('dd', null, String(row[1])));
      return item;
    }));
  }

  function formatDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    return isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function deckName(match) {
    var deck = PD.getDecks().find(function (d) { return d.id === match.deckId; });
    return deck ? deck.name : 'Deleted deck';
  }
  function outcome(match) { return match.result === 'win' ? 'Victory' : 'Defeat'; }

  function openSummary(match) {
    var body = el('div', 'summary summary--' + match.result);
    var foe = el('div', 'summary__foe');
    foe.append(PD.avatar(match.opponentAvatar, 72), el('strong', null, match.opponent), el('span', 'pd-muted', formatDate(match.date)));
    var facts = el('dl', 'summary__facts');
    [['Your deck', deckName(match)], ['Prizes', match.prizesTaken + ' taken, ' + match.prizesLost + ' lost'],
      ['Turns', match.turns], ['Duration', match.minutes + ' min'],
      ['Rewards', '+' + match.coins + ' coins, +' + match.xp + ' XP']].forEach(function (row) {
      var item = el('div');
      item.append(el('dt', null, row[0]), el('dd', null, String(row[1])));
      facts.appendChild(item);
    });
    body.append(foe, facts);
    PD.openModal({ title: outcome(match) + ' vs ' + match.opponent, body: body, actions: [{ label: 'Close', onClick: function (close) { close(); } }] });
  }

  function renderDuels() {
    var host = $('results-strip');
    var history = getHistory().slice(0, 8);
    if (!history.length) {
      host.replaceChildren(el('li', 'pd-empty', 'No matches yet. Your first duel will land here.'));
      return;
    }
    host.replaceChildren.apply(host, history.map(function (match) {
      var item = el('li');
      var b = el('button', 'duel duel--' + match.result);
      b.type = 'button';
      b.setAttribute('aria-label', outcome(match) + ' vs ' + match.opponent + ', ' + formatDate(match.date) + '. Open summary');
      b.append(el('span', 'duel__result', match.result === 'win' ? 'Win' : 'Loss'), PD.avatar(match.opponentAvatar, 44),
        el('strong', null, match.opponent), el('span', 'duel__date', formatDate(match.date)));
      b.addEventListener('click', function () { openSummary(match); });
      item.appendChild(b);
      return item;
    }));
  }

  /* ---------- History ---------- */
  var historyFilter = 'all';
  var historySort = 'newest';
  var historyPage = 0;

  function renderHistory() {
    var rows = getHistory().filter(function (m) { return historyFilter === 'all' || m.result === historyFilter; });
    if (historySort === 'oldest') rows.reverse(); // the source is newest first
    var pages = Math.max(1, Math.ceil(rows.length / HISTORY_PAGE));
    historyPage = Math.min(historyPage, pages - 1);
    PD.renderPager($('history-pager'), { page: historyPage, pages: pages, onChange: function (page) { historyPage = page; renderHistory(); } });
    $('history-empty').hidden = rows.length > 0;
    $('history-empty').textContent = 'No matches under this filter yet.';
    $('history-body').replaceChildren.apply($('history-body'), rows.slice(historyPage * HISTORY_PAGE, (historyPage + 1) * HISTORY_PAGE).map(function (match) {
      var tr = el('tr');
      var view = el('button', 'pd-btn pd-btn--sm', 'Summary');
      view.type = 'button';
      view.setAttribute('aria-label', 'Summary of ' + outcome(match).toLowerCase() + ' vs ' + match.opponent);
      view.addEventListener('click', function () { openSummary(match); });
      var result = el('td');
      result.appendChild(el('span', 'pd-badge pd-badge--' + (match.result === 'win' ? 'success' : 'danger'), match.result === 'win' ? 'Win' : 'Loss'));
      var action = el('td');
      action.appendChild(view);
      tr.append(el('td', null, formatDate(match.date)), el('td', null, match.opponent), el('td', null, deckName(match)), result, action);
      return tr;
    }));
  }

  function wireHistoryControls() {
    var chips = Array.prototype.slice.call(document.querySelectorAll('[data-filter]'));
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        historyFilter = chip.dataset.filter;
        historyPage = 0;
        chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
        renderHistory();
      });
    });
    $('history-sort').addEventListener('change', function (e) {
      historySort = e.target.value;
      historyPage = 0;
      renderHistory();
    });
  }

  /* ---------- Badges ---------- */
  function badgeMedal(badge) {
    var medal = el('span', 'pd-medal' + (badge.unlocked ? '' : ' is-locked'));
    var disc = el('span', 'pd-medal__disc');
    disc.appendChild(PD.icon(badge.unlocked ? badge.icon : 'lock'));
    medal.appendChild(disc);
    return medal;
  }

  function renderBadges() {
    var badges = PD.data.badges || [];
    var unlocked = badges.filter(function (b) { return b.unlocked; }).length;
    $('badges-count').textContent = unlocked + ' of ' + badges.length + ' unlocked';
    $('badges-grid').replaceChildren.apply($('badges-grid'), badges.map(function (badge) {
      var item = el('li');
      var b = el('button', 'badge' + (badge.unlocked ? '' : ' is-locked'));
      b.type = 'button';
      b.append(badgeMedal(badge), el('strong', null, badge.name), el('span', null, badge.unlocked ? 'Unlocked' : badge.progress + ' / ' + badge.goal));
      b.addEventListener('click', function () { openBadgeModal(badge); });
      item.appendChild(b);
      return item;
    }));
  }

  function openBadgeModal(badge) {
    var body = el('div', 'badge-detail');
    var bar = el('div', 'pd-progress pd-progress--sun');
    bar.setAttribute('aria-label', 'Progress');
    PD.setProgress(bar, badge.progress, badge.goal);
    body.append(badgeMedal(badge), el('p', null, badge.description), bar, el('p', 'pd-muted', (badge.unlocked ? 'Unlocked \u00b7 ' : 'Locked \u00b7 ') + badge.progress + ' / ' + badge.goal));
    PD.openModal({ title: badge.name, body: body, actions: [{ label: 'Close', onClick: function (close) { close(); } }] });
  }

  /* ---------- Favorite cards ---------- */
  function getFavoriteIds() {
    var stored = PD.store.get(FAVORITES_KEY, null);
    var ids = Array.isArray(stored) ? stored.slice(0, 3) : [];
    while (ids.length < 3) ids.push(null);
    // keep only cards that exist and are owned
    return ids.map(function (id) { return id && PD.data.getCard(id) && PD.data.collection[id] > 0 ? id : null; });
  }

  function setFavorite(slot, cardId) {
    var ids = getFavoriteIds();
    ids[slot] = cardId || null;
    PD.store.set(FAVORITES_KEY, ids);
    renderFavorites();
  }

  function renderFavorites() {
    var ids = getFavoriteIds();
    $('fav-count').textContent = ids.filter(Boolean).length + ' / 3';
    $('favorites-grid').replaceChildren.apply($('favorites-grid'), ids.map(function (id, slot) {
      var node;
      if (id) {
        var card = PD.data.getCard(id);
        node = PD.renderCard(card);
        node.setAttribute('aria-label', 'Favorite ' + (slot + 1) + ': ' + card.name + '. Change');
      } else {
        node = el('button', 'showcase__empty');
        node.type = 'button';
        node.setAttribute('aria-label', 'Pick a favorite card for slot ' + (slot + 1));
        node.append(PD.icon('plus'), el('span', null, 'Pick a card'));
      }
      node.addEventListener('click', function () { openPicker(slot); });
      return node;
    }));
  }
  function openPicker(slotIndex) {
    var ownedCards = (PD.data.cards || []).filter(function (card) {
      return Number((PD.data.collection || {})[card.id] || 0) > 0;
    });

    var body = el('div', 'profile-picker');
    var head = el('div', 'profile-picker__head');

    var searchField = el('div', 'pd-field profile-picker__search');
    var searchLabel = el('label', 'pd-label', 'Search your cards');
    searchLabel.setAttribute('for', 'favorite-card-search');
    var searchWrap = el('div', 'pd-search');
    var searchInput = el('input', 'pd-input');
    searchInput.id = 'favorite-card-search';
    searchInput.type = 'search';
    searchInput.placeholder = 'Search by name';
    searchInput.autocomplete = 'off';
    searchWrap.append(PD.icon('search'), searchInput);
    searchField.append(searchLabel, searchWrap);

    var count = el('p', 'profile-picker__count');
    head.append(searchField, count);

    var grid = el('div', 'profile-picker-grid');
    grid.setAttribute('aria-label', 'Owned cards');

    body.append(head, grid);

    var modal = PD.openModal({
      title: 'Pick a favorite card',
      body: body,
      actions: [{ label: 'Cancel', onClick: function (close) { close(); } }].concat(getFavoriteIds()[slotIndex] ? [{
        label: 'Remove from favorites', variant: 'danger', onClick: function (close) {
          setFavorite(slotIndex, null);
          PD.toast('Favorite card removed.', 'info');
          close();
        }
      }] : [])
    });

    function renderList() {
      var q = searchInput.value.trim().toLowerCase();
      var cards = ownedCards.filter(function (card) {
        if (!q) return true;
        return card.name.toLowerCase().indexOf(q) !== -1 || String(card.supertype || '').toLowerCase().indexOf(q) !== -1;
      });
      grid.textContent = '';
      count.textContent = cards.length + (cards.length === 1 ? ' card' : ' cards');
      if (!cards.length) {
        grid.appendChild(el('p', 'pd-muted', 'No owned cards match that search.'));
        return;
      }
      cards.forEach(function (card) {
        var item = el('button', 'profile-picker-card');
        item.type = 'button';
        item.setAttribute('aria-label', 'Pick ' + card.name);
        var cardEl = PD.renderCard(card, { size: 'sm', owned: Number((PD.data.collection || {})[card.id] || 0) });
        // prevent nested button behavior by making it decorative
        cardEl.setAttribute('aria-hidden', 'true');
        cardEl.tabIndex = -1;
        item.appendChild(cardEl);
        item.appendChild(el('span', 'profile-picker-card__name', card.name));
        item.addEventListener('click', function () {
          setFavorite(slotIndex, card.id);
          PD.toast(card.name + ' is now a favorite.', 'success');
          modal.close();
        });
        grid.appendChild(item);
      });
    }

    searchInput.addEventListener('input', renderList);
    renderList();
    setTimeout(function () { searchInput.focus(); }, 40);
  }

  /* ---------- Init ---------- */
  renderHero();
  renderScore();
  renderDuels();
  wireHistoryControls();
  renderHistory();
  renderBadges();
  renderFavorites();
  window.addEventListener('pageshow', renderHero);
})();