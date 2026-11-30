/* app.js – Oberfläche, Rendering und Eingabe für die Fluid-Simulation. Benötigt fluid.js (global FluidSim)
 * sowie i18n.js und lang.js (global I18n) für die Texte in Deutsch, Englisch und Arabisch. */
(function () {
  'use strict';

  const { Fluid, curl } = window.FluidSim;
  const I18n = window.I18n;

  /* ------------------------------------------------------------- Elemente */

  const $ = (id) => document.getElementById(id);
  const el = {
    stage: $('stage'), view: $('view'),
    play: $('btn-play'), step: $('btn-step'), clear: $('btn-clear'), theme: $('btn-theme'),
    dt: $('dt'), dtOut: $('dt-out'),
    iter: $('iter'), iterOut: $('iter-out'),
    omega: $('omega'), omegaOut: $('omega-out'),
    visc: $('visc'), viscOut: $('visc-out'),
    diff: $('diff'), diffOut: $('diff-out'),
    dissip: $('dissip'), dissipOut: $('dissip-out'),
    vort: $('vort'), vortOut: $('vort-out'),
    buoy: $('buoy'), buoyOut: $('buoy-out'),
    force: $('force'), forceOut: $('force-out'),
    brush: $('brush'), brushOut: $('brush-out'),
    color: $('color'),
    size: $('size'), palette: $('palette'),
    emitters: $('emitters'), velocity: $('velocity'), curlview: $('curlview'), smooth: $('smooth'),
    hudSize: $('hud-size'), hudFps: $('hud-fps'), hudMs: $('hud-ms'), hudMass: $('hud-mass'), hudDiv: $('hud-div'), hudHint: $('hud-hint'),
    presets: Array.from(document.querySelectorAll('[data-preset]'))
  };

  /* ---------------------------------------------------------------- state */

  const state = {
    running: false,
    dt: 0.1,
    force: 5,
    brush: 3,
    palette: 'tinte',
    preset: 'wirbel',
    showVelocity: false,
    showCurl: false,
    smooth: true,
    emittersOn: true,
    emitters: [],           // {x, y, r, u, v, color:[r,g,b], amount} in Zellkoordinaten
    dye: [0.31, 0.76, 0.97],
    stageBg: '#080b12',
    dirty: true,
    view: { ox: 0, oy: 0, side: 1, dpr: 1 },
    pointer: null,          // aktive Zieh-Geste
    msPerStep: null         // letzte gemessene Rechenzeit je Schritt (ms), null = noch keine Messung
  };

  let fluid = null;
  let off = null, offCtx = null, img = null, pix = null;    // Offscreen-Canvas in Rastergröße
  const ctx = el.view.getContext('2d', { alpha: false });
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

  /* --------------------------------------------------------------- helper */

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  /* Zahlen: Deutsch mit Komma, Englisch und Arabisch mit Punkt – immer westliche Ziffern. */
  const fmtNum = (v, digits) => {
    const s = Number(v).toFixed(digits);
    return I18n.lang() === 'de' ? s.replace('.', ',') : s;
  };
  const fmtInt = (v) => Math.round(v).toLocaleString(I18n.lang() === 'de' ? 'de-DE' : 'en-US');

  /** RGBA (0–255) als 32-Bit-Pixelwert in der Byte-Reihenfolge der Plattform. */
  function rgba(r, g, b) {
    return littleEndian ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255;
  }

  function hexToRgb01(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  /** HSL → RGB (alle Werte in [0,1]). */
  function hslToRgb(h, s, l) {
    const k = (n) => (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [f(0), f(8), f(4)];
  }

  /** Farbverlauf-Lookup-Tabelle (256 Einträge) aus Stützstellen [t, r, g, b] mit Werten 0–255. */
  function makeLut(stops) {
    const lut = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let a = stops[0], b = stops[stops.length - 1];
      for (let s = 0; s < stops.length - 1; s++) {
        if (t >= stops[s][0] && t <= stops[s + 1][0]) { a = stops[s]; b = stops[s + 1]; break; }
      }
      const f = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
      lut[i] = rgba(Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f), Math.round(a[3] + (b[3] - a[3]) * f));
    }
    return lut;
  }

  const LUT = {
    rauch: makeLut([[0, 8, 11, 18], [0.5, 120, 126, 138], [1, 250, 250, 252]]),
    feuer: makeLut([[0, 5, 3, 8], [0.25, 120, 12, 8], [0.5, 230, 90, 10], [0.75, 255, 200, 40], [1, 255, 255, 235]]),
    curl: makeLut([[0, 40, 90, 255], [0.5, 12, 16, 26], [1, 255, 90, 40]])
  };
  const PALETTE_KEYS = ['rauch', 'feuer', 'tinte', 'regenbogen'];

  /* -------------------------------------------------------------- Aufbau */

  function createFluid(N) {
    const prev = fluid;
    fluid = new Fluid(N, {
      channels: 3,
      viscosity: prev ? prev.viscosity : 0,
      diffusion: prev ? prev.diffusion : 0,
      iterations: prev ? prev.iterations : Number(el.iter.value),
      omega: prev ? prev.omega : Number(el.omega.value),
      dissipation: prev ? prev.dissipation : 0,
      vorticity: prev ? prev.vorticity : 0,
      buoyancy: prev ? prev.buoyancy : 0
    });
    off = document.createElement('canvas');
    off.width = N; off.height = N;
    offCtx = off.getContext('2d');
    img = offCtx.createImageData(N, N);
    pix = new Uint32Array(img.data.buffer);
    el.hudSize.textContent = N + '²';
    state.dirty = true;
  }

  function setRunning(on) {
    state.running = on;
    el.play.textContent = on ? I18n.t('sim.pause') : I18n.t('sim.start');
    el.play.setAttribute('aria-pressed', String(on));
    if (!on) { el.hudFps.textContent = '–'; }
  }

  /* -------------------------------------------------------------- Szenen */

  /** Farbstoff-Kugel um (cx, cy) mit Radius r (Zellen) und Farbe [r,g,b] (0–1), Menge = Spitzenwert. */
  function blob(cx, cy, r, color, amount) {
    const N = fluid.N;
    const i0 = Math.max(1, Math.floor(cx - r)), i1 = Math.min(N, Math.ceil(cx + r));
    const j0 = Math.max(1, Math.floor(cy - r)), j1 = Math.min(N, Math.ceil(cy + r));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
        if (d2 > 1) continue;
        const w = amount * (1 - d2) * (1 - d2);
        const k = fluid.IX(i, j);
        for (let c = 0; c < 3; c++) fluid.dens[c][k] += w * color[c];
      }
    }
  }

  const PRESETS = {
    leer() { state.emitters = []; },
    strahlen() {
      const N = fluid.N, r = Math.max(2, N / 40);
      state.emitters = [
        { x: N * 0.08, y: N * 0.42, r, u: 1.6, v: 0, color: [0.25, 0.75, 1.0], amount: 1.2 },
        { x: N * 0.92, y: N * 0.58, r, u: -1.6, v: 0, color: [1.0, 0.55, 0.2], amount: 1.2 }
      ];
    },
    schornstein() {
      const N = fluid.N;
      state.emitters = [{ x: N * 0.5, y: N * 0.93, r: Math.max(2, N / 28), u: 0, v: -0.4, color: [1, 0.85, 0.6], amount: 1.0 }];
      setBuoyancy(1.2);
      setDissipation(0.8);
      setVorticity(0.25);
      setPalette('feuer');
    },
    wirbel() {
      const N = fluid.N, c = (N + 1) / 2;
      state.emitters = [];
      const omega = 2.5;
      for (let j = 1; j <= N; j++) {
        for (let i = 1; i <= N; i++) {
          const x = (i - c) / N, y = (j - c) / N;
          const rr = Math.sqrt(x * x + y * y);
          const fall = Math.exp(-(rr * rr) / (2 * 0.18 * 0.18));
          const k = fluid.IX(i, j);
          fluid.u[k] = -omega * y * fall;
          fluid.v[k] = omega * x * fall;
        }
      }
      fluid.setBoundary(1, fluid.u);
      fluid.setBoundary(2, fluid.v);
      const R = N * 0.22, r = N * 0.06;
      const colors = [[0.31, 0.76, 0.97], [1.0, 0.55, 0.2], [0.65, 0.5, 1.0], [0.4, 0.9, 0.5]];
      for (let n = 0; n < 4; n++) {
        const a = (n / 4) * Math.PI * 2;
        blob(c + R * Math.cos(a), c + R * Math.sin(a), r, colors[n], 1.6);
      }
    }
  };

  function applyPreset(name) {
    state.preset = name;
    fluid.clear();
    PRESETS[name]();
    el.presets.forEach((b) => b.classList.toggle('active', b.dataset.preset === name));
    state.dirty = true;
  }

  /** Dauerquellen: Farbstoff eintragen und die Geschwindigkeit in der Düse vorgeben (Einlass-Randbedingung). */
  function runEmitters() {
    if (!state.emittersOn) return;
    const N = fluid.N;
    for (const e of state.emitters) {
      blob(e.x, e.y, e.r, e.color, e.amount);
      const i0 = Math.max(1, Math.floor(e.x - e.r)), i1 = Math.min(N, Math.ceil(e.x + e.r));
      const j0 = Math.max(1, Math.floor(e.y - e.r)), j1 = Math.min(N, Math.ceil(e.y + e.r));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if ((i - e.x) ** 2 + (j - e.y) ** 2 > e.r * e.r) continue;
          const k = fluid.IX(i, j);
          fluid.u[k] = e.u; fluid.v[k] = e.v;
        }
      }
    }
  }

  /* -------------------------------------------------------------- Regler */

  function setBuoyancy(v) { fluid.buoyancy = v; el.buoy.value = v; el.buoyOut.textContent = fmtNum(v, 1); }
  function setDissipation(pct) { fluid.dissipation = pct / 100; el.dissip.value = pct; el.dissipOut.textContent = I18n.t('fluid.dissip.value', { v: fmtNum(pct, 1) }); }
  function setVorticity(v) { fluid.vorticity = v; el.vort.value = v; el.vortOut.textContent = fmtNum(v, 2); }
  function showBrush() { el.brushOut.textContent = state.brush === 1 ? I18n.t('tool.brush.one', { n: state.brush }) : I18n.t('tool.brush.many', { n: state.brush }); }
  function setPalette(p) { state.palette = p; el.palette.value = p; state.dirty = true; }

  function bindSliders() {
    el.dt.addEventListener('input', () => { state.dt = Number(el.dt.value); el.dtOut.textContent = fmtNum(state.dt, 2); });
    el.iter.addEventListener('input', () => { fluid.iterations = Number(el.iter.value); el.iterOut.textContent = el.iter.value; });
    el.omega.addEventListener('input', () => { fluid.omega = Number(el.omega.value); el.omegaOut.textContent = fmtNum(fluid.omega, 2); });
    el.visc.addEventListener('input', () => { fluid.viscosity = Number(el.visc.value) * 1e-5; el.viscOut.textContent = fmtNum(fluid.viscosity, 5); });
    el.diff.addEventListener('input', () => { fluid.diffusion = Number(el.diff.value) * 1e-5; el.diffOut.textContent = fmtNum(fluid.diffusion, 5); });
    el.dissip.addEventListener('input', () => setDissipation(Number(el.dissip.value)));
    el.vort.addEventListener('input', () => setVorticity(Number(el.vort.value)));
    el.buoy.addEventListener('input', () => setBuoyancy(Number(el.buoy.value)));
    el.force.addEventListener('input', () => { state.force = Number(el.force.value); el.forceOut.textContent = el.force.value; });
    el.brush.addEventListener('input', () => { state.brush = Number(el.brush.value); showBrush(); });
    el.color.addEventListener('input', () => { state.dye = hexToRgb01(el.color.value); });
    el.size.addEventListener('change', () => {
      createFluid(Number(el.size.value));
      applyPreset(state.preset);
      resizeCanvas();
    });
    el.palette.addEventListener('change', () => setPalette(el.palette.value));
    el.emitters.addEventListener('change', () => { state.emittersOn = el.emitters.checked; });
    el.velocity.addEventListener('change', () => { state.showVelocity = el.velocity.checked; state.dirty = true; });
    el.curlview.addEventListener('change', () => { state.showCurl = el.curlview.checked; state.dirty = true; });
    el.smooth.addEventListener('change', () => { state.smooth = el.smooth.checked; state.dirty = true; });
    el.presets.forEach((b) => b.addEventListener('click', () => applyPreset(b.dataset.preset)));
  }

  /* ----------------------------------------------------------- rendering */

  function resizeCanvas() {
    const rect = el.stage.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (el.view.width !== w || el.view.height !== h) { el.view.width = w; el.view.height = h; }
    const side = Math.min(rect.width, rect.height);
    state.view = { ox: (rect.width - side) / 2, oy: (rect.height - side) / 2, side, dpr };
    state.dirty = true;
  }

  /** Farbstoff (oder Wirbelstärke) in das Offscreen-Bild schreiben. */
  function fillImage() {
    const N = fluid.N, W = N + 2;
    const R = fluid.dens[0], G = fluid.dens[1], B = fluid.dens[2];
    let p = 0;
    if (state.showCurl) {
      const w = fluid.curl();
      let m = 1e-6;
      for (let k = 0; k < w.length; k++) { const a = Math.abs(w[k]); if (a > m) m = a; }
      const lut = LUT.curl;
      for (let j = 1; j <= N; j++) {
        for (let i = 1; i <= N; i++) pix[p++] = lut[Math.round((w[i + W * j] / m * 0.5 + 0.5) * 255)];
      }
    } else if (state.palette === 'tinte') {
      for (let j = 1; j <= N; j++) {
        for (let i = 1; i <= N; i++) {
          const k = i + W * j;
          pix[p++] = rgba((clamp01(R[k]) * 255) | 0, (clamp01(G[k]) * 255) | 0, (clamp01(B[k]) * 255) | 0);
        }
      }
    } else if (state.palette === 'regenbogen') {
      const u = fluid.u, v = fluid.v;
      for (let j = 1; j <= N; j++) {
        for (let i = 1; i <= N; i++) {
          const k = i + W * j;
          const d = clamp01(Math.max(R[k], G[k], B[k]));
          const hue = Math.atan2(v[k], u[k]) / (2 * Math.PI) + 0.5;
          const c = hslToRgb(hue, 0.9, 0.08 + 0.5 * d);
          pix[p++] = rgba((c[0] * 255) | 0, (c[1] * 255) | 0, (c[2] * 255) | 0);
        }
      }
    } else {
      const lut = LUT[state.palette];
      for (let j = 1; j <= N; j++) {
        for (let i = 1; i <= N; i++) {
          const k = i + W * j;
          pix[p++] = lut[(clamp01(Math.max(R[k], G[k], B[k])) * 255) | 0];
        }
      }
    }
    offCtx.putImageData(img, 0, 0);
  }

  function drawVelocity() {
    const { ox, oy, side } = state.view;
    const N = fluid.N, W = N + 2;
    const cell = side / N;
    const k = Math.max(2, Math.round(N / 24));
    const maxSpeed = Math.max(0.05, fluid.maxSpeed());
    const scale = (k * cell * 0.9) / maxSpeed;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let j = Math.ceil(k / 2); j <= N; j += k) {
      for (let i = Math.ceil(k / 2); i <= N; i += k) {
        const idx = i + W * j;
        const u = fluid.u[idx], v = fluid.v[idx];
        const x0 = ox + (i - 0.5) * cell, y0 = oy + (j - 0.5) * cell;
        const x1 = x0 + u * scale, y1 = y0 + v * scale;
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        // Pfeilspitze
        const len = Math.hypot(x1 - x0, y1 - y0);
        if (len > 3) {
          const nx = (x1 - x0) / len, ny = (y1 - y0) / len, s = Math.min(4, len * 0.4);
          ctx.moveTo(x1, y1); ctx.lineTo(x1 - nx * s - ny * s * 0.5, y1 - ny * s + nx * s * 0.5);
          ctx.moveTo(x1, y1); ctx.lineTo(x1 - nx * s + ny * s * 0.5, y1 - ny * s - nx * s * 0.5);
        }
      }
    }
    ctx.stroke();
  }

  function render() {
    const { ox, oy, side, dpr } = state.view;
    fillImage();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = state.stageBg;
    ctx.fillRect(0, 0, el.view.width / dpr, el.view.height / dpr);
    ctx.imageSmoothingEnabled = state.smooth;
    ctx.drawImage(off, ox, oy, side, side);
    if (state.showVelocity) drawVelocity();

    if (state.pointer && state.pointer.hover) {
      const cell = side / fluid.N;
      ctx.beginPath();
      ctx.arc(ox + (state.pointer.hover.x - 0.5) * cell, oy + (state.pointer.hover.y - 0.5) * cell, Math.max(2, state.brush * cell), 0, Math.PI * 2);
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
      ctx.lineWidth = 0.75; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
    }
    state.dirty = false;
  }

  /* ----------------------------------------------------------- main loop */

  let lastFpsTime = performance.now(), frames = 0, msAcc = 0, stepsAcc = 0, lastHud = 0;

  function simulate() {
    runEmitters();
    const t0 = performance.now();
    fluid.step(state.dt);
    msAcc += performance.now() - t0;
    stepsAcc++;
    state.dirty = true;
  }

  /** Zahlen der Statusleiste in der aktuellen Sprache schreiben. */
  function renderHud() {
    el.hudMass.textContent = fmtInt(fluid.totalDensity());
    el.hudDiv.textContent = fluid.steps > 0
      ? fmtNum(fluid.lastDivergenceBefore, 2) + ' → ' + fmtNum(fluid.lastDivergence, 3)
      : fmtNum(fluid.divergence(), 3);
    if (state.msPerStep !== null) el.hudMs.textContent = I18n.t('hud.ms', { v: fmtNum(state.msPerStep, 1) });
  }

  function updateHud(now) {
    if (now - lastHud < 250) return;
    lastHud = now;
    if (stepsAcc > 0) { state.msPerStep = msAcc / stepsAcc; msAcc = 0; stepsAcc = 0; }
    renderHud();
  }

  /** Alle per JavaScript gesetzten Texte neu schreiben (beim Start und nach jedem Sprachwechsel). */
  function refreshTexts() {
    el.play.textContent = state.running ? I18n.t('sim.pause') : I18n.t('sim.start');
    el.dtOut.textContent = fmtNum(state.dt, 2);
    el.omegaOut.textContent = fmtNum(fluid.omega, 2);
    el.viscOut.textContent = fmtNum(fluid.viscosity, 5);
    el.diffOut.textContent = fmtNum(fluid.diffusion, 5);
    el.dissipOut.textContent = I18n.t('fluid.dissip.value', { v: fmtNum(Number(el.dissip.value), 1) });
    el.vortOut.textContent = fmtNum(fluid.vorticity, 2);
    el.buoyOut.textContent = fmtNum(fluid.buoyancy, 1);
    showBrush();
    renderHud();
  }

  function loop(now) {
    if (state.running) {
      simulate();
      frames++;
      if (now - lastFpsTime >= 500) {
        el.hudFps.textContent = Math.round(frames / ((now - lastFpsTime) / 1000));
        lastFpsTime = now; frames = 0;
      }
    } else {
      lastFpsTime = now; frames = 0;
    }
    if (state.dirty) render();
    updateHud(now);
    requestAnimationFrame(loop);
  }

  /* -------------------------------------------------------------- Eingabe */

  /** Zeigerposition → kontinuierliche Zellkoordinaten (Zellmitte i liegt bei i). */
  function toCell(ev) {
    const rect = el.view.getBoundingClientRect();
    const { ox, oy, side } = state.view;
    return {
      x: ((ev.clientX - rect.left - ox) / side) * fluid.N + 0.5,
      y: ((ev.clientY - rect.top - oy) / side) * fluid.N + 0.5
    };
  }

  /**
   * Pinselstrich von a nach b: Farbstoff (optional) und Geschwindigkeit entlang der Zugrichtung in alle Zellen
   * im Pinselradius eintragen. Die Strecke wird in Schritten von ≤ 1 Zelle abgetastet.
   */
  function stroke(a, b, withDye, color) {
    const N = fluid.N;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const samples = Math.max(1, Math.ceil(len));
    const r = state.brush;
    // Geschwindigkeit in Gebietseinheiten: Zugstrecke (Gebietsanteil) × Kraft
    const du = (dx / N) * state.force * 6, dv = (dy / N) * state.force * 6;
    const amount = 0.9 / samples;
    for (let s = 0; s < samples; s++) {
      const t = samples === 1 ? 1 : (s + 1) / samples;
      const cx = a.x + dx * t, cy = a.y + dy * t;
      const i0 = Math.max(1, Math.round(cx - r)), i1 = Math.min(N, Math.round(cx + r));
      const j0 = Math.max(1, Math.round(cy - r)), j1 = Math.min(N, Math.round(cy + r));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
          if (d2 > 1) continue;
          const w = (1 - d2) / samples;
          const k = fluid.IX(i, j);
          fluid.u[k] += du * w; fluid.v[k] += dv * w;
          if (withDye) {
            const q = amount * (1 - d2);
            fluid.dens[0][k] += q * color[0]; fluid.dens[1][k] += q * color[1]; fluid.dens[2][k] += q * color[2];
          }
        }
      }
    }
    state.dirty = true;
  }

  function bindPointer() {
    const c = el.view;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      c.focus({ preventScroll: true });
      c.setPointerCapture(e.pointerId);
      const pos = toCell(e);
      state.pointer = { id: e.pointerId, last: pos, hover: pos, dye: e.button === 0, shift: e.shiftKey };
      c.classList.toggle('pushing', !state.pointer.dye);
      if (state.pointer.dye) stroke(pos, pos, true, state.dye);
      e.preventDefault();
    });
    c.addEventListener('pointermove', (e) => {
      const pos = toCell(e);
      const p = state.pointer;
      if (!p || p.id !== e.pointerId) {
        state.pointer = state.pointer || { hover: null };
        state.pointer.hover = pos;
        state.dirty = true;
        return;
      }
      let color = state.dye;
      if (e.shiftKey && (pos.x !== p.last.x || pos.y !== p.last.y)) {
        const hue = Math.atan2(pos.y - p.last.y, pos.x - p.last.x) / (2 * Math.PI) + 0.5;
        color = hslToRgb(hue, 1, 0.6);
      }
      stroke(p.last, pos, p.dye, color);
      p.last = pos; p.hover = pos;
    });
    const end = (e) => {
      if (state.pointer && state.pointer.id === e.pointerId) {
        state.pointer = { hover: toCell(e) };
        c.classList.remove('pushing');
        state.dirty = true;
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { if (state.pointer && state.pointer.id === undefined) { state.pointer = null; state.dirty = true; } });
  }

  function bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' && tag === 'BUTTON') return;     // Browser aktiviert den fokussierten Button selbst
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.code) {
        case 'Space': e.preventDefault(); setRunning(!state.running); break;
        case 'KeyN': if (!state.running) simulate(); break;
        case 'KeyC': fluid.clear(); state.dirty = true; break;
        case 'KeyV': state.showVelocity = !state.showVelocity; el.velocity.checked = state.showVelocity; state.dirty = true; break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
          setPalette(PALETTE_KEYS[Number(e.code.slice(-1)) - 1]); break;
        default: return;
      }
    });
  }

  function bindButtons() {
    el.play.addEventListener('click', () => setRunning(!state.running));
    el.step.addEventListener('click', () => { if (!state.running) simulate(); });
    el.clear.addEventListener('click', () => { fluid.clear(); state.dirty = true; });
    el.theme.addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      el.theme.textContent = dark ? '☾' : '☀';
      try { localStorage.setItem('fluidsim.theme', dark ? 'dark' : 'light'); } catch (_) { /* egal */ }
      readStageBg();
    });
  }

  function readStageBg() {
    state.stageBg = getComputedStyle(el.stage).backgroundColor || '#080b12';
    state.dirty = true;
  }

  /* --------------------------------------------------------------- start */

  function init() {
    I18n.init();            // Sprache festlegen, bevor die Oberfläche ihre ersten Texte setzt

    try {
      const saved = localStorage.getItem('fluidsim.theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.dataset.theme = saved;
        el.theme.textContent = saved === 'dark' ? '☾' : '☀';
      }
    } catch (_) { /* egal */ }

    createFluid(Number(el.size.value));
    state.dt = Number(el.dt.value);
    state.force = Number(el.force.value);
    state.brush = Number(el.brush.value);
    state.dye = hexToRgb01(el.color.value);
    state.palette = el.palette.value;
    state.smooth = el.smooth.checked;
    state.emittersOn = el.emitters.checked;

    bindSliders();
    bindButtons();
    bindPointer();
    bindKeyboard();
    applyPreset('wirbel');
    refreshTexts();
    I18n.onChange(refreshTexts);
    readStageBg();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    if (window.ResizeObserver) new ResizeObserver(resizeCanvas).observe(el.stage);
    requestAnimationFrame(loop);
  }

  init();
})();
