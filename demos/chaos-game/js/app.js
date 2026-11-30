/* app.js – Oberfläche, Rendering und Eingabe für Chaos-Spiel und L-Systeme.
 * Benötigt i18n.js, lang.js, ifs.js und lsystem.js. Alle sichtbaren Texte kommen aus js/lang.js (I18n.t). */
(function () {
  'use strict';

  /* Sprache zuerst: setzt lang/dir, übersetzt das feste HTML und baut den Umschalter DE | EN | AR. */
  I18n.init();
  const t = I18n.t;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* Zahlen: deutsch 1.000.000 und 1,5 – englisch und arabisch 1,000,000 und 1.5 (immer westliche Ziffern). */
  const numLocale = () => (I18n.lang() === 'de' ? 'de-DE' : 'en-US');
  let fmt = new Intl.NumberFormat(numLocale());
  const fmtDec = (v, d) => v.toLocaleString(numLocale(), { minimumFractionDigits: d, maximumFractionDigits: d });

  /** Wortlaut zu einem Fehler der Rechenmodule: Sie liefern einen Schlüssel (err.key) und Werte (err.params).
   *  Zahlen werden in der Schreibweise der Sprache gesetzt, Regeltext bleibt links nach rechts (Unicode-Isolat). */
  const LRI = String.fromCharCode(0x2066), PDI = String.fromCharCode(0x2069);
  function errorText(err) {
    if (!err || !err.key) return String((err && err.message) || err);
    const vars = {};
    for (const k in err.params) {
      const v = err.params[k];
      vars[k] = typeof v === 'number' ? fmt.format(v) : LRI + v + PDI;
    }
    return t(err.key, vars);
  }

  /* ----------------------------------------------------------------- toast */

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isError ? 4200 : 2600);
  }

  /* -------------------------------------------------------------- Farben */

  const PALETTES = {
    fire: ['#000000', '#3b0a2e', '#8a1c3c', '#d9432b', '#f59e0b', '#fde68a', '#ffffff'],
    ice: ['#000000', '#0c1a3f', '#1e3a8a', '#2563eb', '#22d3ee', '#a5f3fc', '#ffffff'],
    forest: ['#000000', '#052e16', '#166534', '#16a34a', '#4ade80', '#bef264', '#ffffff'],
    rainbow: ['#000000', '#4c1d95', '#2563eb', '#06b6d4', '#22c55e', '#facc15', '#f97316', '#ffffff'],
    mono: ['#000000', '#3b4657', '#8b95a9', '#c9d2e0', '#ffffff']
  };
  const LEAF_STOPS = ['#6b4423', '#8b5a2b', '#a16207', '#65a30d', '#4ade80', '#a3e635'];

  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  /** Farbe an Position t ∈ [0,1] eines Verlaufs aus Hex-Stützstellen → [r,g,b]. */
  function gradientAt(stops, t) {
    t = clamp(t, 0, 1);
    const seg = (stops.length - 1) * t;
    const i = Math.min(stops.length - 2, Math.floor(seg));
    const f = seg - i;
    const a = hexToRgb(stops[i]), b = hexToRgb(stops[i + 1]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  const rgbCss = (c) => 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';

  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function themeIsDark() { return document.documentElement.dataset.theme === 'dark'; }

  /** Hintergrund der Zeichenfläche als [r,g,b]. */
  function worldRgb() {
    const v = cssVar('--world');
    if (/^#/.test(v)) return hexToRgb(v.length === 4 ? '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3] : v);
    return themeIsDark() ? [15, 21, 32] : [255, 255, 255];
  }

  /* ------------------------------------------------------------- Canvas */

  /** Passt ein Canvas an die CSS-Größe und den Device-Pixel-Ratio an. Liefert true, wenn sich die Pixelgröße geändert hat. */
  function fitCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; return true; }
    return false;
  }

  function exportPng(canvas, name) {
    canvas.toBlob((blob) => {
      if (!blob) { toast(t('toast.export.failed'), true); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(t('toast.export.saved', { name: name }));
    }, 'image/png');
  }

  function debounce(fn, ms) {
    let t = 0;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  /* ================================================================== IFS */

  const ifs = {
    canvas: $('cv-ifs'), ctx: null,
    W: 0, H: 0,
    density: null, image: null, buf32: null, logTable: null,
    lut: null, bgPixel: 0,
    maxDensity: 0, count: 0, target: 1e6,
    running: false, done: false, raf: 0,
    rng: null, state: null, maps: null, polygon: null, mode: 'affine',
    tx: null,      // Transformation Welt → Pixel: {sx, sy, ox, oy, minX, minY}
    lastPaint: 0,
    status: 'ready', // Schlüssel status.* – der Wortlaut wird bei jedem Sprachwechsel neu gesetzt
    hudMaps: null    // null (noch kein Lauf), { count } oder { n, r } – ebenfalls sprachabhängig
  };
  ifs.ctx = ifs.canvas.getContext('2d', { alpha: false });

  const LOG_TABLE_SIZE = 1 << 16;
  ifs.logTable = new Float32Array(LOG_TABLE_SIZE);
  for (let i = 0; i < LOG_TABLE_SIZE; i++) ifs.logTable[i] = Math.log1p(i);

  const POINTS_MIN = 1e5, POINTS_MAX = 5e6;
  function sliderToPoints(v) {
    const t = v / 100;
    const p = Math.exp(Math.log(POINTS_MIN) + (Math.log(POINTS_MAX) - Math.log(POINTS_MIN)) * t);
    // Auf „schöne“ Werte runden.
    const mag = Math.pow(10, Math.floor(Math.log10(p)));
    return Math.round(p / (mag / 10)) * (mag / 10);
  }

  function buildLut() {
    const stops = PALETTES[$('ifs-palette').value] || PALETTES.ice;
    const gamma = $('ifs-gamma').value / 100;
    const bg = worldRgb();
    const lut = new Uint32Array(1024);
    const dark = themeIsDark();
    for (let i = 0; i < 1024; i++) {
      const t = Math.pow(i / 1023, gamma);
      let c = gradientAt(stops, t);
      if (!dark) c = [255 - c[0], 255 - c[1], 255 - c[2]]; // helles Design: invertierter Verlauf auf weißem Grund
      // Sanft aus dem Hintergrund ausblenden, damit leere Pixel exakt die Bühnenfarbe tragen.
      const k = Math.min(1, t * 8);
      c = [bg[0] + (c[0] - bg[0]) * k, bg[1] + (c[1] - bg[1]) * k, bg[2] + (c[2] - bg[2]) * k];
      lut[i] = (255 << 24) | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0]);
    }
    ifs.lut = lut;
    ifs.bgPixel = (255 << 24) | (bg[2] << 16) | (bg[1] << 8) | bg[0];
  }

  /* --------------------------------------------------------- Tabelle */

  const COLS = ['a', 'b', 'c', 'd', 'e', 'f', 'p'];

  function addRow(map) {
    const tr = document.createElement('tr');
    const idx = document.createElement('td');
    tr.appendChild(idx);
    for (const k of COLS) {
      const td = document.createElement('td');
      if (k === 'p') td.className = 'p-col';
      const inp = document.createElement('input');
      inp.type = 'number'; inp.step = k === 'p' ? '0.01' : '0.01';
      inp.value = map ? String(+(+map[k]).toFixed(4)) : (k === 'p' ? '0.25' : (k === 'a' || k === 'd' ? '0.5' : '0'));
      inp.dataset.col = k;
      td.appendChild(inp);
      tr.appendChild(td);
    }
    const del = document.createElement('td');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'row-del'; btn.textContent = '×';
    btn.addEventListener('click', () => {
      if ($('ifs-rows').children.length <= 1) { toast(t('toast.map.min'), true); return; }
      tr.remove(); renumberRows(); onMapsChanged();
    });
    del.appendChild(btn);
    tr.appendChild(del);
    $('ifs-rows').appendChild(tr);
    renumberRows();
  }

  /** Nummeriert die Zeilen und setzt deren Beschriftungen (aria-label, Tooltip) in der aktuellen Sprache. */
  function renumberRows() {
    Array.from($('ifs-rows').children).forEach((tr, i) => {
      tr.firstChild.textContent = String(i + 1);
      for (const inp of tr.querySelectorAll('input')) {
        inp.setAttribute('aria-label', t('ifs.coef.aria', { k: inp.dataset.col, n: i + 1 }));
      }
      const btn = tr.querySelector('.row-del');
      btn.title = t('ifs.row.remove');
      btn.setAttribute('aria-label', t('ifs.row.remove'));
    });
  }

  function fillTable(maps) {
    $('ifs-rows').innerHTML = '';
    for (const m of maps) addRow(m);
    updatePSum();
  }

  function readMaps() {
    const maps = [];
    for (const tr of $('ifs-rows').children) {
      const m = {};
      for (const inp of tr.querySelectorAll('input')) {
        const v = parseFloat(inp.value.replace(',', '.'));
        m[inp.dataset.col] = Number.isFinite(v) ? v : 0;
      }
      maps.push(m);
    }
    return maps;
  }

  function updatePSum() {
    const sum = IFS.totalProbability(readMaps());
    $('ifs-psum').textContent = fmtDec(sum, 2);
    $('ifs-psum').parentElement.classList.toggle('bad', Math.abs(sum - 1) > 0.005);
  }

  /* --------------------------------------------------------- Vorlagen */

  /** Füllt eine Vorlagen-Auswahl mit den übersetzten Namen (p.key) und behält die bisherige Auswahl. */
  function buildPresetOptions(sel, presets, customKey) {
    const current = sel.value;
    sel.innerHTML = '';
    for (const p of presets) {
      const o = document.createElement('option');
      o.value = p.id; o.textContent = t(p.key);
      sel.appendChild(o);
    }
    const custom = document.createElement('option');
    custom.value = '__custom'; custom.textContent = t(customKey);
    sel.appendChild(custom);
    if (current) sel.value = current;
  }

  function buildIfsPresets() { buildPresetOptions($('ifs-preset'), IFS.PRESETS, 'preset.ifs.custom'); }

  function applyIfsPreset(id) {
    const p = IFS.PRESETS.find((x) => x.id === id);
    if (!p) return;
    if (p.maps) {
      fillTable(p.maps);
      $('ifs-mode-affine').checked = true;
    } else {
      $('ifs-n').value = p.polygon.n;
      $('ifs-r').value = Math.round(p.polygon.r * 1000);
      $('ifs-norepeat').checked = !!p.polygon.noRepeat;
      $('ifs-mode-polygon').checked = true;
      updatePolygonLabels();
    }
    updateModePanels();
  }

  function updateModePanels() {
    const poly = $('ifs-mode-polygon').checked;
    $('ifs-affine-panel').hidden = poly;
    $('ifs-polygon-panel').hidden = !poly;
  }

  function updatePolygonLabels() {
    $('ifs-n-out').textContent = $('ifs-n').value;
    $('ifs-r-out').textContent = fmtDec($('ifs-r').value / 1000, 3);
  }

  /* --------------------------------------------------------- Lauf */

  function currentSeed() {
    const raw = $('ifs-seed').value.trim();
    if (raw === '') {
      const s = Math.floor(Math.random() * 1e9);
      $('ifs-seed').value = String(s);
      return s;
    }
    const n = parseInt(raw, 10);
    if (Number.isFinite(n)) return n >>> 0;
    // Beliebiger Text → Hash
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function generatePoints(n, rng, state) {
    if (ifs.mode === 'polygon') {
      return IFS.polygonChaosGame(ifs.polygon.n, ifs.polygon.r, n, rng, ifs.polygon.noRepeat, state);
    }
    return IFS.iterate(ifs.maps, n, rng, 0, state);
  }

  /** Startet den Lauf von vorn: Parameter lesen, Hülle bestimmen, Puffer leeren. */
  function startIfs() {
    stopIfs();
    fitCanvas(ifs.canvas);
    ifs.W = ifs.canvas.width; ifs.H = ifs.canvas.height;
    ifs.mode = $('ifs-mode-polygon').checked ? 'polygon' : 'affine';
    ifs.target = sliderToPoints(+$('ifs-points').value);

    if (ifs.mode === 'affine') {
      const maps = readMaps();
      if (!maps.length) { toast(t('toast.map.none'), true); return; }
      if (!(IFS.totalProbability(maps) > 0)) { toast(t('toast.prob.zero'), true); return; }
      ifs.maps = maps;
      ifs.hudMaps = { count: maps.length };
    } else {
      ifs.polygon = { n: +$('ifs-n').value, r: $('ifs-r').value / 1000, noRepeat: $('ifs-norepeat').checked };
      ifs.hudMaps = { n: ifs.polygon.n, r: ifs.polygon.r };
    }
    renderHudMaps();

    const seed = currentSeed();
    // Warm-up mit eigenem Generator für die Hülle, damit der Hauptlauf mit dem reinen Seed beginnt.
    const warmState = ifs.mode === 'polygon' ? {} : { x: 0, y: 0 };
    const warm = generatePoints(5000, IFS.mulberry32(seed ^ 0x5bd1e995), warmState);
    let b = IFS.bounds(warm);
    if (!(b.width > 0) && !(b.height > 0)) { toast(t('toast.collapse'), true); }
    b = IFS.padBounds(b, 0.04);
    const pad = 0.03;
    const scale = Math.min((ifs.W * (1 - 2 * pad)) / b.width, (ifs.H * (1 - 2 * pad)) / b.height);
    ifs.tx = {
      minX: b.minX, minY: b.minY, s: scale,
      ox: (ifs.W - b.width * scale) / 2,
      oy: (ifs.H - b.height * scale) / 2
    };

    ifs.rng = IFS.mulberry32(seed);
    ifs.state = ifs.mode === 'polygon' ? {} : { x: 0, y: 0 };
    // Einschwingen (verworfene Punkte).
    generatePoints(50, ifs.rng, ifs.state);

    const n = ifs.W * ifs.H;
    if (!ifs.density || ifs.density.length !== n) {
      ifs.density = new Uint32Array(n);
      ifs.image = ifs.ctx.createImageData(ifs.W, ifs.H);
      ifs.buf32 = new Uint32Array(ifs.image.data.buffer);
    } else {
      ifs.density.fill(0);
    }
    buildLut();
    ifs.maxDensity = 0; ifs.count = 0; ifs.done = false;
    ifs.running = true;
    setIfsStatus('running');
    ifs.raf = requestAnimationFrame(ifsFrame);
  }

  function stopIfs() {
    ifs.running = false;
    cancelAnimationFrame(ifs.raf);
    if (ifs.count > 0 && !ifs.done) setIfsStatus('paused');
  }

  /** Status des Laufs: 'ready' | 'running' | 'paused' | 'done'. Gemerkt wird der Schlüssel, nicht der Wortlaut. */
  function setIfsStatus(status) {
    ifs.status = status;
    renderIfsStatus();
  }

  function renderIfsStatus() {
    const running = ifs.status === 'running';
    const el = $('ifs-hud-status');
    el.textContent = t('status.' + ifs.status, { n: fmt.format(ifs.count) });
    el.classList.toggle('running', running);
    $('ifs-run').textContent = t(running ? 'btn.redraw' : 'btn.draw');
  }

  /** HUD-Feld „Abbildungen“: Anzahl der Abbildungen oder Beschreibung des Polygons. */
  function renderHudMaps() {
    const h = ifs.hudMaps;
    $('ifs-hud-maps').textContent = !h ? '–'
      : h.count != null ? String(h.count)
        : t('hud.polygon', { n: h.n, r: fmtDec(h.r, 3) });
  }

  let chunk = 20000;
  function ifsFrame() {
    if (!ifs.running) return;
    const t0 = performance.now();
    const budgetMs = 14;
    const { minX, minY, s, ox, oy } = ifs.tx;
    const W = ifs.W, H = ifs.H, density = ifs.density;
    let max = ifs.maxDensity;

    while (ifs.count < ifs.target && performance.now() - t0 < budgetMs) {
      const n = Math.min(chunk, ifs.target - ifs.count);
      const pts = generatePoints(n, ifs.rng, ifs.state);
      for (let i = 0; i < pts.length; i += 2) {
        const px = ((pts[i] - minX) * s + ox) | 0;
        const py = (H - 1 - ((pts[i + 1] - minY) * s + oy)) | 0;
        if (px >= 0 && px < W && py >= 0 && py < H) {
          const v = ++density[py * W + px];
          if (v > max) max = v;
        }
      }
      ifs.count += n;
    }
    ifs.maxDensity = max;
    paintDensity();
    $('ifs-hud-points').textContent = fmt.format(ifs.count);

    if (ifs.count >= ifs.target) {
      ifs.running = false; ifs.done = true;
      setIfsStatus('done');
      return;
    }
    ifs.raf = requestAnimationFrame(ifsFrame);
  }

  function paintDensity() {
    const density = ifs.density, buf = ifs.buf32, lut = ifs.lut, logT = ifs.logTable, bg = ifs.bgPixel;
    const max = ifs.maxDensity;
    const inv = max > 0 ? 1023 / Math.log1p(max) : 0;
    for (let i = 0, n = density.length; i < n; i++) {
      const v = density[i];
      if (v === 0) { buf[i] = bg; continue; }
      const l = v < LOG_TABLE_SIZE ? logT[v] : Math.log1p(v);
      buf[i] = lut[(l * inv) | 0];
    }
    ifs.ctx.putImageData(ifs.image, 0, 0);
  }

  /** Nur neu einfärben (Palette/Gamma/Theme geändert) – ohne die Punkte neu zu berechnen. */
  function repaintIfs() {
    if (!ifs.density) return;
    buildLut();
    paintDensity();
  }

  const onMapsChanged = debounce(() => {
    updatePSum();
    if ($('ifs-preset').value !== '__custom') $('ifs-preset').value = '__custom';
    if ($('ifs-auto').checked) startIfs();
  }, 450);

  const onIfsParamChanged = debounce(() => { if ($('ifs-auto').checked) startIfs(); }, 350);

  /* ------------------------------------------------------- IFS Ereignisse */

  $('ifs-run').addEventListener('click', startIfs);
  $('ifs-stop').addEventListener('click', () => { if (ifs.running) stopIfs(); else toast(t('toast.idle')); });
  $('ifs-export').addEventListener('click', () => {
    if (!ifs.count) { toast(t('toast.empty'), true); return; }
    exportPng(ifs.canvas, t('file.ifs') + '-' + ($('ifs-preset').value.replace('__', '')) + '-seed' + $('ifs-seed').value.trim() + '.png');
  });
  $('ifs-points').addEventListener('input', () => {
    const p = sliderToPoints(+$('ifs-points').value);
    $('ifs-points-out').textContent = fmt.format(p);
    ifs.target = p;
    // Läuft ein Lauf, wird das Ziel live angepasst; ist er fertig und das Ziel höher, wird fortgesetzt.
    if (ifs.done && p > ifs.count) { ifs.done = false; ifs.running = true; setIfsStatus('running'); ifs.raf = requestAnimationFrame(ifsFrame); }
  });
  $('ifs-seed').addEventListener('change', onIfsParamChanged);
  $('ifs-seed-random').addEventListener('click', () => {
    $('ifs-seed').value = String(Math.floor(Math.random() * 1e9));
    startIfs();
  });
  $('ifs-palette').addEventListener('change', repaintIfs);
  function updateGammaLabel() {
    $('ifs-gamma-out').textContent = fmtDec($('ifs-gamma').value / 100, 1);
  }
  $('ifs-gamma').addEventListener('input', () => {
    updateGammaLabel();
    repaintIfs();
  });
  $('ifs-preset').addEventListener('change', () => {
    const id = $('ifs-preset').value;
    if (id === '__custom') return;
    applyIfsPreset(id);
    startIfs();
  });
  for (const r of document.querySelectorAll('input[name="ifs-mode"]')) {
    r.addEventListener('change', () => { updateModePanels(); if ($('ifs-auto').checked) startIfs(); });
  }
  $('ifs-rows').addEventListener('input', onMapsChanged);
  $('ifs-add-row').addEventListener('click', () => { addRow(null); updatePSum(); $('ifs-preset').value = '__custom'; });
  $('ifs-normalize').addEventListener('click', () => {
    const maps = IFS.normalize(readMaps());
    Array.from($('ifs-rows').children).forEach((tr, i) => {
      tr.querySelector('input[data-col="p"]').value = String(+maps[i].p.toFixed(4));
    });
    updatePSum();
    toast(t('toast.normalized'));
    if ($('ifs-auto').checked) startIfs();
  });
  for (const id of ['ifs-n', 'ifs-r']) {
    $(id).addEventListener('input', () => { updatePolygonLabels(); $('ifs-preset').value = '__custom'; onIfsParamChanged(); });
  }
  $('ifs-norepeat').addEventListener('change', () => { $('ifs-preset').value = '__custom'; onIfsParamChanged(); });

  /* ============================================================== L-System */

  const ls = {
    canvas: $('cv-lsys'), ctx: null,
    segments: null, str: '',
    seed: 1,
    ms: null,        // Dauer des letzten Zeichnens in Millisekunden (für die Anzeige nach einem Sprachwechsel)
    suppressPresetReset: false
  };
  ls.ctx = ls.canvas.getContext('2d');

  const LS_WARN = 300000, LS_MAX = 2500000;

  function buildLsPresets() { buildPresetOptions($('ls-preset'), LSystem.PRESETS, 'preset.ls.custom'); }

  function applyLsPreset(id) {
    const p = LSystem.PRESETS.find((x) => x.id === id);
    if (!p) return;
    ls.suppressPresetReset = true;
    $('ls-axiom').value = p.axiom;
    $('ls-rules').value = p.rules;
    $('ls-angle').value = p.angle;
    $('ls-heading').value = p.heading;
    $('ls-iter').value = p.iterations;
    $('ls-iter-out').textContent = p.iterations;
    if (p.plant) { $('ls-color').value = 'depth'; $('ls-width-depth').checked = true; }
    else { if ($('ls-color').value === 'depth') $('ls-color').value = 'order'; $('ls-width-depth').checked = false; }
    ls.suppressPresetReset = false;
    updateLsEstimate();
  }

  function lsGrammar() {
    const axiom = $('ls-axiom').value.replace(/\s+/g, '');
    let rules;
    try {
      rules = LSystem.parseRules($('ls-rules').value);
      $('ls-rules').classList.remove('invalid');
    } catch (err) {
      $('ls-rules').classList.add('invalid');
      throw err;
    }
    return { axiom, rules, iterations: +$('ls-iter').value, angle: +$('ls-angle').value || 0, heading: +$('ls-heading').value || 0 };
  }

  function updateLsEstimate() {
    const out = $('ls-estimate');
    let g;
    try { g = lsGrammar(); } catch (err) { out.textContent = errorText(err); out.className = 'note small error'; return false; }
    const est = LSystem.estimateLength(g.axiom, g.rules, g.iterations);
    let text = t('ls.est', { n: g.iterations, len: fmt.format(est) });
    let cls = 'note small';
    if (est > LS_MAX) { text += t('ls.est.toolong', { max: fmt.format(LS_MAX) }); cls += ' error'; }
    else if (est > LS_WARN) { text += t('ls.est.warn'); cls += ' warn'; }
    out.textContent = text;
    out.className = cls;
    return est <= LS_MAX;
  }

  function drawLSystem() {
    let g;
    try { g = lsGrammar(); } catch (err) { toast(errorText(err), true); return; }
    if (!g.axiom) { toast(t('toast.axiom'), true); return; }
    const est = LSystem.estimateLength(g.axiom, g.rules, g.iterations);
    if (est > LS_MAX) { toast(t('toast.toolong', { len: fmt.format(est) }), true); return; }

    const t0 = performance.now();
    let str;
    try {
      str = LSystem.expand(g.axiom, g.rules, g.iterations, { rng: IFS.mulberry32(ls.seed), maxLength: LS_MAX * 1.2 });
    } catch (err) { toast(errorText(err), true); return; }
    const segments = LSystem.turtle(str, { angle: g.angle, heading: g.heading, step: 1 });
    ls.str = str; ls.segments = segments;

    renderLSystem();
    ls.ms = performance.now() - t0;
    renderLsHud();
    if (!segments.length) toast(t('toast.nodraw'), true);
  }

  /** HUD der L-Systeme: Zahlen in der Schreibweise der aktuellen Sprache. */
  function renderLsHud() {
    const segs = ls.segments;
    $('ls-hud-length').textContent = fmt.format(ls.str.length);
    $('ls-hud-segments').textContent = fmt.format(segs ? segs.length : 0);
    $('ls-hud-depth').textContent = String((segs && segs.maxDepth) || 0);
    $('ls-hud-time').textContent = ls.ms == null ? '' : fmtDec(ls.ms, 0) + ' ms';
  }

  function renderLSystem() {
    fitCanvas(ls.canvas);
    const ctx = ls.ctx, W = ls.canvas.width, H = ls.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = rgbCss(worldRgb());
    ctx.fillRect(0, 0, W, H);
    const segs = ls.segments;
    if (!segs || !segs.length) return;

    const bb = LSystem.boundingBox(segs);
    const pad = 0.06;
    const bw = bb.width || 1, bh = bb.height || 1;
    const scale = Math.min((W * (1 - 2 * pad)) / bw, (H * (1 - 2 * pad)) / bh);
    const ox = (W - bw * scale) / 2 - bb.minX * scale;
    const oy = (H - bh * scale) / 2 + bb.maxY * scale; // y wird gespiegelt

    const dpr = window.devicePixelRatio || 1;
    const baseWidth = ($('ls-linewidth').value / 10) * dpr;
    const widthByDepth = $('ls-width-depth').checked;
    const mode = $('ls-color').value;
    const stops = PALETTES[$('ls-palette').value] || PALETTES.ice;
    const dark = themeIsDark();
    const maxDepth = Math.max(1, segs.maxDepth || 0);
    const accent = cssVar('--accent') || '#4f8cff';

    // Segmente nach (Farbeimer, Tiefe) gruppieren – ein Pfad je Gruppe hält die Zahl der stroke()-Aufrufe klein.
    const BUCKETS = 48;
    const groups = new Map();
    const n = segs.length;
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const depth = widthByDepth ? Math.min(s.depth, 63) : 0;
      let bucket = 0;
      if (mode === 'order') bucket = Math.min(BUCKETS - 1, Math.floor((i / n) * BUCKETS));
      else if (mode === 'depth') bucket = Math.min(BUCKETS - 1, Math.floor((s.depth / maxDepth) * (BUCKETS - 1)));
      const key = bucket * 64 + depth;
      let g = groups.get(key);
      if (!g) { g = { bucket, depth, segs: [] }; groups.set(key, g); }
      g.segs.push(s);
    }

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const keys = Array.from(groups.keys()).sort((a, b) => a - b);
    for (const key of keys) {
      const g = groups.get(key);
      let color;
      if (mode === 'mono') color = accent;
      else if (mode === 'depth') color = rgbCss(gradientAt(LEAF_STOPS, g.bucket / (BUCKETS - 1)));
      else {
        // Verlauf nutzt den mittleren, kräftigen Teil der Palette (ohne Schwarz/Weiß an den Enden).
        let c = gradientAt(stops, 0.25 + 0.6 * (g.bucket / (BUCKETS - 1)));
        if (!dark) c = [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75];
        color = rgbCss(c);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = widthByDepth ? Math.max(0.5 * dpr, baseWidth * Math.pow(0.78, g.depth)) : baseWidth;
      ctx.beginPath();
      for (const s of g.segs) {
        ctx.moveTo(s.x1 * scale + ox, oy - s.y1 * scale);
        ctx.lineTo(s.x2 * scale + ox, oy - s.y2 * scale);
      }
      ctx.stroke();
    }
  }

  const onLsGrammarChanged = debounce(() => {
    if (!ls.suppressPresetReset && $('ls-preset').value !== '__custom') $('ls-preset').value = '__custom';
    const ok = updateLsEstimate();
    if (ok && $('ls-auto').checked) drawLSystem();
  }, 400);

  /* -------------------------------------------------------- LS Ereignisse */

  $('ls-run').addEventListener('click', () => { updateLsEstimate(); drawLSystem(); });
  $('ls-reroll').addEventListener('click', () => { ls.seed = Math.floor(Math.random() * 1e9); drawLSystem(); });
  $('ls-export').addEventListener('click', () => {
    if (!ls.segments || !ls.segments.length) { toast(t('toast.empty'), true); return; }
    exportPng(ls.canvas, t('file.ls') + '-' + $('ls-preset').value.replace('__', '') + '.png');
  });
  $('ls-preset').addEventListener('change', () => {
    const id = $('ls-preset').value;
    if (id === '__custom') return;
    applyLsPreset(id);
    drawLSystem();
  });
  for (const id of ['ls-axiom', 'ls-rules', 'ls-angle', 'ls-heading']) $(id).addEventListener('input', onLsGrammarChanged);
  $('ls-iter').addEventListener('input', () => {
    $('ls-iter-out').textContent = $('ls-iter').value;
    onLsGrammarChanged();
  });
  for (const id of ['ls-color', 'ls-palette', 'ls-width-depth']) $(id).addEventListener('change', renderLSystem);
  function updateLineWidthLabel() {
    $('ls-linewidth-out').textContent = fmtDec($('ls-linewidth').value / 10, 1) + ' px';
  }
  $('ls-linewidth').addEventListener('input', () => {
    updateLineWidthLabel();
    renderLSystem();
  });

  /* ================================================================= Tabs */

  let activeTab = 'ifs';
  function showTab(name) {
    activeTab = name;
    const isIfs = name === 'ifs';
    $('tab-ifs').classList.toggle('active', isIfs); $('tab-ifs').setAttribute('aria-selected', String(isIfs));
    $('tab-lsys').classList.toggle('active', !isIfs); $('tab-lsys').setAttribute('aria-selected', String(!isIfs));
    $('side-ifs').hidden = !isIfs; $('side-lsys').hidden = isIfs;
    $('cv-ifs').hidden = !isIfs; $('cv-lsys').hidden = isIfs;
    $('hud-ifs').hidden = !isIfs; $('hud-lsys').hidden = isIfs;
    try { localStorage.setItem('chaos-game.tab', name); } catch (e) { /* privater Modus */ }
    if (isIfs) {
      if (!ifs.count) startIfs();
      else if (fitCanvas(ifs.canvas)) startIfs();
      else paintDensity();
    } else {
      if (!ls.segments) drawLSystem();
      else renderLSystem();
    }
  }
  $('tab-ifs').addEventListener('click', () => showTab('ifs'));
  $('tab-lsys').addEventListener('click', () => showTab('lsys'));

  /* ================================================================ Theme */

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0b0f17' : '#f3f5f9';
    try { localStorage.setItem('chaos-game.theme', theme); } catch (e) { /* ignorieren */ }
    repaintIfs();
    if (ls.segments) renderLSystem();
  }
  $('btn-theme').addEventListener('click', () => applyTheme(themeIsDark() ? 'light' : 'dark'));

  /* =============================================================== Resize */

  const onResize = debounce(() => {
    if (activeTab === 'ifs') { if (fitCanvas(ifs.canvas) && ifs.count) startIfs(); }
    else renderLSystem();
  }, 150);
  new ResizeObserver(onResize).observe($('stage'));
  window.addEventListener('resize', onResize);

  /* ================================================================ Start */

  /** Setzt alle Zahlen-Anzeigen, die nicht an einem Lauf hängen, in der Schreibweise der aktuellen Sprache. */
  function refreshNumberLabels() {
    $('ifs-points-out').textContent = fmt.format(sliderToPoints(+$('ifs-points').value));
    updateGammaLabel();
    updatePolygonLabels();
    updatePSum();
    updateLineWidthLabel();
  }

  /* Sprachwechsel: Das feste HTML hat I18n schon übersetzt; hier folgt alles, was JavaScript gesetzt hat.
   * Der Zustand (Punkte, Tabelle, Grammatik, Zeichnung) bleibt unberührt, es wird nichts neu berechnet. */
  I18n.onChange(() => {
    fmt = new Intl.NumberFormat(numLocale());
    buildIfsPresets();
    buildLsPresets();
    renumberRows();
    refreshNumberLabels();
    renderIfsStatus();
    renderHudMaps();
    $('ifs-hud-points').textContent = fmt.format(ifs.count);
    renderLsHud();
    updateLsEstimate();
    $('toast').classList.remove('show');
  });

  buildIfsPresets();
  buildLsPresets();
  refreshNumberLabels();
  renderIfsStatus();
  applyIfsPreset('fern');
  $('ifs-preset').value = 'fern';
  applyLsPreset('plant');
  $('ls-preset').value = 'plant';

  let theme = 'dark', tab = 'ifs';
  try {
    theme = localStorage.getItem('chaos-game.theme') || 'dark';
    tab = localStorage.getItem('chaos-game.tab') || 'ifs';
  } catch (e) { /* ignorieren */ }
  document.documentElement.dataset.theme = theme;
  $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
  showTab(tab === 'lsys' ? 'lsys' : 'ifs');
})();
