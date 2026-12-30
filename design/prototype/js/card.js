/*
 * Card component, inline icon set and modal. Classic script; load after mock-data.js.
 *
 * PD.renderCard(card, options?) -> HTMLButtonElement | HTMLDivElement
 *   card            object from PD.data.cards
 *   options.size        'sm' | 'md' | 'lg'        default 'md'; 'lg' tilts and shines under a mouse
 *   options.owned       number                    shows a "x N" badge; omit for no badge
 *   options.missing     boolean                   silhouette state (.is-missing)
 *   options.draggable   boolean                   sets draggable, dataTransfer 'text/plain' = card.id,
 *                                                 toggles .is-dragging while dragged
 *   options.interactive boolean                   default true (<button>); false renders a <div>
 *   No click handler is attached: add your own, e.g.
 *   el.addEventListener('click', function () { PD.openCardModal(card); });
 *
 * PD.openCardModal(card) -> { el, close() }       large tilting card plus attacks and rules
 * PD.openModal({ title, body?, actions?, className?, onClose? }) -> { el, close() }
 *   body     Node or string (strings are inserted as text)
 *   actions  [{ label, variant?: 'primary'|'secondary'|'danger', onClick?(close) }]
 *            without onClick the button just closes the modal
 * PD.icon(name) -> SVGElement                     type names, 'trainer' and UI icons (see ICONS)
 * PD.typeIcon(type, size?) -> HTMLSpanElement     round type badge, labelled for screen readers
 * PD.avatar(key, size?) -> HTMLSpanElement        keys: ember, ripple, sprout, volt, dusk
 */
