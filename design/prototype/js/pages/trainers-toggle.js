/*
 * Prototype only: switches the trainers of the board between the 2D figures and the 3D trial.
 * The 3D (js/pages/trainers-3d.js, built from trainers-3d/) is downloaded the first time it is asked for.
 */
(function () {
  'use strict';

  var viewport = document.querySelector('.bd-viewport');
  var tools = document.createElement('div');
  tools.className = 't3d-tools';
  tools.innerHTML = '<div class="t3d-bar" role="group" aria-label="Trainers"><span>Trainers</span>' +
    '<button type="button" value="2d" aria-pressed="true">2D</button><button type="button" value="3d" aria-pressed="false">3D</button></div>';
  viewport.append(tools);

  function mark(on) {
    tools.querySelectorAll('button').forEach(function (button) { button.setAttribute('aria-pressed', String((button.value === '3d') === on)); });
  }

  var loading = null;
  function load() {
    loading = loading || new Promise(function (done) {
      var script = document.createElement('script');
      script.src = 'js/pages/trainers-3d.js';
      script.onload = script.onerror = done;
      document.body.append(script);
    });
    return loading;
  }

  var wanted = false;
  tools.addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (!button) return;
    wanted = button.value === '3d';
    mark(wanted);
    if (!wanted) { if (PD.trainers3d) PD.trainers3d.show(false); return; }
    load().then(function () {
      if (PD.trainers3d) { PD.trainers3d.show(wanted); return; }
      mark(false); // no WebGL, or the file did not load
      PD.toast('3D is not available in this browser.');
    });
  });

  // The 3D can also turn itself off: performance mode, or the graphics card dropped it
  document.addEventListener('pd:trainers3d', function (event) { mark(event.detail); });
})();
