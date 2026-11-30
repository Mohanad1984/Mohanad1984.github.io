/* app.js – UI, Rendering und Eingabe für die Reaktions-Diffusions-Seite. Benötigt i18n.js, lang.js und grayscott.js. */
(function () {
  'use strict';

  const { GrayScott, PRESETS, DEFAULTS } = window.GrayScottLib;
  const $ = (id) => document.getElementById(id);
  const I18n = window.I18n;

  // Sprache festlegen, bevor die Oberfläche ihre ersten Texte setzt.
  I18n.init();

  /* -------------------------------------------------------------- paletten */

  // Farbverläufe als [Position 0…1, r, g, b]; daraus wird je eine 256-Stufen-LUT gebaut.
  // `name` ist ein Wörterbuch-Schlüssel (js/lang.js).
  const PALETTES = {
    tiefsee: { name: 'palette.tiefsee', stops: [[0, 6, 10, 24], [0.25, 12, 46, 110], [0.55, 14, 116, 190], [0.8, 34, 211, 238], [1, 240, 253, 255]] },
    lava: { name: 'palette.lava', stops: [[0, 8, 4, 6], [0.3, 110, 18, 20], [0.6, 234, 88, 12], [0.85, 253, 224, 71], [1, 255, 255, 250]] },
    nordlicht: { name: 'palette.nordlicht', stops: [[0, 4, 8, 20], [0.35, 15, 90, 100], [0.65, 74, 222, 128], [0.85, 190, 242, 100], [1, 250, 255, 240]] },
    regenbogen: { name: 'palette.regenbogen', stops: [[0, 30, 27, 75], [0.2, 37, 99, 235], [0.4, 34, 197, 94], [0.6, 234, 179, 8], [0.8, 239, 68, 68], [1, 252, 231, 243]] },
    graustufen: { name: 'palette.graustufen', stops: [[0, 0, 0, 0], [1, 255, 255, 255]] },
    tinte: { name: 'palette.tinte', stops: [[0, 246, 247, 250], [0.5, 90, 110, 160], [1, 15, 20, 40]] }
  };

  const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
  const packRGBA = LITTLE_ENDIAN
    ? (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
    : (r, g, b) => ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;

  function buildLut(stops) {
    const lut = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let j = 0;
      while (j < stops.length - 2 && t > stops[j + 1][0]) j++;
      const s0 = stops[j], s1 = stops[j + 1];
      const u = s1[0] === s0[0] ? 0 : Math.min(1, Math.max(0, (t - s0[0]) / (s1[0] - s0[0])));
      const r = Math.round(s0[1] + (s1[1] - s0[1]) * u);
      const g = Math.round(s0[2] + (s1[2] - s0[2]) * u);
      const b = Math.round(s0[3] + (s1[3] - s0[3]) * u);
      lut[i] = packRGBA(r, g, b);
    }
    return lut;
  }
  for (const key of Object.keys(PALETTES)) PALETTES[key].lut = buildLut(PALETTES[key].stops);

  /* ----------------------------------------------------------------- state */

  const el = {
    play: $('btn-play'), step: $('btn-step'), clear: $('btn-clear'), center: $('btn-center'), random: $('btn-random'),
    steps: $('steps'), stepsOut: $('steps-out'), density: $('density'), densityOut: $('density-out'),
    preset: $('preset'), feed: $('feed'), feedOut: $('feed-out'), kill: $('kill'), killOut: $('kill-out'),
    map: $('map'), mapOut: $('map-out'),
    da: $('da'), daOut: $('da-out'), db: $('db'), dbOut: $('db-out'), dt: $('dt'), dtOut: $('dt-out'),
    size: $('size'), wrap: $('wrap'), palette: $('palette'), source: $('source'), smooth: $('smooth'),
    brush: $('brush'), brushOut: $('brush-out'),
    stage: $('stage'), view: $('view'),
    hudGen: $('hud-gen'), hudFps: $('hud-fps'), hudGps: $('hud-gps'), hudFeed: $('hud-feed'), hudKill: $('hud-kill'),
    theme: $('btn-theme')
  };

  const state = {
    running: false,
    stepsPerFrame: 8,
    density: 0.02,
    brush: 6,
    palette: 'tiefsee',
    source: 'B',
    smooth: false,
    dirty: true,
    hover: null,           // {x, y} in Rasterkoordinaten (Pinselvorschau)
    view: { ox: 0, oy: 0, side: 1 }  // gezeichnetes Quadrat in CSS-Pixeln
  };

  let sim = null;
  let off = null, offCtx = null, img = null, pix = null;   // Offscreen-Canvas in Rastergröße
  const ctx = el.view.getContext('2d', { alpha: false });

  /* ---------------------------------------------------------------- helper */

  const fmt = (v, digits) => Number(v).toFixed(digits);
  // Deutsch schreibt Dezimalkomma und Tausenderpunkt; Englisch und Arabisch westliche Ziffern mit Punkt.
  const numberLocale = () => (I18n.lang() === 'de' ? 'de-DE' : 'en-US');
  const fmtLocal = (v, digits) => (I18n.lang() === 'de' ? fmt(v, digits).replace('.', ',') : fmt(v, digits));
  // Lateinische Einschübe in Auswahllisten zusammenhalten, wenn die Seite von rechts nach links läuft.
  const ltr = (text) => (I18n.dir() === 'rtl' ? '\u2066' + text + '\u2069' : text);

  function createSim(size) {
    const params = sim ? sim.params : { ...DEFAULTS };
    sim = new GrayScott(size, size, params);
    sim.seedCenter();
    off = document.createElement('canvas');
    off.width = size; off.height = size;
    offCtx = off.getContext('2d');
    img = offCtx.createImageData(size, size);
    pix = new Uint32Array(img.data.buffer);
    state.dirty = true;
  }

  function setRunningLabel() {
    el.play.textContent = I18n.t(state.running ? 'sim.pause' : 'sim.start');
  }

  function setRunning(on) {
    state.running = on;
    setRunningLabel();
    el.play.setAttribute('aria-pressed', String(on));
    if (!on) { el.hudFps.textContent = '–'; el.hudGps.textContent = '–'; }
  }

  function syncParamOutputs() {
    el.feedOut.textContent = fmt(sim.feed, 4);
    el.killOut.textContent = fmt(sim.kill, 4);
    el.hudFeed.textContent = fmt(sim.feed, 4);
    el.hudKill.textContent = fmt(sim.kill, 4);
    el.daOut.textContent = fmt(sim.da, 2);
    el.dbOut.textContent = fmt(sim.db, 2);
    el.dtOut.textContent = fmt(sim.dt, 2);
  }

  /** Slider und Preset-Auswahl an die aktuellen f/k-Werte angleichen. */
  function syncFeedKill() {
    el.feed.value = sim.feed;
    el.kill.value = sim.kill;
    const match = PRESETS.find((p) => Math.abs(p.feed - sim.feed) < 1e-9 && Math.abs(p.kill - sim.kill) < 1e-9);
    el.preset.value = match ? match.id : 'custom';
    el.mapOut.textContent = I18n.t(match ? match.name : 'map.custom');
    syncParamOutputs();
    drawMap();
  }

  function setFeedKill(feed, kill) {
    sim.setParams({
      feed: Math.min(0.1, Math.max(0, feed)),
      kill: Math.min(0.1, Math.max(0, kill))
    });
    syncFeedKill();
  }

  /* ------------------------------------------------------------- rendering */

  function resizeCanvas() {
    const rect = el.stage.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (el.view.width !== w || el.view.height !== h) {
      el.view.width = w; el.view.height = h;
    }
    const side = Math.min(rect.width, rect.height);
    state.view = { ox: (rect.width - side) / 2, oy: (rect.height - side) / 2, side, dpr };
    state.dirty = true;
  }

  function fillImage() {
    const lut = PALETTES[state.palette].lut;
    const A = sim.A, B = sim.B, n = sim.size;
    if (state.source === 'B') {
      for (let i = 0; i < n; i++) {
        let v = B[i] * 2.5;             // typische B-Maxima liegen bei ≈ 0,4
        if (v > 1) v = 1;
        pix[i] = lut[(v * 255) | 0];
      }
    } else if (state.source === 'AB') {
      for (let i = 0; i < n; i++) {
        let v = 1 - A[i] + B[i];        // Hintergrund (A=1, B=0) → 0
        if (v < 0) v = 0; else if (v > 1) v = 1;
        pix[i] = lut[(v * 255) | 0];
      }
    } else {
      for (let i = 0; i < n; i++) pix[i] = lut[((1 - A[i]) * 255) | 0];
    }
    offCtx.putImageData(img, 0, 0);
  }

  function render() {
    const { ox, oy, side, dpr } = state.view;
    fillImage();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = state.stageBg;
    ctx.fillRect(0, 0, el.view.width / dpr, el.view.height / dpr);
    ctx.imageSmoothingEnabled = state.smooth;
    ctx.drawImage(off, ox, oy, side, side);

    if (state.hover) {
      const scale = side / sim.width;
      ctx.beginPath();
      ctx.arc(ox + (state.hover.x + 0.5) * scale, oy + (state.hover.y + 0.5) * scale, Math.max(2, state.brush * scale), 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
    state.dirty = false;
  }

  /* -------------------------------------------------------------- main loop */

  let lastFpsTime = performance.now(), frames = 0, gens = 0;

  function loop(now) {
    if (state.running) {
      sim.step(state.stepsPerFrame);
      gens += state.stepsPerFrame;
      frames++;
      state.dirty = true;
      if (now - lastFpsTime >= 500) {
        const s = (now - lastFpsTime) / 1000;
        el.hudFps.textContent = Math.round(frames / s);
        el.hudGps.textContent = Math.round(gens / s);
        lastFpsTime = now; frames = 0; gens = 0;
      }
    } else {
      lastFpsTime = now; frames = 0; gens = 0;
    }
    if (state.dirty) {
      render();
      el.hudGen.textContent = sim.generation.toLocaleString(numberLocale());
    }
    requestAnimationFrame(loop);
  }

  /* -------------------------------------------------------------- painting */

  function toGrid(ev) {
    const rect = el.view.getBoundingClientRect();
    const { ox, oy, side } = state.view;
    const gx = ((ev.clientX - rect.left) - ox) / side * sim.width;
    const gy = ((ev.clientY - rect.top) - oy) / side * sim.height;
    return { x: gx, y: gy, inside: gx >= 0 && gy >= 0 && gx < sim.width && gy < sim.height };
  }

  function paintAt(x, y, erase) {
    if (erase) {
      sim.paint(x, y, state.brush, 0, 'B');
      sim.paint(x, y, state.brush, 1, 'A');
    } else {
      sim.paint(x, y, state.brush, 1, 'B');
    }
    state.dirty = true;
  }

  function paintLine(from, to, erase) {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const stepLen = Math.max(0.5, state.brush * 0.4);
    const n = Math.max(1, Math.ceil(dist / stepLen));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      paintAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, erase);
    }
  }

  let drawing = null; // { erase, last }

  el.view.addEventListener('contextmenu', (e) => e.preventDefault());
  el.view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    el.view.focus({ preventScroll: true });
    const p = toGrid(e);
    const erase = e.button === 2 || e.shiftKey;
    drawing = { erase, last: p };
    el.view.classList.toggle('erasing', erase);
    el.view.setPointerCapture(e.pointerId);
    paintAt(p.x, p.y, erase);
    e.preventDefault();
  });
  el.view.addEventListener('pointermove', (e) => {
    const p = toGrid(e);
    state.hover = p.inside || drawing ? { x: Math.floor(p.x), y: Math.floor(p.y) } : null;
    state.dirty = true;
    if (!drawing) {
      el.view.classList.toggle('erasing', e.shiftKey);
      return;
    }
    paintLine(drawing.last, p, drawing.erase);
    drawing.last = p;
  });
  const endDraw = (e) => {
    if (!drawing) return;
    drawing = null;
    el.view.classList.remove('erasing');
    if (e && e.pointerId !== undefined && el.view.hasPointerCapture(e.pointerId)) el.view.releasePointerCapture(e.pointerId);
  };
  el.view.addEventListener('pointerup', endDraw);
  el.view.addEventListener('pointercancel', endDraw);
  el.view.addEventListener('pointerleave', () => { state.hover = null; state.dirty = true; });

  /* ------------------------------------------------------------------- map */

  const MAP_MAX = 0.1;
  const mapCtx = el.map.getContext('2d');

  function mapCssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function drawMap() {
    const rect = el.map.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round(rect.width), H = Math.round(rect.height);
    if (el.map.width !== W * dpr || el.map.height !== H * dpr) { el.map.width = W * dpr; el.map.height = H * dpr; }
    const c = mapCtx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = { l: 22, r: 8, t: 8, b: 18 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const px = (f) => pad.l + (f / MAP_MAX) * pw;
    const py = (k) => pad.t + (1 - k / MAP_MAX) * ph;

    c.clearRect(0, 0, W, H);
    // Hintergrund-Verlauf: der „interessante“ Bereich der Pearson-Karte
    const grad = c.createLinearGradient(px(0), py(0.03), px(0.1), py(0.075));
    grad.addColorStop(0, 'rgba(79,140,255,0.05)');
    grad.addColorStop(0.5, 'rgba(79,140,255,0.22)');
    grad.addColorStop(1, 'rgba(79,140,255,0.05)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(px(0), py(0.03)); c.lineTo(px(0.1), py(0.058)); c.lineTo(px(0.1), py(0.075)); c.lineTo(px(0.01), py(0.052)); c.lineTo(px(0), py(0.045));
    c.closePath(); c.fill();

    // Gitter
    c.strokeStyle = mapCssVar('--border') || '#445';
    c.lineWidth = 1;
    c.font = '10px system-ui, sans-serif';
    c.fillStyle = mapCssVar('--muted') || '#889';
    c.textAlign = 'center'; c.textBaseline = 'top';
    for (let v = 0; v <= MAP_MAX + 1e-9; v += 0.02) {
      c.beginPath(); c.moveTo(px(v), pad.t); c.lineTo(px(v), pad.t + ph); c.stroke();
      c.fillText(v.toFixed(2), px(v), pad.t + ph + 4);
    }
    c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let v = 0; v <= MAP_MAX + 1e-9; v += 0.02) {
      c.beginPath(); c.moveTo(pad.l, py(v)); c.lineTo(pad.l + pw, py(v)); c.stroke();
      c.fillText(v.toFixed(2), pad.l - 3, py(v));
    }

    // Presets
    for (const p of PRESETS) {
      c.beginPath(); c.arc(px(p.feed), py(p.kill), 3.5, 0, Math.PI * 2);
      c.fillStyle = mapCssVar('--cell-flat') || '#22d3ee'; c.fill();
    }

    // aktuelle Position
    if (sim) {
      const x = px(sim.feed), y = py(sim.kill);
      c.strokeStyle = mapCssVar('--accent') || '#4f8cff';
      c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(x - 10, y); c.lineTo(x + 10, y); c.moveTo(x, y - 10); c.lineTo(x, y + 10); c.stroke();
    }
    el.map._px = { pad, pw, ph, W, H };
  }

  function mapPick(ev) {
    const g = el.map._px;
    if (!g) return;
    const rect = el.map.getBoundingClientRect();
    const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    const f = ((x - g.pad.l) / g.pw) * MAP_MAX;
    const k = (1 - (y - g.pad.t) / g.ph) * MAP_MAX;
    const snap = (v) => Math.round(v / 0.0005) * 0.0005;
    setFeedKill(snap(f), snap(k));
  }

  let mapDragging = false;
  el.map.addEventListener('pointerdown', (e) => { mapDragging = true; el.map.setPointerCapture(e.pointerId); mapPick(e); });
  el.map.addEventListener('pointermove', (e) => { if (mapDragging) mapPick(e); });
  const mapEnd = () => { mapDragging = false; };
  el.map.addEventListener('pointerup', mapEnd);
  el.map.addEventListener('pointercancel', mapEnd);

  /* --------------------------------------------------------------- controls */

  el.play.addEventListener('click', () => setRunning(!state.running));
  el.step.addEventListener('click', () => { sim.step(1); state.dirty = true; });
  el.clear.addEventListener('click', () => { sim.clear(); state.dirty = true; });
  el.center.addEventListener('click', () => { sim.clear(); sim.seedCenter(); state.dirty = true; });
  el.random.addEventListener('click', () => { sim.clear(); sim.seedRandom(state.density); state.dirty = true; });

  el.steps.addEventListener('input', () => { state.stepsPerFrame = Number(el.steps.value); el.stepsOut.textContent = el.steps.value; });
  function syncDensity() { el.densityOut.textContent = fmtLocal(el.density.value, 1) + ' %'; }
  el.density.addEventListener('input', () => { state.density = Number(el.density.value) / 100; syncDensity(); });

  for (const p of PRESETS) {
    const o = document.createElement('option');
    o.value = p.id;
    el.preset.appendChild(o);
  }
  const custom = document.createElement('option');
  custom.value = 'custom';
  el.preset.appendChild(custom);
  /** Beschriftet die Vorlagen-Auswahl in der aktuellen Sprache (die Auswahl selbst bleibt erhalten). */
  function labelPresetOptions() {
    for (const o of el.preset.options) {
      const p = PRESETS.find((q) => q.id === o.value);
      o.textContent = p ? I18n.t(p.name) + '  ' + ltr(`(f ${p.feed}, k ${p.kill})`) : I18n.t('preset.custom');
    }
  }
  labelPresetOptions();
  el.preset.addEventListener('change', () => {
    if (el.preset.value === 'custom') return;
    sim.applyPreset(el.preset.value);
    syncFeedKill();
  });

  el.feed.addEventListener('input', () => setFeedKill(Number(el.feed.value), sim.kill));
  el.kill.addEventListener('input', () => setFeedKill(sim.feed, Number(el.kill.value)));
  el.da.addEventListener('input', () => { sim.setParams({ da: el.da.value }); syncParamOutputs(); });
  el.db.addEventListener('input', () => { sim.setParams({ db: el.db.value }); syncParamOutputs(); });
  el.dt.addEventListener('input', () => { sim.setParams({ dt: el.dt.value }); syncParamOutputs(); });

  el.size.addEventListener('change', () => { createSim(Number(el.size.value)); });
  el.wrap.addEventListener('change', () => { sim.setParams({ wrap: el.wrap.checked }); });

  for (const key of Object.keys(PALETTES)) {
    const o = document.createElement('option');
    o.value = key;
    el.palette.appendChild(o);
  }
  function labelPaletteOptions() {
    for (const o of el.palette.options) o.textContent = I18n.t(PALETTES[o.value].name);
  }
  labelPaletteOptions();
  el.palette.value = state.palette;
  el.palette.addEventListener('change', () => { state.palette = el.palette.value; state.dirty = true; });
  el.source.addEventListener('change', () => { state.source = el.source.value; state.dirty = true; });
  el.smooth.addEventListener('change', () => { state.smooth = el.smooth.checked; state.dirty = true; });

  function setBrush(v) {
    state.brush = Math.min(30, Math.max(1, v));
    el.brush.value = state.brush;
    el.brushOut.textContent = state.brush;
    state.dirty = true;
  }
  el.brush.addEventListener('input', () => setBrush(Number(el.brush.value)));

  /* ----------------------------------------------------------------- theme */

  function readStageBg() {
    state.stageBg = getComputedStyle(el.stage).backgroundColor || '#000';
  }

  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    el.theme.textContent = t === 'dark' ? '☾' : '☀';
    try { localStorage.setItem('rd.theme', t); } catch (_) { /* privater Modus o. ä. */ }
    readStageBg();
    state.dirty = true;
    drawMap();
  }
  el.theme.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  try {
    const saved = localStorage.getItem('rd.theme');
    if (saved === 'light' || saved === 'dark') applyTheme(saved);
  } catch (_) { /* ignorieren */ }

  /* -------------------------------------------------------------- keyboard */

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    const tag = (t && t.tagName) || '';
    if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox')) return;
    if (tag === 'BUTTON' && e.key === ' ') return; // der Button selbst reagiert auf Leertaste
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case ' ': e.preventDefault(); setRunning(!state.running); break;
      case 'n': case 'N': sim.step(1); state.dirty = true; break;
      case 'c': case 'C': sim.clear(); state.dirty = true; break;
      case 'r': case 'R': sim.clear(); sim.seedRandom(state.density); state.dirty = true; break;
      case 'm': case 'M': sim.clear(); sim.seedCenter(); state.dirty = true; break;
      case '[': setBrush(state.brush - 1); break;
      case ']': setBrush(state.brush + 1); break;
      default:
        if (e.key >= '1' && e.key <= '8') {
          const p = PRESETS[Number(e.key) - 1];
          if (p) { sim.applyPreset(p); syncFeedKill(); }
        }
    }
  });

  /* --------------------------------------------------------------- sprache */

  // Alles, was JavaScript beschriftet hat, nach einem Sprachwechsel neu setzen. Der Zustand der Simulation bleibt.
  I18n.onChange(() => {
    setRunningLabel();
    labelPresetOptions();
    labelPaletteOptions();
    syncDensity();
    syncFeedKill();          // Name der Vorlage neben der Karte, Karte neu zeichnen
    state.dirty = true;      // Generationszähler in der Zahlenschreibweise der Sprache
  });

  /* ------------------------------------------------------------------ init */

  createSim(Number(el.size.value));
  state.stepsPerFrame = Number(el.steps.value);
  state.density = Number(el.density.value) / 100;
  setBrush(Number(el.brush.value));
  setRunningLabel();
  syncDensity();
  syncFeedKill();
  readStageBg();
  resizeCanvas();
  drawMap();

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => { resizeCanvas(); drawMap(); }).observe(el.stage);
    new ResizeObserver(() => drawMap()).observe(el.map);
  } else {
    window.addEventListener('resize', () => { resizeCanvas(); drawMap(); });
  }
  window.matchMedia('(resolution: 1dppx)').addEventListener?.('change', () => { resizeCanvas(); drawMap(); });

  requestAnimationFrame(loop);
})();
