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
    lobby: 'M7 6h10a5 5 0 0 1 5 5v3.500a3.500 3.500 0 0 1-6.300 2.100L14.500 15h-5l-1.200 1.600A3.500 3.500 0 0 1 2 14.500V11a5 5 0 0 1 5-5zm0 2.500v1.800H5.200v2H7V14h2v-1.700h1.800v-2H9V8.500zm9 1a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
    collection: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
    decks: 'M8 2h11a2 2 0 0 1 2 2v13h-2.500V4.500H8zM5 6h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
    profile: 'M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 12c5 0 9 2.700 9 6v2H3v-2c0-3.300 4-6 9-6z',
    store: 'M3 3h18l1.500 6a3 3 0 0 1-1.500 2.800V21h-7v-6h-4v6H3v-9.200A3 3 0 0 1 1.500 9z',
    coin: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 4.500L10.300 10l-3.800.5 2.800 2.600-.7 3.800 3.400-1.800 3.400 1.800-.7-3.800 2.800-2.600-3.800-.5z',
    search: 'M10.500 2a8.500 8.500 0 0 1 6.800 13.600l4.800 4.800-2.400 2.400-4.800-4.800A8.500 8.500 0 1 1 10.500 2zm0 3.200a5.300 5.300 0 1 0 0 10.600 5.300 5.300 0 0 0 0-10.600z',
    close: 'M5.500 3 12 9.500 18.500 3 21 5.500 14.500 12l6.500 6.500-2.500 2.500-6.500-6.500L5.500 21 3 18.500 9.500 12 3 5.500z',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm3 0h4V7a2 2 0 0 0-4 0z',
    check: 'M9 16.200 4.800 12 2 14.800l7 7 13-13L19.200 6z',
    plus: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
    minus: 'M3 10h18v4H3z',
    eye: 'M12 5c5.5 0 9.5 4.500 10.500 7-1 2.500-5 7-10.500 7S2.500 14.500 1.500 12C2.500 9.500 6.500 5 12 5zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    gear: 'M10 2h4l.6 2.700 2 1.200 2.700-.9 2 3.500-2.100 1.900v2.200l2.100 1.900-2 3.500-2.700-.9-2 1.200L14 22h-4l-.6-2.700-2-1.200-2.700.9-2-3.500 2.100-1.900v-2.200L2.700 9.500l2-3.500 2.700.9 2-1.200zm2 6.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
    circle: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z',
    diamond: 'M12 3l8 9-8 9-8-9z'
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  PD.icon = function (name) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'pd-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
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

  var AVATARS = { ember: '#ff6b3d', ripple: '#49a6f7', sprout: '#63c84f', volt: '#ffd522', dusk: '#b56be0' };

  PD.avatar = function (key, size) {
    var color = AVATARS[key] || AVATARS.ember;
    var node = el('span', 'pd-avatar');
    node.setAttribute('aria-hidden', 'true');
    if (size) node.style.setProperty('--avatar-size', size + 'px');
    // Static markup only: no user data goes into innerHTML.
    node.innerHTML = '<svg viewBox="0 0 48 48"><rect width="48" height="48" fill="' + color + '"/>' +
      '<path d="M6 48c0-16 8-27 18-27s18 11 18 27z" fill="#fff6dd" stroke="#1a1446" stroke-width="3"/>' +
      '<circle cx="18" cy="33" r="3.500" fill="#1a1446"/><circle cx="30" cy="33" r="3.500" fill="#1a1446"/>' +
      '<circle cx="19" cy="32" r="1.200" fill="#fff"/><circle cx="31" cy="32" r="1.200" fill="#fff"/>' +
      '<path d="M20 40q4 4 8 0" fill="none" stroke="#1a1446" stroke-width="2.500" stroke-linecap="round"/>' +
      '<path d="M24 21q-2-10 8-12-1 9-8 12z" fill="#1a1446"/></svg>';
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
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Writes transforms straight to the moving elements so a new pointer position always retargets.
  function attachTilt(node, tilt, shine) {
    node.addEventListener('pointermove', function (event) {
      if (!finePointer.matches || reducedMotion.matches || node.classList.contains('is-missing') || node.classList.contains('is-dragging')) return;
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
      }, 160);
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
          if (action.onClick) action.onClick(close);
          else close();
        });
        bar.appendChild(button);
      });
      dialog.appendChild(bar);
    }

    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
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
