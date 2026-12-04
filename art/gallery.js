/* the gallery's little helpers.
   - lightbox: click any .piece to see it big; arrows / swipe step through
     the pieces of the same section, esc or a click outside closes it.
   - chapter tabs: the tab of the section you're reading gets marked.
   everything is delegated from document, so it keeps working after
   transition.js swaps pages in. */

(function () {
  // ---------- lightbox ----------
  const box = document.createElement("dialog");
  box.className = "lightbox";
  box.setAttribute("data-persist", "");
  box.innerHTML = `
    <button class="lb-close type" type="button" aria-label="Zamknij / Close">&times;</button>
    <button class="lb-prev type" type="button" aria-label="Poprzednia / Previous">&#8592;</button>
    <figure><img alt=""><figcaption class="plate"></figcaption></figure>
    <button class="lb-next type" type="button" aria-label="Następna / Next">&#8594;</button>`;
  document.body.appendChild(box);
  const img = box.querySelector("img");
  const cap = box.querySelector("figcaption");
  let list = [], at = 0;

  function show(i) {
    at = (i + list.length) % list.length;
    const piece = list[at];
    const thumb = piece.querySelector("img");
    img.src = thumb.src;                       // instant, then sharpen
    img.alt = thumb.alt;
    const full = piece.dataset.full;
    if (full) { const hi = new Image(); hi.onload = function () { if (list[at] === piece) img.src = full; }; hi.src = full; }
    const plate = piece.querySelector(".plate");
    cap.innerHTML = plate ? plate.innerHTML : "";
    box.classList.toggle("is-single", list.length < 2);
  }

  document.addEventListener("click", function (e) {
    const piece = e.target.closest(".piece[data-full]");
    if (!piece || e.target.closest("a")) return;
    const group = piece.closest("[data-group]") || document;
    list = Array.from(group.querySelectorAll(".piece[data-full]"));
    show(list.indexOf(piece));
    box.showModal();
  });

  box.addEventListener("click", function (e) {
    if (e.target.closest(".lb-prev")) return show(at - 1);
    if (e.target.closest(".lb-next")) return show(at + 1);
    if (e.target.closest(".lb-close") || e.target === box) box.close();
  });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "ArrowRight") show(at + 1);
  });
  let x0 = null;
  box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });

  // keyboard: pieces are focusable figures
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".piece[data-full]")) {
      e.preventDefault(); e.target.click();
    }
  });

  // ---------- back to top ----------
  const top = document.querySelector(".to-top");
  if (top) {
    const toggle = function () { top.classList.toggle("is-on", window.scrollY > 700); };
    window.addEventListener("scroll", toggle, { passive: true });
    document.addEventListener("ink:swap", toggle);
    top.addEventListener("click", function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      history.replaceState(null, "", location.pathname);
    });
    toggle();
  }

  // ---------- chapter tabs ----------
  let io = null;
  function tabs() {
    if (io) io.disconnect();
    const links = Array.from(document.querySelectorAll(".chapters a[href^='#']"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    const byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute("aria-current"); });
        const a = byId[en.target.id];
        if (a) {
          a.setAttribute("aria-current", "true");
          const bar = a.closest(".chapters__list");
          if (bar) bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach(function (id) { const s = document.getElementById(id); if (s) io.observe(s); });
  }
  document.addEventListener("ink:swap", tabs);
  tabs();
})();
