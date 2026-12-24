/* Lobby video backgrounds. Only the selected mode downloads its first frame and video, and only it plays.
 * The player can pause the backdrop (WCAG 2.2.2); the choice is remembered. */
(function () {
  var FADE_MS = 500; // matches the .battle__scene opacity transition
  var battle = document.querySelector('.battle');
  var toggle = document.getElementById('backdrop-toggle');
  var videos = Array.prototype.slice.call(document.querySelectorAll('.battle__video'));
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!battle || !videos.length) return;

  var paused = PD.store.get('lobbyBackdropPaused', false);

  function isSelected(video) {
    return video.dataset.mode === battle.dataset.mode && !reduceMotion.matches;
  }

  function sync() {
    videos.forEach(function (video) {
      if (!isSelected(video)) {
        // Keep playing while the scene fades out, then stop it if it is still not selected.
        if (!video.paused) {
          setTimeout(function () { if (!isSelected(video)) video.pause(); }, FADE_MS);
        }
        return;
      }
      if (!video.getAttribute('poster')) video.poster = video.dataset.poster; // first time: fetch the first frame
      if (paused || document.hidden) {
        video.pause();
        return;
      }
      if (!video.getAttribute('src')) video.src = video.dataset.src; // first time: start the download
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () { /* autoplay blocked: the poster stays */ });
    });
  }

  function renderToggle() {
    if (!toggle) return;
    toggle.replaceChildren(PD.icon(paused ? 'play' : 'pause'));
    toggle.setAttribute('aria-label', paused ? 'Play background' : 'Pause background');
    toggle.setAttribute('aria-pressed', String(paused));
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      paused = !paused;
      PD.store.set('lobbyBackdropPaused', paused);
      renderToggle();
      sync();
    });
  }

  new MutationObserver(sync).observe(battle, { attributes: true, attributeFilter: ['data-mode'] });
  reduceMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) videos.forEach(function (v) { v.pause(); }); else sync();
  });
  renderToggle();
  sync();
})();
