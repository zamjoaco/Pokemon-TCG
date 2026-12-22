/* Login page: title screen, forms and mock authentication. */
(function (PD) {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var AVATARS = ['ember', 'ripple', 'sprout', 'volt', 'dusk'];

  function $(id) { return document.getElementById(id); }

  var stage = $('main');
  var title = $('title');
  var start = $('start');
  var auth = $('auth');
  var busy = false;

  /* ---------- Title to panel ---------- */
  function begin() {
    if (!auth.hidden) return;
    var from = title.getBoundingClientRect();
    start.hidden = true;
    stage.classList.add('is-started');
    auth.classList.add('is-entering');
    auth.hidden = false;
    var to = title.getBoundingClientRect();

    if (!reducedMotion.matches) {
      // FLIP: the title starts where it was and glides to its new column.
      var dx = from.left + from.width / 2 - (to.left + to.width / 2);
      var dy = from.top - to.top;
      title.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    void title.offsetWidth;
    title.classList.add('is-moving');
    title.style.transform = '';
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
    'r-email': function (v) { return EMAIL.test(v.trim()) ? '' : 'Use name@mail.com format.'; },
    'r-pass': function (v) { return v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : '8+ with a letter and number.'; },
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
    button.setAttribute('data-ok', '');
    $('auth-status').textContent = 'Signed in. Opening the lobby.';
    setTimeout(function () { PD.go('lobby.html'); }, 1000);
  }

  submit($('panel-login'), ['l-id', 'l-pass'], function (button, idle) {
    if ($('l-pass').value === 'wrong') {
      setBusy(button, false, idle);
      $('auth-status').textContent = '';
      if (!reducedMotion.matches) {
        auth.animate([0, -8, 6, -4, 2, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 300, easing: 'ease-out' });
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

  // Mock Google sign-in: the prototype never contacts Google.
  document.querySelectorAll('.google').forEach(function (button) {
    button.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      button.disabled = true;
      button.querySelector('.google__label').textContent = 'Connecting to Google…';
      $('auth-status').textContent = 'Connecting to Google';
      setTimeout(function () {
        PD.setProfile({ name: 'Trainer' });
        PD.go('lobby.html');
      }, 900);
    });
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
    busy = false;
    document.querySelectorAll('.google').forEach(function (button) {
      button.disabled = false;
      button.querySelector('.google__label').textContent = 'Continue with Google';
    });
    document.querySelectorAll('.auth__submit').forEach(function (button, i) {
      setBusy(button, false, i ? 'Create account' : 'Log in');
      button.removeAttribute('data-ok');
    });
  });

  PD.initTabs();
})(window.PD);
