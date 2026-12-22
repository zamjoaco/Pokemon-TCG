/* Login page: title screen, forms and mock authentication. */
(function (PD) {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var AVATARS = ['ember', 'ripple', 'sprout', 'volt', 'dusk'];

  function $(id) { return document.getElementById(id); }

  var stage = $('main');
  var logo = $('logo');
  var start = $('start');
  var auth = $('auth');
  var busy = false;

  /* ---------- Parallax ---------- */
  var layers = document.querySelectorAll('.scene__layer');
  window.addEventListener('pointermove', function (event) {
    if (!finePointer.matches || reducedMotion.matches) return;
    var x = event.clientX / window.innerWidth - 0.5;
    var y = event.clientY / window.innerHeight - 0.5;
    layers.forEach(function (layer) {
      var depth = Number(layer.dataset.depth);
      layer.style.transform = 'translate3d(' + (-x * depth).toFixed(1) + 'px,' + (-y * depth).toFixed(1) + 'px,0)';
    });
  });

  /* ---------- Title to panel ---------- */
  function begin() {
    if (!auth.hidden) return;
    var from = logo.getBoundingClientRect();
    start.hidden = true;
    stage.classList.add('is-started');
    auth.classList.add('is-entering');
    auth.hidden = false;
    var to = logo.getBoundingClientRect();

    if (!reducedMotion.matches) {
      // FLIP: the logo starts where it was and springs to its new place.
      var dx = from.left + from.width / 2 - (to.left + to.width / 2);
      logo.style.transform = 'translate(' + dx + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ')';
    }
    void logo.offsetWidth;
    logo.classList.add('is-moving');
    logo.style.transform = '';
    auth.classList.remove('is-entering');
    // Focus without scrolling so the entrance stays on screen.
    $('l-id').focus({ preventScroll: true });
  }

  start.addEventListener('click', begin);
  document.addEventListener('keydown', function (event) {
    if ((event.key === 'Enter' || event.key === ' ') && auth.hidden && event.target === document.body) {
      event.preventDefault();
      begin();
    }
  });

  /* ---------- Language (visual only) ---------- */
  var langButtons = document.querySelectorAll('[data-lang]');
  langButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      langButtons.forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)); });
    });
  });

  /* ---------- Fields ---------- */
  AVATARS.forEach(function (key, index) {
    var label = document.createElement('label');
    label.className = 'avatars__item';
    var input = document.createElement('input');
    input.type = 'radio';
    input.name = 'avatar';
    input.value = key;
    input.checked = index === 0;
    input.setAttribute('aria-label', key.charAt(0).toUpperCase() + key.slice(1) + ' avatar');
    label.append(input, PD.avatar(key, 52));
    $('avatar-list').appendChild(label);
  });

  document.querySelectorAll('.secret__toggle').forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      var input = $(toggle.getAttribute('aria-controls'));
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.textContent = show ? 'Hide' : 'Show';
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  var rules = {
    'l-id': function (v) {
      v = v.trim();
      if (!v) return 'Enter your username or email.';
      if (v.indexOf('@') !== -1 && !EMAIL.test(v)) return 'That email looks incomplete.';
      return '';
    },
    'l-pass': function (v) { return v ? '' : 'Enter your password.'; },
    'r-user': function (v) {
      if (!v) return 'Choose a username.';
      return /^[A-Za-z0-9_]{3,16}$/.test(v) ? '' : '3 to 16 letters, numbers or _.';
    },
    'r-email': function (v) { return EMAIL.test(v.trim()) ? '' : 'Enter an email like name@mail.com.'; },
    'r-pass': function (v) { return v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Use 8+ characters with a letter and a number.'; },
    'r-confirm': function (v) {
      if (!v) return 'Repeat your password.';
      return v === $('r-pass').value ? '' : 'The passwords do not match.';
    },
    'r-terms': function (v, input) { return input.checked ? '' : 'Accept the terms to continue.'; }
  };

  function validate(input) {
    var message = rules[input.id](input.value, input);
    $(input.id + '-error').textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !message;
  }

  Object.keys(rules).forEach(function (id) {
    var input = $(id);
    // Only re-check fields that already show an error, so nobody is scolded mid-typing.
    input.addEventListener('input', function () {
      if (input.hasAttribute('aria-invalid')) validate(input);
      if (id === 'r-pass' && $('r-confirm').hasAttribute('aria-invalid')) validate($('r-confirm'));
    });
  });

  /* ---------- Submit ---------- */
  function celebrate(origin) {
    if (reducedMotion.matches) return;
    var box = origin.getBoundingClientRect();
    var colors = PD.data.types;
    for (var i = 0; i < 28; i++) {
      var piece = document.createElement('span');
      piece.className = 'confetti';
      piece.setAttribute('aria-hidden', 'true');
      piece.style.left = (box.left + box.width / 2) + 'px';
      piece.style.top = (box.top + box.height / 2) + 'px';
      piece.style.background = 'var(--type-' + colors[i % colors.length] + ')';
      document.body.appendChild(piece);
      var x = (Math.random() - 0.5) * Math.min(window.innerWidth, 620);
      var y = -(90 + Math.random() * 260);
      var spin = (Math.random() - 0.5) * 540;
      piece.animate([
        { transform: 'translate(0,0) scale(0.9)', opacity: 1 },
        { transform: 'translate(' + x * 0.7 + 'px,' + y + 'px) rotate(' + spin / 2 + 'deg)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + x + 'px,' + (y + 180) + 'px) rotate(' + spin + 'deg)', opacity: 0 }
      ], { duration: 900, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })
        .onfinish = function () { this.effect.target.remove(); };
    }
  }

  function setBusy(button, on, text) {
    busy = on;
    button.setAttribute('aria-busy', String(on));
    button.querySelector('.auth__submit-label').textContent = text;
  }

  function submit(form, ids, onValid) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (busy) return;
      var bad = ids.map($).filter(function (input) { return !validate(input); });
      if (bad.length) { bad[0].focus(); return; }
      var button = form.querySelector('.auth__submit');
      var idle = button.querySelector('.auth__submit-label').textContent;
      setBusy(button, true, 'Checking…');
      $('auth-status').textContent = 'Checking your details';
      setTimeout(function () { onValid(button, idle); }, 900);
    });
  }

  function succeed(button, name, patch) {
    PD.setProfile(patch);
    button.querySelector('.auth__submit-label').textContent = 'Welcome, ' + (name.length > 14 ? name.slice(0, 13) + '…' : name) + '!';
    button.querySelector('.spinner').hidden = true;
    $('auth-status').textContent = 'Signed in. Opening the lobby.';
    celebrate(button);
    setTimeout(function () { PD.go('lobby.html'); }, 1000);
  }

  submit($('panel-login'), ['l-id', 'l-pass'], function (button, idle) {
    if ($('l-pass').value === 'wrong') {
      setBusy(button, false, idle);
      $('auth-status').textContent = '';
      if (!reducedMotion.matches) {
        auth.animate([0, -14, 12, -8, 5, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 420, easing: 'ease-out' });
      }
      PD.toast('Wrong password. Try again.', 'error');
      $('l-pass').setAttribute('aria-invalid', 'true');
      $('l-pass-error').textContent = 'That password does not match.';
      $('l-pass').focus();
      $('l-pass').select();
      return;
    }
    var id = $('l-id').value.trim();
    var name = id.split('@')[0] || id;
    if ($('l-remember').checked) PD.store.set('rememberedId', id);
    else PD.store.remove('rememberedId');
    succeed(button, name, { name: name });
  });

  submit($('panel-register'), ['r-user', 'r-email', 'r-pass', 'r-confirm', 'r-terms'], function (button) {
    var name = $('r-user').value;
    var avatar = document.querySelector('input[name="avatar"]:checked').value;
    succeed(button, name, { name: name, avatar: avatar });
  });

  $('guest').addEventListener('click', function (event) {
    event.preventDefault();
    PD.setProfile({ name: 'Guest' });
    PD.go('lobby.html');
  });

  var remembered = PD.store.get('rememberedId', '');
  if (remembered) {
    $('l-id').value = remembered;
    $('l-remember').checked = true;
  }

  // Coming back with the browser Back button restores a usable form.
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    stage.classList.remove('pd-leave');
    document.querySelectorAll('.auth__submit').forEach(function (button, i) {
      setBusy(button, false, i ? 'Create account' : 'Log in');
      button.querySelector('.spinner').hidden = false;
    });
  });

  PD.initTabs();
})(window.PD);
