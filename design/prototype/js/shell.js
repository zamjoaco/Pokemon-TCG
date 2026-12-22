/*
 * App shell and shared helpers. Classic script; load after mock-data.js and card.js.
 *
 * PD.mountShell({ active? }) -> HTMLElement   injects the sidebar into <body data-shell>,
 *   active: 'lobby' | 'collection' | 'decks' | 'profile'. Also wires tabs and page transitions.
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
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  PD.go = function (url) {
    var main = document.querySelector('.pd-main');
    if (!main || reducedMotion.matches) { window.location.href = url; return; }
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
    { key: 'decks', label: 'Decks', href: 'decks.html' }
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

    link.append(PD.avatar(profile.avatar), id, bar, coins);
    host.replaceChildren(link);
  }

  function navItem(item, active) {
    var link = el('a', 'pd-nav__link');
    link.href = item.href;
    if (item.key === active) link.setAttribute('aria-current', 'page');
    link.append(PD.icon(item.key), el('span', null, item.label));
    return link;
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

    var tip = el('span', 'pd-tip');
    var store = el('button', 'pd-nav__link');
    store.type = 'button';
    store.setAttribute('aria-disabled', 'true');
    store.setAttribute('aria-describedby', 'pd-store-tip');
    store.append(PD.icon('store'), el('span', null, 'Store'));
    store.addEventListener('click', function () { PD.toast('The store is not open yet.', 'info'); });
    var bubble = el('span', 'pd-tooltip', 'Coming soon');
    bubble.id = 'pd-store-tip';
    bubble.setAttribute('role', 'tooltip');
    tip.append(store, bubble);
    nav.appendChild(tip);

    var toggle = el('button', 'pd-nav__link pd-side__toggle');
    toggle.type = 'button';
    function setCollapsed(on) {
      document.documentElement.classList.toggle('pd-collapsed', on);
      toggle.setAttribute('aria-expanded', String(!on));
      toggle.setAttribute('aria-label', on ? 'Expand sidebar' : 'Collapse sidebar');
      toggle.title = on ? 'Expand sidebar' : '';
      toggle.replaceChildren(PD.icon(on ? 'expand' : 'collapse'), el('span', null, 'Collapse'));
    }
    setCollapsed(PD.store.get('sideCollapsed', false));
    toggle.addEventListener('click', function () {
      // Animate only on request, never while the page loads.
      document.documentElement.classList.add('pd-side-animate');
      var on = !document.documentElement.classList.contains('pd-collapsed');
      PD.store.set('sideCollapsed', on);
      setCollapsed(on);
    });

    var player = el('div', 'pd-player');
    player.dataset.active = active || '';
    side.append(brand, nav, toggle, player);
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
