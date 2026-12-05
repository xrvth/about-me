/* the music box.
   browsers refuse to play sound before the visitor has touched the page,
   so: try to autoplay, and if that's refused, start on the first click/key.
   position + paused state survive moving between pages (sessionStorage). */

(function () {
  const audio = document.getElementById("song");
  const btn = document.getElementById("song-toggle");
  if (!audio || !btn) return;

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
  };

  // quiet on purpose: nobody should be startled by a full-volume song.
  // it also fades in over a few seconds instead of starting at once.
  const VOLUME = 0.22;
  audio.volume = VOLUME;
  let fader = null;
  function fadeIn() {
    clearInterval(fader);
    audio.volume = 0;
    fader = setInterval(function () {
      audio.volume = Math.min(VOLUME, audio.volume + VOLUME / 40);
      if (audio.volume >= VOLUME) clearInterval(fader);
    }, 75);   // 40 steps x 75 ms = 3 s
  }
  const savedTime = parseFloat(store.get("song-time"));
  // can only seek once the browser knows how long the song is
  if (savedTime) {
    if (audio.readyState >= 1) audio.currentTime = savedTime;
    else audio.addEventListener("loadedmetadata", function () { audio.currentTime = savedTime; }, { once: true });
  }
  const hushed = store.get("song-hushed") === "1";

  function render() {
    const playing = !audio.paused;
    btn.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", playing);
    const en = document.documentElement.dataset.lang === "en";
    btn.querySelector(".label").textContent = playing ? (en ? "mute" : "wycisz") : (en ? "play" : "graj");
  }

  function play() { fadeIn(); return audio.play().then(render, render); }

  // first touch anywhere wakes the music box (unless they hushed it)
  function wake(e) {
    if (e.target.closest && e.target.closest("#song-toggle")) return;
    removeWake();
    if (audio.paused) play();
  }
  function removeWake() {
    document.removeEventListener("pointerdown", wake);
    document.removeEventListener("keydown", wake);
  }

  btn.addEventListener("click", function () {
    removeWake();
    if (audio.paused) {
      store.set("song-hushed", "0");
      play();
    } else {
      store.set("song-hushed", "1");
      audio.pause();
      render();
    }
  });

  document.addEventListener("ink:lang", render);

  window.addEventListener("pagehide", function () {
    store.set("song-time", audio.currentTime);
  });

  if (!hushed) {
    fadeIn();
    audio.play().then(render).catch(function () {
      render();
      document.addEventListener("pointerdown", wake);
      document.addEventListener("keydown", wake);
    });
  } else {
    render();
  }
})();
