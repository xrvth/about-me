/* polish first, english on request.
   every bilingual bit is written twice, <span lang="pl">…</span><span lang="en">…</span>,
   and the stylesheet hides whichever one isn't chosen (html[data-lang]).
   the choice is remembered in localStorage. a tiny inline script in <head>
   applies it before first paint so there's no flash of the wrong language. */

(function () {
  const KEY = "ink-lang";
  const TITLES = {
    "index.html": { pl: "Julia Ziemba — projektowanie graficzne, ilustracja, fotografia", en: "Julia Ziemba — graphic design, illustration, photography" },
    "art.html": { pl: "Galeria — Julia Ziemba", en: "Gallery — Julia Ziemba" },
  };

  function get() { try { return localStorage.getItem(KEY) === "en" ? "en" : "pl"; } catch (e) { return "pl"; } }
  function page() { return location.pathname.split("/").pop() || "index.html"; }

  function apply(lang) {
    lang = lang || get();
    const html = document.documentElement;
    html.lang = lang;
    html.dataset.lang = lang;
    const t = TITLES[page()];
    if (t) document.title = t[lang];
    document.querySelectorAll("[data-lang-set]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.langSet === lang);
    });
    document.querySelectorAll("[data-alt-pl]").forEach(function (img) {
      img.alt = img.getAttribute("data-alt-" + lang) || img.alt;
    });
    document.dispatchEvent(new CustomEvent("ink:lang"));
  }

  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-lang-set]");
    if (!b) return;
    try { localStorage.setItem(KEY, b.dataset.langSet); } catch (err) {}
    apply(b.dataset.langSet);
  });

  window.inkLang = { apply: apply };
  apply();
})();
