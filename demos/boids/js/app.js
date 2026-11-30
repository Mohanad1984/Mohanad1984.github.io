/* app.js – UI, Rendering und Eingabe für die Boids-Seite. Hängt von i18n.js, lang.js, boids.js und quadtree.js ab. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const SETTINGS_KEY = 'boids.settings.v1';

  /* Sprache festlegen, bevor die ersten Texte gesetzt werden (Skripte stehen am Ende von <body>) */
  I18n.init();

  /* Zahlen: deutsch mit Komma, englisch und arabisch mit Punkt – immer westliche Ziffern */
  let nf0, nf1, nf2;
  function buildNumberFormats() {
    const locale = I18n.lang() === 'de' ? 'de-DE' : 'en-US';
    nf0 = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    nf1 = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    nf2 = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  buildNumberFormats();

  /* ------------------------------------------------------------ settings */

  const DEFAULTS = {
    theme: 'dark', preset: 'klassisch', count: 800, seed: 1234,
    boundary: 'wrap', margin: 60,
    search: 'quadtree', capacity: 8, showTree: false,
    colour: 'heading', trails: false, size: 6,
    rules: Object.assign({}, Boids.PRESETS.klassisch.params)
  };

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(opts)); } catch (e) { /* privater Modus o. ä. */ }
  }

  const stored = loadSettings();
  const opts = Object.assign({}, DEFAULTS, stored);
  opts.rules = Object.assign({}, DEFAULTS.rules, stored.rules || {});
  if (opts.preset !== 'custom' && !Boids.PRESETS[opts.preset]) opts.preset = 'klassisch';
  if (opts.search !== 'brute') opts.search = 'quadtree';
  opts.count = clamp(opts.count | 0, 10, 3000);

  /* --------------------------------------------------------------- state */

  const canvas = $('view');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  let dpr = 1, cssW = 0, cssH = 0;
  let running = false;

  function buildParams() {
    return Object.assign({}, Boids.DEFAULT_PARAMS, opts.rules, { boundary: opts.boundary, margin: opts.margin });
  }

  const flock = new Boids.Flock(opts.count, 800, 600, buildParams(), Boids.mulberry32(opts.seed));
  const tree = new Quadtree({ x: 0, y: 0, w: 800, h: 600 }, opts.capacity);
  const finders = { quadtree: Boids.makeQuadtreeFinder(tree), brute: Boids.makeBruteForceFinder() };
  const currentFinder = () => finders[opts.search];

  function applyParams() { Object.assign(flock.params, buildParams()); }

  function respawn() {
    flock.reset(opts.count, Boids.mulberry32(opts.seed));
    stepEma = 0;
    draw(false);
    updateHud(true);
  }

  /* --------------------------------------------------------------- theme */

  let themeCache = null;

  function setTheme(theme) {
    opts.theme = theme;
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0b0f17' : '#f3f5f9';
    themeCache = null;
    palettes = null;
    saveSettings();
    draw(false);
  }

  function hexToRgba(hex, alpha) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return hex;
    const v = parseInt(m[1], 16);
    return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${alpha})`;
  }

  function themeColours() {
    if (themeCache) return themeCache;
    const cs = getComputedStyle(document.documentElement);
    const v = (name) => cs.getPropertyValue(name).trim();
    const world = v('--world') || '#0f1520';
    themeCache = {
      world,
      worldFade: hexToRgba(world, 0.16),
      treeLine: v('--tree-line'),
      obstacle: v('--obstacle'),
      obstacleEdge: v('--obstacle-edge'),
      predator: v('--predator'),
      attractor: v('--attractor'),
      muted: v('--muted'),
      dark: opts.theme === 'dark'
    };
    return themeCache;
  }

  /* ------------------------------------------------------------- palettes */

  const BUCKETS = 48;
  const DENSITY_MAX = 25;
  let palettes = null;

  function buildPalettes() {
    const dark = opts.theme === 'dark';
    const light = dark ? 62 : 46;
    const heading = [], speed = [], density = [];
    for (let b = 0; b < BUCKETS; b++) {
      const t = (b + 0.5) / BUCKETS;
      heading.push(`hsl(${Math.round(t * 360)}, 80%, ${light}%)`);
      speed.push(`hsl(${Math.round(220 - t * 180)}, 85%, ${light}%)`);
      density.push(`hsl(${Math.round(175 - t * 175)}, 80%, ${light}%)`);
    }
    palettes = { heading, speed, density };
  }

  /* ------------------------------------------------------------ resizing */

  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const newDpr = window.devicePixelRatio || 1;
    if (w === cssW && h === cssH && newDpr === dpr) return;
    dpr = newDpr; cssW = w; cssH = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flock.resize(w, h);
    draw(false);
  }

  /* ------------------------------------------------------------- drawing */

  let bucketOf = new Uint8Array(0), order = new Uint32Array(0);
  const counts = new Uint32Array(BUCKETS + 1);

  function drawBoids(th) {
    const n = flock.n;
    if (n === 0) return;
    const pos = flock.positions, vel = flock.velocities, nc = flock.neighbourCount;
    if (bucketOf.length < n) { bucketOf = new Uint8Array(n); order = new Uint32Array(n); }
    counts.fill(0);
    const mode = opts.colour;
    const invMax = 1 / Math.max(1e-6, flock.params.maxSpeed);
    for (let i = 0; i < n; i++) {
      const vx = vel[2 * i], vy = vel[2 * i + 1];
      let t;
      if (mode === 'speed') t = clamp(Math.sqrt(vx * vx + vy * vy) * invMax, 0, 0.999);
      else if (mode === 'density') t = clamp(nc[i] / DENSITY_MAX, 0, 0.999);
      else t = (Math.atan2(vy, vx) / (2 * Math.PI) + 1) % 1;
      const b = (t * BUCKETS) | 0;
      bucketOf[i] = b;
      counts[b + 1]++;
    }
    for (let b = 1; b <= BUCKETS; b++) counts[b] += counts[b - 1];
    // counts[b] ist nun der Startindex von Bucket b; beim Einsortieren hochzählen
    for (let i = 0; i < n; i++) order[counts[bucketOf[i]]++] = i;
    // Startindizes wiederherstellen
    for (let b = BUCKETS; b > 0; b--) counts[b] = counts[b - 1];
    counts[0] = 0;

    if (!palettes) buildPalettes();
    const palette = palettes[mode] || palettes.heading;
    const s = opts.size, back = s * 0.75, half = s * 0.5;
    for (let b = 0; b < BUCKETS; b++) {
      const start = counts[b], end = counts[b + 1];
      if (start === end) continue;
      ctx.fillStyle = palette[b];
      ctx.beginPath();
      for (let k = start; k < end; k++) {
        const i = order[k];
        const x = pos[2 * i], y = pos[2 * i + 1];
        let ux = vel[2 * i], uy = vel[2 * i + 1];
        const m = Math.sqrt(ux * ux + uy * uy);
        if (m > 0) { ux /= m; uy /= m; } else { ux = 1; uy = 0; }
        ctx.moveTo(x + ux * s, y + uy * s);
        ctx.lineTo(x - ux * back - uy * half, y - uy * back + ux * half);
        ctx.lineTo(x - ux * back + uy * half, y - uy * back - ux * half);
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function drawTree(th) {
    if (opts.search !== 'quadtree' || tree.size !== flock.n) finders.quadtree.prepare(flock);
    ctx.strokeStyle = th.treeLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    tree.forEachNode((node) => {
      if (node.children === null) ctx.rect(node.x + 0.5, node.y + 0.5, node.w, node.h);
    });
    ctx.stroke();
  }

  function drawObstacles(th) {
    if (!flock.obstacles.length) return;
    ctx.fillStyle = th.obstacle;
    ctx.strokeStyle = th.obstacleEdge;
    ctx.lineWidth = 1.5;
    for (const o of flock.obstacles) {
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawMouse(th) {
    const m = flock.mouse;
    if (!m) return;
    const colour = m.mode === 'seek' ? th.attractor : th.predator;
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, flock.params.mouseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** fade = true: Spuren-Überblendung nach einem Simulationsschritt; false: komplett neu zeichnen. */
  function draw(fade) {
    if (!cssW) return;
    const th = themeColours();
    ctx.fillStyle = (fade && opts.trails) ? th.worldFade : th.world;
    ctx.fillRect(0, 0, cssW, cssH);
    if (opts.showTree) drawTree(th);
    drawObstacles(th);
    drawBoids(th);
    drawMouse(th);
  }

  /* ----------------------------------------------------------------- HUD */

  let fpsEma = 0, stepEma = 0, hudTick = 0, hudSearchHtml = '';

  function updateHud(force) {
    if (!force && (++hudTick % 6) !== 0) return;
    const st = flock.stats;
    $('hud-n').textContent = nf0.format(flock.n);
    $('hud-fps').textContent = running && fpsEma ? nf0.format(fpsEma) : '—';
    $('hud-ms').textContent = stepEma ? nf2.format(stepEma) : '—';
    $('hud-checks').textContent = flock.steps ? nf0.format(st.checks) : '—';
    $('hud-checks-chip').classList.toggle('chip-warn', opts.search === 'brute' && st.checks > 1e6);
    $('hud-speed').textContent = nf0.format(st.avgSpeed) + ' px/s';
    $('hud-phi').textContent = nf2.format(st.polarisation);
    const searchHtml = opts.search === 'brute' ? I18n.t('hud.search.brute') : I18n.t('hud.search.quadtree');
    if (searchHtml !== hudSearchHtml) { hudSearchHtml = searchHtml; $('hud-search').innerHTML = searchHtml; }
  }

  /* ---------------------------------------------------------------- loop */

  let last = 0;

  function stepOnce(dt) {
    const t0 = performance.now();
    flock.step(dt, currentFinder());
    const ms = performance.now() - t0;
    stepEma = stepEma ? stepEma * 0.9 + ms * 0.1 : ms;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dtMs = last ? now - last : 16.7;
    last = now;
    if (!running) return;
    fpsEma = fpsEma ? fpsEma * 0.92 + (1000 / Math.max(1, dtMs)) * 0.08 : 1000 / Math.max(1, dtMs);
    stepOnce(Math.min(dtMs / 1000, 1 / 30));
    draw(true);
    updateHud(false);
  }

  function setRunning(on) {
    running = on;
    const btn = $('btn-play');
    btn.textContent = on ? I18n.t('sim.pause') : I18n.t('sim.start');
    btn.setAttribute('aria-pressed', String(on));
    if (!on) { fpsEma = 0; updateHud(true); }
  }

  /* --------------------------------------------------------------- toast */

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ------------------------------------------------------------ controls */

  const rangeOutputs = [];   // [Regler, Ausgabe, Format] – beim Sprachwechsel neu formatieren

  function bindRange(id, initial, fmt, onInput) {
    const el = $(id), out = $(id + '-out');
    el.value = initial;
    out.textContent = fmt(+el.value);
    rangeOutputs.push([el, out, fmt]);
    el.addEventListener('input', () => {
      const v = +el.value;
      out.textContent = fmt(v);
      onInput(v);
      saveSettings();
    });
    return el;
  }

  const RULE_SLIDERS = [
    ['sep-w', 'separationWeight', (v) => nf1.format(v)],
    ['sep-r', 'separationRadius', (v) => nf0.format(v) + ' px'],
    ['ali-w', 'alignmentWeight', (v) => nf1.format(v)],
    ['ali-r', 'alignmentRadius', (v) => nf0.format(v) + ' px'],
    ['coh-w', 'cohesionWeight', (v) => nf1.format(v)],
    ['coh-r', 'cohesionRadius', (v) => nf0.format(v) + ' px'],
    ['fov', 'fov', (v) => nf0.format(v) + '°'],
    ['max-speed', 'maxSpeed', (v) => nf0.format(v) + ' px/s'],
    ['max-force', 'maxForce', (v) => nf0.format(v)]
  ];

  function syncRuleSliders() {
    for (const [id, key, fmt] of RULE_SLIDERS) {
      const el = $(id);
      el.value = opts.rules[key];
      $(id + '-out').textContent = fmt(+el.value);
    }
  }

  function buildPresetSelect() {
    const sel = $('preset');
    sel.innerHTML = '';
    for (const key of Object.keys(Boids.PRESETS)) {
      const o = document.createElement('option');
      o.value = key; o.textContent = I18n.t('preset.' + key);
      sel.appendChild(o);
    }
    const custom = document.createElement('option');
    custom.value = 'custom'; custom.textContent = I18n.t('preset.custom');
    sel.appendChild(custom);
    sel.value = opts.preset;
  }

  function applyPreset(key) {
    const preset = Boids.PRESETS[key];
    if (!preset) return;
    opts.preset = key;
    opts.rules = Object.assign({}, preset.params);
    syncRuleSliders();
    applyParams();
    $('preset').value = key;
    saveSettings();
  }

  function setSearch(mode) {
    opts.search = mode === 'brute' ? 'brute' : 'quadtree';
    $('search-quadtree').classList.toggle('active', opts.search === 'quadtree');
    $('search-brute').classList.toggle('active', opts.search === 'brute');
    $('search-quadtree').setAttribute('aria-pressed', String(opts.search === 'quadtree'));
    $('search-brute').setAttribute('aria-pressed', String(opts.search === 'brute'));
    stepEma = 0;
    if (opts.search === 'brute' && flock.n >= 1500) toast(I18n.t('toast.brute', { n: nf0.format(flock.n), m: nf0.format(flock.n * (flock.n - 1) / 1e6) }));
    saveSettings();
    updateHud(true);
  }

  function setSeedFromInput() {
    const el = $('seed');
    const v = parseInt(el.value.trim(), 10);
    if (!Number.isFinite(v) || String(v) !== el.value.trim()) {
      el.classList.add('invalid');
      setTimeout(() => el.classList.remove('invalid'), 400);
      toast(I18n.t('toast.seed'), true);
      return;
    }
    el.classList.remove('invalid');
    opts.seed = v >>> 0;
    saveSettings();
    respawn();
  }

  function bindControls() {
    $('btn-play').addEventListener('click', () => setRunning(!running));
    $('btn-step').addEventListener('click', () => { stepOnce(1 / 60); draw(true); updateHud(true); });
    $('btn-reset').addEventListener('click', respawn);

    buildPresetSelect();
    $('preset').addEventListener('change', (e) => {
      if (e.target.value === 'custom') { opts.preset = 'custom'; saveSettings(); return; }
      applyPreset(e.target.value);
    });

    bindRange('count', opts.count, (v) => nf0.format(v), (v) => { opts.count = v; respawn(); });

    $('seed').value = opts.seed;
    $('seed').addEventListener('change', setSeedFromInput);
    $('seed').addEventListener('keydown', (e) => { if (e.key === 'Enter') { setSeedFromInput(); e.target.blur(); } });
    $('btn-seed').addEventListener('click', () => {
      opts.seed = 1 + Math.floor(Math.random() * 999999);
      $('seed').value = opts.seed;
      saveSettings();
      respawn();
    });

    syncRuleSliders();
    for (const [id, key, fmt] of RULE_SLIDERS) {
      bindRange(id, opts.rules[key], fmt, (v) => {
        opts.rules[key] = v;
        if (opts.preset !== 'custom') { opts.preset = 'custom'; $('preset').value = 'custom'; }
        applyParams();
      });
    }

    $('boundary').value = opts.boundary;
    $('margin-field').hidden = opts.boundary !== 'bounce';
    $('boundary').addEventListener('change', (e) => {
      opts.boundary = e.target.value === 'bounce' ? 'bounce' : 'wrap';
      $('margin-field').hidden = opts.boundary !== 'bounce';
      applyParams();
      saveSettings();
    });
    bindRange('margin', opts.margin, (v) => nf0.format(v) + ' px', (v) => { opts.margin = v; applyParams(); });
    $('btn-clear-obstacles').addEventListener('click', () => { flock.clearObstacles(); draw(false); });

    setSearch(opts.search);
    $('search-quadtree').addEventListener('click', () => setSearch('quadtree'));
    $('search-brute').addEventListener('click', () => setSearch('brute'));
    bindRange('capacity', opts.capacity, (v) => nf0.format(v), (v) => { opts.capacity = v; tree.capacity = v; if (!running) draw(false); });
    $('show-tree').checked = opts.showTree;
    $('show-tree').addEventListener('change', (e) => { opts.showTree = e.target.checked; saveSettings(); draw(false); });

    $('colour').value = opts.colour;
    $('colour').addEventListener('change', (e) => { opts.colour = e.target.value; saveSettings(); draw(false); });
    $('trails').checked = opts.trails;
    $('trails').addEventListener('change', (e) => { opts.trails = e.target.checked; saveSettings(); draw(false); });
    bindRange('size', opts.size, (v) => nf0.format(v) + ' px', (v) => { opts.size = v; if (!running) draw(false); });

    $('btn-theme').addEventListener('click', () => setTheme(opts.theme === 'dark' ? 'light' : 'dark'));

    // Maus-Klicks sollen den Fokus nicht auf Buttons lassen, sonst würde Space den Button erneut auslösen
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && e.detail > 0) b.blur();
    });
  }

  function toggleTree() { opts.showTree = !opts.showTree; $('show-tree').checked = opts.showTree; saveSettings(); draw(false); }
  function toggleTrails() { opts.trails = !opts.trails; $('trails').checked = opts.trails; saveSettings(); draw(false); }

  function bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (tag === 'button' && e.key === ' ') return; // fokussierter Button behält sein Space
      switch (e.key) {
        case ' ': e.preventDefault(); setRunning(!running); break;
        case 'n': case 'N': stepOnce(1 / 60); draw(true); updateHud(true); break;
        case 'r': case 'R': respawn(); break;
        case 'q': case 'Q': toggleTree(); break;
        case 't': case 'T': toggleTrails(); break;
        default: return;
      }
    });
  }

  /* ------------------------------------------------------------- pointer */

  const HOLD_MS = 180, MOVE_PX = 4, OBSTACLE_R = 22;
  let down = null, holdTimer = 0;

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return [clamp(e.clientX - r.left, 0, cssW), clamp(e.clientY - r.top, 0, cssH)];
  }

  function activateMouse(mode) {
    if (!down) return;
    down.activated = true;
    flock.mouse = { x: down.x, y: down.y, mode };
    if (!running) draw(false);
  }

  function endPointer(addObstacle) {
    clearTimeout(holdTimer);
    if (down && addObstacle && !down.activated && !down.shift) {
      flock.addObstacle(down.x, down.y, OBSTACLE_R);
    }
    flock.mouse = null;
    down = null;
    if (!running) draw(false);
  }

  function bindPointer() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      canvas.focus({ preventScroll: true });
      const [x, y] = canvasPoint(e);
      down = { x, y, x0: x, y0: y, shift: e.shiftKey, activated: false };
      canvas.setPointerCapture(e.pointerId);
      if (e.shiftKey) activateMouse('seek');
      else holdTimer = setTimeout(() => activateMouse('flee'), HOLD_MS);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!down) return;
      const [x, y] = canvasPoint(e);
      down.x = x; down.y = y;
      if (!down.activated && Math.hypot(x - down.x0, y - down.y0) > MOVE_PX) {
        clearTimeout(holdTimer);
        activateMouse(down.shift ? 'seek' : 'flee');
      }
      if (flock.mouse) {
        flock.mouse.x = x; flock.mouse.y = y;
        flock.mouse.mode = e.shiftKey ? 'seek' : 'flee';
        if (!running) draw(false);
      }
    });
    canvas.addEventListener('pointerup', (e) => { if (e.button === 0) endPointer(true); });
    canvas.addEventListener('pointercancel', () => endPointer(false));
    canvas.addEventListener('lostpointercapture', () => { if (down) endPointer(false); });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const [x, y] = canvasPoint(e);
      if (flock.removeObstacleAt(x, y) && !running) draw(false);
    });
  }

  /* ------------------------------------------------------------- Sprache */

  /** Nach einem Sprachwechsel alles neu setzen, was JavaScript beschriftet hat. Der Schwarm läuft weiter. */
  function onLanguageChange() {
    buildNumberFormats();
    buildPresetSelect();
    for (const [el, out, fmt] of rangeOutputs) out.textContent = fmt(+el.value);
    $('btn-play').textContent = running ? I18n.t('sim.pause') : I18n.t('sim.start');
    $('toast').classList.remove('show');
    hudSearchHtml = '';
    updateHud(true);
    resizeCanvas();   // Schriftart und Zeilenhöhe ändern sich: Größe der Zeichenfläche nachführen
  }

  /* ---------------------------------------------------------------- init */

  function init() {
    bindControls();
    bindKeyboard();
    bindPointer();
    setTheme(opts.theme);
    new ResizeObserver(resizeCanvas).observe(stage);
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    respawn();
    setRunning(true);
    requestAnimationFrame(frame);
    I18n.onChange(onLanguageChange);
  }

  init();
}());
