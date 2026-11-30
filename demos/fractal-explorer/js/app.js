/* app.js – UI, Rendering-Pipeline (Worker-Pool, progressive Streifen) und Eingabe des Fraktal-Explorers.
 * Benötigt js/i18n.js + js/lang.js (globales I18n, Texte in de/en/ar) und js/fractal.js (globales Fractal).
 * Die Sprache steht in der Query (?lang=ar), der Ansichtszustand im Hash – beide bleiben nebeneinander erhalten. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  /** Hält Formeln und Zahlen auch in arabischem Fließtext links nach rechts zusammen (LRI … PDI). */
  const ltr = (s) => '\u2066' + s + '\u2069';

  /* ------------------------------------------------------------ Konstanten */

  const MIN_ITER = 50, MAX_ITER = 5000;
  const MIN_SCALE = 1e-13;            // Grenze der doppelten Genauigkeit (Einheiten je CSS-Pixel)
  const MAX_SCALE = 0.05;
  const PALETTE_SIZE = 256;
  const BAND_ROWS = 24;               // Zeilen je Worker-Auftrag in voller Auflösung
  const PREVIEW_DIV = 4;              // Vorschau in 1/4 Auflösung
  const THEME_KEY = 'fractal-explorer.theme';
  const LN_MIN = Math.log(MIN_ITER), LN_MAX = Math.log(MAX_ITER);

  /* ----------------------------------------------------------------- state */

  const state = {
    mode: 'mandelbrot',
    centerX: -0.6, centerY: 0, scale: 0.004,
    iter: 200,
    palette: 'ultra',
    jx: -0.8, jy: 0.156,
    offset: 0, density: 0.15,
    tool: 'pan',
    picking: false,
    cycle: false
  };

  const canvas = $('fractal');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  const snap = document.createElement('canvas');          // Momentaufnahme für sofortiges Feedback bei Pan/Zoom
  const snapCtx = snap.getContext('2d');
  const previewCanvas = document.createElement('canvas'); // Vorschau in Viertelauflösung
  const previewCtx = previewCanvas.getContext('2d');

  let cssW = 0, cssH = 0, dpr = 1, W = 0, H = 0;         // CSS-Pixel bzw. Gerätepixel
  let palette = Fractal.buildPalette(Fractal.PALETTES[state.palette].stops, PALETTE_SIZE);
  // Zahlenformat folgt der Sprache: Deutsch mit Dezimalkomma, Englisch und Arabisch mit Punkt – immer westliche Ziffern
  let numberFormat = new Intl.NumberFormat('de-DE');
  let decimalSep = ',';
  function applyNumberLocale() {
    const de = I18n.lang() === 'de';
    numberFormat = new Intl.NumberFormat(de ? 'de-DE' : 'en-US');
    decimalSep = de ? ',' : '.';
  }

  // Render-Zustand der aktuellen Generation
  let gen = 0;
  let values = null;              // Float32Array W×H
  let bandDone = null;            // Uint8Array je Streifen
  let bandCount = 0, bandsLeft = 0;
  let previewValues = null, previewW = 0, previewH = 0, previewLeft = 0, previewReady = false;
  let complete = false, renderStart = 0, renderTime = 0;

  /* ----------------------------------------------------------- Worker-Pool */

  let pool = null;
  let fallbackUsed = false;

  function createWorkerPool() {
    const n = clamp(navigator.hardwareConcurrency || 4, 1, 16);
    const p = {
      kind: 'worker', size: n, workers: [], idle: [], queue: [],
      submit(task) { this.queue.push(task); this.pump(); },
      clear() { this.queue.length = 0; },
      pump() {
        while (this.idle.length && this.queue.length) this.idle.pop().postMessage(this.queue.shift());
      },
      terminate() { this.workers.forEach((w) => w.terminate()); this.workers = []; this.idle = []; this.queue = []; }
    };
    for (let i = 0; i < n; i++) {
      const w = new Worker('js/worker.js');
      w.onmessage = (e) => { p.idle.push(w); onResult(e.data); p.pump(); };
      w.onerror = (err) => { if (err && err.preventDefault) err.preventDefault(); switchToMainThread(); };
      p.workers.push(w);
      p.idle.push(w);
    }
    return p;
  }

  /** Notfall-Pool ohne Worker (z. B. bei file://): rechnet die Streifen häppchenweise im Hauptthread. */
  function createMainThreadPool() {
    return {
      kind: 'main', size: 1, queue: [], busy: false,
      submit(task) { this.queue.push(task); this.pump(); },
      clear() { this.queue.length = 0; },
      terminate() { this.queue.length = 0; },
      pump() {
        if (this.busy || !this.queue.length) return;
        this.busy = true;
        setTimeout(() => {
          const t = this.queue.shift();
          this.busy = false;
          if (t) {
            const out = Fractal.renderBand(t);
            onResult({ gen: t.gen, pass: t.pass, y0: t.y0, y1: t.y1, width: t.width, values: out });
          }
          this.pump();
        }, 0);
      }
    };
  }

  function switchToMainThread() {
    if (fallbackUsed) return;
    fallbackUsed = true;
    if (pool) pool.terminate();
    pool = createMainThreadPool();
    toast(I18n.t('toast.noworker'), true);
    updateHud();
    render(false);
  }

  function initPool() {
    try { pool = createWorkerPool(); }
    catch (e) { fallbackUsed = true; pool = createMainThreadPool(); }
  }

  /* ---------------------------------------------------------- Rendern */

  function cssView() { return { width: cssW, height: cssH, centerX: state.centerX, centerY: state.centerY, scale: state.scale }; }

  function render(skipPreview) {
    if (!W || !H || !pool) return;
    gen++;
    pool.clear();
    const g = gen;
    complete = false; previewReady = false;
    renderStart = performance.now();
    if (!values || values.length !== W * H) values = new Float32Array(W * H);
    bandCount = Math.ceil(H / BAND_ROWS);
    bandDone = new Uint8Array(bandCount);
    bandsLeft = bandCount;

    const devScale = state.scale / dpr;
    const base = {
      gen: g, width: W, height: H, centerX: state.centerX, centerY: state.centerY, scale: devScale,
      maxIter: state.iter, mode: state.mode, juliaX: state.jx, juliaY: state.jy
    };

    // Pass 0: Vorschau in Viertelauflösung, auf alle Worker verteilt
    if (!skipPreview) {
      previewW = Math.max(1, Math.ceil(W / PREVIEW_DIV));
      previewH = Math.max(1, Math.ceil(H / PREVIEW_DIV));
      if (!previewValues || previewValues.length !== previewW * previewH) previewValues = new Float32Array(previewW * previewH);
      const pScale = devScale * W / previewW;
      const chunks = Math.min(previewH, Math.max(1, pool.size));
      const rows = Math.ceil(previewH / chunks);
      previewLeft = 0;
      for (let y0 = 0; y0 < previewH; y0 += rows) {
        pool.submit({ ...base, pass: 0, width: previewW, height: previewH, scale: pScale, y0, y1: Math.min(previewH, y0 + rows) });
        previewLeft++;
      }
    } else {
      previewLeft = 0;
    }

    // Pass 1: volle Auflösung, Streifen von der Mitte nach außen
    const order = [];
    const mid = Math.floor(bandCount / 2);
    for (let k = 0; k < bandCount; k++) order.push(k % 2 === 0 ? mid + k / 2 : mid - (k + 1) / 2);
    for (const b of order) {
      if (b < 0 || b >= bandCount) continue;
      const y0 = b * BAND_ROWS;
      pool.submit({ ...base, pass: 1, y0, y1: Math.min(H, y0 + BAND_ROWS) });
    }
    updateProgress();
    updateHud();
  }

  function onResult(msg) {
    if (msg.gen !== gen) return;                       // veraltete Generation
    if (msg.pass === 0) {
      previewValues.set(msg.values, msg.y0 * previewW);
      if (--previewLeft === 0 && !complete) { previewReady = true; drawPreview(); repaintDoneBands(); }
      return;
    }
    values.set(msg.values, msg.y0 * W);
    const b = Math.floor(msg.y0 / BAND_ROWS);
    if (!bandDone[b]) { bandDone[b] = 1; bandsLeft--; }
    paintBand(msg.y0, msg.y1);
    updateProgress();
    if (bandsLeft === 0) {
      complete = true;
      renderTime = performance.now() - renderStart;
      updateHud();
    }
  }

  function paintBand(y0, y1) {
    const rows = y1 - y0;
    if (rows <= 0) return;
    const img = ctx.createImageData(W, rows);
    Fractal.colorize(values.subarray(y0 * W, y1 * W), palette, state.iter, state.offset, state.density, img.data);
    ctx.putImageData(img, 0, y0);
  }

  function drawPreview() {
    previewCanvas.width = previewW; previewCanvas.height = previewH;
    const img = previewCtx.createImageData(previewW, previewH);
    Fractal.colorize(previewValues, palette, state.iter, state.offset, state.density, img.data);
    previewCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(previewCanvas, 0, 0, W, H);
  }

  function repaintDoneBands() {
    for (let b = 0; b < bandCount; b++) if (bandDone[b]) paintBand(b * BAND_ROWS, Math.min(H, (b + 1) * BAND_ROWS));
  }

  /** Neu einfärben ohne Neuberechnung (Palette, Verschiebung, Dichte). */
  function repaint() {
    if (!values) return;
    if (complete) { paintBand(0, H); return; }
    if (previewReady) drawPreview();
    repaintDoneBands();
  }

  function updateProgress() {
    const el = $('progress');
    const pct = bandCount ? Math.round(100 * (bandCount - bandsLeft) / bandCount) : 0;
    el.classList.toggle('active', bandsLeft > 0);
    el.setAttribute('aria-valuenow', String(pct));
    el.firstElementChild.style.width = pct + '%';
  }

  /* ---------------------------------------------------- Ansicht ändern */

  /** Momentaufnahme des Canvas + aktuelle Ansicht, bevor sie verändert wird. */
  function snapshot() {
    snap.width = W; snap.height = H;
    snapCtx.drawImage(canvas, 0, 0);
    return cssView();
  }

  /** Zeichnet die Momentaufnahme passend zur neuen Ansicht transformiert und startet den Render. */
  function commitView(oldView) {
    if (oldView) {
      const f = oldView.scale / state.scale;
      const [re, im] = Fractal.viewToComplex(0, 0, oldView);
      const [nx, ny] = Fractal.complexToView(re, im, cssView());
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(snap, nx * dpr, ny * dpr, W * f, H * f);
    }
    render(false);
    updateHash();
    updateHud();
  }

  let limitToastAt = 0;
  function setScale(scale) {
    const s = clamp(scale, MIN_SCALE, MAX_SCALE);
    if (s !== scale && scale < MIN_SCALE && performance.now() - limitToastAt > 2000) {
      limitToastAt = performance.now();
      toast(I18n.t('toast.limit'), true);
    }
    return s;
  }

  function zoomAt(px, py, factor) {
    const old = snapshot();
    const [re, im] = Fractal.viewToComplex(px, py, old);
    const newScale = setScale(state.scale / factor);
    if (newScale === state.scale) return;
    state.scale = newScale;
    state.centerX = re - (px - cssW / 2) * newScale;
    state.centerY = im + (py - cssH / 2) * newScale;
    commitView(old);
  }

  function zoomCenter(factor) { zoomAt(cssW / 2, cssH / 2, factor); }

  function panBy(dxCss, dyCss) {
    const old = snapshot();
    state.centerX -= dxCss * state.scale;
    state.centerY += dyCss * state.scale;
    commitView(old);
  }

  function zoomToRect(x0, y0, x1, y1) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
    if (w < 4 || h < 4) return;
    const old = snapshot();
    const [re, im] = Fractal.viewToComplex((x0 + x1) / 2, (y0 + y1) / 2, old);
    state.scale = setScale(Math.max(w / cssW, h / cssH) * state.scale);
    state.centerX = re; state.centerY = im;
    commitView(old);
  }

  function resetView() {
    const old = snapshot();
    Object.assign(state, Fractal.defaultView(state.mode, cssW, cssH));
    commitView(old);
  }

  function updateModeButtons() {
    document.querySelectorAll('.seg-btn').forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', String(on));
    });
  }

  /** Modus wechseln; ohne keepView springt die Ansicht auf die Standardansicht des Modus. */
  function setMode(mode, keepView) {
    if (mode !== 'mandelbrot' && mode !== 'julia') return;
    const changed = state.mode !== mode;
    state.mode = mode;
    updateModeButtons();
    if (!changed) return;
    if (keepView) { render(false); updateHash(); updateHud(); }
    else resetView();
  }

  /* ------------------------------------------------------------- Hash */

  let hashTimer = 0;
  function updateHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      const h = Fractal.buildHash({
        mode: state.mode, cx: state.centerX, cy: state.centerY, scale: state.scale, iter: state.iter,
        palette: state.palette, jx: state.jx, jy: state.jy,
        offset: Math.round(state.offset * 1000) / 1000, density: state.density
      });
      if (location.hash !== h) history.replaceState(null, '', h);
    }, 120);
  }

  /** Wendet einen geparsten Hash an. Liefert true, wenn eine Ansicht enthalten war. */
  function applyHash(hash) {
    const p = Fractal.parseHash(hash);
    if (p.mode) state.mode = p.mode;
    if (p.iter !== undefined) state.iter = clamp(p.iter, MIN_ITER, MAX_ITER);
    if (p.palette && Fractal.PALETTES[p.palette]) state.palette = p.palette;
    if (p.jx !== undefined) state.jx = p.jx;
    if (p.jy !== undefined) state.jy = p.jy;
    if (p.offset !== undefined) state.offset = clamp(p.offset, 0, 1);
    if (p.density !== undefined) state.density = clamp(p.density, 0.02, 1);
    const hasView = p.cx !== undefined && p.cy !== undefined && p.scale !== undefined;
    if (hasView) { state.centerX = p.cx; state.centerY = p.cy; state.scale = clamp(p.scale, MIN_SCALE, MAX_SCALE); }
    return hasView;
  }

  /* --------------------------------------------------------------- HUD */

  function fmtNumber(v, digits) {
    return v.toFixed(digits).replace('.', decimalSep).replace('-', '−');
  }

  /** Kürzeste Schreibweise einer Zahl mit dem Dezimalzeichen der Sprache (für Vorlagen-Namen). */
  function fmtPlain(v) {
    return String(v).replace('.', decimalSep).replace('-', '−');
  }

  /** Schreibt c = a ± bi aus Real- und Imaginärteil; fmt formatiert eine nichtnegative Zahl. */
  function fmtComplex(re, im, fmt) {
    return (re < 0 ? '−' : '') + fmt(Math.abs(re)) + (im < 0 ? ' − ' : ' + ') + fmt(Math.abs(im)) + 'i';
  }

  /** Beschriftung einer Julia-Vorlage: Formel (immer links nach rechts) und, falls vorhanden, übersetzter Beiname. */
  function presetLabel(p) {
    let c;
    if (p.im === 0) c = fmtPlain(p.re);
    else if (p.re === 0) c = (p.im < 0 ? '−' : '') + (Math.abs(p.im) === 1 ? '' : fmtPlain(Math.abs(p.im))) + 'i';
    else c = fmtComplex(p.re, p.im, fmtPlain);
    const formula = ltr('c = ' + c);
    if (!p.key) return formula;
    const nameKey = 'preset.' + p.key;
    return formula + ' (' + I18n.t(nameKey) + ')';
  }

  function fmtZoom(z) {
    if (z < 1000) return '×' + numberFormat.format(Math.round(z * 10) / 10);
    const e = Math.floor(Math.log10(z));
    const m = z / Math.pow(10, e);
    return '×' + fmtNumber(m, 2) + '·10^' + e;
  }

  function updateHud() {
    if (!cssW) return;
    const digits = clamp(Math.ceil(-Math.log10(state.scale)) + 1, 3, 16);
    const im = state.centerY;
    $('hud-center').textContent = fmtNumber(state.centerX, digits) + (im < 0 ? ' − ' : ' + ') + fmtNumber(Math.abs(im), digits) + 'i';
    const base = Fractal.defaultView(state.mode, cssW, cssH).scale;
    $('hud-zoom').textContent = fmtZoom(base / state.scale);
    $('hud-scale').textContent = state.scale.toExponential(2).replace('.', decimalSep).replace('-', '−') + ' / px';
    $('hud-iter').textContent = numberFormat.format(state.iter);
    $('hud-time').textContent = complete ? numberFormat.format(Math.round(renderTime)) + ' ms' : I18n.t('hud.rendering');
    $('hud-workers').textContent = pool ? (pool.kind === 'worker' ? I18n.t('hud.workers', { n: pool.size }) : I18n.t('hud.mainthread')) : '—';
    const hint = $('hud-hint');
    hint.classList.toggle('picking', state.picking);
    if (state.picking) hint.textContent = I18n.t('hud.hint.pick');
    else if (state.tool === 'rect') hint.textContent = I18n.t('hud.hint.rect');
    else hint.textContent = I18n.t('hud.hint.pan');
  }

  /* --------------------------------------------------------- Bedienung */

  function iterFromSlider(t) { return Math.round(Math.exp(LN_MIN + (t / 1000) * (LN_MAX - LN_MIN))); }
  function sliderFromIter(it) { return Math.round(1000 * (Math.log(it) - LN_MIN) / (LN_MAX - LN_MIN)); }

  function syncControls() {
    $('iter').value = sliderFromIter(state.iter);
    $('iter-out').textContent = numberFormat.format(state.iter);
    $('palette').value = state.palette;
    $('offset').value = Math.round(state.offset * 1000);
    $('offset-out').textContent = Math.round(state.offset * 100) + ' %';
    $('density').value = Math.round(state.density * 100);
    $('density-out').textContent = fmtNumber(state.density, 2);
    $('julia-re').value = String(state.jx);
    $('julia-im').value = String(state.jy);
    const preset = Fractal.JULIA_PRESETS.findIndex((p) => p.re === state.jx && p.im === state.jy);
    $('julia-preset').value = preset >= 0 ? String(preset) : '';
    $('cycle').checked = state.cycle;
    $('btn-pick').setAttribute('aria-pressed', String(state.picking));
    $('pick-hint').hidden = !state.picking;
    canvas.dataset.tool = state.picking ? 'pick' : state.tool;
    $('tool-pan').classList.toggle('active', state.tool === 'pan');
    $('tool-rect').classList.toggle('active', state.tool === 'rect');
  }

  function setPalette(key) {
    if (!Fractal.PALETTES[key]) return;
    state.palette = key;
    palette = Fractal.buildPalette(Fractal.PALETTES[key].stops, PALETTE_SIZE);
    repaint();
    updateHash();
  }

  function setJulia(re, im, fromInput) {
    if (!Number.isFinite(re) || !Number.isFinite(im)) {
      if (fromInput) { fromInput.classList.add('invalid'); setTimeout(() => fromInput.classList.remove('invalid'), 400); }
      return;
    }
    state.jx = re; state.jy = im;
    syncControls();
    if (state.mode === 'julia') { render(false); updateHash(); }
    else setMode('julia');
  }

  function setPicking(on) {
    state.picking = on;
    if (on && state.mode !== 'mandelbrot') setMode('mandelbrot');
    syncControls();
    updateHud();
    if (on) canvas.focus();
  }

  function setTool(tool) {
    state.tool = tool;
    syncControls();
    updateHud();
  }

  // Zeiger-Interaktion: Verschieben, Rechteck-Zoom, Punktwahl
  const drag = { active: false, kind: null, id: 0, x0: 0, y0: 0, x: 0, y: 0, moved: false, view: null };
  const rubber = $('rubber');

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag.active) return;
    const [x, y] = pointerPos(e);
    drag.active = true; drag.id = e.pointerId; drag.x0 = drag.x = x; drag.y0 = drag.y = y; drag.moved = false;
    drag.kind = (e.shiftKey || state.tool === 'rect') && !state.picking ? 'rect' : 'pan';
    if (drag.kind === 'pan') drag.view = snapshot();
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const [x, y] = pointerPos(e);
    drag.x = x; drag.y = y;
    if (Math.abs(x - drag.x0) > 2 || Math.abs(y - drag.y0) > 2) drag.moved = true;
    if (!drag.moved) return;
    if (drag.kind === 'pan') {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(snap, Math.round((x - drag.x0) * dpr), Math.round((y - drag.y0) * dpr));
    } else {
      rubber.hidden = false;
      rubber.style.left = Math.min(x, drag.x0) + 'px';
      rubber.style.top = Math.min(y, drag.y0) + 'px';
      rubber.style.width = Math.abs(x - drag.x0) + 'px';
      rubber.style.height = Math.abs(y - drag.y0) + 'px';
    }
  });

  function endDrag(e, cancelled) {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    rubber.hidden = true;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* egal */ }
    if (cancelled) { if (drag.kind === 'pan' && drag.moved) commitView(drag.view); return; }
    if (drag.kind === 'pan') {
      if (drag.moved) {
        state.centerX -= (drag.x - drag.x0) * state.scale;
        state.centerY += (drag.y - drag.y0) * state.scale;
        commitView(drag.view);
      } else if (state.picking) {
        const [re, im] = Fractal.viewToComplex(drag.x0, drag.y0, cssView());
        const digits = clamp(Math.ceil(-Math.log10(state.scale)) + 2, 4, 15);
        state.picking = false;
        setJulia(+re.toFixed(digits), +im.toFixed(digits));
        const d6 = Math.min(digits, 6);
        toast(I18n.t('toast.julia', { c: ltr('c = ' + fmtNumber(state.jx, d6) + (state.jy < 0 ? ' − ' : ' + ') + fmtNumber(Math.abs(state.jy), d6) + 'i') }));
      }
    } else if (drag.moved) {
      zoomToRect(drag.x0, drag.y0, drag.x, drag.y);
    }
  }
  canvas.addEventListener('pointerup', (e) => endDrag(e, false));
  canvas.addEventListener('pointercancel', (e) => endDrag(e, true));

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (drag.active) return;
    const factor = clamp(Math.pow(2, -e.deltaY / 300), 0.5, 2);
    const [x, y] = pointerPos(e);
    zoomAt(x, y, factor);
  }, { passive: false });

  canvas.addEventListener('dblclick', (e) => {
    e.preventDefault();
    if (state.picking) return;
    const [x, y] = pointerPos(e);
    zoomAt(x, y, e.shiftKey ? 0.5 : 2);
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = Math.round(Math.min(cssW, cssH) * 0.1);
    switch (e.key) {
      case '+': case '=': zoomCenter(1.5); break;
      case '-': case '_': zoomCenter(1 / 1.5); break;
      case 'ArrowLeft': panBy(step, 0); break;
      case 'ArrowRight': panBy(-step, 0); break;
      case 'ArrowUp': panBy(0, step); break;
      case 'ArrowDown': panBy(0, -step); break;
      case 'r': case 'R': resetView(); break;
      case 'Escape':
        if (state.picking) setPicking(false);
        if (drag.active && drag.kind === 'rect') { drag.active = false; rubber.hidden = true; }
        break;
      default: return;
    }
    e.preventDefault();
  });

  // Sidebar
  document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => { if (state.picking) setPicking(false); setMode(b.dataset.mode); }));
  $('julia-re').addEventListener('change', (e) => setJulia(parseFloat(e.target.value), parseFloat($('julia-im').value), e.target));
  $('julia-im').addEventListener('change', (e) => setJulia(parseFloat($('julia-re').value), parseFloat(e.target.value), e.target));
  $('julia-preset').addEventListener('change', (e) => {
    const p = Fractal.JULIA_PRESETS[+e.target.value];
    if (p) setJulia(p.re, p.im);
  });
  $('btn-pick').addEventListener('click', () => setPicking(!state.picking));

  $('iter').addEventListener('input', (e) => { $('iter-out').textContent = numberFormat.format(iterFromSlider(+e.target.value)); });
  $('iter').addEventListener('change', (e) => { state.iter = iterFromSlider(+e.target.value); render(false); updateHash(); updateHud(); });
  $('btn-render').addEventListener('click', () => { render(true); });

  $('palette').addEventListener('change', (e) => setPalette(e.target.value));
  $('offset').addEventListener('input', (e) => { state.offset = +e.target.value / 1000; $('offset-out').textContent = Math.round(state.offset * 100) + ' %'; repaint(); updateHash(); });
  $('density').addEventListener('input', (e) => { state.density = +e.target.value / 100; $('density-out').textContent = fmtNumber(state.density, 2); repaint(); updateHash(); });
  $('cycle').addEventListener('change', (e) => { state.cycle = e.target.checked; if (state.cycle) requestAnimationFrame(cycleFrame); });

  $('btn-zoom-in').addEventListener('click', () => zoomCenter(2));
  $('btn-zoom-out').addEventListener('click', () => zoomCenter(0.5));
  $('btn-reset').addEventListener('click', resetView);
  $('tool-zoom-in').addEventListener('click', () => zoomCenter(2));
  $('tool-zoom-out').addEventListener('click', () => zoomCenter(0.5));
  $('tool-reset').addEventListener('click', resetView);
  $('tool-pan').addEventListener('click', () => setTool('pan'));
  $('tool-rect').addEventListener('click', () => setTool('rect'));

  $('btn-export').addEventListener('click', () => {
    try {
      const a = document.createElement('a');
      const name = state.mode === 'julia' ? 'julia' : 'mandelbrot';
      a.download = 'fractal-' + name + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a); a.click(); a.remove();
      toast(I18n.t('toast.png', { size: ltr(W + ' × ' + H + ' px') }));
    } catch (err) { toast(I18n.t('toast.exportfail', { msg: err.message }), true); }
  });

  $('btn-link').addEventListener('click', async () => {
    updateHash();
    await new Promise((r) => setTimeout(r, 150));
    const url = location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
      else {
        const ta = document.createElement('textarea');
        ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      toast(I18n.t('toast.copied'));
    } catch (err) { toast(I18n.t('toast.copyfail'), true); }
  });

  // Farbzyklus
  let lastCycle = 0;
  function cycleFrame(ts) {
    if (!state.cycle) return;
    if (ts - lastCycle > 40) {
      lastCycle = ts;
      state.offset = (state.offset + 0.004) % 1;
      $('offset').value = Math.round(state.offset * 1000);
      $('offset-out').textContent = Math.round(state.offset * 100) + ' %';
      repaint();
    }
    requestAnimationFrame(cycleFrame);
  }

  // Design
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☀' : '☾';
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* privat */ }
  }
  $('btn-theme').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

  window.addEventListener('hashchange', () => {
    if (location.hash === Fractal.buildHash({}) || !location.hash) return;
    const old = snapshot();
    applyHash(location.hash);
    palette = Fractal.buildPalette(Fractal.PALETTES[state.palette].stops, PALETTE_SIZE);
    updateModeButtons();
    syncControls();
    commitView(old);
  });

  /* ------------------------------------------------------------ Toast */

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isError ? 4200 : 2600);
  }

  /* ------------------------------------------------------------ Größe */

  let resizeTimer = 0, sized = false;
  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    const first = !sized;
    cssW = Math.max(1, Math.round(r.width));
    cssH = Math.max(1, Math.round(r.height));
    dpr = window.devicePixelRatio || 1;
    W = Math.round(cssW * dpr);
    H = Math.round(cssH * dpr);
    if (canvas.width === W && canvas.height === H && !first) return;
    canvas.width = W; canvas.height = H;
    sized = true;
    if (first) {
      const hasView = applyHash(location.hash);
      if (!hasView) Object.assign(state, Fractal.defaultView(state.mode, cssW, cssH));
      palette = Fractal.buildPalette(Fractal.PALETTES[state.palette].stops, PALETTE_SIZE);
      updateModeButtons();
      syncControls();
    }
    render(false);
    updateHash();
    updateHud();
  }

  /* -------------------------------------------------------------- Start */

  /** Füllt die Auswahlfelder in der aktuellen Sprache (auch nach einem Sprachwechsel; die Auswahl setzt syncControls). */
  function fillSelects() {
    const pal = $('palette');
    pal.textContent = '';
    for (const key in Fractal.PALETTES) {
      const o = document.createElement('option');
      const nameKey = 'palette.' + key;
      o.value = key; o.textContent = I18n.t(nameKey);
      pal.appendChild(o);
    }
    const sel = $('julia-preset');
    sel.textContent = '';
    const none = document.createElement('option');
    none.value = ''; none.textContent = I18n.t('julia.custom');
    sel.appendChild(none);
    Fractal.JULIA_PRESETS.forEach((p, i) => {
      const o = document.createElement('option');
      o.value = String(i); o.textContent = presetLabel(p);
      sel.appendChild(o);
    });
  }

  /** Nach einem Sprachwechsel alles neu setzen, was JavaScript beschriftet hat. Ansicht, Hash und Bild bleiben. */
  function onLanguageChange() {
    applyNumberLocale();
    fillSelects();
    syncControls();
    updateHud();
  }

  function init() {
    I18n.init();                      // vor den ersten Texten: liest ?lang=, setzt lang/dir und die festen Texte
    applyNumberLocale();
    I18n.onChange(onLanguageChange);
    let theme = 'dark';
    try { theme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { /* privat */ }
    applyTheme(theme);
    fillSelects();
    initPool();
    resizeCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resizeCanvas, 120); }).observe(stage);
    } else {
      window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resizeCanvas, 120); });
    }
  }

  init();
}());
