/* Julia Ziemba — portfolio behaviour. Plain JS, no dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ─────────── palette switch ─────────── */
  // two palettes: cabernet (dark) and lagoon (light). Until someone picks one, follow the device's light/dark setting.
  const THEMES = { cabernet: 'CABERNET', lagoon: 'LAGOON' };
  const THEME_BG = { cabernet: '#170b0e', lagoon: '#e6f2f1' };
  const sysLight = matchMedia('(prefers-color-scheme: light)');
  const picked = () => { const t = store.get('jz-theme'); return t in THEMES ? t : null; };
  function applyTheme(t) {
    root.dataset.theme = t;
    $$('[data-theme-label]').forEach(el => { el.textContent = THEMES[t]; });
    $('meta[name="theme-color"]').content = THEME_BG[t];
    document.dispatchEvent(new Event('themechange'));
  }
  applyTheme(picked() || (sysLight.matches ? 'lagoon' : 'cabernet'));
  sysLight.addEventListener?.('change', e => { if (!picked()) applyTheme(e.matches ? 'lagoon' : 'cabernet'); });
  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => {
    const next = root.dataset.theme === 'lagoon' ? 'cabernet' : 'lagoon';
    applyTheme(next); store.set('jz-theme', next);
  }));

  /* ─────────── intro: ink settles into the title ─────────── */
  const bleedMap = $('#bleedMap'), bleedNoise = $('#bleedNoise');
  function intro() {
    document.body.classList.remove('is-loading');
    if (reduce || !bleedMap) { bleedMap?.setAttribute('scale', '4'); return; }
    const t0 = performance.now(), D = 2600;
    (function step(now) {
      const k = clamp((now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      bleedMap.setAttribute('scale', (70 - 66 * e).toFixed(2));
      bleedNoise.setAttribute('baseFrequency', `${(0.018 + 0.006 * e).toFixed(4)} ${(0.03 + 0.01 * e).toFixed(4)}`);
      if (k < 1) requestAnimationFrame(step); else breathe();
    })(t0);
  }
  // after settling, the ink keeps a very slow living wobble
  function breathe() {
    let last = 0;
    (function loop(now) {
      if (now - last > 90 && scrollY < innerHeight) {
        last = now;
        const s = 4 + Math.sin(now / 1400) * 1.4;
        bleedMap.setAttribute('scale', s.toFixed(2));
      }
      requestAnimationFrame(loop);
    })(0);
  }
  (document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(intro, 150));
  setTimeout(() => document.body.classList.contains('is-loading') && intro(), 2500);

  /* ─────────── split letters for the glint buttons ─────────── */
  $$('[data-letters]').forEach(el => {
    const txt = el.textContent;
    el.closest('a,button')?.setAttribute('aria-label', txt);
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = [...txt].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  });

  /* ─────────── nav: branched tree, scroll spy, show after landing ─────────── */
  const nav = $('#nav'), navToggle = $('#navToggle');
  function drawBranches() {
    $$('.branched__tree', nav).forEach(tree => {
      const svg = $('.branched__lines', tree);
      const items = $$('.branched__item', tree);
      const tr = tree.getBoundingClientRect();
      if (!tr.height) return;
      svg.setAttribute('viewBox', `0 0 40 ${tr.height}`);
      svg.setAttribute('height', tr.height);
      svg.innerHTML = items.map(it => {
        const r = it.getBoundingClientRect();
        const y = r.top - tr.top + r.height / 2;
        const d = `M1 -6 V${(y - 9).toFixed(1)} Q1 ${y.toFixed(1)} 11 ${y.toFixed(1)} H31`;
        return `<path class="base" d="${d}"/><path class="reach" d="${d}"/>`;
      }).join('');
      $$('.reach', svg).forEach(p => {
        const L = p.getTotalLength();
        p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      });
    });
    spy();
  }
  const sections = $$('.branched__item[href^="#"]', nav).map(a => ({ a, el: $(a.getAttribute('href')) })).filter(s => s.el);
  let activeId = null;
  function spy() {
    let cur = null;
    for (const s of sections) if (s.el.getBoundingClientRect().top < innerHeight * .45) cur = s;
    const id = cur?.el.id ?? null;
    if (id === activeId && nav.dataset.drawn) return;
    activeId = id; nav.dataset.drawn = 1;
    $$('.branched__group', nav).forEach(g => g.classList.remove('is-active'));
    sections.forEach(s => {
      const on = s === cur;
      s.a.classList.toggle('is-active', on);
      on ? s.a.setAttribute('aria-current', 'true') : s.a.removeAttribute('aria-current');
      const tree = s.a.closest('.branched__tree');
      const idx = $$('.branched__item', tree).indexOf(s.a);
      const reach = $$('.reach', tree)[idx];
      if (reach) reach.style.strokeDashoffset = on ? 0 : reach.getTotalLength();
      if (on) s.a.closest('.branched__group').classList.add('is-active');
    });
  }
  navToggle.addEventListener('click', () => {
    const open = !document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', open);
    navToggle.setAttribute('aria-expanded', open);
    if (open) requestAnimationFrame(drawBranches);
  });
  nav.addEventListener('click', e => {
    if (e.target.closest('a')) { document.body.classList.remove('nav-open'); navToggle.setAttribute('aria-expanded', 'false'); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { document.body.classList.remove('nav-open'); navToggle.setAttribute('aria-expanded', 'false'); } });

  /* ─────────── reel: scroll-driven gallery ─────────── */
  const W = 'assets/img/works/', MV = '?v=1129i'; // bump MV when screenshots/clips are replaced so browsers refetch
  const reelItems = [
    { img: 'bloom.jpg', t: 'Bloom' }, { img: 'pencils-down.jpg', t: 'Pencils Down' }, { img: 'maison-estate.jpg', t: 'Atrium' },
    { img: 'tender.jpg', t: 'Tender' }, { img: 'figurka.jpg', t: 'figurka' },
    { img: 'yacht-site.jpg', t: 'Mareluce' }, { img: 'bellefleur.jpg', t: 'Bellefleur' }, { img: 'umbra.jpg', t: 'The Project' },
    { img: 'twisteoptimizer.jpg', t: 'TwisteOptimizer' }, { img: 'nocturne.jpg', t: 'Nocturne' },
    { art: 'linear-gradient(160deg,#73b1fe,#8e0c45)', glyph: 'review', t: 'QA agent' }, { img: 'korean-study.jpg', t: '딸기 샌드' }, { img: 'dawn-armor-shell.jpg', t: 'Dawn Armor' },
    { img: 'seraphine.jpg', t: 'Seraphine' }, { img: 'petals.jpg', t: 'Petals' },
  ];
  const COLS = 5, ROWS = 3, CENTER = 7;
  const plane = $('#reelPlane'), reel = $('#reel'), caption = $('#reelCaption'), hint = $('#reelHint'), hello = $('#reelHello');
  const bandA = $('.reel__band--a'), bandB = $('.reel__band--b');
  let frames = [], geo = {};
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  plane.innerHTML = reelItems.map((it, i) => it.img
    ? `<figure class="frame" data-i="${i}" ><img src="${W + it.img + MV}" alt="" decoding="async"><figcaption class="frame__bar px"><i></i><i></i><i></i><span>${it.t}</span></figcaption></figure>`
    : `<figure class="frame frame--art art" data-i="${i}" style="--g:${it.art}"><b>${it.glyph}</b><figcaption class="frame__bar px"><i></i><i></i><i></i><span>${it.t}</span></figcaption></figure>`).join('');
  frames = $$('.frame', plane).map((el, i) => ({
    el, c: i % COLS, r: Math.floor(i / COLS),
    bar: $('.frame__bar', el), sx: (rnd() - .5) * 2.4, sy: (rnd() - .5) * 2.6, sz: -700 - rnd() * 1400, sr: (rnd() - .5) * 70,
  }));
  // the zoomed centre screenshot melts away like poured paint, then "Hello" rises out of it and melts too
  const centre = frames[CENTER], centreImg = $('img', centre.el);
  const MELT = ['meltImg', 'meltText'].map(id => {
    const f = document.getElementById(id);
    return { warp: $('feDisplacementMap', f), mask: $('feColorMatrix[result=mask]', f), blur: $('feGaussianBlur', f), last: -1 };
  });
  // d: 0 = untouched, 1 = gone. The mask eats the picture in blobs while the warp smears what's left.
  // Attributes are only touched when the value visibly changes: each write re-runs the whole filter.
  function setMelt(m, d, warp, blur) {
    const q = Math.round(d * 250) / 250;
    if (q === m.last) return; m.last = q;
    const k = 8, lo = .25, hi = .75, b = 1 - k * lo - q * (1 + k * (hi - lo));
    m.mask.setAttribute('values', `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 ${k} 0 ${b.toFixed(3)}`);
    m.warp.setAttribute('scale', (Math.pow(q, .8) * warp).toFixed(1));
    m.blur.setAttribute('stdDeviation', (q * blur).toFixed(2));
  }
  const meltCopy = document.createElement('img');
  meltCopy.className = 'reel__melt'; meltCopy.alt = ''; meltCopy.src = centreImg.getAttribute('src');
  meltCopy.setAttribute('aria-hidden', 'true');
  plane.parentNode.insertBefore(meltCopy, plane.nextSibling);
  let melting = -1;
  function meltImage(d) {
    const state = d <= 0 ? 0 : d >= 1 ? 2 : 1;
    if (state !== melting) {
      centre.el.style.visibility = state > 0 ? 'hidden' : '';
      meltCopy.style.display = state === 1 ? 'block' : 'none';
      if (state === 1) { // half-res copy, scaled 2x from its top-left corner around the centre
        const w = geo.fw * geo.zoom / 2, hh = geo.fh * geo.zoom / 2;
        meltCopy.style.width = w + 'px'; meltCopy.style.height = hh + 'px';
        meltCopy.style.translate = `${-w}px ${-hh}px`; meltCopy.style.scale = '2';
      }
      melting = state;
    }
    if (state === 1) {
      setMelt(MELT[0], d, 130, 1.25);
    }
  }
  const helloWords = $$('span', hello);
  let helloMelting = false;
  const wordT = helloWords.map(() => -1);
  function helloUpdate(hin, hout) {
    helloWords.forEach((w, i) => {
      const t = Math.round(ease(clamp((hin - i * .16) / .68)) * 100) / 100;
      if (t === wordT[i]) return; wordT[i] = t;
      w.style.opacity = t;
      w.style.transform = `translateY(${((1 - t) * 28).toFixed(1)}%) scale(${(1.12 - t * .12).toFixed(3)})`;
      const soft = t < 1 ? `blur(${((1 - t) * 12).toFixed(1)}px)` : '';
      w.style.filter = (w.classList.contains('script') ? 'url(#bleedSoft) ' : '') + soft;
    });
    const m = hout > 0 && hout < 1;
    if (m !== helloMelting) { hello.style.filter = m ? 'url(#meltText)' : ''; helloMelting = m; }
    hello.style.opacity = hout >= 1 ? 0 : 1;
    hello.style.transform = `translateY(${(-hout * 4).toFixed(2)}vh)`;
    if (m) setMelt(MELT[1], hout, 60, 2.5);
  }
  function reelLayout() {
    const fw = Math.min(Math.max(innerWidth * (innerWidth < 640 ? .46 : .27), 200), 440), fh = fw * .625;
    plane.style.setProperty('--fw', fw + 'px'); plane.style.setProperty('--fh', fh + 'px');
    geo = { fw, fh, gx: fw * 1.1, gy: fh * 1.16, zoom: Math.max(innerWidth / fw, innerHeight / fh) * 1.04 };
  }
  const captions = ['SCROLL TO LOAD SAVED WORK', 'SAVE FILES FOUND: 15', 'BUILD ✦ TEST ✦ DRAW', 'PLAYER 1 SELECTED'];
  let lastCap = -1;
  function reelUpdate() {
    const span = reel.offsetHeight - innerHeight;
    const p = reduce ? .5 : clamp((scrollY - reel.offsetTop) / span);
    // timeline: fly in → tilted grid → flatten → zoom → screenshot melts → hello rises → hello melts
    const fly = ease(clamp(p / .22));
    const drift = Math.sin(clamp((p - .15) / .36) * Math.PI);
    const flat = ease(clamp((p - .38) / .2));
    const zoom = ease(clamp((p - .58) / .14));
    const melt = reduce ? 0 : clamp((p - .69) / .13);
    const hin = reduce ? 0 : clamp((p - .76) / .07);
    const hout = reduce ? 0 : clamp((p - .88) / .09);
    const scale = lerp(.74, 1, flat) * lerp(1, geo.zoom, zoom);
    plane.style.transform = `translateZ(0) rotateX(${(1 - flat) * 50}deg) rotateZ(${(1 - flat) * -26}deg) scale(${scale})`;
    for (const f of frames) {
      const gx = (f.c - 2) * geo.gx, gy = (f.r - 1) * geo.gy + (f.c % 2 ? -1 : 1) * geo.gy * .5 * drift;
      const x = lerp(f.sx * innerWidth, gx, fly), y = lerp(f.sy * innerHeight, gy, fly), z = lerp(f.sz, 0, fly);
      const isC = f === centre;
      const op = clamp(fly * 1.4) * (isC ? 1 : (1 - zoom * .7) * (1 - melt));
      f.el.style.transform = `translate3d(${x}px,${y}px,${z}px) translate(-50%,-50%) rotate(${f.sr * (1 - fly)}deg)`;
      f.el.style.opacity = op.toFixed(3);
      if (isC) { f.el.style.filter = `brightness(${(1 - clamp((p - .62) / .06) * .35).toFixed(3)})`; f.bar.style.opacity = (1 - zoom).toFixed(3); }
    }
    const bandO = Math.sin(clamp((p - .14) / .44) * Math.PI);
    bandA.style.opacity = bandO.toFixed(3); bandB.style.opacity = (bandO * .9).toFixed(3);
    bandA.style.transform = `translateX(${lerp(10, -70, p)}vw) rotate(-4deg)`;
    bandB.style.transform = `translateX(${lerp(-90, -10, p)}vw) rotate(-4deg)`;
    meltImage(melt);
    helloUpdate(hin, hout);
    const ci = p < .18 ? 0 : p < .38 ? 1 : p < .66 ? 2 : 3;
    if (ci !== lastCap) { caption.textContent = captions[ci]; lastCap = ci; }
    caption.style.opacity = p > .74 ? 0 : 1;
    // "keep scrolling" hint, so nobody waits for the reel to load by itself
    if (hint) hint.style.opacity = p > .9 ? 0 : 1;
  }

  /* ─────────── veil, nav reveal, reveal-on-scroll ─────────── */
  const veil = $('#veil'), aboutEl = $('#about');
  function onScroll() {
    const vh = innerHeight;
    const reelEnd = reel.offsetTop + reel.offsetHeight - vh;
    const v = clamp(scrollY / vh) * .35 + clamp((scrollY - reelEnd) / (vh * .8)) * .42;
    veil.style.opacity = v.toFixed(3);
    document.body.classList.toggle('nav-shown', aboutEl.getBoundingClientRect().top < vh * .6);
    reelUpdate(); spy(); gateUpdate();
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', () => { reelLayout(); drawBranches(); onScroll(); });

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  // each title word gets its own span so the words can rise one after another
  $$('.section__title').forEach(t => {
    let i = 0;
    [...t.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++); w.textContent = part; frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) { n.classList.add('w'); n.style.setProperty('--i', i++); }
    });
  });
  const FX = [
    ['.section__head', 'head'], ['.about__copy', 'left'], ['.about__side > *', 'right'], ['.facts', 'zoom'],
    ['.skills__grid', 'tilt'], ['.skills__lower > :nth-child(odd)', 'left'], ['.skills__lower > :nth-child(even)', 'right'],
    ['.folders', 'tilt'], ['.roles', 'zoom'], ['.edu', ''], ['.orbit', 'zoom'], ['.showcase', 'tilt'], ['.gh-wrap', ''],
    ['.offer', 'tilt'], ['.steps-row', 'zoom'], ['.contact > *', ''],
  ];
  FX.forEach(([sel, fx]) => $$(sel).forEach(el => { el.classList.add('reveal'); if (fx) el.dataset.fx = fx; io.observe(el); }));
  // siblings arrive one after another
  ['.about__side > *', '.offer', '.contact > *'].forEach(sel => $$(sel).forEach((el, k, all) => el.style.setProperty('--d', (k % 6) * .12 + 's')));

  /* ─────────── the commission gate: "Let's talk" zooms in until one letter fills the screen, it whites out, the commissions fade in ─────────── */
  const gate = $('#gate'), gateOver = $('#gateOver'), gateContact = $('#contact'), gateFlash = $('#gateFlash');
  const gateTitle = $('.contact__title'), gateRest = $$('.contact > :not(.contact__title)');
  // split "Let's" into letters so we can aim at the L
  const lets = gateTitle.firstChild;
  if (lets && lets.nodeType === 3) {
    const frag = document.createDocumentFragment();
    [...lets.textContent].forEach(ch => {
      if (ch === ' ') { frag.append(' '); return; }
      const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; frag.append(s);
    });
    lets.replaceWith(frag);
  }
  const gateLetter = $('.ch', gateTitle);
  let aim = null; // the L's stem, measured with the title at rest
  function measureAim() {
    const prev = gateTitle.style.transform; gateTitle.style.transform = 'none';
    const t = gateTitle.getBoundingClientRect(), l = gateLetter.getBoundingClientRect(), c = gateContact.getBoundingClientRect();
    // screen position measured from the contact screen's top, which is pinned at 0 during the zoom
    aim = { ox: l.left - t.left + l.width * .2, oy: l.top - t.top + l.height * .55, sx: l.left + l.width * .2, sy: l.top - c.top + l.height * .55 };
    gateTitle.style.transform = prev;
  }
  addEventListener('resize', () => { aim = null; });
  let gateState = '';
  // "Keep going" glides through the zoom instead of jumping past it
  $('.contact__next')?.addEventListener('click', e => {
    if (reduce) return;
    e.preventDefault();
    const top = gate.getBoundingClientRect().top + scrollY;
    // land a little past the end of the runway: stopping a fraction of a pixel short would leave the screen white
    const from = scrollY, to = Math.ceil(top + innerHeight * GATE_R) + 24, t0 = performance.now(), ms = 3200;
    (function step(now) {
      const k = Math.min((now - t0) / ms, 1), ek = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      scrollTo({ top: from + (to - from) * ek, behavior: 'instant' });
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  });
  // the scroll sets a target; the zoom itself glides toward it every frame, so wheel steps don't show as jumps
  const GATE_R = 2.2;                                           // runway length in screen heights (matches .gate__runway)
  let gT = 0, gS = 0, gLoop = false, gThrough = false;
  function gateUpdate() {
    if (!gateOver || reduce) return;
    gT = -gate.getBoundingClientRect().top;                     // px scrolled since the contact screen pinned
    if (!gLoop && (Math.abs(gT - gS) > .5 || gateState === '')) { gLoop = true; requestAnimationFrame(gateFrame); }
  }
  function gateFrame() {
    const vh = innerHeight, R = vh * GATE_R;
    // far outside the runway, snap; inside, ease
    gS = (gT < -vh || gT > R + vh) ? gT : gS + (gT - gS) * .14;
    if (Math.abs(gT - gS) < .5) gS = gT;
    const t = gS;
    const state = t <= 0 ? 'before' : t >= R ? 'after' : 'zoom';
    if (!aim || t <= 0) measureAim();
    gate.classList.toggle('is-zooming', state === 'zoom');
    // a pause first (the screen just sits pinned), then the rush
    const z = clamp((t - R * .2) / (R * .62));
    const ez = z * z * (3 - 2 * z);
    const s = Math.pow(110, ez);
    const dx = (innerWidth / 2 - aim.sx) * ez, dy = (vh / 2 - aim.sy) * ez;
    gateTitle.style.transformOrigin = `${aim.ox}px ${aim.oy}px`;
    gateTitle.style.transform = z > 0 ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(3)})` : '';
    const restO = 1 - clamp((t - R * .12) / (R * .16));
    gateRest.forEach(el => { el.style.opacity = t > R * .12 ? restO.toFixed(3) : ''; el.style.transform = t > R * .12 ? `translateY(${((1 - restO) * 30).toFixed(1)}px)` : ''; });
    // white rises as the letter fills the screen and holds until the commissions are in place
    const through = t >= R - 1;                                 // a pixel of slack for fractional scroll positions
    if (through !== gThrough) {
      gThrough = through;
      gateFlash.classList.toggle('is-fading', through);        // then it clears on its own...
      gateOver.classList.toggle('is-shown', through);          // ...while "Need something built?" fades in
    }
    if (!through) gateFlash.style.opacity = clamp((t - R * .62) / (R * .22)).toFixed(3);
    else gateFlash.style.opacity = 0;
    gateContact.style.visibility = state === 'after' ? 'hidden' : '';
    gateState = state;
    if (gS !== gT) requestAnimationFrame(gateFrame); else gLoop = false;
  }

  /* ─────────── long in-page jumps: fade out, jump, fade in ───────────
     Smooth-scrolling back across the whole page would replay the gate (the giant L and the white flash) and the reel
     on the way, and the title's ink filter re-renders in pieces while it slides in. Short hops still scroll. */
  const jumpVeil = document.createElement('div');
  jumpVeil.className = 'jump-veil'; jumpVeil.setAttribute('aria-hidden', 'true'); document.body.append(jumpVeil);
  let jumping = false;
  function jumpTarget(id) {
    const el = document.getElementById(id); if (!el) return null;
    // the commissions sit at the end of the gate runway, past the zoom
    if (id === 'studio' && gate) return Math.ceil(gate.getBoundingClientRect().top + scrollY + innerHeight * GATE_R) + 24;
    return el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const id = a.getAttribute('href').slice(1), top = jumpTarget(id);
    if (top == null) return;
    const far = Math.abs(top - scrollY) > innerHeight * 2.5;
    const crossesGate = gate && (() => { const g0 = gate.offsetTop, g1 = g0 + gate.offsetHeight; return Math.min(top, scrollY) < g1 && Math.max(top, scrollY) > g0 && id !== 'studio' && id !== 'contact'; })();
    if (!far && !crossesGate) return;
    e.preventDefault();
    history.pushState(null, '', '#' + id);
    const land = () => { scrollTo({ top: Math.max(0, top), behavior: 'instant' }); };
    if (reduce) { land(); return; }
    if (jumping) return; jumping = true;
    jumpVeil.classList.add('is-on');
    setTimeout(() => {
      land();
      // two frames so the page underneath has painted before it shows again
      requestAnimationFrame(() => requestAnimationFrame(() => { jumpVeil.classList.remove('is-on'); jumping = false; }));
    }, 320);
  });

  /* ─────────── terminal ─────────── */
  // business card: ripple on open; tap toggles it on touch screens
  const sig = $('.sig-card'), rippleAnim = document.getElementById('rippleAnim');
  if (sig) {
    let rt;
    const ripple = () => {
      if (reduce || sig.classList.contains('is-rippling')) return;
      sig.classList.add('is-rippling'); rippleAnim?.beginElement();
      clearTimeout(rt); rt = setTimeout(() => sig.classList.remove('is-rippling'), 1150);
    };
    sig.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ripple(); });
    sig.addEventListener('focus', ripple);
    sig.addEventListener('click', () => { if (sig.classList.toggle('is-open')) ripple(); });
    sig.addEventListener('mouseleave', () => sig.classList.remove('is-open'));
  }

  const term = $('#term');
  const script = [
    ['whoami', 'julia ziemba · frontend · sdet · ai automation'],
    ['cat stack.txt', 'js/ts  html/css  python  playwright  pytest  claude/mcp'],
    ['pytest -q tests/', '<span class="ok">........................ 24 passed</span> <span class="dim">in 1.8s</span>'],
    ['./agent --rerun BUG-2048', '<span class="ok">✓ cached script found</span> · 0 tokens · 1m 58s'],
    ['open sketchbook/', 'no AI permitted here. just hand and a pen tablet ✎'],
  ];
  let termStarted = false;
  async function runTerm() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const caret = '<span class="term__caret"></span>';
    for (;;) {
      let done = '';
      for (const [cmd, out] of script) {
        for (let i = 0; i <= cmd.length; i++) {
          term.innerHTML = `${done}<span class="p">$</span> ${cmd.slice(0, i)}${caret}`;
          await wait(45 + Math.random() * 70);
        }
        await wait(260);
        done += `<span class="p">$</span> ${cmd}\n${out}\n`;
        term.innerHTML = done + `<span class="p">$</span> ${caret}`;
        await wait(900);
      }
      await wait(4200);
    }
  }
  if (reduce) term.innerHTML = script.map(([c, o]) => `<span class="p">$</span> ${c}\n${o}`).join('\n');
  else new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !termStarted) { termStarted = true; o.disconnect(); runTerm(); } }).observe(term);

  /* ─────────── skills cube ─────────── */
  // turned by JS: a slow spin with a gentle sway, easing to a face when you pick a skill, then easing back into the spin
  const cube = $('#cube'), cubeStage = $('.cube-stage');
  const FACE = [[-16, -22], [-16, -112], [-16, -202], [-16, 68], [-72, -22], [72, -22]];
  let cx = -16, cy = -22, tx = null, ty = 0, holdUntil = 0, cubeVis = false, cubeHover = false;
  new IntersectionObserver(es => { cubeVis = es[0].isIntersecting; }).observe(cubeStage);
  cubeStage.addEventListener('pointerenter', () => cubeHover = true);
  cubeStage.addEventListener('pointerleave', () => cubeHover = false);
  (function cubeLoop(now) {
    requestAnimationFrame(cubeLoop);
    if (!cubeVis) return;
    if (tx !== null) {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      if (now > holdUntil) { tx = null; $$('.skill').forEach(x => x.classList.remove('is-on')); }
    } else if (!reduce && !cubeHover) {
      cy += .22;
      cx += (-16 + Math.sin(now / 2600) * 12 - cx) * .03;
    }
    cube.style.transform = `rotateX(${cx.toFixed(2)}deg) rotateY(${cy.toFixed(2)}deg)`;
  })(0);
  $$('.skill').forEach(b => b.addEventListener('click', () => {
    $$('.skill').forEach(x => x.classList.toggle('is-on', x === b));
    const [fx, fy] = FACE[+b.dataset.face];
    tx = fx; ty = fy + Math.round((cy - fy) / 360) * 360; // shortest way round
    holdUntil = performance.now() + 9000;
  }));

  /* ─────────── journey folders (tabs) ─────────── */
  const folders = $$('.folder');
  function openRole(i, focus) {
    folders.forEach((f, j) => { f.setAttribute('aria-selected', j === i); f.tabIndex = j === i ? 0 : -1; });
    $$('.role').forEach((r, j) => { r.hidden = j !== i; });
    if (focus) folders[i].focus();
  }
  folders.forEach((f, i) => {
    f.addEventListener('click', () => openRole(i));
    f.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); openRole((i + d + folders.length) % folders.length, true); }
    });
  });
  openRole(0);

  /* ─────────── projects ─────────── */
  const C = { teal: '64,224,216', cherry: '227,38,63', ice: '194,220,241', sky: '115,177,254', pink: '242,174,188', rose: '236,90,140', violet: '170,130,255', gold: '240,200,110' };
  // Optional motion preview: add  vid: 'name.mp4'  (or .webm / .gif) to a project that has an img.
  // Files live in assets/video/works/. The screenshot shows first; the clip plays while the card has focus.
  const V = 'assets/video/works/';
  // the projects live in index.html (#projectData), one <li> each, in display order
  const projects = $$('#projectData > li').map(li => {
    const html = sel => ($(sel, li)?.innerHTML || '').trim();
    const items = sel => $$(sel + ' > li', li).map(x => x.innerHTML.trim());
    const metrics = $$('.metrics > li', li).map(x => {
      const b = $('b', x);
      return [b.innerHTML.trim(), x.innerHTML.replace(b.outerHTML, '').trim()];
    });
    return {
      t: html('h3'), sub: html('.sub'), kind: html('.kind'), d: html('.desc'),
      c: C[li.dataset.color] || C.teal, img: li.dataset.img, vid: li.dataset.vid, repo: li.dataset.repo,
      pts: items('.points'), tags: items('.tags'), metrics: metrics.length ? metrics : null,
    };
  });


  // orbit: projects with a screenshot ride the ring; for the rest, the ring steps back and a star takes the stage
  const ringIdx = projects.map((p, i) => p.img ? i : -1).filter(i => i >= 0);
  const ringN = ringIdx.length, orbitInner = $('#orbitInner'), orbitEl = $('#orbit');
  const slotOf = new Map(ringIdx.map((pi, s) => [pi, s]));
  orbitInner.style.setProperty('--n', ringN);

  orbitInner.innerHTML = ringIdx.map((pi, s) => { const p = projects[pi]; return `
    <button class="ocard" style="--i:${s};--c:${p.c}" data-p="${pi}" aria-label="Open ${p.t}">
      <img src="${W + p.img + MV}" alt="" loading="lazy" decoding="async">
      <span class="ocard__label"><span class="px">${p.kind}</span>${p.t}</span>
    </button>`; }).join('') + `
    <div class="star" aria-hidden="true">
      <svg class="star__mesh" viewBox="-100 -100 200 200"><g id="starFaces"></g></svg>
      <p class="star__name px" id="starName"></p>
    </div>`;
  const facesG = $('#starFaces'), starName = $('#starName');

  // mesh: a rhombus-shaped four-arm star. Tall tips up/down, shorter ones left/right,
  // waist vertices pulled slightly in from the straight rhombus edge, and a front and back apex.
  const RY = 96, RX = 58, PULL = .42, DEPTH = 26;
  const tips = [[0, -RY, 0], [RX, 0, 0], [0, RY, 0], [-RX, 0, 0]];
  const waist = [[RX * PULL, -RY * PULL, 0], [RX * PULL, RY * PULL, 0], [-RX * PULL, RY * PULL, 0], [-RX * PULL, -RY * PULL, 0]];
  const FRONT = [0, 0, DEPTH], BACK = [0, 0, -DEPTH];
  const tris = [];
  for (let a = 0; a < 4; a++) {
    const t = tips[a], w1 = waist[(a + 3) % 4], w2 = waist[a];
    tris.push([t, w1, FRONT], [t, FRONT, w2], [t, BACK, w1], [t, w2, BACK]);
  }
  const polys = tris.map(() => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); facesG.appendChild(el); return el; });

  let tintA = [64, 224, 216], tintB = [227, 38, 63], starDirty = true;
  function readStarColours() {
    const cs = getComputedStyle(root);
    const rgb = v => cs.getPropertyValue(v).split(',').map(Number);
    tintA = rgb('--accent-rgb'); tintB = rgb('--accent-2-rgb');
  }
  readStarColours();
  document.addEventListener('themechange', () => { readStarColours(); starDirty = true; });

  // the star turns slowly on its vertical axis with a slight lean
  let ay = .5, ax = -.18;
  const LIGHT = [-.45, -.5, .74];
  function rot([x, y, z]) {
    let c = Math.cos(ay), s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(ax); s = Math.sin(ax); [y, z] = [y * c - z * s, y * s + z * c];
    return [x, y, z];
  }
  const persp = ([x, y, z]) => { const k = 320 / (320 - z); return [x * k, y * k, z]; };
  function drawStar() {
    const faces = tris.map((t, i) => {
      const [a, b, c] = t.map(rot);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const len = Math.hypot(...n) || 1; n = n.map(q => q / len);
      if (n[2] < 0) n = n.map(q => -q);
      return { i, pts: [a, b, c].map(persp), z: (a[2] + b[2] + c[2]) / 3, lit: clamp(n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) };
    }).sort((p, q) => p.z - q.z);
    faces.forEach((f, k) => {
      // pale facets: a whisper of the two accents in the shade, near white where the light hits
      const tint = f.i % 2 ? tintB : tintA;
      const shade = tint.map(q => lerp(q, 255, .62));
      const c = shade.map(q => Math.round(lerp(q, 255, f.lit)));
      polys[k].setAttribute('points', f.pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
      polys[k].setAttribute('fill', `rgb(${c})`);
    });
  }

  let ry = 0, ryTarget = null, hovering = false, idleUntil = 0, mode = 0, modeT = 0;
  orbitInner.addEventListener('pointerenter', () => hovering = true);
  orbitInner.addEventListener('pointerleave', () => hovering = false);
  orbitInner.addEventListener('focusin', () => hovering = true);
  orbitInner.addEventListener('focusout', () => hovering = false);
  // ring radius from the card count, so neighbours sit side by side with a small gap however many there are
  let orbitVisible = false, ringW = 0, ringTz = 0;
  function sizeRing() {
    ringW = orbitInner.offsetWidth;
    ringTz = ringW / (2 * Math.tan(Math.PI / Math.max(ringN, 3))) * 1.1;
    orbitInner.style.setProperty('--tz', ringTz.toFixed(1) + 'px');
  }
  sizeRing(); addEventListener('resize', sizeRing);
  new IntersectionObserver(es => { orbitVisible = es[0].isIntersecting; }).observe(orbitEl);
  (function spinLoop(now) {
    requestAnimationFrame(spinLoop);
    if (!orbitVisible) return;
    if (ryTarget !== null) {
      ry += (ryTarget - ry) * .08;
      if (Math.abs(ryTarget - ry) < .05) { ry = ryTarget; ryTarget = null; }
    } else if (!reduce && !hovering && now > idleUntil) ry -= modeT ? .05 : .12;
    const k = reduce ? 1 : .07;
    mode += (modeT - mode) * k; if (Math.abs(modeT - mode) < .002) mode = modeT;
    orbitInner.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    orbitInner.style.setProperty('--m', mode.toFixed(3));
    // in star mode the star moves in front of the ring; shrink it back so perspective doesn't balloon it
    // in star mode the star moves in front of the ring; shrink it back so perspective doesn't balloon it
    const z = mode * ringTz * 1.45;
    orbitInner.style.setProperty('--sz', z.toFixed(1) + 'px');
    orbitInner.style.setProperty('--ss', ((1 + mode * (ringW > 180 ? .3 : .05)) * (1200 - z) / 1200).toFixed(3));
    if (!reduce && mode > .001) { ay += .012; starDirty = true; }
    if (starDirty) { drawStar(); starDirty = false; }
  })(0);
  function faceCard(pi, quiet = false) {
    const s = slotOf.get(pi);
    modeT = s === undefined && !quiet ? 1 : 0;
    orbitEl.classList.toggle('is-star', !!modeT);
    if (modeT) starName.textContent = projects[pi].t;
    if (s === undefined) return;
    const step = 360 / ringN;
    let target = -s * step;
    target += Math.round((ry - target) / 360) * 360; // shortest way round
    ryTarget = target; idleUntil = performance.now() + 5000;
  }

  const pcard = $('#pcard'), count = $('#projectCount');
  let cur = 0;
  function renderProject(i, dir = 1, quiet = false) {
    cur = (i + projects.length) % projects.length;
    const p = projects[cur];
    pcard.style.setProperty('--c', p.c); pcard.style.setProperty('--dir', dir);
    pcard.innerHTML = `
      ${p.img ? `<div class="pcard__media${p.vid ? ' has-motion' : ''}"><img class="pcard__still" src="${W + p.img + MV}" alt="Screenshot of ${p.t}" loading="lazy" decoding="async">${p.vid ? motionHTML(p) : ''}</div>` : ''}
      <div class="pcard__body">
        <p class="pcard__kind px">${p.kind}</p>
        <h3>${p.t}<small>${p.sub}</small></h3>
        <p>${p.d}</p>
        ${p.pts.length ? `<ul>${p.pts.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        <div class="tags">${p.tags.map(x => `<span class="tag">${x}</span>`).join('')}</div>
        <div class="pcard__foot">
          ${p.metrics ? `<div class="pcard__metric">${p.metrics.map(([a, b]) => `<div><b>${a.replace(/~/g, '<span class="approx">≈</span>')}</b>${b}</div>`).join('')}</div>` : ''}
          ${p.repo ? `<a class="pcard__link" href="${p.repo}" target="_blank" rel="noopener">View repo ↗</a>` : `<span class="pcard__link pcard__link--muted">${p.kind.startsWith('Professional') ? 'INTERNAL · NDA' : 'REPO COMING SOON'}</span>`}
        </div>
      </div>`;
    pcard.classList.remove('swap'); void pcard.offsetWidth; pcard.classList.add('swap');
    count.textContent = `${String(cur + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}`;
    $$('.ocard').forEach(o => o.classList.toggle('is-current', +o.dataset.p === cur));
    faceCard(cur, quiet);
    if (cardActive) motion(true);
  }

  /* motion previews: still first, clip while the card is hovered / focused (or in view on touch screens) */
  const isGif = f => /\.gif$/i.test(f);
  function motionHTML(p) {
    const src = V + p.vid + MV;
    return (isGif(p.vid)
      ? `<img class="pcard__motion" data-src="${src}" alt="" decoding="async">`
      : `<video class="pcard__motion" data-src="${src}" muted loop playsinline preload="none" aria-hidden="true"></video>`)
      + `<button class="pcard__badge px" type="button" aria-label="Play preview of ${p.t}">▶ PREVIEW</button>`;
  }
  let cardActive = false;
  function motion(on) {
    const media = $('.pcard__media.has-motion', pcard); if (!media) return;
    const m = $('.pcard__motion', media);
    if (on) {
      if (!m.src) m.src = m.dataset.src; // load only on first use
      const show = () => media.classList.add('is-playing');
      if (m.tagName === 'VIDEO') {
        m.onplaying = show;
        m.play()?.catch(() => {}); // autoplay refused: the still stays up
      } else if (m.complete && m.naturalWidth) show(); else m.onload = show;
    } else {
      media.classList.remove('is-playing');
      if (m.tagName === 'VIDEO') { m.pause(); setTimeout(() => { if (!media.classList.contains('is-playing')) m.currentTime = 0; }, 400); }
    }
  }
  function setActive(on) { if (cardActive === on) return; cardActive = on; motion(on); }
  const touchOnly = matchMedia('(hover: none)').matches;
  if (!reduce) {
    if (touchOnly) {
      new IntersectionObserver(es => setActive(es[0].intersectionRatio >= .6), { threshold: [0, .6, 1] }).observe(pcard);
    } else {
      pcard.addEventListener('pointerenter', () => setActive(true));
      pcard.addEventListener('pointerleave', () => { if (!pcard.contains(document.activeElement)) setActive(false); });
      pcard.addEventListener('focusin', () => setActive(true));
      pcard.addEventListener('focusout', e => { if (!pcard.contains(e.relatedTarget) && !pcard.matches(':hover')) setActive(false); });
    }
  }
  // the badge also works as a manual play/pause (the only way with reduced motion on)
  pcard.addEventListener('click', e => {
    if (!e.target.closest('.pcard__badge')) return;
    const media = $('.pcard__media', pcard);
    motion(!media.classList.contains('is-playing'));
  });
  $('#prevProject').addEventListener('click', () => renderProject(cur - 1, -1));
  $('#nextProject').addEventListener('click', () => renderProject(cur + 1, 1));
  $('#showcase').addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') renderProject(cur - 1, -1);
    if (e.key === 'ArrowRight') renderProject(cur + 1, 1);
  });
  orbitInner.addEventListener('click', e => {
    const b = e.target.closest('.ocard'); if (!b) return;
    const i = +b.dataset.p; renderProject(i, i >= cur ? 1 : -1);
    const r = pcard.getBoundingClientRect();
    if (r.top > innerHeight * .7 || r.bottom < 0) pcard.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  });
  // swipe on the card
  let sx = null;
  pcard.addEventListener('pointerdown', e => { sx = e.clientX; });
  pcard.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) renderProject(cur + (e.clientX < sx ? 1 : -1), e.clientX < sx ? 1 : -1); sx = null; });
  renderProject(0, 1, true); // open on the ring; the star only appears once you move to a project without a screenshot

  /* ─────────── GitHub repo count (best effort) ─────────── */
  fetch('https://api.github.com/users/xrvth').then(r => r.ok ? r.json() : null).then(d => {
    if (d && typeof d.public_repos === 'number') { const b = $('#ghRepos'); b.textContent = d.public_repos; b.dataset.text = d.public_repos; }
  }).catch(() => {});

  /* ─────────── go ─────────── */
  reelLayout();
  requestAnimationFrame(() => { drawBranches(); onScroll(); });
  document.fonts?.ready.then(drawBranches);
})();