(function (PD) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var ICONS = {
    grass: 'M21 3C11 3 4 8 4 15c0 1.6.3 3 .9 4.3L3 21l1.6 1.4 1.9-1.9C8 21.5 9.8 22 12 22c7 0 10-8 9-19zM7 17c2-4.5 5-7 10-9-3.500 3-6 6-7.500 10z',
    fire: 'M12 2c1 4.5 7 6.500 7 12.500a7 7 0 0 1-14 0c0-3 1.200-5 3-6.500 0 2 .8 3 2 3.200C11.500 8 10.500 5 12 2z',
    water: 'M12 2s7.500 8.200 7.500 13.200a7.500 7.500 0 0 1-15 0C4.500 10.200 12 2 12 2z',
    lightning: 'M14 2 4 14h6l-1.500 8L20 9h-6.500z',
    psychic: 'M12 4.500c5.500 0 9.500 5 10.500 7.500-1 2.500-5 7.500-10.500 7.500S2.500 14.500 1.500 12C2.500 9.500 6.500 4.500 12 4.500zm0 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zm0 2.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    fighting: 'M4 9.500A2 2 0 0 1 8 9V6a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v7c0 5-3 8-8 8s-8-3-8-8z',
    darkness: 'M14.500 2a10 10 0 1 0 7.500 15A8.500 8.500 0 0 1 14.500 2z',
    metal: 'M12 1.500 21.500 7v10L12 22.500 2.500 17V7zm0 6.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    fairy: 'M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11C8 11 11 8 12 1z',
    dragon: 'M2 5c9 0 14 6 13 17C12 14 8 9 2 5zm8-3c9 1 14 8 11 17-1-8-5-13-11-17zM2 12c5 1 8 5 7 10-1.500-4-3.500-7-7-10z',
    colorless: 'M12 2l3 6.500 7 .8-5.200 4.800 1.500 7L12 17.500 5.700 21.100l1.500-7L2 9.300l7-.8z',
    trainer: 'M7 7a5 5 0 0 1 10 0h3.500L19 22H5L3.500 7zm2.500 0h5a2.500 2.500 0 0 0-5 0z',
    profile: 'M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 12c5 0 9 2.700 9 6v2H3v-2c0-3.300 4-6 9-6z',
    circle: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z',
    diamond: 'M12 3l8 9-8 9-8-9z'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* UI icons from Lucide (ISC). Static markup only. */
  var LINE_ICONS = {
    logout: '<path d="m16 17 5-5-5-5"/> <path d="M21 12H9"/> <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    lobby: '<path d="m13 19 6-6"/> <path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5"/> <path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586"/> <path d="m16 16 4 4"/> <path d="m19 21 2-2"/> <path d="m5 14 4 4"/> <path d="m5 21-2-2"/> <path d="M7.5 16.5 4 20"/>',
    collection: '<rect width="7" height="7" x="3" y="3" rx="1"/> <rect width="7" height="7" x="14" y="3" rx="1"/> <rect width="7" height="7" x="14" y="14" rx="1"/> <rect width="7" height="7" x="3" y="14" rx="1"/>',
    decks: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/> <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/> <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    store: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/> <path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/> <path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
    coin: '<path d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/> <path d="M15 6h1v4"/> <path d="m6.134 14.768.866-.5 2 3.464"/> <circle cx="16" cy="8" r="6"/>',
    lock: '<circle cx="12" cy="16" r="1"/> <rect x="3" y="10" width="18" height="12" rx="2"/> <path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
    close: '<path d="M18 6 6 18"/> <path d="m6 6 12 12"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    search: '<path d="m21 21-4.34-4.34"/> <circle cx="11" cy="11" r="8"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/> <circle cx="12" cy="12" r="3"/>',
    gear: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/> <circle cx="12" cy="12" r="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M5 12h14"/> <path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/> <rect x="5" y="3" width="5" height="18" rx="1"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    market: '<path d="M8 3 4 7l4 4"/> <path d="M4 7h16"/> <path d="m16 21 4-4-4-4"/> <path d="M20 17H4"/>',
    gavel: '<path d="m14 13-8.381 8.38a1 1 0 0 1-3.001-3l8.384-8.381"/> <path d="m16 16 6-6"/> <path d="m21.5 10.5-8-8"/> <path d="m8 8 6-6"/> <path d="m8.5 7.5 8 8"/>',
    clock: '<circle cx="12" cy="12" r="10"/> <path d="M12 6v6l4 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/> <path d="M16 3.128a4 4 0 0 1 0 7.744"/> <path d="M22 21v-2a4 4 0 0 0-3-3.87"/> <circle cx="9" cy="7" r="4"/>',
    flame: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
    droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>',
    sprout: '<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/> <path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/> <path d="M5 21h14"/>',
    zap: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'
  };

  PD.icon = function (name) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'pd-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (LINE_ICONS[name]) {
      svg.setAttribute('class', 'pd-icon pd-icon--line');
      svg.innerHTML = LINE_ICONS[name];
      return svg;
    }
    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ICONS[name] || ICONS.colorless);
    path.setAttribute('fill-rule', 'evenodd');
    svg.appendChild(path);
    return svg;
  };

  function capital(word) { return word.charAt(0).toUpperCase() + word.slice(1); }

  PD.typeIcon = function (type, size) {
    var node = el('span', 'pd-type');
    node.dataset.type = type;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', capital(type));
    if (size) node.style.setProperty('--type-size', typeof size === 'number' ? size + 'px' : size);
    node.appendChild(PD.icon(type));
    return node;
  };

  var AVATARS = {
    ember: ['#4a241d', 'flame'], ripple: ['#1f3340', 'droplet'], sprout: ['#24382b', 'sprout'],
    volt: ['#453a1c', 'zap'], dusk: ['#322a40', 'moon']
  };

  PD.avatar = function (key, size) {
    var emblem = AVATARS[key] || AVATARS.ember;
    var node = el('span', 'pd-avatar');
    node.setAttribute('aria-hidden', 'true');
    node.style.background = emblem[0];
    if (size) node.style.setProperty('--avatar-size', size + 'px');
    node.appendChild(PD.icon(emblem[1]));
    return node;
  };

  var RARITY = { 'Common': ['circle', 1], 'Uncommon': ['diamond', 1], 'Rare': ['colorless', 1], 'Rare Holo': ['colorless', 2], 'Rare Holo EX': ['colorless', 3] };

  function frameType(card) {
    return card.supertype === 'Trainer' ? 'trainer' : card.types[0];
  }

  function describe(card, options) {
    var parts = [card.name];
    if (card.supertype === 'Pokemon') parts.push(capital(card.types[0]) + ' Pokémon', card.stage, card.hp + ' HP');
    else parts.push(card.subtype + ' ' + card.supertype);
    parts.push(card.rarity);
    if (options.owned !== undefined) parts.push('owned ' + options.owned);
    if (options.missing) parts.push('not in your collection');
    return parts.join(', ');
  }

  function buildFace(card) {
    var type = frameType(card);
    var face = el('span', 'pd-card__face');
    var inner = el('span', 'pd-card__inner');

    var head = el('span', 'pd-card__head');
    head.appendChild(el('span', 'pd-card__name', card.name));
    if (card.hp) head.appendChild(el('span', 'pd-card__hp', card.hp + ' HP'));
    var badge = el('span', 'pd-type');
    badge.dataset.type = type;
    badge.appendChild(PD.icon(type));
    head.appendChild(badge);

    var art = el('span', 'pd-card__art');
    art.appendChild(PD.icon(type));
    art.appendChild(el('span', 'pd-card__stage', card.stage || card.subtype));

    var body = el('span', 'pd-card__body');
    card.attacks.forEach(function (attack) {
      var line = el('span', 'pd-card__line');
      var cost = el('span', 'pd-card__cost');
      attack.cost.forEach(function (energy) {
        var dot = el('span', 'pd-type');
        dot.dataset.type = energy;
        dot.appendChild(PD.icon(energy));
        cost.appendChild(dot);
      });
      line.appendChild(cost);
      line.appendChild(el('span', 'pd-card__attack', attack.name));
      line.appendChild(el('span', null, attack.damage));
      body.appendChild(line);
    });
    if (card.text) body.appendChild(el('span', 'pd-card__text', card.text));

    var foot = el('span', 'pd-card__foot');
    foot.appendChild(el('span', 'pd-card__number', card.set + ' ' + card.number));
    var rarity = el('span', 'pd-rarity');
    var mark = RARITY[card.rarity] || RARITY.Common;
    for (var i = 0; i < mark[1]; i++) rarity.appendChild(PD.icon(mark[0]));
    foot.appendChild(rarity);

    inner.append(head, art, body, foot);
    face.appendChild(inner);
    return face;
  }

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  // Writes transforms straight to the moving elements so a new pointer position always retargets.
  function attachTilt(node, tilt, shine) {
    node.addEventListener('pointermove', function (event) {
      if (!finePointer.matches || PD.reducedMotion.matches || node.classList.contains('is-missing') || node.classList.contains('is-dragging')) return;
      var box = node.getBoundingClientRect();
      var x = (event.clientX - box.left) / box.width - 0.5;
      var y = (event.clientY - box.top) / box.height - 0.5;
      node.classList.add('is-tilting');
      tilt.style.transform = 'rotateX(' + (-y * 16).toFixed(2) + 'deg) rotateY(' + (x * 16).toFixed(2) + 'deg) scale(1.03)';
      shine.style.setProperty('--shine-x', (x * 45).toFixed(1) + '%');
      shine.style.setProperty('--shine-y', (y * 45).toFixed(1) + '%');
    });
    function rest() {
      node.classList.remove('is-tilting');
      tilt.style.transform = '';
    }
    node.addEventListener('pointerleave', rest);
    node.addEventListener('dragstart', rest);
  }

  PD.renderCard = function (card, options) {
    options = options || {};
    var size = options.size || 'md';
    var interactive = options.interactive !== false;
    var node = el(interactive ? 'button' : 'div', 'pd-card pd-card--' + size);
    if (interactive) node.type = 'button';
    else node.setAttribute('role', 'img');
    node.dataset.cardId = card.id;
    node.dataset.type = frameType(card);
    node.setAttribute('aria-label', describe(card, options));
    if (options.missing) node.classList.add('is-missing');

    var tilt = el('span', 'pd-card__tilt');
    tilt.setAttribute('aria-hidden', 'true');
    tilt.appendChild(buildFace(card));
    node.appendChild(tilt);

    if (size === 'lg') {
      var shine = el('span', 'pd-card__shine');
      tilt.appendChild(shine);
      attachTilt(node, tilt, shine);
    }
    if (options.owned !== undefined) {
      var owned = el('span', 'pd-card__owned', '×' + options.owned);
      owned.setAttribute('aria-hidden', 'true');
      node.appendChild(owned);
    }
    if (options.draggable) {
      node.draggable = true;
      node.addEventListener('dragstart', function (event) {
        event.dataTransfer.setData('text/plain', card.id);
        event.dataTransfer.effectAllowed = 'copyMove';
        // Next frame, so the drag ghost is captured before the source fades.
        requestAnimationFrame(function () { node.classList.add('is-dragging'); });
      });
      node.addEventListener('dragend', function () { node.classList.remove('is-dragging'); });
    }
    return node;
  };

  var modalCount = 0;

  PD.openModal = function (options) {
    var opener = document.activeElement;
    var dialog = el('dialog', 'pd-modal' + (options.className ? ' ' + options.className : ''));
    var titleId = 'pd-modal-title-' + (++modalCount);
    dialog.setAttribute('aria-labelledby', titleId);
    var closed = false;

    function close() {
      if (closed) return;
      closed = true;
      dialog.classList.remove('is-open');
      setTimeout(function () {
        dialog.close();
        dialog.remove();
        if (opener && opener.focus && opener.isConnected) opener.focus();
        if (options.onClose) options.onClose();
      }, PD.settings().performance ? 0 : 160);
    }

    var head = el('div', 'pd-modal__head');
    var title = el('h2', null, options.title);
    title.id = titleId;
    var x = el('button', 'pd-btn pd-btn--sm pd-btn--icon');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.appendChild(PD.icon('close'));
    x.addEventListener('click', close);
    head.append(title, x);
    dialog.appendChild(head);

    if (options.body) {
      dialog.appendChild(typeof options.body === 'string' ? el('p', null, options.body) : options.body);
    }
    if (options.actions && options.actions.length) {
      var bar = el('div', 'pd-modal__actions');
      options.actions.forEach(function (action) {
        var button = el('button', 'pd-btn pd-btn--' + (action.variant || 'secondary'), action.label);
        button.type = 'button';
        button.addEventListener('click', function () {
          if (closed) return; // a double click must not run the action again while the dialog fades out
          if (action.onClick) action.onClick(close);
          else close();
        });
        bar.appendChild(button);
      });
      dialog.appendChild(bar);
    }

    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', function (event) {
      // Inside an open picker, Escape belongs to the picker.
      if (event.key === 'Escape' && !event.target.closest('option')) { event.preventDefault(); close(); }
    });
    // A click on the backdrop targets the dialog itself, outside its box.
    dialog.addEventListener('pointerdown', function (event) {
      var box = dialog.getBoundingClientRect();
      var outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && outside) close();
    });

    document.body.appendChild(dialog);
    dialog.showModal();
    void dialog.offsetWidth; // commit the starting state so the entry transition runs
    dialog.classList.add('is-open');
    return { el: dialog, close: close };
  };

  PD.openCardModal = function (card) {
    var body = el('div', 'pd-detail');
    body.appendChild(PD.renderCard(card, { size: 'lg', interactive: false }));
    var info = el('div', 'pd-detail__info');

    var tags = el('div', 'pd-row');
    if (card.types.length) tags.appendChild(PD.typeIcon(card.types[0], 32));
    tags.appendChild(el('span', 'pd-chip', card.supertype === 'Pokemon' ? card.stage + ' Pokémon' : card.subtype + ' ' + card.supertype));
    if (card.hp) tags.appendChild(el('span', 'pd-chip', card.hp + ' HP'));
    tags.appendChild(el('span', 'pd-chip', card.rarity));
    info.appendChild(tags);

    card.attacks.forEach(function (attack) {
      var box = el('div', 'pd-attack');
      var row = el('div', 'pd-attack__head');
      var cost = el('span', 'pd-attack__cost');
      attack.cost.forEach(function (energy) { cost.appendChild(PD.typeIcon(energy)); });
      row.append(cost, el('span', 'pd-attack__name', attack.name), el('span', 'pd-attack__damage', attack.damage));
      box.appendChild(row);
      if (attack.text) box.appendChild(el('p', null, attack.text));
      info.appendChild(box);
    });
    if (card.text) info.appendChild(el('p', null, card.text));

    if (card.supertype === 'Pokemon') {
      var meta = el('div', 'pd-row');
      meta.appendChild(el('span', null, 'Weakness'));
      if (card.weakness) {
        meta.append(PD.typeIcon(card.weakness.type), el('strong', null, card.weakness.value));
      } else meta.appendChild(el('strong', null, 'None'));
      meta.appendChild(el('span', null, 'Retreat'));
      for (var i = 0; i < card.retreat; i++) meta.appendChild(PD.typeIcon('colorless'));
      if (!card.retreat) meta.appendChild(el('strong', null, 'Free'));
      info.appendChild(meta);
    }
    info.appendChild(el('p', 'pd-muted', card.set + ' · ' + card.number));
    body.appendChild(info);

    return PD.openModal({ title: card.name, body: body, className: 'pd-modal--card' });
  };
})(window.PD = window.PD || {});
