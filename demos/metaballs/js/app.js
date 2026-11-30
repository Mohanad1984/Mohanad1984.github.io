/* app.js – UI, Rendering und Eingabe für Marching Squares und Metaballs.
 * Benötigt i18n.js, lang.js (Texte in Deutsch, Englisch, Arabisch) und marching.js. */
(function () {
  'use strict';

  const M = window.Marching;
  const I18n = window.I18n;
  I18n.init(); // Sprache festlegen, bevor die ersten Texte gesetzt werden

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  /* Dezimalkomma nur auf Deutsch; Englisch und Arabisch mit Punkt, immer westliche Ziffern. */
  const fmt = (v, d = 2) => {
    const s = Number(v).toFixed(d);
    return I18n.lang() === 'de' ? s.replace('.', ',') : s;
  };
  const fmtInt = (n) => n.toLocaleString(I18n.lang() === 'de' ? 'de-DE' : 'en-US');
  const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /** Text mit HTML aus dem Wörterbuch; die eingesetzten Werte werden vorher maskiert. */
  function tHtml(key, vars) {
    const safe = {};
    for (const k in (vars || {})) safe[k] = escHtml(vars[k]);
    return I18n.t(key, safe);
  }

  const THEME_KEY = 'metaballs.theme';
  const MAX_BALLS = 30;
  const PAINT_STEP = 4; // Abstand der Malfeld-Stützstellen in CSS-Pixeln

  /* ----------------------------------------------------------------- state */

  const state = {
    running: false,
    t: 0,
    source: 'metaballs',
    cell: 8,
    iso: 1,
    multi: false,
    levels: 6,
    interp: true,
    saddle: 'center',
    pad: true,
    showGrid: false,
    showCases: false,
    showHeat: false,
    palette: 'viridis',
    showSegments: true,
    showFill: true,
    showBalls: true,
    // Metaballs
    balls: [],
    count: 6,
    radius: 50,
    speed: 1,
    formula: 'squared',
    // Wellen
    waveA: 0.03,
    waveB: 0.03,
    // Eigene Funktion
    exprText: 'sin(x*0.02)+cos(y*0.02)',
    exprFn: null,
    exprError: null, // { key, params } – Wortlaut kommt aus dem Wörterbuch
    // Malen
    brush: 40
  };

  const canvas = $('field');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  let W = 0, H = 0, dpr = 1;
  let needsRender = true;
  let fieldBuf = null;
  let paint = null;           // { w, h, data: Float32Array }
  let heatCanvas = null, heatCtx = null, heatImage = null;
  let colors = {};
  let msAvg = 0;
  let lastResult = { levels: [] }; // für den SVG-Export
  let toastTimer = 0;

  /* ---------------------------------------------------------------- theme */

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const get = (n) => cs.getPropertyValue(n).trim();
    colors = {
      world: get('--world'), grid: get('--gridline'), iso: get('--iso'), isoFill: get('--iso-fill'),
      dotIn: get('--dot-in'), dotOut: get('--dot-out'), ball: get('--ball'), caseText: get('--case-text'),
      text: get('--text'), muted: get('--muted')
    };
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* privater Modus */ }
    readColors();
    needsRender = true;
  }

  /* Farbe (Hex oder rgba) mit neuer Deckkraft – nutzt den Canvas-Parser. */
  const probeCtx = document.createElement('canvas').getContext('2d');
  function withAlpha(color, a) {
    probeCtx.fillStyle = color;
    const s = probeCtx.fillStyle;
    if (s[0] === '#') {
      const r = parseInt(s.slice(1, 3), 16), g = parseInt(s.slice(3, 5), 16), b = parseInt(s.slice(5, 7), 16);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    }
    const m = s.match(/[\d.]+/g);
    return m ? 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',' + a + ')' : s;
  }

  /* -------------------------------------------------------------- paletten */

  const PALETTES = {
    viridis: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
    inferno: ['#000004', '#420a68', '#932667', '#dd513a', '#fca50a', '#fcffa4'],
    cool: ['#1e3a8a', '#3b82f6', '#e5e7eb', '#f97316', '#b91c1c'],
    gray: ['#101418', '#e6eaf2']
  };
  const lutCache = {};
  function lut(name) {
    if (lutCache[name]) return lutCache[name];
    const stops = (PALETTES[name] || PALETTES.viridis).map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    const out = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const p = (i / 255) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(p)), f = p - k;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f;
    }
    return (lutCache[name] = out);
  }
  function levelColor(i, k) {
    if (k <= 1) return colors.iso;
    const hue = 220 - 220 * (i / (k - 1));
    return 'hsl(' + hue + ' 85% 60%)';
  }

  /* ----------------------------------------------------------------- bälle */

  function randomBall(r) {
    const m = Math.min(r, W / 2, H / 2);
    const ang = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 80;
    const b = new M.Ball(m + Math.random() * (W - 2 * m), m + Math.random() * (H - 2 * m), Math.cos(ang) * sp, Math.sin(ang) * sp, r);
    b.rk = r / state.radius; // Faktor relativ zum Radius-Regler
    return b;
  }

  function resetBalls() {
    state.balls = [];
    for (let i = 0; i < state.count; i++) state.balls.push(randomBall(state.radius * (0.7 + Math.random() * 0.6)));
  }

  function syncBallCount() {
    while (state.balls.length > state.count) state.balls.pop();
    while (state.balls.length < state.count) state.balls.push(randomBall(state.radius * (0.7 + Math.random() * 0.6)));
  }

  function applyRadius() {
    for (const b of state.balls) b.r = Math.max(4, state.radius * (b.rk || 1));
  }

  function addBall(x, y) {
    if (state.balls.length >= MAX_BALLS) { toast('toast.max', { n: MAX_BALLS }); return; }
    const b = randomBall(state.radius * (0.7 + Math.random() * 0.6));
    if (x !== undefined) { b.x = x; b.y = y; }
    state.balls.push(b);
    state.count = state.balls.length;
    syncControls();
    needsRender = true;
  }

  function removeBall(index) {
    if (state.balls.length <= 1) { toast('toast.min'); return; }
    state.balls.splice(index === undefined ? state.balls.length - 1 : index, 1);
    state.count = state.balls.length;
    syncControls();
    needsRender = true;
  }

  function ballAt(x, y) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= Math.max(b.r, 14) && d < bestD) { best = i; bestD = d; }
    }
    return best;
  }

  /* -------------------------------------------------------------- malfeld */

  function ensurePaint() {
    const w = Math.floor(W / PAINT_STEP) + 2, h = Math.floor(H / PAINT_STEP) + 2;
    if (paint && paint.w === w && paint.h === h) return;
    const data = new Float32Array(w * h);
    if (paint) {
      // altes Feld bilinear übernehmen
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = paintSample(i * PAINT_STEP, j * PAINT_STEP);
    }
    paint = { w, h, data };
  }

  function paintSample(x, y) {
    if (!paint) return 0;
    const gx = clamp(x / PAINT_STEP, 0, paint.w - 1.0001), gy = clamp(y / PAINT_STEP, 0, paint.h - 1.0001);
    const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const d = paint.data, w = paint.w, k = j * w + i;
    const top = d[k] * (1 - fx) + d[k + 1] * fx;
    const bot = d[k + w] * (1 - fx) + d[k + w + 1] * fx;
    return top * (1 - fy) + bot * fy;
  }

  function paintAt(x, y, sign) {
    ensurePaint();
    const sigma = state.brush / 2, reach = sigma * 3;
    const i0 = Math.max(0, Math.floor((x - reach) / PAINT_STEP)), i1 = Math.min(paint.w - 1, Math.ceil((x + reach) / PAINT_STEP));
    const j0 = Math.max(0, Math.floor((y - reach) / PAINT_STEP)), j1 = Math.min(paint.h - 1, Math.ceil((y + reach) / PAINT_STEP));
    const inv = 1 / (2 * sigma * sigma);
    for (let j = j0; j <= j1; j++) {
      const dy = j * PAINT_STEP - y;
      for (let i = i0; i <= i1; i++) {
        const dx = i * PAINT_STEP - x;
        const k = j * paint.w + i;
        paint.data[k] = clamp(paint.data[k] + sign * 0.08 * Math.exp(-(dx * dx + dy * dy) * inv), -3, 3);
      }
    }
    needsRender = true;
  }

  function clearPaint() {
    if (paint) paint.data.fill(0);
    needsRender = true;
  }

  /* -------------------------------------------------------- eigene funktion */

  /** Macht aus einem Fehler von compileExpression (stabiler Schlüssel in e.code) einen Wörterbuch-Eintrag. */
  function exprErrorFrom(e) {
    if (e && e.code && I18n.has(e.code)) {
      const params = Object.assign({}, e.params);
      if (e.code === 'expr.name') params.allowed = M.VAR_NAMES.join(' ') + ', ' + M.MATH_NAMES.join(' ');
      return { key: e.code, params };
    }
    return { key: 'expr.runtime', params: { msg: e && e.message ? e.message : String(e) } };
  }

  /** Zeigt die aktuelle Fehlermeldung in der gewählten Sprache (auch nach einem Sprachwechsel). */
  function showExprError() {
    const el = $('expr-error');
    if (!state.exprError) { el.textContent = ''; return; }
    el.innerHTML = tHtml(state.exprError.key, state.exprError.params);
  }

  function applyExpression(text, silent) {
    const input = $('expr');
    try {
      state.exprFn = M.compileExpression(text);
      state.exprText = text;
      state.exprError = null;
      input.classList.remove('invalid');
      showExprError();
      needsRender = true;
      return true;
    } catch (e) {
      state.exprError = exprErrorFrom(e);
      showExprError();
      if (!silent) { input.classList.remove('invalid'); void input.offsetWidth; input.classList.add('invalid'); }
      return false;
    }
  }

  /* ----------------------------------------------------------- berechnung */

  function gridDims() {
    const cols = Math.max(1, Math.ceil(W / state.cell)), rows = Math.max(1, Math.ceil(H / state.cell));
    const pad = state.pad ? 1 : 0;
    return { cols, rows, pad, fc: cols + 2 * pad, fr: rows + 2 * pad, ox: -pad * state.cell, oy: -pad * state.cell };
  }

  function computeField(g) {
    const n = (g.fc + 1) * (g.fr + 1);
    if (!fieldBuf || fieldBuf.length !== n) fieldBuf = new Float32Array(n);
    const c = state.cell;
    let f = fieldBuf;
    switch (state.source) {
      case 'metaballs':
        f = M.metaballField(state.balls, g.fc, g.fr, c, state.formula, g.ox, g.oy, fieldBuf);
        break;
      case 'waves': {
        const a = state.waveA, b = state.waveB;
        f = M.sampleField((x, y, t) => Math.sin(x * a + t) * Math.cos(y * b + t), g.fc, g.fr, c, state.t, g.ox, g.oy, fieldBuf);
        break;
      }
      case 'custom': {
        const fn = state.exprFn;
        if (!fn) { fieldBuf.fill(0); break; }
        try {
          f = M.sampleField((x, y, t) => fn(x, y, t, W, H), g.fc, g.fr, c, state.t, g.ox, g.oy, fieldBuf);
        } catch (e) {
          fieldBuf.fill(0);
          const known = state.exprError;
          if (!known || known.key !== 'expr.runtime' || known.params.msg !== e.message) {
            state.exprError = { key: 'expr.runtime', params: { msg: e.message } };
            showExprError();
          }
        }
        break;
      }
      case 'paint':
        ensurePaint();
        f = M.sampleField((x, y) => paintSample(x, y), g.fc, g.fr, c, 0, g.ox, g.oy, fieldBuf);
        break;
    }
    return f;
  }

  /* Robuste Spannweite (2-%- und 98-%-Quantil) aus dem sichtbaren Teil des Feldes. */
  function fieldRange(f, g) {
    const w = g.fc + 1;
    const vals = [];
    const step = Math.max(1, Math.floor(((g.cols + 1) * (g.rows + 1)) / 3000));
    let k = 0;
    for (let j = g.pad; j <= g.rows + g.pad; j++) {
      for (let i = g.pad; i <= g.cols + g.pad; i++) {
        if (k++ % step) continue;
        const v = f[j * w + i];
        if (Number.isFinite(v)) vals.push(v);
      }
    }
    if (!vals.length) return { lo: 0, hi: 1 };
    vals.sort((a, b) => a - b);
    const lo = vals[Math.floor(vals.length * 0.02)], hi = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.98))];
    return { lo, hi: hi > lo ? hi : lo + 1 };
  }

  function isoLevels(range) {
    if (!state.multi) return [state.iso];
    const k = state.levels, out = [];
    for (let i = 0; i < k; i++) out.push(range.lo + (range.hi - range.lo) * (i + 1) / (k + 1));
    return out;
  }

  /* Randring auf einen Wert weit unter allen Levels setzen, damit Konturen am Rand schließen. */
  function padField(f, g, levels, range) {
    if (!g.pad) return;
    const minLevel = Math.min(...levels);
    const v = minLevel - 1000 * (Math.abs(range.hi - range.lo) + Math.abs(minLevel) + 1);
    const w = g.fc + 1, h = g.fr + 1;
    for (let i = 0; i < w; i++) { f[i] = v; f[(h - 1) * w + i] = v; }
    for (let j = 0; j < h; j++) { f[j * w] = v; f[j * w + w - 1] = v; }
  }

  /* -------------------------------------------------------------- zeichnen */

  function drawHeat(f, g, range) {
    const w = g.cols + 1, h = g.rows + 1;
    if (!heatCanvas) { heatCanvas = document.createElement('canvas'); heatCtx = heatCanvas.getContext('2d'); }
    if (heatCanvas.width !== w || heatCanvas.height !== h) {
      heatCanvas.width = w; heatCanvas.height = h;
      heatImage = heatCtx.createImageData(w, h);
    }
    const px = heatImage.data, L = lut(state.palette);
    const fw = g.fc + 1, scale = 255 / (range.hi - range.lo);
    let p = 0;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const v = f[(j + g.pad) * fw + i + g.pad];
        const idx = clamp(Math.round((v - range.lo) * scale), 0, 255) * 3;
        px[p++] = L[idx]; px[p++] = L[idx + 1]; px[p++] = L[idx + 2]; px[p++] = 255;
      }
    }
    heatCtx.putImageData(heatImage, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.9;
    const c = state.cell;
    ctx.drawImage(heatCanvas, -c / 2, -c / 2, w * c, h * c);
    ctx.restore();
  }

  function drawGrid(f, g, iso) {
    const c = state.cell;
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= g.cols; i++) { ctx.moveTo(i * c + 0.5, 0); ctx.lineTo(i * c + 0.5, H); }
    for (let j = 0; j <= g.rows; j++) { ctx.moveTo(0, j * c + 0.5); ctx.lineTo(W, j * c + 0.5); }
    ctx.stroke();
    if (c < 10) return;
    const r = c >= 24 ? 3 : 2, fw = g.fc + 1;
    ctx.fillStyle = colors.dotOut;
    ctx.beginPath();
    for (let j = 0; j <= g.rows; j++) for (let i = 0; i <= g.cols; i++) {
      if (f[(j + g.pad) * fw + i + g.pad] < iso) { ctx.moveTo(i * c + r, j * c); ctx.arc(i * c, j * c, r, 0, Math.PI * 2); }
    }
    ctx.fill();
    ctx.fillStyle = colors.dotIn;
    ctx.beginPath();
    for (let j = 0; j <= g.rows; j++) for (let i = 0; i <= g.cols; i++) {
      if (f[(j + g.pad) * fw + i + g.pad] >= iso) { ctx.moveTo(i * c + r, j * c); ctx.arc(i * c, j * c, r, 0, Math.PI * 2); }
    }
    ctx.fill();
  }

  function drawCases(f, g, iso) {
    const c = state.cell;
    const cases = M.cellCases(f, g.fc, g.fr, iso);
    ctx.fillStyle = colors.caseText;
    ctx.font = (c >= 32 ? 11 : 9) + 'px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
      const k = cases[(j + g.pad) * g.fc + i + g.pad];
      if (k === 0 || k === 15) continue;
      ctx.fillText(String(k), i * c + c / 2, j * c + c / 2);
    }
  }

  function buildPath(polylines) {
    const path = new Path2D();
    for (const pl of polylines) {
      const pts = pl.points;
      if (pts.length < 2) continue;
      path.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y);
      if (pl.closed) path.closePath();
    }
    return path;
  }

  function drawLevel(level, color, showVertices) {
    const path = buildPath(level.polylines);
    if (state.showFill) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = withAlpha(color, state.multi ? 0.14 : 0.24);
      ctx.fill(path, 'evenodd');
      ctx.restore();
    }
    if (state.showSegments) {
      ctx.strokeStyle = color;
      ctx.lineWidth = state.multi ? 1.25 : 1.75;
      ctx.lineJoin = 'round';
      ctx.stroke(path);
      if (showVertices) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const s of level.segments) {
          ctx.moveTo(s.x1 + 2.5, s.y1); ctx.arc(s.x1, s.y1, 2.5, 0, Math.PI * 2);
          ctx.moveTo(s.x2 + 2.5, s.y2); ctx.arc(s.x2, s.y2, 2.5, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  }

  function drawBalls() {
    ctx.strokeStyle = withAlpha(colors.ball, 0.35);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    for (const b of state.balls) { ctx.moveTo(b.x + b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = colors.ball;
    ctx.beginPath();
    for (const b of state.balls) { ctx.moveTo(b.x + 3.5, b.y); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); }
    ctx.fill();
  }

  function render() {
    const t0 = performance.now();
    const g = gridDims();
    const f = computeField(g);
    const range = fieldRange(f, g);
    const levels = isoLevels(range);
    padField(f, g, levels, range);

    const results = [];
    let segCount = 0, polyCount = 0;
    for (const iso of levels) {
      const segments = M.marchingSquares(f, g.fc, g.fr, state.cell, iso, { interpolate: state.interp, saddleRule: state.saddle, ox: g.ox, oy: g.oy });
      const polylines = M.joinSegments(segments, 1e-3);
      segCount += segments.length; polyCount += polylines.length;
      results.push({ iso, segments, polylines });
    }
    lastResult = { levels: results, range };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.world;
    ctx.fillRect(0, 0, W, H);
    if (state.showHeat) drawHeat(f, g, range);
    const mainIso = state.multi ? levels[Math.floor(levels.length / 2)] : state.iso;
    if (state.showGrid) drawGrid(f, g, mainIso);
    if (state.showCases && state.cell >= 24) drawCases(f, g, mainIso);
    const showVertices = state.showGrid && state.cell >= 16;
    results.forEach((lvl, i) => drawLevel(lvl, state.multi ? levelColor(i, results.length) : colors.iso, showVertices));
    if (state.showBalls && state.source === 'metaballs') drawBalls();

    const ms = performance.now() - t0;
    msAvg = msAvg ? msAvg * 0.9 + ms * 0.1 : ms;
    $('hud-cells').textContent = fmtInt(g.cols * g.rows) + ' (' + g.cols + ' × ' + g.rows + ')';
    $('hud-segs').textContent = fmtInt(segCount);
    $('hud-polys').textContent = fmtInt(polyCount);
    $('hud-ms').textContent = fmt(msAvg, 1) + ' ms';
  }

  /* ------------------------------------------------------------------ loop */

  let lastTime = 0;
  function frame(now) {
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (state.running) {
      state.t += dt;
      if (state.source === 'metaballs') M.stepBalls(state.balls, W, H, dt * state.speed);
      needsRender = true;
    }
    if (needsRender && W > 0) { needsRender = false; render(); }
    requestAnimationFrame(frame);
  }

  function setRunning(on) {
    state.running = on;
    const btn = $('btn-play');
    btn.textContent = I18n.t(on ? 'anim.pause' : 'anim.start');
    btn.setAttribute('aria-pressed', String(on));
  }

  /* --------------------------------------------------------------- resize */

  function resizeCanvas() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const newDpr = window.devicePixelRatio || 1;
    if (w === W && h === H && newDpr === dpr) return;
    W = w; H = h; dpr = newDpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (!state.balls.length) resetBalls();
    else M.stepBalls(state.balls, W, H, 0); // in die neuen Grenzen holen
    if (paint) ensurePaint();
    needsRender = true;
  }

  /* --------------------------------------------------------------- eingabe */

  let drag = null; // { index, dx, dy, lastX, lastY, lastT, vx, vy }
  let painting = 0;

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    const p = pointerPos(e);
    if (state.source === 'metaballs') {
      const i = ballAt(p.x, p.y);
      if (e.button === 2) { if (i >= 0) removeBall(i); return; }
      if (e.button !== 0) return;
      if (i >= 0) {
        const b = state.balls[i];
        drag = { index: i, dx: b.x - p.x, dy: b.y - p.y, lastX: p.x, lastY: p.y, lastT: performance.now(), vx: b.vx, vy: b.vy };
        b.vx = 0; b.vy = 0;
        canvas.classList.add('dragging');
        canvas.setPointerCapture(e.pointerId);
      } else {
        addBall(p.x, p.y);
      }
    } else if (state.source === 'paint') {
      painting = (e.button === 2 || e.shiftKey) ? -1 : 1;
      canvas.setPointerCapture(e.pointerId);
      paintAt(p.x, p.y, painting);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointerPos(e);
    if (drag) {
      const b = state.balls[drag.index];
      if (!b) { drag = null; return; }
      const now = performance.now(), dt = Math.max(1, now - drag.lastT) / 1000;
      drag.vx = drag.vx * 0.6 + ((p.x - drag.lastX) / dt) * 0.4;
      drag.vy = drag.vy * 0.6 + ((p.y - drag.lastY) / dt) * 0.4;
      drag.lastX = p.x; drag.lastY = p.y; drag.lastT = now;
      b.x = clamp(p.x + drag.dx, 0, W); b.y = clamp(p.y + drag.dy, 0, H);
      needsRender = true;
    } else if (painting) {
      paintAt(p.x, p.y, painting);
    } else if (state.source === 'metaballs') {
      canvas.classList.toggle('over-ball', ballAt(p.x, p.y) >= 0);
    }
  });

  function endPointer(e) {
    if (drag) {
      const b = state.balls[drag.index];
      if (b) {
        const sp = Math.hypot(drag.vx, drag.vy);
        if (sp > 400) { drag.vx *= 400 / sp; drag.vy *= 400 / sp; }
        b.vx = drag.vx / Math.max(0.2, state.speed); b.vy = drag.vy / Math.max(0.2, state.speed);
      }
      drag = null;
      canvas.classList.remove('dragging');
    }
    painting = 0;
    if (e && e.pointerId !== undefined && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', () => { painting = 0; });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case ' ': e.preventDefault(); setRunning(!state.running); break;
      case 'g': case 'G': state.showGrid = !state.showGrid; break;
      case 'f': case 'F': state.showFill = !state.showFill; break;
      case 'i': case 'I': state.interp = !state.interp; break;
      case '+': case '=': addBall(); return;
      case '-': case '_': removeBall(); return;
      case 'r': case 'R': reset(); return;
      default: return;
    }
    syncControls();
    needsRender = true;
  });

  /* -------------------------------------------------------------- controls */

  function bindRange(id, outId, set, format) {
    const el = $(id), out = $(outId);
    const update = () => { set(Number(el.value)); if (out) out.textContent = format(Number(el.value)); needsRender = true; };
    el.addEventListener('input', update);
    return update;
  }
  function bindCheck(id, set) {
    $(id).addEventListener('change', (e) => { set(e.target.checked); needsRender = true; });
  }

  bindRange('count', 'count-out', (v) => { state.count = v; syncBallCount(); }, (v) => String(v));
  bindRange('radius', 'radius-out', (v) => { state.radius = v; applyRadius(); }, (v) => v + ' px');
  bindRange('speed', 'speed-out', (v) => { state.speed = v / 10; }, (v) => fmt(v / 10, 1) + '×');
  bindRange('wave-a', 'wave-a-out', (v) => { state.waveA = v / 1000; }, (v) => fmt(v / 1000, 3));
  bindRange('wave-b', 'wave-b-out', (v) => { state.waveB = v / 1000; }, (v) => fmt(v / 1000, 3));
  bindRange('brush', 'brush-out', (v) => { state.brush = v; }, (v) => v + ' px');
  bindRange('cell', 'cell-out', (v) => { state.cell = v; }, (v) => v + ' px');
  bindRange('iso', 'iso-out', (v) => { state.iso = v; }, (v) => fmt(v, 2));
  bindRange('levels', 'levels-out', (v) => { state.levels = v; }, (v) => String(v));

  bindCheck('multi', (v) => { state.multi = v; $('levels').disabled = !v; $('iso').disabled = v; });
  bindCheck('interp', (v) => { state.interp = v; });
  bindCheck('pad', (v) => { state.pad = v; });
  bindCheck('show-grid', (v) => { state.showGrid = v; });
  bindCheck('show-cases', (v) => { state.showCases = v; });
  bindCheck('show-heat', (v) => { state.showHeat = v; });
  bindCheck('show-segments', (v) => { state.showSegments = v; });
  bindCheck('show-fill', (v) => { state.showFill = v; });
  bindCheck('show-balls', (v) => { state.showBalls = v; });

  $('formula').addEventListener('change', (e) => { state.formula = e.target.value; needsRender = true; });
  $('saddle').addEventListener('change', (e) => { state.saddle = e.target.value; needsRender = true; });
  $('palette').addEventListener('change', (e) => { state.palette = e.target.value; needsRender = true; });

  const DEFAULT_ISO = { metaballs: 1, waves: 0, custom: 0.5, paint: 0.5 };
  $('source').addEventListener('change', (e) => {
    state.source = e.target.value;
    state.iso = DEFAULT_ISO[state.source];
    if (state.source === 'custom' && !state.exprFn) applyExpression(state.exprText, true);
    if (state.source === 'paint') { ensurePaint(); if (!state.showHeat) toast('toast.heat'); }
    syncControls();
    needsRender = true;
  });

  $('btn-expr').addEventListener('click', () => applyExpression($('expr').value));
  $('expr').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyExpression($('expr').value); });
  $('expr').addEventListener('change', () => applyExpression($('expr').value));
  $('btn-paint-clear').addEventListener('click', clearPaint);

  $('btn-play').addEventListener('click', () => setRunning(!state.running));
  $('btn-reset').addEventListener('click', reset);
  $('btn-add').addEventListener('click', () => addBall());
  $('btn-remove').addEventListener('click', () => removeBall());
  $('btn-theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('btn-svg').addEventListener('click', downloadSvg);
  $('btn-svg-copy').addEventListener('click', copySvg);

  function reset() {
    state.t = 0;
    resetBalls();
    clearPaint();
    msAvg = 0;
    needsRender = true;
  }

  /** Überträgt den Zustand in alle Steuerelemente. */
  function syncControls() {
    $('source').value = state.source;
    for (const s of ['metaballs', 'waves', 'custom', 'paint']) $('opts-' + s).hidden = s !== state.source;
    canvas.dataset.mode = state.source;
    $('count').value = state.count;
    $('radius').value = state.radius;
    $('speed').value = Math.round(state.speed * 10);
    $('formula').value = state.formula;
    $('wave-a').value = Math.round(state.waveA * 1000);
    $('wave-b').value = Math.round(state.waveB * 1000);
    $('expr').value = state.exprText;
    $('brush').value = state.brush;
    $('cell').value = state.cell;
    $('iso').value = state.iso;
    $('multi').checked = state.multi; $('levels').disabled = !state.multi; $('iso').disabled = state.multi;
    $('levels').value = state.levels;
    $('interp').checked = state.interp;
    $('saddle').value = state.saddle;
    $('pad').checked = state.pad;
    $('show-grid').checked = state.showGrid;
    $('show-cases').checked = state.showCases;
    $('show-heat').checked = state.showHeat;
    $('palette').value = state.palette;
    $('show-segments').checked = state.showSegments;
    $('show-fill').checked = state.showFill;
    $('show-balls').checked = state.showBalls;
    const ballsOnly = state.source === 'metaballs';
    $('btn-add').disabled = !ballsOnly; $('btn-remove').disabled = !ballsOnly;
    syncTexts();
  }

  /** Setzt alle von JavaScript erzeugten Anzeigen (Reglerwerte, HUD-Hinweis) in der gewählten Sprache.
   *  Fasst keine Eingabefelder an – ein Sprachwechsel verwirft also keine angefangene Formel. */
  function syncTexts() {
    $('count-out').textContent = String(state.count);
    $('radius-out').textContent = state.radius + ' px';
    $('speed-out').textContent = fmt(state.speed, 1) + '×';
    $('wave-a-out').textContent = fmt(state.waveA, 3);
    $('wave-b-out').textContent = fmt(state.waveB, 3);
    $('brush-out').textContent = state.brush + ' px';
    $('cell-out').textContent = state.cell + ' px';
    $('iso-out').textContent = fmt(state.iso, 2);
    $('levels-out').textContent = String(state.levels);
    // Nur feste Wörterbuch-Texte (mit <span class="ltr"> für Formeln), keine Nutzereingaben
    $('hud-hint').innerHTML = I18n.t({
      metaballs: 'hud.hint.metaballs',
      waves: 'hud.hint.waves',
      custom: 'hud.hint.custom',
      paint: 'hud.hint.paint'
    }[state.source]);
  }

  /* --------------------------------------------------------------- presets */

  const PRESETS = [
    {
      name: 'preset.classic.name', desc: 'preset.classic.desc',
      apply() {
        Object.assign(state, { source: 'metaballs', count: 8, radius: 55, speed: 1, formula: 'squared', cell: 6, iso: 1, multi: false, interp: true, saddle: 'center', pad: true, showGrid: false, showCases: false, showHeat: false, showSegments: true, showFill: true, showBalls: true });
        resetBalls();
        setRunning(true);
      }
    },
    {
      name: 'preset.merge.name', desc: 'preset.merge.desc',
      apply() {
        Object.assign(state, { source: 'metaballs', count: 2, radius: 90, speed: 0.3, formula: 'squared', cell: 6, iso: 1, multi: false, interp: true, saddle: 'center', pad: true, showGrid: false, showCases: false, showHeat: true, palette: 'viridis', showSegments: true, showFill: true, showBalls: true });
        const a = new M.Ball(W * 0.28, H * 0.5, 45, 12, 90), b = new M.Ball(W * 0.72, H * 0.5, -45, -12, 90);
        a.rk = b.rk = 1;
        state.balls = [a, b];
        setRunning(true);
      }
    },
    {
      name: 'preset.contours.name', desc: 'preset.contours.desc',
      apply() {
        Object.assign(state, { source: 'waves', waveA: 0.02, waveB: 0.026, cell: 5, iso: 0, multi: true, levels: 8, interp: true, saddle: 'center', pad: false, showGrid: false, showCases: false, showHeat: true, palette: 'gray', showSegments: true, showFill: false, showBalls: false });
        setRunning(true);
      }
    },
    {
      name: 'preset.coarse.name', desc: 'preset.coarse.desc',
      apply() {
        Object.assign(state, { source: 'metaballs', count: 3, radius: 90, speed: 0.5, formula: 'squared', cell: 32, iso: 1, multi: false, interp: false, saddle: 'center', pad: true, showGrid: true, showCases: true, showHeat: false, showSegments: true, showFill: false, showBalls: true });
        resetBalls();
        setRunning(true);
        toast('toast.interp');
      }
    },
    {
      name: 'preset.saddle.name', desc: 'preset.saddle.desc',
      apply() {
        const cell = 40;
        const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
        const cx = (Math.floor(cols / 2) + 0.5) * cell, cy = (Math.floor(rows / 2) + 0.5) * cell;
        Object.assign(state, { source: 'custom', cell, iso: 0.05, multi: false, interp: true, saddle: 'center', pad: true, showGrid: true, showCases: true, showHeat: true, palette: 'cool', showSegments: true, showFill: false, showBalls: false });
        applyExpression('(x-' + cx + ')*(y-' + cy + ')/2500', true);
        setRunning(false);
        toast('toast.saddle');
      }
    }
  ];

  const presetButtons = [];
  function buildPresets() {
    const box = $('presets');
    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.innerHTML = '<strong></strong><span></span>';
      btn.addEventListener('click', () => { p.apply(); syncControls(); msAvg = 0; needsRender = true; });
      box.appendChild(btn);
      presetButtons.push({ btn, preset: p });
    }
    labelPresets();
  }

  /** Namen und Beschreibungen der Voreinstellungen in der gewählten Sprache (feste Wörterbuch-Texte). */
  function labelPresets() {
    for (const { btn, preset } of presetButtons) {
      btn.firstChild.innerHTML = I18n.t(preset.name);
      btn.lastChild.innerHTML = I18n.t(preset.desc);
    }
  }

  /* ------------------------------------------------------------- 16 fälle */

  function buildCaseGallery() {
    const box = $('cases');
    const mid = { 0: [20, 6], 1: [34, 20], 2: [20, 34], 3: [6, 20] };
    const corners = [[6, 6], [34, 6], [34, 34], [6, 34]]; // TL, TR, BR, BL
    const seg = (pairs, cls) => pairs.map(([a, b]) => '<path class="' + cls + '" d="M' + mid[a].join(' ') + 'L' + mid[b].join(' ') + '"/>').join('');
    for (let i = 0; i < 16; i++) {
      let svg = '<svg viewBox="0 0 40 40" aria-hidden="true">';
      svg += seg(M.LOOKUP[i], '');
      if (M.SADDLE_CONNECTED[i]) svg += seg(M.SADDLE_CONNECTED[i], 'alt');
      corners.forEach(([x, y], bit) => { svg += '<circle cx="' + x + '" cy="' + y + '" r="3"' + ((i >> bit) & 1 ? ' class="in"' : '') + '/>'; });
      svg += '</svg>';
      const fig = document.createElement('figure');
      fig.innerHTML = svg + '<figcaption></figcaption>';
      fig.lastChild.textContent = String(i);
      box.appendChild(fig);
    }
  }

  /* ---------------------------------------------------------------- export */

  function buildSvg() {
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const k = lastResult.levels.length;
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">\n';
    out += '  <rect width="' + W + '" height="' + H + '" fill="' + esc(colors.world) + '"/>\n';
    lastResult.levels.forEach((lvl, i) => {
      const d = M.polylinesToSvgPath(lvl.polylines, 2);
      if (!d) return;
      const color = state.multi ? levelColor(i, k) : colors.iso;
      const fill = state.showFill ? withAlpha(color, state.multi ? 0.14 : 0.24) : 'none';
      out += '  <path d="' + d + '" fill="' + fill + '" fill-rule="evenodd" stroke="' + esc(color) + '" stroke-width="1.5" stroke-linejoin="round" data-iso="' + lvl.iso.toFixed(4) + '"/>\n';
    });
    out += '</svg>\n';
    return out;
  }

  function downloadSvg() {
    if (!lastResult.levels.length) render();
    const blob = new Blob([buildSvg()], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'metaballs.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('toast.downloaded');
  }

  function copySvg() {
    const svg = buildSvg();
    const done = () => toast('toast.copied');
    const fail = () => toast('toast.copyfail', null, true);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(svg).then(done, fail);
    else fail();
  }

  /* ----------------------------------------------------------------- toast */

  let lastToast = null; // { key, vars } – damit ein sichtbarer Hinweis beim Sprachwechsel mitwechselt
  function toast(key, vars, isError) {
    const el = $('toast');
    lastToast = { key, vars };
    el.textContent = I18n.t(key, vars);
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); lastToast = null; }, 2600);
  }

  /* ---------------------------------------------------------------- sprache */

  /* Alles, was JavaScript an Texten gesetzt hat, in der neuen Sprache neu setzen. Der Zustand
   * (Bälle, Zeit, Malfeld, Regler, laufende Animation) bleibt unberührt. */
  I18n.onChange(() => {
    setRunning(state.running);
    syncTexts();
    labelPresets();
    showExprError();
    if (lastToast) $('toast').textContent = I18n.t(lastToast.key, lastToast.vars);
    needsRender = true; // HUD-Zahlen im neuen Zahlenformat
  });

  /* ------------------------------------------------------------------ init */

  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { /* ignorieren */ }
  setTheme(savedTheme);
  applyExpression(state.exprText, true);
  buildPresets();
  buildCaseGallery();
  syncControls();
  resizeCanvas();
  new ResizeObserver(resizeCanvas).observe(stage);
  window.addEventListener('resize', resizeCanvas);
  setRunning(true);
  requestAnimationFrame(frame);
})();
