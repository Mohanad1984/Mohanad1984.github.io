/* app.js – UI, Rendering und Eingabe für „Voronoi und Delaunay". Benötigt i18n.js, lang.js und geometry.js. */
(function () {
  'use strict';

  const G = window.Geometry;
  const I18n = window.I18n;
  const $ = (id) => document.getElementById(id);

  const SETTINGS_KEY = 'voronoi-delaunay.settings';
  const HIT_RADIUS = 9;          // px – Trefferradius für Punkte
  const MAX_CIRCLES = 200;       // Umkreise nur bis zu dieser Punktanzahl
  const MIN_POINTS = 3, MAX_POINTS = 2000, SLIDER_MAX = 1000;
  const NEIGHBOUR_HUES = [270, 230, 190, 140, 60, 25, 350]; // 3, 4, 5, 6, 7, 8, 9+ Nachbarn

  const canvas = $('view');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  // Zahlen immer mit westlichen Ziffern; nur die Trennzeichen folgen der Sprache.
  const LOCALES = { de: 'de-DE', en: 'en-US', ar: 'en-US' };
  let intFormat = null, decFormat = null;
  function makeFormats() {
    const loc = LOCALES[I18n.lang()] || 'de-DE';
    intFormat = new Intl.NumberFormat(loc);
    decFormat = new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  let cssW = 0, cssH = 0, dpr = 1;
  const box = { x: 0, y: 0, w: 1, h: 1 };
  let colorCache = null;
  let toastTimer = 0;
  let toastText = null;          // liefert den Wortlaut des zuletzt gezeigten Toasts in der aktuellen Sprache

  const opts = {
    theme: 'dark', dist: 'uniform', count: 200, seed: 1234, speed: 10,
    voronoi: true, fill: true, colour: 'area', delaunay: false, circles: false, sites: true, centroids: false
  };
  const state = {
    points: [], triangles: [], cells: [], neighbours: [], areas: [],
    running: false, step: 0, movement: null,
    drag: -1, hover: -1,
    dirty: true, needsRecompute: false, acc: 0, lastT: 0
  };

  /* -------------------------------------------------------------- settings */

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(opts)); } catch (e) { /* privater Modus o. ä. */ }
  }
  function applySettings(saved) {
    for (const k of Object.keys(opts)) {
      if (saved[k] !== undefined && typeof saved[k] === typeof opts[k]) opts[k] = saved[k];
    }
    if (!G.distributions[opts.dist]) opts.dist = 'uniform';
    if (!['area', 'index', 'neighbours'].includes(opts.colour)) opts.colour = 'area';
    opts.count = Math.min(MAX_POINTS, Math.max(MIN_POINTS, Math.round(opts.count)));
    opts.speed = Math.min(60, Math.max(1, Math.round(opts.speed)));
    opts.seed = Math.round(opts.seed) >>> 0;
  }

  const sliderToCount = (v) => Math.round(MIN_POINTS * Math.pow(MAX_POINTS / MIN_POINTS, v / SLIDER_MAX));
  const countToSlider = (n) => Math.round(Math.log(n / MIN_POINTS) / Math.log(MAX_POINTS / MIN_POINTS) * SLIDER_MAX);

  function syncControls() {
    $('dist').value = opts.dist;
    $('count').value = countToSlider(opts.count);
    $('count-out').textContent = intFormat.format(opts.count);
    $('seed').value = String(opts.seed);
    $('speed').value = opts.speed;
    updateSpeedLabel();
    $('colour').value = opts.colour;
    for (const k of ['voronoi', 'fill', 'delaunay', 'circles', 'sites', 'centroids']) $('show-' + k).checked = opts[k];
    $('colour').disabled = !opts.fill;
  }

  /* ----------------------------------------------------------------- theme */

  function setTheme(theme) {
    opts.theme = theme;
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0b0f17' : '#f3f5f9';
    colorCache = null;
    state.dirty = true;
    saveSettings();
  }

  function colors() {
    if (colorCache) return colorCache;
    const cs = getComputedStyle(document.documentElement);
    const v = (name) => cs.getPropertyValue(name).trim();
    colorCache = {
      bg: v('--world'), site: v('--site'), voro: v('--voro-edge'), delaunay: v('--delaunay-edge'),
      circle: v('--circle'), centroid: v('--centroid'), accent: v('--accent'), dark: opts.theme === 'dark'
    };
    return colorCache;
  }

  function cellColor(i, meanArea) {
    const dark = colors().dark;
    let h, s, l;
    if (opts.colour === 'index') {
      h = (i * 137.508) % 360; s = 55; l = dark ? 36 : 66;
    } else if (opts.colour === 'neighbours') {
      const k = Math.min(9, Math.max(3, state.neighbours[i] || 0));
      h = NEIGHBOUR_HUES[k - 3]; s = 58; l = dark ? 36 : 66;
    } else {
      const t = Math.min(1, Math.max(0, (state.areas[i] / meanArea) / 2));
      h = 220 - 190 * t; s = 62; l = dark ? 28 + 18 * t : 58 + 16 * t;
    }
    return 'hsl(' + h.toFixed(1) + ', ' + s + '%, ' + l.toFixed(1) + '%)';
  }

  /* ---------------------------------------------------------------- canvas */

  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const newDpr = window.devicePixelRatio || 1;
    if (w === cssW && h === cssH && newDpr === dpr) return;
    const sx = cssW ? w / cssW : 1, sy = cssH ? h / cssH : 1;
    cssW = w; cssH = h; dpr = newDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    box.w = w; box.h = h;
    if (sx !== 1 || sy !== 1) state.points = state.points.map(([x, y]) => [x * sx, y * sy]);
    recompute();
  }

  function recompute() {
    const pts = state.points;
    state.triangles = G.delaunay(pts);
    state.cells = G.voronoi(pts, state.triangles, box);
    state.neighbours = G.neighbourCounts(pts.length, state.triangles);
    state.areas = state.cells.map((c) => (c && c.length >= 3 ? G.polygonArea(c) : 0));
    state.dirty = true;
    updateHud();
  }
  function scheduleRecompute() { state.needsRecompute = true; }
  function flushRecompute() { if (state.needsRecompute) { state.needsRecompute = false; recompute(); } }

  function addPolygonPath(poly) {
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0], poly[k][1]);
    ctx.closePath();
  }

  function draw() {
    const c = colors();
    const pts = state.points, n = pts.length, cells = state.cells;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    if (opts.fill && n) {
      const meanArea = (box.w * box.h) / n;
      for (let i = 0; i < n; i++) {
        const cell = cells[i];
        if (!cell || cell.length < 3) continue;
        ctx.fillStyle = cellColor(i, meanArea);
        ctx.beginPath(); addPolygonPath(cell); ctx.fill();
      }
    }
    if (opts.voronoi && n) {
      ctx.beginPath();
      for (const cell of cells) if (cell && cell.length >= 2) addPolygonPath(cell);
      ctx.strokeStyle = c.voro; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
      ctx.stroke();
    }
    if (opts.delaunay && state.triangles.length) {
      ctx.beginPath();
      for (const [a, b, d] of state.triangles) {
        ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); ctx.lineTo(pts[d][0], pts[d][1]); ctx.closePath();
      }
      ctx.strokeStyle = c.delaunay; ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (opts.circles && n <= MAX_CIRCLES && state.triangles.length) {
      ctx.beginPath();
      for (const [a, b, d] of state.triangles) {
        const cc = G.circumcircle(pts[a], pts[b], pts[d]);
        if (!cc || cc.r > 1e5) continue;
        ctx.moveTo(cc.x + cc.r, cc.y);
        ctx.arc(cc.x, cc.y, cc.r, 0, Math.PI * 2);
      }
      ctx.strokeStyle = c.circle; ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    if (opts.centroids && n) {
      ctx.beginPath();
      for (const cell of cells) {
        if (!cell || cell.length < 3) continue;
        const m = G.polygonCentroid(cell);
        ctx.moveTo(m[0] - 3.5, m[1]); ctx.lineTo(m[0] + 3.5, m[1]);
        ctx.moveTo(m[0], m[1] - 3.5); ctx.lineTo(m[0], m[1] + 3.5);
      }
      ctx.strokeStyle = c.centroid; ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (opts.sites && n) {
      const r = n > 1000 ? 1.6 : n > 400 ? 2.2 : 3;
      ctx.beginPath();
      for (const p of pts) { ctx.moveTo(p[0] + r, p[1]); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); }
      ctx.fillStyle = c.site;
      ctx.fill();
    }
    const hi = state.drag >= 0 ? state.drag : state.hover;
    if (hi >= 0 && hi < n) {
      const p = pts[hi];
      ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, Math.PI * 2);
      ctx.strokeStyle = c.accent; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
      ctx.fillStyle = c.accent; ctx.fill();
    }
  }

  /* ------------------------------------------------------------------- HUD */

  function updateHud() {
    const n = state.points.length;
    $('hud-n').textContent = intFormat.format(n);
    $('hud-tris').textContent = intFormat.format(state.triangles.length);
    $('hud-step').textContent = intFormat.format(state.step);
    $('hud-move').textContent = state.movement === null ? '—' : decFormat.format(state.movement) + ' px';
    const tooMany = n > MAX_CIRCLES;
    $('show-circles').disabled = tooMany;
    $('circles-label').classList.toggle('disabled', tooMany);
    $('circles-note').hidden = !(tooMany && opts.circles);
  }

  function updateSpeedLabel() {
    $('speed-out').textContent = opts.speed === 1
      ? I18n.t('sim.speed.one', { n: opts.speed })
      : I18n.t('sim.speed.many', { n: opts.speed });
  }

  /* text: Funktion ohne Argumente, die den Wortlaut in der aktuellen Sprache liefert –
   * so wird ein gerade sichtbarer Toast beim Sprachwechsel mit übersetzt. */
  function toast(text, isError) {
    const el = $('toast');
    toastText = text;
    el.textContent = text();
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------------------------------------------------------------- points */

  function generate() {
    const gen = G.distributions[opts.dist] || G.randomPoints;
    state.points = gen(opts.count, box, G.mulberry32(opts.seed));
    state.step = 0; state.movement = null; state.hover = -1; state.drag = -1;
    state.needsRecompute = false;
    recompute();
  }

  function newSeed() {
    opts.seed = (Math.random() * 0xFFFFFFFF) >>> 0;
    $('seed').value = String(opts.seed);
    $('seed').classList.remove('invalid');
    saveSettings();
    generate();
  }

  function applySeedInput() {
    const el = $('seed');
    const v = el.value.trim();
    if (!/^\d{1,10}$/.test(v) || Number(v) > 0xFFFFFFFF) { el.classList.add('invalid'); toast(() => I18n.t('toast.seed'), true); return; }
    el.classList.remove('invalid');
    opts.seed = Number(v) >>> 0;
    saveSettings();
    generate();
  }

  function clearPoints() {
    setRunning(false);
    state.points = [];
    state.step = 0; state.movement = null; state.hover = -1; state.drag = -1;
    state.needsRecompute = false;
    recompute();
  }

  /* ----------------------------------------------------------------- Lloyd */

  function lloyd() {
    if (!state.points.length) { setRunning(false); return; }
    flushRecompute();
    const r = G.lloydStep(state.points, box, state.cells);
    state.points = r.points;
    state.step++;
    state.movement = r.movement;
    recompute();
    if (state.running && r.movement < 0.01) {
      setRunning(false);
      toast(() => I18n.t('toast.converged'));
    }
  }

  function setRunning(on) {
    if (on && !state.points.length) { toast(() => I18n.t('toast.nopoints'), true); on = false; }
    state.running = on;
    state.acc = 0;
    updatePlayButton();
  }

  function updatePlayButton() {
    const b = $('btn-play');
    b.textContent = state.running ? I18n.t('sim.pause') : I18n.t('sim.start');
    b.setAttribute('aria-pressed', state.running ? 'true' : 'false');
  }

  /* Alles, was JavaScript an Text gesetzt hat, in der aktuellen Sprache neu setzen.
   * Punkte, Triangulierung und eine laufende Relaxation bleiben dabei unberührt. */
  function refreshTexts() {
    makeFormats();
    $('count-out').textContent = intFormat.format(opts.count);
    $('circles-note').textContent = I18n.t('view.circles.note', { n: MAX_CIRCLES });
    updateSpeedLabel();
    updatePlayButton();
    updateHud();
    const el = $('toast');
    if (toastText && el.classList.contains('show')) el.textContent = toastText();
  }

  function loop(t) {
    requestAnimationFrame(loop);
    flushRecompute();
    if (state.running) {
      const dt = state.lastT ? Math.min(0.25, (t - state.lastT) / 1000) : 0;
      state.acc += dt * opts.speed;
      let steps = Math.floor(state.acc);
      state.acc -= steps;
      steps = Math.min(steps, state.points.length > 500 ? 1 : 4); // keine Aufholjagd bei großen Mengen
      for (let k = 0; k < steps && state.running; k++) lloyd();
    }
    state.lastT = t;
    if (state.dirty) { state.dirty = false; draw(); }
  }

  /* --------------------------------------------------------------- pointer */

  function toLocal(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function clampToBox(p) {
    return [Math.min(box.w, Math.max(0, p[0])), Math.min(box.h, Math.max(0, p[1]))];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    const p = toLocal(e);
    let i = G.nearestPoint(state.points, p, HIT_RADIUS);
    if (i < 0) {
      state.points.push(clampToBox(p));
      i = state.points.length - 1;
      state.movement = null;
      scheduleRecompute();
    }
    state.drag = i;
    canvas.dataset.drag = '1';
    canvas.setPointerCapture(e.pointerId);
    state.dirty = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    if (state.drag >= 0 && state.drag < state.points.length) {
      state.points[state.drag] = clampToBox(p);
      scheduleRecompute();
      return;
    }
    const h = G.nearestPoint(state.points, p, HIT_RADIUS);
    if (h !== state.hover) {
      state.hover = h;
      canvas.classList.toggle('over-site', h >= 0);
      state.dirty = true;
    }
  });
  const endDrag = () => {
    if (state.drag >= 0) { state.drag = -1; delete canvas.dataset.drag; state.dirty = true; }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => {
    if (state.hover >= 0) { state.hover = -1; canvas.classList.remove('over-site'); state.dirty = true; }
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const i = G.nearestPoint(state.points, toLocal(e), HIT_RADIUS * 1.5);
    if (i >= 0) {
      state.points.splice(i, 1);
      state.hover = -1; state.drag = -1; state.movement = null;
      canvas.classList.remove('over-site');
      scheduleRecompute();
    }
  });

  /* -------------------------------------------------------------- keyboard */

  function toggle(key) {
    opts[key] = !opts[key];
    $('show-' + key).checked = opts[key];
    if (key === 'fill') $('colour').disabled = !opts.fill;
    saveSettings();
    updateHud();
    state.dirty = true;
  }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) return;
    switch (e.key) {
      case ' ': e.preventDefault(); setRunning(!state.running); break;
      case 'n': case 'N': lloyd(); break;
      case 'r': case 'R': newSeed(); break;
      case 'c': case 'C': clearPoints(); break;
      case 't': case 'T': toggle('delaunay'); break;
      case 'v': case 'V': toggle('voronoi'); break;
      case 'd': case 'D': toggle('circles'); break;
      default: return;
    }
  });

  // Mausklicks dürfen Buttons/Checkboxen nicht fokussiert lassen, sonst würde Space sie erneut auslösen.
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, input[type="checkbox"]');
    if (el && e.detail > 0) el.blur();
  });

  /* ---------------------------------------------------------------- export */

  function exportSVG() {
    const pts = state.points, n = pts.length;
    if (!n) { toast(() => I18n.t('toast.noexport'), true); return; }
    flushRecompute();
    const c = colors();
    const f = (v) => String(Math.round(v * 100) / 100);
    const pointList = (poly) => poly.map((p) => f(p[0]) + ',' + f(p[1])).join(' ');
    const W = f(box.w), H = f(box.h);
    let s = '<?xml version="1.0" encoding="UTF-8"?>\n';
    s += '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">\n';
    s += '  <title>' + I18n.t('svg.title', { n: n, seed: opts.seed }) + '</title>\n';
    s += '  <rect width="100%" height="100%" fill="' + c.bg + '"/>\n';
    if (opts.fill) {
      const meanArea = (box.w * box.h) / n;
      s += '  <g stroke="none">\n';
      state.cells.forEach((cell, i) => {
        if (cell && cell.length >= 3) s += '    <polygon points="' + pointList(cell) + '" fill="' + cellColor(i, meanArea) + '"/>\n';
      });
      s += '  </g>\n';
    }
    if (opts.voronoi) {
      s += '  <g fill="none" stroke="' + c.voro + '" stroke-width="1.2" stroke-linejoin="round">\n';
      for (const cell of state.cells) if (cell && cell.length >= 2) s += '    <polygon points="' + pointList(cell) + '"/>\n';
      s += '  </g>\n';
    }
    if (opts.delaunay) {
      s += '  <g fill="none" stroke="' + c.delaunay + '" stroke-width="1">\n';
      for (const [a, b, d] of state.triangles) s += '    <polygon points="' + pointList([pts[a], pts[b], pts[d]]) + '"/>\n';
      s += '  </g>\n';
    }
    if (opts.circles && n <= MAX_CIRCLES) {
      s += '  <g fill="none" stroke="' + c.circle + '" stroke-width="0.8">\n';
      for (const [a, b, d] of state.triangles) {
        const cc = G.circumcircle(pts[a], pts[b], pts[d]);
        if (cc && cc.r <= 1e5) s += '    <circle cx="' + f(cc.x) + '" cy="' + f(cc.y) + '" r="' + f(cc.r) + '"/>\n';
      }
      s += '  </g>\n';
    }
    if (opts.centroids) {
      s += '  <g stroke="' + c.centroid + '" stroke-width="1.4">\n';
      for (const cell of state.cells) {
        if (!cell || cell.length < 3) continue;
        const m = G.polygonCentroid(cell);
        s += '    <path d="M' + f(m[0] - 3.5) + ' ' + f(m[1]) + 'h7M' + f(m[0]) + ' ' + f(m[1] - 3.5) + 'v7"/>\n';
      }
      s += '  </g>\n';
    }
    if (opts.sites) {
      const r = n > 1000 ? 1.6 : n > 400 ? 2.2 : 3;
      s += '  <g fill="' + c.site + '">\n';
      for (const p of pts) s += '    <circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + r + '"/>\n';
      s += '  </g>\n';
    }
    s += '</svg>\n';

    const blob = new Blob([s], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voronoi-' + opts.seed + '-' + n + '.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(() => I18n.t('toast.exported', { n: intFormat.format(n) }));
  }

  /* ---------------------------------------------------------------- wiring */

  function wire() {
    $('btn-play').addEventListener('click', () => setRunning(!state.running));
    $('btn-step').addEventListener('click', lloyd);
    $('btn-reset').addEventListener('click', () => { setRunning(false); generate(); });
    $('speed').addEventListener('input', (e) => { opts.speed = Number(e.target.value); updateSpeedLabel(); saveSettings(); });
    $('speed').addEventListener('change', (e) => e.target.blur());

    $('dist').addEventListener('change', (e) => { opts.dist = e.target.value; saveSettings(); setRunning(false); generate(); e.target.blur(); });
    $('count').addEventListener('input', (e) => {
      opts.count = sliderToCount(Number(e.target.value));
      $('count-out').textContent = intFormat.format(opts.count);
      saveSettings();
      generate();
    });
    $('count').addEventListener('change', (e) => e.target.blur());
    $('seed').addEventListener('change', applySeedInput);
    $('seed').addEventListener('keydown', (e) => { if (e.key === 'Enter') { applySeedInput(); e.target.blur(); } });
    $('seed').addEventListener('input', (e) => e.target.classList.remove('invalid'));
    $('btn-random').addEventListener('click', newSeed);
    $('btn-clear').addEventListener('click', clearPoints);

    for (const k of ['voronoi', 'fill', 'delaunay', 'circles', 'sites', 'centroids']) {
      $('show-' + k).addEventListener('change', (e) => {
        opts[k] = e.target.checked;
        if (k === 'fill') $('colour').disabled = !opts.fill;
        saveSettings(); updateHud(); state.dirty = true;
      });
    }
    $('colour').addEventListener('change', (e) => { opts.colour = e.target.value; saveSettings(); state.dirty = true; e.target.blur(); });

    $('btn-svg').addEventListener('click', exportSVG);
    $('btn-theme').addEventListener('click', () => setTheme(opts.theme === 'dark' ? 'light' : 'dark'));

    new ResizeObserver(resizeCanvas).observe(stage);
    window.matchMedia('(resolution: 1dppx)').addEventListener('change', resizeCanvas);
  }

  /* ------------------------------------------------------------------ init */

  function init() {
    I18n.init();                 // einmal, bevor die Anwendung ihre ersten Texte setzt
    makeFormats();
    applySettings(loadSettings());
    setTheme(opts.theme);
    syncControls();
    wire();
    resizeCanvas();
    generate();
    refreshTexts();
    I18n.onChange(refreshTexts);
    requestAnimationFrame(loop);
  }

  init();
}());
