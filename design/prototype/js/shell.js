/*
 * App shell and shared helpers. Classic script; load after mock-data.js and card.js.
 *
 * PD.mountShell({ active? }) -> HTMLElement   injects the sidebar into <body data-shell>,
 *   active: 'lobby' | 'collection' | 'decks' | 'store' | 'profile'. Also wires tabs and page transitions.
 * PD.go(url)                  navigate with the leave transition (use for scripted navigation)
 * PD.toast(message, kind?) -> { close() }     kind: 'info' | 'success' | 'warning' | 'error'
 * PD.initTabs(root?)          wires every [role="tablist"] under root; call again after rendering tabs.
 *                             Emits 'pd:tabchange' (bubbles, detail: { id }) from the selected tab.
 * PD.setProgress(element, value, max?)        updates a .pd-progress (max defaults to 100)
 * PD.store.get(key, fallback?) / .set(key, value) / .remove(key)   JSON values, localStorage or memory
 * PD.getProfile() / PD.setProfile(patch)      profile merged with stored changes; refreshes the sidebar
 * PD.getDecks() / PD.saveDeck(deck) / PD.deleteDeck(id)   stored decks, seeded from the samples
 */
(function (PD) {
  'use strict';

  /* ---------- Store ---------- */
  var memory = {};
  var PREFIX = 'pd:';

  PD.store = {
    get: function (key, fallback) {
      var raw = null;
      try { raw = window.localStorage.getItem(PREFIX + key); } catch (e) { /* storage blocked */ }
      if (key in memory) raw = memory[key];
      if (raw === null) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    },
    set: function (key, value) {
      var raw = JSON.stringify(value);
      try {
        window.localStorage.setItem(PREFIX + key, raw);
        delete memory[key];
      } catch (e) { memory[key] = raw; }
    },
    remove: function (key) {
      delete memory[key];
      try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* storage blocked */ }
    }
  };

  /* Cards bought or pulled in the store count as owned on every page; cards the market
     holds or has traded away do not. */
  var seeded = Object.assign({}, PD.data.collection);
  PD.syncCollection = function () {
    var extra = (PD.store.get('shop', null) || {}).extra || {};
    var traded = (PD.store.get('market', null) || {}).delta || {};
    Object.keys(Object.assign({}, PD.data.collection, extra, traded)).forEach(function (id) {
      PD.data.collection[id] = (seeded[id] || 0) + (extra[id] || 0) + (traded[id] || 0);
    });
  };
  PD.syncCollection();

  PD.getDecks = function () {
    return PD.store.get('decks', null) || JSON.parse(JSON.stringify(PD.data.decks));
  };
  PD.saveDeck = function (deck) {
    var decks = PD.getDecks();
    if (!deck.id) deck.id = 'deck-' + Date.now().toString(36);
    deck.updatedAt = new Date().toISOString();
    var index = decks.findIndex(function (d) { return d.id === deck.id; });
    if (index === -1) decks.push(deck); else decks[index] = deck;
    PD.store.set('decks', decks);
    return deck;
  };
  PD.deleteDeck = function (id) {
    PD.store.set('decks', PD.getDecks().filter(function (d) { return d.id !== id; }));
  };

  PD.getProfile = function () {
    return Object.assign({}, PD.data.profile, PD.store.get('profile', {}));
  };
  PD.setProfile = function (patch) {
    PD.store.set('profile', Object.assign({}, PD.store.get('profile', {}), patch));
    renderPlayer();
    return PD.getProfile();
  };

  /* ---------- Small helpers ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* An option of a .pick select: lead node, name and note. Browsers that cannot draw it get plain text. */
  var richPicker = window.CSS && CSS.supports('appearance', 'base-select');
  PD.pickOption = function (value, name, lead, note) {
    var node = el('option', undefined, richPicker ? undefined : name + (note ? ' (' + note.toLowerCase() + ')' : ''));
    node.value = value;
    if (richPicker) {
      var text = el('span', 'pick__text');
      text.append(el('strong', undefined, name));
      if (note) text.append(el('small', undefined, note));
      node.append(lead, text);
    }
    return node;
  };

  PD.setProgress = function (element, value, max) {
    max = max || 100;
    var ratio = Math.max(0, Math.min(1, value / max));
    var fill = element.querySelector('.pd-progress__fill');
    if (!fill) {
      fill = el('span', 'pd-progress__fill');
      element.appendChild(fill);
    }
    element.setAttribute('role', 'progressbar');
    element.setAttribute('aria-valuemin', '0');
    element.setAttribute('aria-valuemax', String(max));
    element.setAttribute('aria-valuenow', String(value));
    fill.style.setProperty('--value', ratio);
  };

  /* ---------- Toast ---------- */
  var region = null;

  function toastRegion() {
    if (region && region.isConnected) return region;
    region = el('div', 'pd-toasts');
    region.setAttribute('aria-live', 'polite');
    if (region.showPopover) region.setAttribute('popover', 'manual');
    document.body.appendChild(region);
    return region;
  }

  PD.toast = function (message, kind) {
    var host = toastRegion();
    // Re-opening the popover puts the region above any open modal dialog.
    if (host.showPopover) {
      if (host.matches(':popover-open')) host.hidePopover();
      host.showPopover();
    }
    var toast = el('div', 'pd-toast pd-toast--' + (kind || 'info'));
    if (kind === 'error') toast.setAttribute('role', 'alert');
    var close = el('button', 'pd-toast__close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.appendChild(PD.icon('close'));
    toast.append(el('span', 'pd-toast__msg', message), close);
    host.appendChild(toast);
    void toast.offsetWidth; // commit the starting state so the entry transition runs
    toast.classList.add('is-visible');

    var timer = null;
    function dismiss() {
      clearTimeout(timer);
      toast.classList.remove('is-visible');
      setTimeout(function () { toast.remove(); }, 180);
    }
    function arm() { clearTimeout(timer); timer = setTimeout(dismiss, 4000); }
    function hold() { clearTimeout(timer); }
    close.addEventListener('click', dismiss);
    toast.addEventListener('pointerenter', hold);
    toast.addEventListener('pointerleave', arm);
    toast.addEventListener('focusin', hold);
    toast.addEventListener('focusout', arm);
    arm();
    return { close: dismiss };
  };

  /* ---------- Tabs ---------- */
  PD.initTabs = function (root) {
    (root || document).querySelectorAll('[role="tablist"]').forEach(function (list) {
      if (list.dataset.pdTabs) return;
      list.dataset.pdTabs = 'true';
      var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));

      function select(tab, emit) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
        if (emit) tab.dispatchEvent(new CustomEvent('pd:tabchange', { bubbles: true, detail: { id: tab.id } }));
      }

      list.addEventListener('click', function (event) {
        var tab = event.target.closest('[role="tab"]');
        if (tab) select(tab, true);
      });
      list.addEventListener('keydown', function (event) {
        var index = tabs.indexOf(document.activeElement);
        if (index === -1) return;
        var next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        var tab = tabs[(next + tabs.length) % tabs.length];
        select(tab, true);
        tab.focus();
      });
      select(tabs.find(function (t) { return t.getAttribute('aria-selected') === 'true'; }) || tabs[0], false);
    });
  };

  /* ---------- Page transitions ---------- */
  PD.go = function (url) {
    var main = document.querySelector('.pd-main');
    if (!main || PD.reducedMotion.matches) { window.location.href = url; return; }
    main.classList.remove('pd-enter');
    main.classList.add('pd-leave');
    setTimeout(function () { window.location.href = url; }, 120);
  };

  function wireTransitions() {
    document.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target.closest('a[href]');
      if (!link || link.target || link.hasAttribute('download')) return;
      var href = link.getAttribute('href');
      if (href.charAt(0) === '#' || /^[a-z]+:/i.test(href) || !/\.html([?#]|$)/i.test(href)) return;
      event.preventDefault();
      PD.go(link.href);
    });
    // Restore the page when it comes back from the back/forward cache.
    window.addEventListener('pageshow', function () {
      var main = document.querySelector('.pd-main');
      if (main) main.classList.remove('pd-leave');
    });
  }

  /* ---------- Shell ---------- */
  // The profile has no nav entry: the player block at the foot of the sidebar is its link.
  var NAV = [
    { key: 'lobby', label: 'Lobby', href: 'lobby.html' },
    { key: 'collection', label: 'Collection', href: 'collection.html' },
    { key: 'decks', label: 'Decks', href: 'decks.html' },
    { key: 'store', label: 'Store', href: 'store.html' },
    { key: 'market', label: 'Market', href: 'market.html' }
  ];

  function renderPlayer() {
    var host = document.querySelector('.pd-player');
    if (!host) return;
    var profile = PD.getProfile();
    var link = el('a', 'pd-player__link');
    link.href = 'profile.html';
    if (host.dataset.active === 'profile') link.setAttribute('aria-current', 'page');
    link.setAttribute('aria-label', 'My profile: ' + profile.name + ', level ' + profile.level + ', ' + profile.coins.toLocaleString('en-US') + ' coins');

    var id = el('span', 'pd-player__id');
    id.append(el('strong', null, profile.name), el('span', null, 'Level ' + profile.level + ' \u00b7 ' + profile.xp.toLocaleString('en-US') + ' XP'));
    var bar = el('span', 'pd-progress pd-progress--sun');
    bar.setAttribute('aria-label', 'Experience to next level');
    PD.setProgress(bar, profile.xp, profile.xpToNext);
    var coins = el('span', 'pd-coins');
    coins.append(PD.icon('coin'), el('span', null, profile.coins.toLocaleString('en-US')));

    // Wrapped twice so the rail can fold these rows to no height at all.
    var more = el('span', 'pd-fold pd-player__more');
    var rows = el('span');
    rows.append(bar, coins);
    more.appendChild(rows);

    link.append(PD.avatar(profile.avatar), id, more);
    host.replaceChildren(link);
  }

  function navItem(item, active) {
    var link = el('a', 'pd-nav__link');
    link.href = item.href;
    if (item.key === active) link.setAttribute('aria-current', 'page');
    link.append(PD.icon(item.key), el('span', null, item.label));
    return link;
  }

  /* ---------- Settings ---------- */
  // ponytail: the mock only stores language and volume; they get wired in the real frontend.
  PD.settings = function () {
    // The 3D trainers start off on touch screens: they have not been measured on a phone yet.
    return Object.assign({ language: 'en', music: 60, effects: 80, animations: true, performance: false,
      trainers3d: !window.matchMedia('(pointer: coarse)').matches }, PD.store.get('settings', {}));
  };

  /* ---------- Motion ---------- */
  var osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // What scripts ask before moving anything: the system preference or performance mode.
  PD.reducedMotion = {
    get matches() { return osReducedMotion.matches || document.documentElement.hasAttribute('data-performance'); },
    addEventListener: function (type, listener) {
      osReducedMotion.addEventListener(type, listener);
      window.addEventListener('pd:motion', listener);
    }
  };

  // Performance mode is an attribute on the root, so the stylesheets can switch everything off.
  function applyPerformance() {
    document.documentElement.toggleAttribute('data-performance', PD.settings().performance);
    window.dispatchEvent(new Event('pd:motion'));
  }
  applyPerformance();
  // A page restored from the back/forward cache may be older than the setting.
  window.addEventListener('pageshow', applyPerformance);

  var settingIds = 0;

  /* Appends the settings fields to body, grouped; onChange receives the saved settings. */
  PD.settingsFields = function (body, onChange) {
    var current = PD.settings();
    function group(title) {
      var box = el('fieldset', 'pd-settings__group');
      box.appendChild(el('legend', null, title));
      body.appendChild(box);
      return box;
    }
    function field(box, label, control, key, prop, note) {
      var row = el('label', 'pd-setting');
      var text = el('span', 'pd-setting__text');
      var name = el('span', null, label);
      name.id = 'pd-setting-' + (++settingIds);
      control.setAttribute('aria-labelledby', name.id);
      text.appendChild(name);
      var hint = null;
      if (note) {
        hint = el('small', null, note);
        hint.id = name.id + '-note';
        control.setAttribute('aria-describedby', hint.id);
        text.appendChild(hint);
        row.classList.add('pd-setting--check');
      }
      control[prop] = current[key];
      control.addEventListener('change', function () {
        var next = PD.settings();
        next[key] = control[prop];
        PD.store.set('settings', next);
        applyPerformance();
        paintCardMotion();
        paintTrainers();
        window.dispatchEvent(new CustomEvent('pd:settings', { detail: next }));
        if (onChange) onChange(next);
      });
      row.append(text, control);
      box.appendChild(row);
      return { control: control, note: hint };
    }
    function checkbox() {
      var box = el('input');
      box.type = 'checkbox';
      return box;
    }

    // The same rich picker as the lobby's mode and deck.
    var language = el('select', 'pd-select pick');
    var face = el('button');
    face.type = 'button';
    face.appendChild(document.createElement('selectedcontent'));
    language.appendChild(face);
    [['es', 'Espa\u00f1ol'], ['en', 'English']].forEach(function (pair) {
      var option = PD.pickOption(pair[0], pair[1], el('span', 'pick__icon', pair[0].toUpperCase()));
      option.selected = pair[0] === current.language;
      language.appendChild(option);
    });
    field(group('General'), 'Language', language, 'language', 'value');

    var sound = group('Sound');
    [['Music volume', 'music'], ['Effects volume', 'effects']].forEach(function (pair) {
      var range = el('input');
      range.type = 'range';
      range.min = 0;
      range.max = 100;
      field(sound, pair[0], range, pair[1], 'value');
    });

    var motion = group('Animations');
    field(motion, 'Performance mode', checkbox(), 'performance', 'checked', 'Turns off every animation and moving background.');
    var cards = field(motion, 'Card animations', checkbox(), 'animations', 'checked', ' ');
    // Performance mode already includes the cards: show the option as off without losing the choice.
    function paintCardMotion() {
      var saved = PD.settings();
      cards.control.disabled = saved.performance;
      cards.control.checked = saved.animations && !saved.performance;
      cards.note.textContent = saved.performance ? 'Off while performance mode is on.' : 'Cards travel across the match board.';
    }
    paintCardMotion();

    // The match board says how the 3D is doing (loading, failed, turned off because it was slow...).
    var trainers = field(motion, '3D trainers', checkbox(), 'trainers3d', 'checked', ' ');
    function paintTrainers() {
      var saved = PD.settings();
      var state = PD.trainers3dState ? PD.trainers3dState() : { available: true, on: saved.trainers3d, note: '' };
      trainers.control.disabled = saved.performance || !state.available;
      trainers.control.checked = !saved.performance && state.available && state.on;
      trainers.note.textContent = saved.performance ? 'Off while performance mode is on.'
        : state.note || 'Trainers and their platforms in 3D during a match.';
    }
    paintTrainers();
    // While the settings are open, the board may finish loading or switch to 2D.
    function repaint() { if (trainers.control.isConnected) paintTrainers(); else document.removeEventListener('pd:trainers3d', repaint); }
    document.addEventListener('pd:trainers3d', repaint);
  };

  function logOut() { PD.go('index.html'); }

  function openSettings() {
    var body = el('div', 'pd-stack');
    PD.settingsFields(body);
    var actions = [{ label: 'Done', variant: 'primary', onClick: function (close) { close(); } }];
    // The bottom bar of narrow screens has no room for its own log out button.
    if (window.matchMedia('(max-width: 700px)').matches) actions.unshift({ label: 'Log out', onClick: logOut });
    PD.openModal({ title: 'Settings', body: body, actions: actions });
  }

  function footButton(icon, label, className, onClick) {
    var node = el('button', 'pd-nav__link ' + className);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.append(PD.icon(icon), el('span', null, label));
    node.addEventListener('click', onClick);
    return node;
  }

  /* Previous / page / next. Renders nothing for a single page. options: {page (0-based), pages, onChange(page)} */
  PD.renderPager = function (host, options) {
    var had = host.contains(document.activeElement) && document.activeElement.dataset.step;
    host.classList.add('pd-pager');
    host.replaceChildren();
    if (options.pages < 2) return;
    function step(text, delta) {
      var b = el('button', 'pd-btn pd-btn--sm', text);
      b.type = 'button';
      b.dataset.step = String(delta);
      b.setAttribute('aria-disabled', String(options.page + delta < 0 || options.page + delta >= options.pages));
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-disabled') !== 'true') options.onChange(options.page + delta);
      });
      return b;
    }
    host.append(step('Prev', -1), el('span', 'pd-pager__label', 'Page ' + (options.page + 1) + ' of ' + options.pages), step('Next', 1));
    if (had) host.querySelector('[data-step="' + had + '"]').focus();
  };

  PD.mountShell = function (options) {
    var existing = document.querySelector('.pd-side');
    if (existing) return existing;
    var active = (options || {}).active;
    var main = document.querySelector('main');
    if (main) {
      main.classList.add('pd-main', 'pd-enter');
      if (!main.id) main.id = 'main';
      // Drop the class so no transform lingers around fixed descendants.
      main.addEventListener('animationend', function (event) {
        if (event.target === main) main.classList.remove('pd-enter');
      });
    }

    var side = el('header', 'pd-side');
    var brand = el('a', 'pd-brand');
    brand.href = 'lobby.html';
    var mark = el('span', 'pd-brand__mark');
    mark.appendChild(PD.icon('lobby'));
    brand.append(mark, el('span', 'pd-brand__name', 'Pok\u00e9Duelist'));
    brand.setAttribute('aria-label', 'Pok\u00e9Duelist, go to lobby');

    var nav = el('nav', 'pd-nav');
    nav.setAttribute('aria-label', 'Main');
    NAV.forEach(function (item) {
      var wrap = el('span');
      wrap.appendChild(navItem(item, active));
      nav.appendChild(wrap);
    });
    if (PD.mountFriends) PD.mountFriends(nav);

    var player = el('div', 'pd-player');
    player.dataset.active = active || '';
    var foot = el('div', 'pd-side__foot');
    var out = el('div', 'pd-fold pd-side__logout');
    out.appendChild(footButton('logout', 'Log out', '', logOut));
    foot.append(footButton('gear', 'Settings', 'pd-side__settings', openSettings), out);
    side.append(brand, nav, player, foot);
    document.body.prepend(side);
    if (main) {
      var skip = el('a', 'pd-skip', 'Skip to content');
      skip.href = '#' + main.id;
      document.body.prepend(skip);
    }
    renderPlayer();
    PD.initTabs(document);
    wireTransitions();
    return side;
  };

  /* Escape dismisses an open tooltip; it comes back on the next hover or focus. */
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.pd-tip:hover, .pd-tip:focus-within').forEach(function (tip) {
      tip.classList.add('is-dismissed');
      function restore() {
        tip.classList.remove('is-dismissed');
        tip.removeEventListener('pointerleave', restore);
        tip.removeEventListener('focusout', restore);
      }
      tip.addEventListener('pointerleave', restore);
      tip.addEventListener('focusout', restore);
    });
  });
})(window.PD = window.PD || {});
