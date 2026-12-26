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

  // Whichever is further along: the turns, or the Prizes of the player who is winning.
  function stageFor(turn, prizesTaken) {
    return Math.min(LAST, Math.max(Math.floor((turn - 1) / TURNS_PER_STAGE), prizesTaken));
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

  // The art opens with its own change: it starts as the previous stage ended and breaks down from there.
  // It is two files: the change, and the loop that follows it.
  function videoLayer(node, stage) {
    var change = clipsOf(stage).change;
    var loop = clipsOf(stage).loop;
    delete clips[stage]; // each layer plays its own
    loop.loop = true;
    node.append(loop, change);
    change.addEventListener('ended', function () {
      loop.addEventListener('playing', function () { change.remove(); }, { once: true });
      loop.play();
    });
    return new Promise(function (done) {
      change.addEventListener('playing', done, { once: true });
      change.addEventListener('error', done, { once: true });
      change.play().catch(done);
    });
  }

  // Back to stage 0: the arena under the layers. Only the preview bar does this.
  function clear(backdrop) {
    latest = null;
    if (!still()) backdrop.play();
    viewport.querySelectorAll('.bd-arena').forEach(function (node) {
      node.classList.add('is-entering');
      setTimeout(function () { node.remove(); }, 320);
    });
  }

  async function show(stage) {
    if (stage === wanted) return;
    wanted = stage;
    var backdrop = viewport.querySelector('.bd-backdrop');
    if (!stage) { clear(backdrop); return; }
    var top = document.createElement('div');
    top.className = 'bd-arena is-entering';
    top.dataset.stage = stage;
    latest = top;
    viewport.querySelector('.bd-stage').before(top);
    if (still()) await load('img/arena-ranked-' + stage + '-still.webp');
    else await videoLayer(top, stage);
    if (top !== latest) { top.remove(); return; }
    void top.offsetWidth; // commit the hidden state so the fade runs
    top.classList.remove('is-entering');
    top.addEventListener('transitionend', function () {
      if (top !== latest) return; // the newer one removes it
      viewport.querySelectorAll('.bd-arena').forEach(function (node) { if (node !== top) node.remove(); });
      backdrop.pause(); // covered
      if (stage < LAST && !still()) clipsOf(stage + 1); // one ahead, never all of them
    }, { once: true });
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

  // Prototype only
  document.addEventListener('DOMContentLoaded', function () {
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
    document.querySelector('.bd-overlay').append(bar);
    document.querySelector('.bd-overlay').removeAttribute('aria-hidden');
    if (!still()) clipsOf(1);
    update();
  });
})();
