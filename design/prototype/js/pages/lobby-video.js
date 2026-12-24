/* Lobby video backgrounds. Only the video of the selected mode is downloaded and played; the others stay paused. */
(function () {
  var battle = document.querySelector('.battle');
  var videos = Array.prototype.slice.call(document.querySelectorAll('.battle__video'));
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!battle || !videos.length) return;

  function sync() {
    videos.forEach(function (video) {
      var active = video.dataset.mode === battle.dataset.mode && !reduceMotion.matches;
      if (!active) {
        if (!video.paused) video.pause();
        return;
      }
      if (!video.getAttribute('src')) video.src = video.dataset.src; // first time: start the download
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () { /* autoplay blocked: the poster stays */ });
    });
  }

  new MutationObserver(sync).observe(battle, { attributes: true, attributeFilter: ['data-mode'] });
  reduceMotion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) videos.forEach(function (v) { v.pause(); }); else sync();
  });
  sync();
})();
