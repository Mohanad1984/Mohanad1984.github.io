/* app.js – Oberfläche, Rendering und Eingabe für Doppelpendel und N-Körper. Hängt von integrators.js, pendulum.js, nbody.js ab. */
(function () {
  'use strict';

  const P = window.Pendulum, NB = window.NBodyLib;
  const $ = (id) => document.getElementById(id);

  /* --------------------------------------------------------------- helpers */

  const nf = {};
  function fmt(x, digits) {
    digits = digits == null ? 2 : digits;
    const k = 'd' + digits;
    if (!nf[k]) nf[k] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return nf[k].format(x);
  }
  function fmtInt(x) { return new Intl.NumberFormat('de-DE').format(Math.round(x)); }
  /** Kleine relative Größen: Exponentialschreibweise mit Komma, sonst fest. */
  function fmtRel(x) {
    if (!Number.isFinite(x)) return '—';
    const a = Math.abs(x);
    if (a === 0) return '0';
    if (a >= 1e-3) return fmt(x, 4);
    return x.toExponential(2).replace('.', ',').replace('e-', 'e−');
  }
  function fmtEnergy(x) {
    if (!Number.isFinite(x)) return '—';
    const a = Math.abs(x);
    if (a !== 0 && (a < 1e-3 || a >= 1e6)) return x.toExponential(3).replace('.', ',').replace('e-', 'e−').replace('e+', 'e');
    return fmt(x, 3);
  }
  function logSlider(v, min, max) { return min * Math.pow(max / min, v / 100); }
  function logSliderInverse(x, min, max) { return 100 * Math.log(x / min) / Math.log(max / min); }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ---------------------------------------------------------------- theme */

  let theme = 'dark';
  try { theme = localStorage.getItem('pn.theme') || 'dark'; } catch (e) { /* ignorieren */ }
  function applyTheme() {
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    colors = readColors();
  }
  $('btn-theme').addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('pn.theme', theme); } catch (e) { /* ignorieren */ }
    applyTheme();
  });

  let colors = null;
  function readColors() {
    return {
      world: cssVar('--world'), text: cssVar('--text'), muted: cssVar('--muted'), border: cssVar('--border'),
      rod: cssVar('--rod'), bob1: cssVar('--bob-1'), bob2: cssVar('--bob-2'), trail: cssVar('--trail'),
      accent: cssVar('--accent'), danger: cssVar('--danger'), tree: cssVar('--tree'), gridline: cssVar('--gridline')
    };
  }

  /* ------------------------------------------------------------- canvases */

  const stage = document.querySelector('.stage');
  const cvP = $('cv-pend'), cvN = $('cv-nbody'), cvE = $('cv-energy');
  const ctxP = cvP.getContext('2d'), ctxN = cvN.getContext('2d'), ctxE = cvE.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  let EW = 0, EH = 0;

  function resizeCanvases() {
    dpr = window.devicePixelRatio || 1;
    W = stage.clientWidth; H = stage.clientHeight;
    for (const cv of [cvP, cvN]) {
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
    }
    const box = $('energy-box');
    const r = cvE.getBoundingClientRect();
    EW = Math.max(1, Math.round(r.width || (box.clientWidth - 16)));
    EH = Math.max(1, Math.round(r.height || 80));
    cvE.width = Math.round(EW * dpr); cvE.height = Math.round(EH * dpr);
  }
  new ResizeObserver(resizeCanvases).observe(stage);
  resizeCanvases();

  /* ----------------------------------------------------------------- tabs */

  let active = 'pend';
  function showTab(name) {
    active = name;
    const isP = name === 'pend';
    $('tab-pend').classList.toggle('active', isP); $('tab-nbody').classList.toggle('active', !isP);
    $('tab-pend').setAttribute('aria-selected', String(isP)); $('tab-nbody').setAttribute('aria-selected', String(!isP));
    $('side-pend').hidden = !isP; $('side-nbody').hidden = isP;
    cvP.hidden = !isP; cvN.hidden = isP;
    $('hud-pend').hidden = !isP; $('hud-nbody').hidden = isP;
    $('tools-nbody').hidden = isP;
    $('energy-box').hidden = !isP || !pend.showEnergy;
    try { localStorage.setItem('pn.tab', name); } catch (e) { /* ignorieren */ }
    resizeCanvases();
  }
  $('tab-pend').addEventListener('click', () => showTab('pend'));
  $('tab-nbody').addEventListener('click', () => showTab('nbody'));

  /* =================================================================== */
  /* ============================ DOPPELPENDEL ========================= */
  /* =================================================================== */

  const DT_MIN = 1e-4, DT_MAX = 0.1;
  const CHAOS_DELTA = 1e-6, CHAOS_THRESHOLD = 0.1;

  const pend = {
    sims: [],            // Index 0 = Referenzpendel; weitere nur in der Chaos-Demo
    running: false,
    method: 'rk4',
    dt: 0.005,
    sub: 4,
    trailOn: true,
    trailLen: 600,
    trails: [],          // je Pendel: Array von [x, y] (Weltkoordinaten der zweiten Kugel)
    showEnergy: true,
    chaos: false,
    chaosN: 20,
    sepTime: null,
    presetId: 'classic',
    E0: 0,
    history: [],         // ΔE/E₀-Abtastwerte für das Diagramm
    historyEvery: 1,
    frameCount: 0,
    drag: null,          // { bob: 1|2 }
    sps: 0,              // Schritte pro Sekunde (geglättet)
    stepClock: { t: 0, n: 0 }
  };

  const pendUI = {
    m1: $('p-m1'), m2: $('p-m2'), l1: $('p-l1'), l2: $('p-l2'), g: $('p-g'), th1: $('p-th1'), th2: $('p-th2')
  };

  function pParams() {
    return {
      m1: +pendUI.m1.value, m2: +pendUI.m2.value, l1: +pendUI.l1.value, l2: +pendUI.l2.value, g: +pendUI.g.value,
      theta1: +pendUI.th1.value, theta2: +pendUI.th2.value
    };
  }

  function pUpdateLabels() {
    const p = pParams();
    $('p-m1-out').textContent = fmt(p.m1, 1); $('p-m2-out').textContent = fmt(p.m2, 1);
    $('p-l1-out').textContent = fmt(p.l1, 2); $('p-l2-out').textContent = fmt(p.l2, 2);
    $('p-g-out').textContent = fmt(p.g, 2) + ' m/s²';
    $('p-th1-out').textContent = Math.round(p.theta1) + '°'; $('p-th2-out').textContent = Math.round(p.theta2) + '°';
    $('p-dt-out').textContent = fmtDt(pend.dt) + ' s';
    $('p-sub-out').textContent = String(pend.sub);
    $('p-trail-len-out').textContent = String(pend.trailLen);
    $('p-chaos-n-out').textContent = String(pend.chaosN);
    $('e-method').textContent = $('p-method').selectedOptions[0].textContent.split(' (')[0];
  }
  function fmtDt(dt) { return dt >= 0.01 ? fmt(dt, 3) : dt >= 0.001 ? fmt(dt, 4) : fmt(dt, 5); }

  /** Pendel aus den Reglern neu aufbauen (Zeit 0, Energie-Bezug, Spuren leeren). */
  function pRebuild() {
    const p = pParams();
    const base = new P.DoublePendulum({ m1: p.m1, m2: p.m2, l1: p.l1, l2: p.l2, g: p.g });
    base.setState(p.theta1 * P.DEG, p.theta2 * P.DEG, 0, 0);
    pend.sims = pend.chaos ? P.makeEnsemble(base, pend.chaosN, CHAOS_DELTA) : [base];
    pend.trails = pend.sims.map(() => []);
    pend.sepTime = null;
    pResetEnergy();
    pUpdateChaosResult();
  }

  function pResetEnergy() {
    pend.E0 = pend.sims[0].energy().total;
    pend.history = [];
    pend.historyEvery = 1;
    pend.frameCount = 0;
  }

  /** Physikparameter (Massen, Längen, g) live übernehmen – Zustand bleibt, Energie-Bezug wird neu gesetzt. */
  function pApplyPhysics() {
    const p = pParams();
    for (const s of pend.sims) { s.m1 = p.m1; s.m2 = p.m2; s.l1 = p.l1; s.l2 = p.l2; s.g = p.g; }
    pResetEnergy();
  }

  function pApplyPreset(id) {
    const pr = P.presetById(id);
    pend.presetId = pr.id;
    pendUI.m1.value = pr.m1; pendUI.m2.value = pr.m2; pendUI.l1.value = pr.l1; pendUI.l2.value = pr.l2;
    pendUI.th1.value = pr.theta1; pendUI.th2.value = pr.theta2;
    pSetRunning(false);
    pUpdateLabels();
    pRebuild();
    document.querySelectorAll('#p-presets .btn').forEach((b) => b.classList.toggle('active', b.dataset.id === pr.id));
  }

  function pSetRunning(on) {
    pend.running = on;
    const b = $('btn-p-play');
    b.textContent = on ? '❚❚ Pause' : '▶ Start';
    b.setAttribute('aria-pressed', String(on));
    $('hud-p-hint').textContent = on ? 'Läuft · Pause, um die Kugeln zu ziehen' : 'Pausiert · Kugeln mit der Maus ziehen';
    cvP.dataset.tool = on ? 'none' : 'drag';
    if (!on) pend.sps = 0;
  }

  function pStep(times) {
    const t0 = performance.now();
    for (let k = 0; k < times; k++) {
      for (const s of pend.sims) s.step(pend.dt, pend.method);
    }
    pend.stepClock.t += performance.now() - t0;
    pend.stepClock.n += times;
    // Spuren
    if (pend.trailOn) {
      for (let i = 0; i < pend.sims.length; i++) {
        const q = pend.sims[i].positions();
        const tr = pend.trails[i];
        tr.push([q.x2, q.y2]);
        const max = pend.chaos ? Math.min(pend.trailLen, 400) : pend.trailLen;
        if (tr.length > max) tr.splice(0, tr.length - max);
      }
    }
    // Chaos-Trennung
    if (pend.chaos && pend.sepTime === null && P.maxSeparation(pend.sims) > CHAOS_THRESHOLD) {
      pend.sepTime = pend.sims[0].t;
      pUpdateChaosResult();
    }
    // Energie-Verlauf
    pend.frameCount++;
    if (pend.frameCount % pend.historyEvery === 0) {
      const E = pend.sims[0].energy().total;
      const ref = Math.max(Math.abs(pend.E0), 1e-9 * pend.sims[0].energyScale());
      pend.history.push((E - pend.E0) / ref);
      if (pend.history.length > 600) {
        pend.history = pend.history.filter((_, i) => i % 2 === 0);
        pend.historyEvery *= 2;
      }
    }
  }

  function pUpdateChaosResult() {
    const el = $('p-chaos-result');
    el.hidden = !pend.chaos;
    if (!pend.chaos) return;
    if (pend.sepTime !== null) el.textContent = `Trennung > ${fmt(CHAOS_THRESHOLD, 1)} rad nach t = ${fmt(pend.sepTime, 2)} s`;
    else el.textContent = `Noch nicht getrennt (t = ${fmt(pend.sims[0].t, 2)} s, max. Abweichung ${fmtRel(P.maxSeparation(pend.sims))} rad)`;
  }

  /* ---------------------------------------------------------- Rendering */

  function pGeometry() {
    const s = pend.sims[0];
    const scale = 0.46 * Math.min(W, H) / (s.l1 + s.l2);
    return { cx: W / 2, cy: H / 2, scale };
  }

  function pDraw() {
    const ctx = ctxP;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.world;
    ctx.fillRect(0, 0, W, H);
    const g = pGeometry();
    const n = pend.sims.length;

    // Aufhängung
    ctx.strokeStyle = colors.border; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(g.cx - 30, g.cy); ctx.lineTo(g.cx + 30, g.cy); ctx.stroke();

    // Spuren
    if (pend.trailOn) {
      ctx.lineWidth = n > 1 ? 1 : 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const tr = pend.trails[i];
        if (tr.length < 2) continue;
        const col = n > 1 ? `hsl(${(i * 360 / n) | 0} 80% 60%)` : colors.trail;
        if (n > 1) {
          ctx.globalAlpha = 0.55; ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(g.cx + tr[0][0] * g.scale, g.cy + tr[0][1] * g.scale);
          for (let k = 1; k < tr.length; k++) ctx.lineTo(g.cx + tr[k][0] * g.scale, g.cy + tr[k][1] * g.scale);
          ctx.stroke();
        } else {
          // ausblendende Spur: in Blöcken mit steigender Deckkraft zeichnen
          const blocks = 24, per = Math.ceil(tr.length / blocks);
          ctx.strokeStyle = col;
          for (let b = 0; b < blocks; b++) {
            const from = b * per, to = Math.min(tr.length - 1, (b + 1) * per);
            if (from >= to) continue;
            ctx.globalAlpha = 0.08 + 0.85 * ((b + 1) / blocks);
            ctx.beginPath();
            ctx.moveTo(g.cx + tr[from][0] * g.scale, g.cy + tr[from][1] * g.scale);
            for (let k = from + 1; k <= to; k++) ctx.lineTo(g.cx + tr[k][0] * g.scale, g.cy + tr[k][1] * g.scale);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // Pendel (Ensemble-Mitglieder dünn und farbig, Referenz zuletzt)
    for (let i = n - 1; i >= 0; i--) {
      const s = pend.sims[i], q = s.positions();
      const x1 = g.cx + q.x1 * g.scale, y1 = g.cy + q.y1 * g.scale;
      const x2 = g.cx + q.x2 * g.scale, y2 = g.cy + q.y2 * g.scale;
      const col = n > 1 ? `hsl(${(i * 360 / n) | 0} 80% 60%)` : null;
      ctx.lineWidth = n > 1 ? 1.5 : 3; ctx.lineCap = 'round';
      ctx.strokeStyle = col || colors.rod;
      ctx.globalAlpha = n > 1 && i > 0 ? 0.7 : 1;
      ctx.beginPath(); ctx.moveTo(g.cx, g.cy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const mt = s.m1 + s.m2;
      const r1 = n > 1 ? 3 : 5 + 7 * Math.sqrt(s.m1 / mt), r2 = n > 1 ? 3 : 5 + 7 * Math.sqrt(s.m2 / mt);
      ctx.fillStyle = col || colors.bob1;
      ctx.beginPath(); ctx.arc(x1, y1, r1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col || colors.bob2;
      ctx.beginPath(); ctx.arc(x2, y2, r2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Drehpunkt
    ctx.fillStyle = colors.muted;
    ctx.beginPath(); ctx.arc(g.cx, g.cy, 3.5, 0, Math.PI * 2); ctx.fill();

    // Hervorhebung beim Ziehen / im Pausenzustand
    if (!pend.running && n === 1) {
      const q = pend.sims[0].positions();
      ctx.strokeStyle = colors.accent; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      for (const [x, y] of [[q.x1, q.y1], [q.x2, q.y2]]) {
        ctx.beginPath(); ctx.arc(g.cx + x * g.scale, g.cy + y * g.scale, 15, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    pDrawEnergy();
    pUpdateHud();
  }

  function pDrawEnergy() {
    if (!pend.showEnergy || active !== 'pend') return;
    const ctx = ctxE;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, EW, EH);
    const h = pend.history;
    let maxAbs = 1e-9;
    for (const v of h) maxAbs = Math.max(maxAbs, Math.abs(v));
    const pad = 4, mid = EH / 2, amp = (EH / 2 - pad);
    // Nulllinie
    ctx.strokeStyle = colors.border; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, mid + 0.5); ctx.lineTo(EW, mid + 0.5); ctx.stroke();
    // Skala
    ctx.fillStyle = colors.muted; ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'top';
    ctx.fillText('+' + fmtRel(maxAbs), 2, 1);
    ctx.textBaseline = 'bottom'; ctx.fillText('−' + fmtRel(maxAbs), 2, EH - 1);
    if (h.length > 1) {
      const isEuler = pend.method === 'euler';
      ctx.strokeStyle = isEuler ? colors.danger : pend.method === 'rk4' ? colors.bob1 : colors.trail;
      ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < h.length; i++) {
        const x = i / (h.length - 1) * (EW - 1), y = mid - h[i] / maxAbs * amp;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const last = h.length ? h[h.length - 1] : 0;
    $('e-drift').textContent = fmtRel(last);
  }

  function pUpdateHud() {
    const s = pend.sims[0];
    const E = s.energy();
    $('hud-p-t').textContent = fmt(s.t, 2) + ' s';
    $('hud-p-e').textContent = fmtEnergy(E.total) + ' J';
    const ref = Math.max(Math.abs(pend.E0), 1e-9 * s.energyScale());
    $('hud-p-drift').textContent = fmtRel((E.total - pend.E0) / ref);
    $('hud-p-sps').textContent = pend.running && pend.sps > 0 ? fmtInt(pend.sps) + ' Schritte/s' : (pend.method === 'rk4' ? 'RK4' : pend.method === 'euler' ? 'Euler' : 'Symplektisch');
    if (pend.chaos && pend.sepTime === null && pend.running && (pend.frameCount & 7) === 0) pUpdateChaosResult();
  }

  /* -------------------------------------------------------------- Eingabe */

  function pPointerWorld(e) {
    const r = cvP.getBoundingClientRect(), g = pGeometry();
    return { x: (e.clientX - r.left - g.cx) / g.scale, y: (e.clientY - r.top - g.cy) / g.scale, g };
  }

  cvP.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (pend.running) { toast('Zum Ziehen zuerst pausieren (Leertaste)'); return; }
    if (pend.sims.length !== 1) { toast('Ziehen nur ohne Chaos-Demo möglich'); return; }
    const w = pPointerWorld(e), q = pend.sims[0].positions();
    const d1 = Math.hypot(w.x - q.x1, w.y - q.y1) * w.g.scale, d2 = Math.hypot(w.x - q.x2, w.y - q.y2) * w.g.scale;
    const grab = 22;
    let bob = 0;
    if (d2 <= grab && d2 <= d1) bob = 2; else if (d1 <= grab) bob = 1;
    if (!bob) return;
    pend.drag = { bob };
    cvP.classList.add('dragging');
    cvP.setPointerCapture(e.pointerId);
  });
  cvP.addEventListener('pointermove', (e) => {
    if (!pend.drag) return;
    const w = pPointerWorld(e), s = pend.sims[0];
    s.pointBobAt(pend.drag.bob, w.x, w.y);
    pendUI.th1.value = Math.round(s.state[0] / P.DEG);
    pendUI.th2.value = Math.round(s.state[1] / P.DEG);
    pend.trails[0].length = 0;
    pend.sepTime = null;
    pResetEnergy();
    pUpdateLabels();
  });
  const pEndDrag = () => { if (pend.drag) { pend.drag = null; cvP.classList.remove('dragging'); } };
  cvP.addEventListener('pointerup', pEndDrag);
  cvP.addEventListener('pointercancel', pEndDrag);

  /* ------------------------------------------------------------ Bedienung */

  $('btn-p-play').addEventListener('click', () => pSetRunning(!pend.running));
  $('btn-p-step').addEventListener('click', () => { pSetRunning(false); pStep(1); });
  $('btn-p-reset').addEventListener('click', () => { pSetRunning(false); pRebuild(); });
  $('p-method').addEventListener('change', (e) => { pend.method = e.target.value; pResetEnergy(); pUpdateLabels(); });
  $('p-dt').addEventListener('input', (e) => { pend.dt = logSlider(+e.target.value, DT_MIN, DT_MAX); pUpdateLabels(); });
  $('p-sub').addEventListener('input', (e) => { pend.sub = +e.target.value; pUpdateLabels(); });
  for (const key of ['m1', 'm2', 'l1', 'l2', 'g']) {
    pendUI[key].addEventListener('input', () => { pUpdateLabels(); pApplyPhysics(); });
  }
  for (const key of ['th1', 'th2']) {
    pendUI[key].addEventListener('input', () => {
      pSetRunning(false);
      pUpdateLabels();
      pRebuild();
    });
  }
  $('p-trail').addEventListener('change', (e) => { pend.trailOn = e.target.checked; if (!pend.trailOn) pend.trails.forEach((t) => { t.length = 0; }); });
  $('p-trail-len').addEventListener('input', (e) => { pend.trailLen = +e.target.value; pUpdateLabels(); });
  $('p-energy').addEventListener('change', (e) => { pend.showEnergy = e.target.checked; $('energy-box').hidden = !pend.showEnergy; resizeCanvases(); });
  $('p-chaos').addEventListener('change', (e) => { pend.chaos = e.target.checked; pSetRunning(false); pRebuild(); });
  $('p-chaos-n').addEventListener('input', (e) => { pend.chaosN = +e.target.value; pUpdateLabels(); if (pend.chaos) { pSetRunning(false); pRebuild(); } });

  (function buildPresets() {
    const box = $('p-presets');
    for (const pr of P.PRESETS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.dataset.id = pr.id; b.textContent = pr.name;
      b.addEventListener('click', () => pApplyPreset(pr.id));
      box.appendChild(b);
    }
  }());

  /* =================================================================== */
  /* ============================== N-KÖRPER =========================== */
  /* =================================================================== */

  const EPS_MIN = 1e-3, EPS_MAX = 1, MASS_MIN = 1e-4, MASS_MAX = 2;

  const nb = {
    sim: null,
    presetId: 'sun-planets',
    running: false,
    integ: 'leapfrog',
    dt: 0.005,
    sub: 2,
    force: 'brute',
    theta: 0.5,
    drawTree: false,
    trailsOn: false,
    colorBy: 'speed',
    follow: false,
    newMass: 0.01,
    cam: { x: 0, y: 0, scale: 60 },
    tool: 'add',
    addDrag: null,
    panDrag: null,
    E0: null,
    p0: null,
    msEma: 0,
    evals: 0,
    vmaxEma: 1,
    trail: null,         // { buf: Float64Array, K, head, len }
    seed: 1
  };

  function nPresetMeta() { return NB.presetById(nb.presetId); }

  function nUpdateLabels() {
    $('n-dt-out').textContent = fmtDt(nb.dt);
    $('n-sub-out').textContent = String(nb.sub);
    $('n-theta-out').textContent = fmt(nb.theta, 2);
    $('n-eps-out').textContent = nb.eps === 0 ? '0' : fmt(nb.eps, 3);
    $('n-newmass-out').textContent = nb.newMass >= 0.01 ? fmt(nb.newMass, 3) : fmtRel(nb.newMass);
    const meta = nPresetMeta();
    const countField = $('n-count-field');
    const hasCount = meta.random || meta.countLabel;
    countField.classList.toggle('disabled', !hasCount);
    $('n-count').disabled = !hasCount;
    $('n-count-label').textContent = meta.countLabel || 'Körperanzahl';
    $('n-count-out').textContent = fmtInt(+$('n-count').value);
    const bh = nb.force === 'barneshut';
    $('n-theta-field').classList.toggle('disabled', !bh);
    $('n-theta').disabled = !bh;
  }

  function nConfigureCountSlider() {
    const meta = nPresetMeta(), sl = $('n-count');
    if (meta.random || meta.countLabel) {
      sl.min = meta.min; sl.max = meta.max; sl.step = meta.max > 100 ? 10 : 1;
      sl.value = meta.defaultN;
    }
  }

  /** Szenario laden: Preset erzeugen, Kamera einpassen, Energie-Bezug setzen. */
  function nLoadPreset(keepCamera) {
    const meta = nPresetMeta();
    const n = (meta.random || meta.countLabel) ? +$('n-count').value : 0;
    nb.seed = Math.max(0, Math.floor(+$('n-seed').value || 0));
    const preset = NB.makePreset(nb.presetId, n, NB.mulberry32(nb.seed || 1));
    nb.preset = preset;
    nb.sim = NB.NBody.fromPreset(preset);
    nb.eps = preset.eps;
    $('n-eps').value = preset.eps <= 0 ? 0 : clamp(logSliderInverse(preset.eps, EPS_MIN, EPS_MAX), 0, 100);
    nb.dt = preset.dt;
    $('n-dt').value = clamp(logSliderInverse(nb.dt, DT_MIN, DT_MAX), 0, 100);
    if (!keepCamera) {
      nb.cam.x = 0; nb.cam.y = 0;
      nb.cam.scale = 0.5 * Math.min(W, H) / preset.scale;
    }
    nResetDiagnostics();
    nResetTrails();
    nUpdateLabels();
  }

  function nResetDiagnostics() {
    const E = nb.sim.energy();
    nb.E0 = E.total;
    nb.p0 = nb.sim.momentum();
    nb.msEma = 0;
    nb.vmaxEma = Math.max(nb.sim.maxSpeed(), 1e-9);
  }

  function nResetTrails() {
    const n = nb.sim.n;
    if (!nb.trailsOn || n === 0) { nb.trail = null; return; }
    const K = n <= 100 ? 120 : n <= 500 ? 40 : n <= 1200 ? 16 : 8;
    nb.trail = { buf: new Float64Array(n * K * 2), K, head: 0, len: 0, n };
  }

  function nPushTrail() {
    const tr = nb.trail, sim = nb.sim;
    if (!tr) return;
    if (tr.n !== sim.n) { nResetTrails(); return; }
    const K = tr.K, h = tr.head;
    for (let i = 0; i < sim.n; i++) {
      const o = (i * K + h) * 2;
      tr.buf[o] = sim.pos[2 * i]; tr.buf[o + 1] = sim.pos[2 * i + 1];
    }
    tr.head = (h + 1) % K;
    if (tr.len < K) tr.len++;
  }

  function nSetRunning(on) {
    nb.running = on;
    const b = $('btn-n-play');
    b.textContent = on ? '❚❚ Pause' : '▶ Start';
    b.setAttribute('aria-pressed', String(on));
  }

  function nStep(times) {
    const sim = nb.sim;
    if (sim.n === 0) return;
    let ms = 0, ev = 0;
    for (let k = 0; k < times; k++) {
      sim.step(nb.dt, nb.integ, nb.force, nb.theta);
      ms += sim.stats.stepMs; ev += sim.stats.evaluations;
    }
    const perStep = ms / times;
    nb.msEma = nb.msEma ? nb.msEma * 0.9 + perStep * 0.1 : perStep;
    nb.evals = ev / times;
    if (nb.trailsOn) nPushTrail();
    if (nb.follow) { const c = sim.centerOfMass(); nb.cam.x = c.x; nb.cam.y = c.y; }
  }

  /* ------------------------------------------------------------- Kamera */

  function w2s(x, y) { return [W / 2 + (x - nb.cam.x) * nb.cam.scale, H / 2 - (y - nb.cam.y) * nb.cam.scale]; }
  function s2w(sx, sy) { return [nb.cam.x + (sx - W / 2) / nb.cam.scale, nb.cam.y - (sy - H / 2) / nb.cam.scale]; }

  function nZoomAt(factor, sx, sy) {
    const [wx, wy] = s2w(sx, sy);
    nb.cam.scale = clamp(nb.cam.scale * factor, 0.05, 5000);
    const [nx, ny] = s2w(sx, sy);
    nb.cam.x += wx - nx; nb.cam.y += wy - ny;
  }

  function nFit() {
    const sim = nb.sim;
    if (sim.n === 0) { nb.cam.scale = 0.5 * Math.min(W, H) / 5; nb.cam.x = nb.cam.y = 0; return; }
    const b = sim.bounds();
    const ext = Math.max(b.maxX - b.minX, b.maxY - b.minY, 1e-6);
    nb.cam.x = (b.minX + b.maxX) / 2; nb.cam.y = (b.minY + b.maxY) / 2;
    nb.cam.scale = 0.9 * Math.min(W, H) / ext;
  }

  /* ----------------------------------------------------------- Rendering */

  function bodyColor(i, sim, mMax) {
    if (nb.colorBy === 'mass') {
      const t = clamp(Math.log10(sim.mass[i] / mMax * 1e4) / 4, 0, 1);   // 4 Dekaden
      return `hsl(${200 - 165 * t} ${55 + 35 * t}% ${70 - 12 * t}%)`;
    }
    const v = Math.hypot(sim.vel[2 * i], sim.vel[2 * i + 1]);
    const t = clamp(v / nb.vmaxEma, 0, 1);
    return `hsl(${220 - 220 * t} 85% 60%)`;
  }

  function nDraw() {
    const ctx = ctxN, sim = nb.sim;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.world;
    ctx.fillRect(0, 0, W, H);
    const n = sim.n;

    // Barnes-Hut-Baum
    if (nb.drawTree && n > 1) {
      // Bei Barnes-Hut liegt der Baum des letzten Schritts vor; sonst (oder nach Änderungen im Pausenzustand) eigenen Baum aufbauen und cachen.
      let tree = (nb.force === 'barneshut' && sim.lastTree && sim.lastTree.n === n) ? sim.lastTree : null;
      if (!tree) {
        if (!nb.treeCache || nb.treeCache.n !== n || nb.treeStamp !== sim.steps || nb.treeDirty) {
          nb.treeCache = new NB.BarnesHutTree(sim.pos, sim.mass, n);
          nb.treeStamp = sim.steps; nb.treeDirty = false;
        }
        tree = nb.treeCache;
      }
      ctx.strokeStyle = colors.tree; ctx.lineWidth = 1;
      ctx.beginPath();
      let drawn = 0;
      tree.forEachNode((cx, cy, half) => {
        const size = 2 * half * nb.cam.scale;
        if (size < 3 || drawn > 6000) return;
        const [sx, sy] = w2s(cx - half, cy + half);
        if (sx > W || sy > H || sx + size < 0 || sy + size < 0) return;
        ctx.rect(sx, sy, size, size);
        drawn++;
      });
      ctx.stroke();
    }

    // Massenskala
    let mMax = 0, mTot = 0;
    for (let i = 0; i < n; i++) { if (sim.mass[i] > mMax) mMax = sim.mass[i]; mTot += sim.mass[i]; }
    const vmax = sim.maxSpeed();
    nb.vmaxEma = Math.max(1e-9, nb.vmaxEma * 0.95 + vmax * 0.05);

    // Spuren
    const tr = nb.trail;
    if (nb.trailsOn && tr && tr.len > 1 && tr.n === n) {
      ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
      const K = tr.K, start = (tr.head - tr.len + K) % K;
      for (let i = 0; i < n; i++) {
        ctx.strokeStyle = bodyColor(i, sim, mMax);
        ctx.beginPath();
        for (let k = 0; k < tr.len; k++) {
          const o = (i * K + (start + k) % K) * 2;
          const [sx, sy] = w2s(tr.buf[o], tr.buf[o + 1]);
          if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Körper
    for (let i = 0; i < n; i++) {
      const [sx, sy] = w2s(sim.pos[2 * i], sim.pos[2 * i + 1]);
      if (sx < -10 || sy < -10 || sx > W + 10 || sy > H + 10) continue;
      const r = 1.5 + 6.5 * Math.sqrt(sim.mass[i] / mTot);
      ctx.fillStyle = bodyColor(i, sim, mMax);
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }

    // Schwerpunkt
    if (nb.follow && n > 0) {
      const c = sim.centerOfMass(); const [sx, sy] = w2s(c.x, c.y);
      ctx.strokeStyle = colors.muted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx - 8, sy); ctx.lineTo(sx + 8, sy); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx, sy + 8); ctx.stroke();
    }

    // Vorschau beim Hinzufügen
    if (nb.addDrag) {
      const d = nb.addDrag;
      const [x0, y0] = w2s(d.x0, d.y0), [x1, y1] = w2s(d.x, d.y);
      ctx.strokeStyle = colors.accent; ctx.fillStyle = colors.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ctx.beginPath(); ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - 9 * Math.cos(ang - 0.4), y1 - 9 * Math.sin(ang - 0.4));
      ctx.lineTo(x1 - 9 * Math.cos(ang + 0.4), y1 - 9 * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
      const r = 1.5 + 6.5 * Math.sqrt(nb.newMass / (mTot + nb.newMass));
      ctx.beginPath(); ctx.arc(x0, y0, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
      ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.fillStyle = colors.text; ctx.textBaseline = 'bottom';
      ctx.fillText('v = ' + fmt(Math.hypot(d.x - d.x0, d.y - d.y0), 2), x1 + 8, y1 - 4);
    }

    nUpdateHud();
  }

  function nUpdateHud() {
    const sim = nb.sim;
    $('hud-n-n').textContent = fmtInt(sim.n);
    $('hud-n-t').textContent = fmt(sim.t, 2);
    $('hud-n-ms').textContent = nb.msEma ? fmt(nb.msEma, 2) : '—';
    $('hud-n-ev').textContent = nb.evals ? fmtInt(nb.evals) + (nb.force === 'barneshut' ? ' (BH θ=' + fmt(nb.theta, 2) + ')' : ' (n²)') : '—';
    if (sim.n > 0) {
      const E = sim.energy();
      $('hud-n-e').textContent = fmtEnergy(E.total) + ' (T ' + fmtEnergy(E.kinetic) + ' · V ' + fmtEnergy(E.potential) + ')';
      const ref = Math.max(Math.abs(nb.E0 || 0), 1e-12 * (E.kinetic + Math.abs(E.potential)));
      $('hud-n-drift').textContent = nb.E0 == null || ref === 0 ? '—' : fmtRel((E.total - nb.E0) / ref);
      const p = sim.momentum();
      $('hud-n-p').textContent = fmtEnergy(Math.hypot(p.px, p.py)) + (nb.p0 ? ' (Δ ' + fmtRel(Math.hypot(p.px - nb.p0.px, p.py - nb.p0.py)) + ')' : '');
    } else {
      $('hud-n-e').textContent = '—'; $('hud-n-drift').textContent = '—'; $('hud-n-p').textContent = '—';
    }
    $('hud-n-zoom').textContent = fmt(nb.cam.scale, 1) + ' px/Einheit';
  }

  /* -------------------------------------------------------------- Eingabe */

  function nPointer(e) { const r = cvN.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  cvN.addEventListener('contextmenu', (e) => e.preventDefault());
  cvN.addEventListener('pointerdown', (e) => {
    const [sx, sy] = nPointer(e);
    if (e.button === 2 || e.button === 1 || (e.button === 0 && nb.tool === 'pan')) {
      nb.panDrag = { sx, sy, cx: nb.cam.x, cy: nb.cam.y };
      cvN.classList.add('dragging');
      cvN.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button === 0 && nb.tool === 'add') {
      const [wx, wy] = s2w(sx, sy);
      nb.addDrag = { x0: wx, y0: wy, x: wx, y: wy };
      cvN.setPointerCapture(e.pointerId);
    }
  });
  cvN.addEventListener('pointermove', (e) => {
    const [sx, sy] = nPointer(e);
    if (nb.panDrag) {
      const d = nb.panDrag;
      nb.cam.x = d.cx - (sx - d.sx) / nb.cam.scale;
      nb.cam.y = d.cy + (sy - d.sy) / nb.cam.scale;
      if (nb.follow) { nb.follow = false; $('n-follow').checked = false; }
    } else if (nb.addDrag) {
      const [wx, wy] = s2w(sx, sy);
      nb.addDrag.x = wx; nb.addDrag.y = wy;
    }
  });
  const nEndDrag = (e) => {
    if (nb.panDrag) { nb.panDrag = null; cvN.classList.remove('dragging'); }
    if (nb.addDrag) {
      const d = nb.addDrag;
      nb.addDrag = null;
      if (e.type === 'pointerup') {
        nb.sim.addBody(d.x0, d.y0, d.x - d.x0, d.y - d.y0, nb.newMass);
        nResetDiagnostics();
        nResetTrails();
        nb.evals = 0;
        nb.treeDirty = true;
      }
    }
  };
  cvN.addEventListener('pointerup', nEndDrag);
  cvN.addEventListener('pointercancel', nEndDrag);
  cvN.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [sx, sy] = nPointer(e);
    nZoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, sx, sy);
  }, { passive: false });

  function nSetTool(tool) {
    nb.tool = tool;
    cvN.dataset.tool = tool;
    $('tool-add').classList.toggle('active', tool === 'add');
    $('tool-pan').classList.toggle('active', tool === 'pan');
    $('hud-n-hint').textContent = tool === 'add'
      ? 'Ziehen fügt einen Körper hinzu · Mausrad zoomt · Rechtsziehen verschiebt'
      : 'Ziehen verschiebt die Ansicht · Mausrad zoomt';
  }
  $('tool-add').addEventListener('click', () => nSetTool('add'));
  $('tool-pan').addEventListener('click', () => nSetTool('pan'));
  $('btn-zoom-in').addEventListener('click', () => nZoomAt(1.3, W / 2, H / 2));
  $('btn-zoom-out').addEventListener('click', () => nZoomAt(1 / 1.3, W / 2, H / 2));
  $('btn-fit').addEventListener('click', () => { nFit(); if (nb.follow) { nb.follow = false; $('n-follow').checked = false; } });

  /* ------------------------------------------------------------ Bedienung */

  $('btn-n-play').addEventListener('click', () => nSetRunning(!nb.running));
  $('btn-n-step').addEventListener('click', () => { nSetRunning(false); nStep(1); });
  $('btn-n-reset').addEventListener('click', () => { nSetRunning(false); nLoadPreset(false); });
  $('btn-n-clear').addEventListener('click', () => { nSetRunning(false); nb.sim.clear(); nb.E0 = null; nb.p0 = null; nb.evals = 0; nb.msEma = 0; nResetTrails(); toast('Fläche geleert – Körper per Ziehen hinzufügen'); });
  $('btn-n-generate').addEventListener('click', () => { nSetRunning(false); nLoadPreset(false); });
  $('n-preset').addEventListener('change', (e) => { nb.presetId = e.target.value; nConfigureCountSlider(); nSetRunning(false); nLoadPreset(false); });
  $('n-count').addEventListener('input', () => nUpdateLabels());
  $('n-count').addEventListener('change', () => { nSetRunning(false); nLoadPreset(true); });
  $('n-seed').addEventListener('change', () => { nSetRunning(false); nLoadPreset(true); });
  $('n-integ').addEventListener('change', (e) => { nb.integ = e.target.value; nb.sim.accValid = false; nResetDiagnostics(); });
  $('n-dt').addEventListener('input', (e) => { nb.dt = logSlider(+e.target.value, DT_MIN, DT_MAX); nUpdateLabels(); });
  $('n-sub').addEventListener('input', (e) => { nb.sub = +e.target.value; nUpdateLabels(); });
  document.querySelectorAll('input[name="n-force"]').forEach((r) => r.addEventListener('change', (e) => {
    nb.force = e.target.value; nb.sim.accValid = false; nb.msEma = 0; nUpdateLabels();
  }));
  $('n-theta').addEventListener('input', (e) => { nb.theta = +e.target.value; nb.sim.accValid = false; nUpdateLabels(); });
  $('n-tree').addEventListener('change', (e) => { nb.drawTree = e.target.checked; });
  $('n-eps').addEventListener('input', (e) => {
    const v = +e.target.value;
    nb.eps = v === 0 ? 0 : logSlider(v, EPS_MIN, EPS_MAX);
    nb.sim.eps = nb.eps; nb.sim.accValid = false; nResetDiagnostics(); nUpdateLabels();
  });
  $('n-newmass').addEventListener('input', (e) => { nb.newMass = logSlider(+e.target.value, MASS_MIN, MASS_MAX); nUpdateLabels(); });
  $('n-trails').addEventListener('change', (e) => { nb.trailsOn = e.target.checked; nResetTrails(); });
  $('n-color').addEventListener('change', (e) => { nb.colorBy = e.target.value; });
  $('n-follow').addEventListener('change', (e) => { nb.follow = e.target.checked; });

  (function buildPresetSelect() {
    const sel = $('n-preset');
    for (const pr of NB.PRESETS) {
      const o = document.createElement('option');
      o.value = pr.id; o.textContent = pr.name;
      sel.appendChild(o);
    }
    sel.value = nb.presetId;
  }());

  /* =================================================================== */
  /* ============================ Tastatur, Loop ======================= */
  /* =================================================================== */

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tgt = e.target;
    if (tgt.closest && tgt.closest('input, select, textarea')) return;
    if (e.code === 'Space' && tgt.tagName === 'BUTTON') return;   // Browser klickt den Button selbst
    const isP = active === 'pend';
    switch (e.code) {
      case 'Space': e.preventDefault(); if (isP) pSetRunning(!pend.running); else nSetRunning(!nb.running); break;
      case 'KeyN': if (isP) { pSetRunning(false); pStep(1); } else { nSetRunning(false); nStep(1); } break;
      case 'KeyR': if (isP) { pSetRunning(false); pRebuild(); } else { nSetRunning(false); nLoadPreset(false); } break;
      case 'KeyT':
        if (isP) { pend.trailOn = !pend.trailOn; $('p-trail').checked = pend.trailOn; if (!pend.trailOn) pend.trails.forEach((t) => { t.length = 0; }); }
        else { nb.trailsOn = !nb.trailsOn; $('n-trails').checked = nb.trailsOn; nResetTrails(); }
        break;
      case 'Digit1': showTab('pend'); break;
      case 'Digit2': showTab('nbody'); break;
      default: return;
    }
  });

  let lastSps = performance.now();
  function frame(now) {
    if (active === 'pend') {
      if (pend.running) {
        pStep(pend.sub);
        if (now - lastSps > 500) {
          const c = pend.stepClock;
          pend.sps = c.n * pend.sims.length / ((now - lastSps) / 1000);
          c.t = 0; c.n = 0; lastSps = now;
        }
      }
      pDraw();
    } else {
      if (nb.running) nStep(nb.sub);
      nDraw();
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------- Start */

  applyTheme();
  pend.dt = logSlider(+$('p-dt').value, DT_MIN, DT_MAX);
  pend.sub = +$('p-sub').value;
  pend.trailLen = +$('p-trail-len').value;
  pend.chaosN = +$('p-chaos-n').value;
  pApplyPreset('classic');
  pSetRunning(false);

  nb.newMass = logSlider(+$('n-newmass').value, MASS_MIN, MASS_MAX);
  nb.sub = +$('n-sub').value;
  nConfigureCountSlider();
  nLoadPreset(false);
  nSetTool('add');

  let tab = 'pend';
  try { tab = localStorage.getItem('pn.tab') || 'pend'; } catch (e) { /* ignorieren */ }
  showTab(tab === 'nbody' ? 'nbody' : 'pend');
  if (tab === 'nbody') nFit();
  requestAnimationFrame(frame);
}());
