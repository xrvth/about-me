/* the music box.
   it never starts by itself: the song plays only after the visitor presses
   the little record. if they turned it on, it carries on when they move to
   the other page (position is kept in sessionStorage).
   volume goes through a Web Audio gain node, because phones (iOS) ignore
   audio.volume and would otherwise play at full blast. */

(function () {
  const audio = document.getElementById("song");
  const btn = document.getElementById("song-toggle");
  if (!audio || !btn) return;

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
  };

  const VOLUME = 0.15;     // quiet on purpose
  const FADE_MS = 5000;    // and it creeps in slowly

  // gain node when the browser has Web Audio, plain audio.volume otherwise
  let ctx = null, gain = null;
  function setupGain() {
    if (gain || !(window.AudioContext || window.webkitAudioContext)) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
      audio.volume = 1;
    } catch (e) { ctx = gain = null; }
  }
  let fader = null;
  function fadeIn() {
    if (gain) {
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(VOLUME, now + FADE_MS / 1000);
      return;
    }
    clearInterval(fader);
    audio.volume = 0;
    fader = setInterval(function () {
      audio.volume = Math.min(VOLUME, audio.volume + VOLUME / 50);
      if (audio.volume >= VOLUME) clearInterval(fader);
    }, FADE_MS / 50);
  }

  const savedTime = parseFloat(store.get("song-time"));
  if (savedTime) {
    if (audio.readyState >= 1) audio.currentTime = savedTime;
    else audio.addEventListener("loadedmetadata", function () { audio.currentTime = savedTime; }, { once: true });
  }

  function render() {
    const playing = !audio.paused;
    btn.classList.toggle("is-playing", playing);
    btn.setAttribute("aria-pressed", playing);
    const en = document.documentElement.dataset.lang === "en";
    btn.querySelector(".label").textContent = playing ? (en ? "mute" : "wycisz") : (en ? "play" : "graj");
  }

  function play() {
    setupGain();
    if (!gain) audio.volume = 0;
    fadeIn();
    return audio.play().then(render, render);
  }

  btn.addEventListener("click", function () {
    if (audio.paused) {
      store.set("song-on", "1");
      play();
    } else {
      store.set("song-on", "0");
      audio.pause();
      render();
    }
  });

  document.addEventListener("ink:lang", render);

  window.addEventListener("pagehide", function () {
    store.set("song-time", audio.currentTime);
  });

  // only resume if the visitor switched it on earlier in this visit;
  // if the browser refuses, the button simply waits to be pressed again
  render();
  if (store.get("song-on") === "1") {
    if (!gain) audio.volume = 0;
    fadeIn();
    audio.play().then(render).catch(render);
  }
})();
