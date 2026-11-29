/* Liquid marble background.
   A WebGL fragment shader: domain-warped noise for the poured-paint flow,
   plus warped Voronoi cells with dark lacing, like an acrylic pour.
   Colours come from the CSS custom properties --liq-0 … --liq-4, so the
   palette switch recolours it. Renders at reduced resolution and pauses
   when the tab is hidden; with reduced motion it draws a single still frame. */
(function () {
  const canvas = document.getElementById('liquid');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });
  if (!gl) { canvas.classList.add('liquid--fallback'); return; }

  const vert = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
  const frag = `
precision mediump float;
uniform vec2 uRes; uniform float uT; uniform vec2 uMouse; uniform float uLight;
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 c4;

vec2 hash2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0., a = .5; mat2 m = mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){ v += a*noise(p); p = m*p; a *= .5; }
  return v;
}
// returns (F1, F2) distances
vec2 voronoi(vec2 x){
  vec2 n = floor(x), f = fract(x); float d1 = 8., d2 = 8.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g = vec2(float(i),float(j));
    vec2 o = hash2(n+g); o = .5 + .45*sin(uT*.15 + 6.2831*o);
    float d = length(g + o - f);
    if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
  }
  return vec2(d1, d2);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes.xy;
  vec2 p = (gl_FragCoord.xy - .5*uRes.xy) / min(uRes.x, uRes.y) * 1.6;
  p += (uMouse - .5) * .12;
  float t = uT * .035;

  vec2 q = vec2(fbm(p + vec2(0., t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.6*q + vec2(1.7, 9.2) + .6*t), fbm(p + 3.6*q + vec2(8.3, 2.8) - .5*t));
  float f = fbm(p + 3.2*r);

  // poured layers
  vec3 col = c0;
  col = mix(col, c1, smoothstep(.38, .62, f));                                       // wine pools
  col = mix(col, c3, clamp(smoothstep(.54 - uLight*.08, .76, f) * smoothstep(.42 - uLight*.08, .7, r.x) * (.9 + uLight*.4), 0., 1.));       // cherry streaks
  col = mix(col, c2, smoothstep(.5, .78, q.y) * (1. - smoothstep(.45, .7, f)) * .95); // teal currents
  col = mix(col, c4, smoothstep(.78, .95, f) * .55 * (1. - uLight*.6));                                 // bright crests

  // cells: only where the paint "opened up"
  vec2 vp = p*2.6 + r*1.9;
  vec2 v = voronoi(vp);
  float cellMask = smoothstep(.56, .72, fbm(p*.9 + q*1.4 + vec2(t*.4, 0.)));
  float rim = smoothstep(0., .07, v.y - v.x);                 // 0 on the lacing between cells
  float ring = .5 + .5*sin(v.x*22. - f*6.);                   // concentric rings inside cells
  vec3 cellCol = mix(c4, c3, smoothstep(.05, .55, v.x));
  cellCol = mix(cellCol, c1, smoothstep(.45, .8, v.x));
  cellCol = mix(cellCol, c2, ring*.3);
  col = mix(col, cellCol, cellMask * smoothstep(.8, .15, v.x) * .6);
  float lace = mix(1., mix(.35, 1., rim), cellMask);
  col = mix(col * lace, col + (1.-lace)*.25, uLight);          // light theme: lace lightens instead of darkening

  // depth: vignette toward the base colour
  float vig = smoothstep(1.25, .25, length(uv - .5) * 1.4);
  col = mix(c0, col, mix(.55, 1., vig));
  // faint grain
  col += (hash(gl_FragCoord.xy + uT) - .5) * .025;
  gl_FragColor = vec4(col, 1.);
}`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, vert), fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) { canvas.classList.add('liquid--fallback'); return; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uT = U('uT'), uMouse = U('uMouse'), uLight = U('uLight');
  const uC = [U('c0'), U('c1'), U('c2'), U('c3'), U('c4')];

  function hexToRgb(h) {
    h = h.trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    uC.forEach((u, i) => gl.uniform3fv(u, hexToRgb(cs.getPropertyValue('--liq-' + i) || '#000')));
    gl.uniform1f(uLight, cs.getPropertyValue('--liq-light').trim() === '1' ? 1 : 0);
  }

  const SCALE = 0.42; // render resolution; CSS scales it up, the softness suits paint
  function resize() {
    const w = Math.max(2, Math.round(innerWidth * SCALE)), h = Math.max(2, Math.round(innerHeight * SCALE));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h);
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let mouse = [0.5, 0.5], target = [0.5, 0.5], t0 = performance.now(), last = 0, raf = 0;
  addEventListener('pointermove', e => { target = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; }, { passive: true });

  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (now - last < 33) return; // ~30fps is plenty for paint
    last = now;
    mouse[0] += (target[0] - mouse[0]) * 0.04; mouse[1] += (target[1] - mouse[1]) * 0.04;
    gl.uniform1f(uT, (now - t0) / 1000 + 40);
    gl.uniform2f(uMouse, mouse[0], mouse[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function still() { gl.uniform1f(uT, 52); gl.uniform2f(uMouse, .5, .5); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function start() { cancelAnimationFrame(raf); if (reduce.matches) still(); else raf = requestAnimationFrame(draw); }

  resize(); readPalette(); start();
  addEventListener('resize', () => { resize(); if (reduce.matches) still(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  reduce.addEventListener?.('change', start);
  document.addEventListener('themechange', () => { readPalette(); if (reduce.matches) still(); });
  canvas.classList.add('liquid--on');
})();
