/* the music box.
   it tries to start by itself, very quietly, fading in. browsers often refuse
   sound before the visitor touches the page, so then it starts on the first
   click or key press instead. if the visitor mutes it, it stays muted for the
   rest of the visit (sessionStorage), also on the other page.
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

  const VOLUME = 0.06;     // very quiet on purpose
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

  // first touch anywhere wakes the music box when autoplay was refused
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

  // start by itself unless the visitor muted it earlier in this visit.
  // no gain node yet: without a click the browser keeps Web Audio paused,
  // so the quiet start uses audio.volume (phones block autoplay anyway,
  // and start on the first touch through the gain node instead)
  render();
  if (store.get("song-on") !== "0") {
    audio.volume = 0;
    fadeIn();
    audio.play().then(render).catch(function () {
      render();
      document.addEventListener("pointerdown", wake);
      document.addEventListener("keydown", wake);
    });
  }
})();
