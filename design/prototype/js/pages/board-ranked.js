/*
 * Arena of the ranked match: it breaks down in five stages. board.js says when a turn starts; this decides the stage
 * and shows it. Loads before board.js.
 */
(function () {
  'use strict';

  // Provisional: adjust when there are real matches to measure. Each player's turn counts as one.
  var TURNS_PER_STAGE = 4;
  var LAST = 5;

  var viewport = document.querySelector('.bd-viewport');
  var reached = 0; // it never goes back
  var forced = null; // stage picked in the preview bar
  var wanted = 0; // the last stage asked for
  var latest = null; // and its layer: one that loads slower and arrives later is ignored
  var clips = {}; // videos loaded ahead, by stage
  var covered = false; // a stage hides the arena under it, so that video stays paused

  // Whichever is further along: the turns, or the Prizes of the player who is winning.
  function stageFor(turn, prizesTaken) {
    return Math.min(LAST, Math.max(Math.floor((turn - 1) / TURNS_PER_STAGE), prizesTaken));
  }

  // The quake of the art: percent of its 3.6 s, x and y, in pixels of the art. It starts at 0.4 s of every change video.
  var QUAKE = [[0, 0, 0], [2, -4, 3], [4, 5, -3], [6, -4, -2], [8, 3, 3], [11, -2, -1], [15, 1, 1], [20, 0, 0], [25, 0, 0], [27, 5, 3], [29, -6, -3], [31, 5, -3], [34, -4, 3], [38, 2, -2], [44, -1, 1],
    [52, 0, 0], [57, 0, 0], [59, -7, 4], [61, 8, -4], [63, -7, -4], [66, 6, 4], [69, -5, 2], [73, 4, -3], [78, -3, 2], [84, 2, -1], [91, -1, 1], [100, 0, 0]];

  function quakeAt(seconds) {
    var at = (seconds - 0.4) / 3.6 * 100;
    if (at <= 0 || at >= 100) return [0, 0];
    var next = QUAKE.findIndex(function (key) { return key[0] > at; });
    var a = QUAKE[next - 1];
    var b = QUAKE[next];
    var k = (at - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  PD.quakeAt = quakeAt; // the 3D trainers shake with it too

  // The trainers and their platforms are not in the art, so they are moved with its floor, by the clock of the video.
  function shake(change, node) {
    var over = node !== latest || !change.isConnected || change.currentTime >= 4;
    var move = over ? [0, 0] : quakeAt(change.currentTime);
    var size = parseFloat(viewport.style.getPropertyValue('--arena-w')) / 1262 / parseFloat(viewport.style.getPropertyValue('--scale'));
    viewport.querySelectorAll('.bd-platform, .bd-trainer svg').forEach(function (part) {
      part.style.translate = move[0] || move[1] ? move[0] * size + 'px ' + move[1] * size + 'px' : '';
    });
    if (!over) requestAnimationFrame(function () { shake(change, node); });
  }

  function still() {
    return viewport.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function load(url) {
    return new Promise(function (done) {
      var image = new Image();
      image.onload = image.onerror = done;
      image.src = url;
    });
  }

  function clip(name) {
    var video = document.createElement('video');
    video.muted = video.playsInline = true;
    video.preload = 'auto';
    video.src = 'media/' + name + '.mp4';
    return video;
  }

  function clipsOf(stage) {
    if (!clips[stage]) clips[stage] = { change: clip('arena-ranked-' + stage + '-change'), loop: clip('arena-ranked-' + stage + '-loop') };
    return clips[stage];
  }

  // A video that cannot play (blocked autoplay, a file that fails to load) leaves the still of how the stage ends.
  function fallBack(node, stage) {
    node.querySelectorAll('video').forEach(function (video) { video.pause(); video.remove(); });
    node.classList.add('is-still');
    return load('img/arena-ranked-' + stage + '-still.webp');
  }

  // Resolves once the video plays, or once the still is there instead.
  function start(video, node, stage) {
    return new Promise(function (done) {
      function fail() { if (node.classList.contains('is-still')) return; fallBack(node, stage).then(done); }
      if (video.error) { fail(); return; }
      video.addEventListener('playing', done, { once: true });
      video.addEventListener('error', fail, { once: true });
      video.play().catch(fail);
    });
  }

  // The art opens with its own change: it starts as the previous stage ended and breaks down from there.
  // It is two files: the change, and the loop that follows it. A layer rebuilt for the same stage starts at the loop.
  function videoLayer(node, stage, again) {
    var change = clipsOf(stage).change;
    var loop = clipsOf(stage).loop;
    delete clips[stage]; // each layer plays its own
    loop.loop = true;
    if (again) { node.append(loop); return start(loop, node, stage); }
    node.append(loop, change);
    change.addEventListener('ended', function () {
      loop.addEventListener('playing', function () { change.remove(); }, { once: true });
      start(loop, node, stage);
    });
    return start(change, node, stage).then(function () { shake(change, node); });
  }

  // Back to stage 0: the arena under the layers. Only the preview bar does this.
  function clear(backdrop) {
    latest = null;
    covered = false;
    delete viewport.dataset.stage;
    if (!still()) backdrop.play();
    viewport.querySelectorAll('.bd-arena').forEach(function (node) {
      node.classList.add('is-entering');
      setTimeout(function () { node.remove(); }, 320);
    });
  }

  async function show(stage, again) {
    if (stage === wanted && !again) return;
    wanted = stage;
    var backdrop = viewport.querySelector('.bd-backdrop');
    if (!stage) { clear(backdrop); return; }
    var top = document.createElement('div');
    top.className = 'bd-arena is-entering';
    top.dataset.stage = stage;
    latest = top;
    viewport.querySelector('.bd-stage').before(top);
    if (still()) await load('img/arena-ranked-' + stage + '-still.webp');
    else await videoLayer(top, stage, again);
    if (top !== latest) { top.remove(); return; }
    void top.offsetWidth; // commit the hidden state so the fade runs
    top.classList.remove('is-entering');
    viewport.dataset.stage = stage; // darkens the platforms
    function settle() {
      if (top !== latest) return; // the newer one removes it
      viewport.querySelectorAll('.bd-arena').forEach(function (node) { if (node !== top) node.remove(); });
      covered = true;
      backdrop.pause();
      if (stage < LAST && !still()) clipsOf(stage + 1); // one ahead, never all of them
    }
    // With no fade (performance mode turns transitions off) transitionend never comes.
    var fades = getComputedStyle(top).transitionDuration.split(',').some(function (d) { return parseFloat(d) > 0; });
    if (fades) top.addEventListener('transitionend', settle, { once: true });
    else settle();
  }

  function update() {
    show(forced === null ? reached : forced);
    document.querySelectorAll('.bd-preview button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(forced === null ? 'auto' : forced) === button.value);
    });
  }

  document.addEventListener('pd:turn', function (event) {
    reached = Math.max(reached, stageFor(event.detail.turn, event.detail.prizesTaken));
    update();
  });

  // The motion setting changed: the layer of the current stage was built for the other one.
  function rebuild() {
    if (!wanted) return;
    // The old layers keep the still until the new one covers them, so the intact arena never shows in between.
    viewport.querySelectorAll('.bd-arena').forEach(function (node) { node.classList.add('is-still'); });
    show(wanted, true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var backdrop = viewport.querySelector('.bd-backdrop');
    // board.js plays it again when the setting changes; under a stage it is not seen.
    backdrop.addEventListener('play', function () { if (covered) backdrop.pause(); });
    var motion = still();
    function changed() { if (still() !== motion) { motion = still(); rebuild(); } }
    new MutationObserver(changed).observe(viewport, { attributes: true, attributeFilter: ['class'] });
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', changed);

    // Prototype only. Outside .bd-overlay, which stays hidden from screen readers (#live announces each event).
    var tools = document.createElement('div');
    tools.className = 'bd-tools';
    var bar = document.createElement('div');
    bar.className = 'bd-preview';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Preview an arena stage');
    bar.innerHTML = '<span>Arena</span>' + ['auto', 0, 1, 2, 3, 4, 5].map(function (value) {
      return '<button type="button" value="' + value + '">' + (value === 'auto' ? 'Auto' : value) + '</button>';
    }).join('');
    bar.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      forced = button.value === 'auto' ? null : Number(button.value);
      update();
    });
    tools.append(bar);
    viewport.append(tools);
    if (!still()) clipsOf(1);
    update();
  });
})();
