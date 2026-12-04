/* page turns, scrapbook style.
   clicking an internal link: scraps of paper slap on from the bottom-left,
   the next page is fetched and swapped in underneath, then the scraps peel
   off to the top-right. the <audio> is never replaced, so the song keeps going.
   anything marked data-persist survives the swap.
   if fetching fails (e.g. opened from file://) it falls back to a normal page load. */

(function () {
  if (!window.fetch || !window.DOMParser || !Element.prototype.animate) return;

  // what the silent-film title card says for each page
  const TITLES = {
    "index.html": { pl: "Pracownia", en: "The Studio" },
    "art.html": { pl: "Galeria", en: "The Gallery" },
  };
  function lang() { return document.documentElement.dataset.lang === "en" ? "en" : "pl"; }
  // only pages inside the cabinet's own folder get the page turn;
  // links out (e.g. ../index.html, the IT portfolio) load normally
  const BASE = location.pathname.replace(/[^/]*$/, "");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FLY = "160vmax";    // far enough along the diagonal to be off-screen
  const STEPS = "steps(12, end)";  // jerky, like hand-cranked stop motion
  const DURATION = 1000;           // how long each scrap takes to fly (ms)
  const STAGGER = 150;             // gap between one scrap and the next (ms)
  let busy = false;
  let shown = null; // which page is on screen (set below, once pageName exists)

  // the crumple you hear as the scraps slap on
  const crumble = new Audio("sound/paper-crumble.wav");
  crumble.preload = "auto";
  crumble.volume = 0.8;

  function rustle() {
    crumble.currentTime = 0;
    crumble.play().catch(function () {});
  }

  history.scrollRestoration = "manual";

  // ---------- the overlay ----------

  function jaggedSheet() {
    // a tall strip with torn left and right edges, as a clip-path polygon
    const left = [], right = [];
    for (let i = 0; i <= 80; i++) {
      const y = (i / 80) * 100;
      left.push(`${(Math.random() * 1.6).toFixed(2)}% ${y.toFixed(2)}%`);
      right.push(`${(100 - Math.random() * 1.6).toFixed(2)}% ${(100 - y).toFixed(2)}%`);
    }
    return `polygon(${left.concat(right).join(",")})`;
  }

  const overlay = document.createElement("div");
  overlay.className = "turn";
  overlay.setAttribute("data-persist", "");
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <div class="turn-layer"><div class="turn-sheet"></div></div>
    <div class="turn-layer"><img class="turn-news" src="img/scrap-news.png" alt=""></div>
    <div class="turn-layer"><img class="turn-torn" src="img/scrap-torn.png" alt=""></div>
    <div class="turn-layer">
      <div class="turn-card">
        <span class="type"><span lang="pl">~ wchodzisz do ~</span><span lang="en">~ now entering ~</span></span>
        <strong></strong>
        <span class="type turn-flourish">&#10013;</span>
      </div>
    </div>`;
  overlay.querySelector(".turn-sheet").style.clipPath = jaggedSheet();
  document.body.appendChild(overlay);
  const layers = Array.from(overlay.querySelectorAll(".turn-layer"));
  const cardTitle = overlay.querySelector(".turn-card strong");

  function fly(from, to) {
    return Promise.all(layers.map(function (layer, i) {
      return layer.animate(
        [{ transform: from }, { transform: to }],
        { duration: DURATION, delay: i * STAGGER, easing: STEPS, fill: "both" }
      ).finished;
    }));
  }

  function cover() {
    overlay.classList.add("is-on");
    rustle();
    return fly(`translate(-${FLY}, ${FLY})`, "translate(0, 0)");
  }

  function uncover() {
    return fly("translate(0, 0)", `translate(${FLY}, -${FLY})`).then(function () {
      overlay.classList.remove("is-on");
      layers.forEach(function (l) { l.getAnimations().forEach(function (a) { a.cancel(); }); });
    });
  }

  // ---------- swapping pages ----------

  function pageName(url) {
    const file = url.pathname.split("/").pop();
    return file === "" ? "index.html" : file;
  }

  function swapIn(doc, hash) {
    document.title = doc.title;
    Array.from(document.body.children).forEach(function (el) {
      if (!el.hasAttribute("data-persist")) el.remove();
    });
    const frag = document.createDocumentFragment();
    Array.from(doc.body.children).forEach(function (el) {
      if (!el.hasAttribute("data-persist")) frag.appendChild(document.adoptNode(el));
    });
    document.body.insertBefore(frag, overlay);
    document.dispatchEvent(new CustomEvent("ink:swap"));
    const target = hash && document.getElementById(hash.slice(1));
    window.scrollTo(0, target ? target.getBoundingClientRect().top + window.scrollY - 70 : 0);
  }

  // give the new page's images a moment to arrive while it's still covered
  function imagesReady(ms) {
    const pending = Array.from(document.images).filter(function (img) { return !img.complete; });
    const loaded = Promise.all(pending.map(function (img) {
      return new Promise(function (r) { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); });
    }));
    return Promise.race([loaded, new Promise(function (r) { setTimeout(r, ms); })]);
  }

  function go(url, push) {
    if (busy) return;
    busy = true;
    const t = TITLES[pageName(url)];
    cardTitle.textContent = t ? t[lang()] : "";

    const page = fetch(url.href).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    });
    const covered = reduceMotion ? Promise.resolve() : cover();

    Promise.all([page, covered])
      .then(function (res) {
        swapIn(new DOMParser().parseFromString(res[0], "text/html"), url.hash);
        if (push) history.pushState({}, "", url.href);
        shown = pageName(url);
        if (window.inkLang) window.inkLang.apply();   // title + alts for the new page
        return reduceMotion ? null : imagesReady(400).then(uncover);
      })
      .catch(function () { location.href = url.href; })
      .then(function () { busy = false; });
  }

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.target || a.hasAttribute("download")) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
    if (url.pathname.replace(/[^/]*$/, "") !== BASE) return;
    if (pageName(url) === pageName(location)) {
      if (url.hash) return;            // in-page anchor: let the browser scroll
      e.preventDefault(); window.scrollTo({ top: 0 }); return;
    }
    e.preventDefault();
    go(url, true);
  });

  shown = pageName(location);
  window.addEventListener("popstate", function () {
    const url = new URL(location.href);
    if (pageName(url) === shown) return;   // just a #hash change on this page
    go(url, false);
  });
})();
