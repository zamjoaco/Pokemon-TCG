/*
 * Prototype only: the board trainers start in 2D and switch to the 3D trial once it is ready.
 * The 3D (js/pages/trainers-3d.js, built from trainers-3d/) is the default of a match; the 2D figures
 * stay when it is turned off in Settings, cannot start, does not load or makes the match slow.
 */
(function () {
  'use strict';

  function hasWebGL() {
    try { var probe = document.createElement('canvas'); return !!(probe.getContext('webgl2') || probe.getContext('webgl')); }
    catch (error) { return false; }
  }

  var NOTES = {
    loading: 'Loading the 3D trainers\u2026',
    failed: 'The 3D did not load. Check the box to try again.',
    lost: 'The graphics card paused the 3D. It comes back on its own.',
    slow: 'Turned off because the match was running slow.',
    unavailable: 'This browser cannot show 3D, so the trainers stay in 2D.'
  };
  var state = { available: hasWebGL(), on: false, loading: false, note: '' };
  if (!state.available) state.note = NOTES.unavailable;
  // The settings ask for it to paint the 3D option.
  // While it loads, the option shows what the player chose, so turning it off is not lost.
  PD.trainers3dState = function () {
    return { available: state.available, on: state.on || (state.loading && PD.settings().trainers3d), note: state.note };
  };

  function tell() { document.dispatchEvent(new CustomEvent('pd:trainers3d', { detail: { on: state.on } })); }

  var loading = null;
  function load() {
    loading = loading || new Promise(function (done, fail) {
      var script = document.createElement('script');
      script.src = 'js/pages/trainers-3d.js';
      script.onload = done;
      // Not cached as a failure: the next try asks for the file again.
      script.onerror = function () { script.remove(); loading = null; fail(); };
      document.body.append(script);
    });
    return loading;
  }

  function apply() {
    var settings = PD.settings();
    var wanted = settings.trainers3d && !settings.performance && state.available;
    if (PD.trainers3d) { PD.trainers3d.show(wanted); return; }
    if (!wanted || state.loading) return;
    state.loading = true;
    state.note = NOTES.loading;
    tell();
    load().then(function () {
      if (!PD.trainers3d) { state.loading = false; state.available = false; state.note = NOTES.unavailable; tell(); return; }
      PD.trainers3d.ready.then(function () { state.loading = false; apply(); });
    }, function () {
      state.loading = false;
      state.note = NOTES.failed;
      tell();
    });
  }

  // The 3D reports every change, and why it turned itself off.
  document.addEventListener('pd:trainers3d', function (event) {
    if (!('reason' in event.detail)) return; // our own notice
    state.on = event.detail.on;
    state.note = NOTES[event.detail.reason] || '';
    if (event.detail.reason !== 'slow') return;
    var settings = PD.settings();
    settings.trainers3d = false; // a slow computer stays in 2D on the next match too
    PD.store.set('settings', settings);
    PD.toast('Switched the trainers to 2D so the match runs smoothly. You can turn 3D back on in Settings.');
  });
  window.addEventListener('pd:settings', apply);

  // After the board has drawn, so the first frames of the match are not held up.
  (window.requestIdleCallback || function (run) { setTimeout(run, 300); })(apply, { timeout: 1500 });
})();
