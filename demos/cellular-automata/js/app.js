/* app.js – UI, Rendering und Eingabe für die Seite „Zelluläre Automaten“.
 * Benötigt i18n.js, lang.js (Wörterbuch de/en/ar) und automata.js. */
(function () {
  'use strict';

  const A = window.Automata;
  const I18n = window.I18n;
  const $ = (id) => document.getElementById(id);
  const SETTINGS_KEY = 'cellular-automata.settings';
  const MODES = ['elementary', 'ant', 'wire'];

  /* ------------------------------------------------------------------ i18n */

  /* Wörterbuch-Schlüssel für Werte, die aus der Engine oder aus dem Zustand kommen. */
  const TOOL_KEY = { conductor: 'wire.tool.conductor', head: 'wire.tool.head', tail: 'wire.tool.tail', erase: 'wire.tool.erase' };
  const TURN_KEY = { 1: 'ant.turn.right', 3: 'ant.turn.left', 0: 'ant.turn.straight', 2: 'ant.turn.back' };
  const DIR_KEY = ['dir.n', 'dir.e', 'dir.s', 'dir.w'];
  const LOADED_KEY = { diode: 'wire.loaded.diode', clock: 'wire.loaded.clock', xor: 'wire.loaded.xor', and: 'wire.loaded.and' };

  /** Zahl mit Tausendertrennung; immer westliche Ziffern (auch auf Arabisch). */
  function fmt(n) { return n.toLocaleString(I18n.lang() === 'de' ? 'de-DE' : 'en-US'); }
  function bits3(n) { return n.toString(2).padStart(3, '0'); }

  /** <option>, deren Text dem Wörterbuch folgt (I18n.apply setzt ihn bei jedem Sprachwechsel neu). */
  function i18nOption(value, key) {
    const o = document.createElement('option');
    o.value = value;
    o.setAttribute('data-i18n', key);
    o.textContent = I18n.t(key);
    return o;
  }

  /* -------------------------------------------------------------- settings */

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try {
      speedByMode[mode] = speedValue;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        theme: document.documentElement.dataset.theme,
        mode,
        speed: speedByMode,
        el: { rule: el.rule, wrap: el.wrap, init: el.init, density: el.density, width: el.width },
        ant: { rules: ant.rules, size: ant.size, wrap: ant.wrap },
        wire: { tool: ww.tool }
      }));
    } catch (e) { /* localStorage nicht verfügbar – egal */ }
  }
  const saved = loadSettings();

  /* ----------------------------------------------------------------- toast */

  let toastTimer = 0;
  function toast(msg, isError) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('error', !!isError);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* --------------------------------------------------------------- palette */

  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  /** CSS-Farbe → [r, g, b, a] (0–255) */
  function rgba(colour) {
    probeCtx.clearRect(0, 0, 1, 1);
    probeCtx.fillStyle = colour;
    probeCtx.fillRect(0, 0, 1, 1);
    return Array.from(probeCtx.getImageData(0, 0, 1, 1).data);
  }
  /** [r,g,b,a] → 32-Bit-Wert für eine Uint32-Sicht auf ImageData (little-endian) */
  function pack(c) { return ((c[3] << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; }

  const pal = {};
  function readPalette() {
    pal.world = cssVar('--world');
    pal.worldPx = pack(rgba(pal.world));
    pal.cellPx = pack(rgba(cssVar('--cell-flat')));
    pal.ant = [pal.worldPx];
    pal.antCss = [pal.world];
    for (let i = 1; i <= 15; i++) {
      const c = cssVar('--pal-' + i);
      pal.antCss.push(c);
      pal.ant.push(pack(rgba(c)));
    }
    pal.antMarker = cssVar('--ant');
    pal.highway = cssVar('--highway');
    pal.ww = [pal.world, cssVar('--ww-conductor'), cssVar('--ww-head'), cssVar('--ww-tail')];
    pal.gridline = cssVar('--gridline');
    pal.outside = cssVar('--outside');
  }

  /* ---------------------------------------------------------------- canvas */

  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  let cssW = 0, cssH = 0, dpr = 1;
  let dirty = true;

  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    cssW = Math.max(1, Math.floor(r.width));
    cssH = Math.max(1, Math.floor(r.height));
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    elLayout();
    dirty = true;
  }

  let offImage = null;
  /** Offscreen-Canvas in Zellauflösung samt wiederverwendetem ImageData (keine Allokation pro Bild). */
  function ensureOff(w, h) {
    if (off.width !== w || off.height !== h || !offImage) {
      off.width = w; off.height = h;
      offImage = offCtx.createImageData(w, h);
    }
    return offImage;
  }

  /* ================================================================ 1D */

  const el = {
    rule: 30, table: A.ruleToTable(30), wrap: true, init: 'single', density: 50, width: 400,
    rows: [], row: null, generation: 0, visibleRows: 1, cell: 1, acc: 0
  };
  if (saved.el) {
    if (Number.isInteger(saved.el.rule) && saved.el.rule >= 0 && saved.el.rule <= 255) { el.rule = saved.el.rule; el.table = A.ruleToTable(el.rule); }
    if (typeof saved.el.wrap === 'boolean') el.wrap = saved.el.wrap;
    if (saved.el.init === 'random' || saved.el.init === 'single') el.init = saved.el.init;
    if (Number.isFinite(saved.el.density)) el.density = Math.min(99, Math.max(1, saved.el.density));
    if ([200, 400, 600, 800, 1200].includes(saved.el.width)) el.width = saved.el.width;
  }

  function elLayout() {
    el.cell = cssW / el.width;
    el.visibleRows = Math.max(1, Math.ceil(cssH / el.cell));
    while (el.rows.length > el.visibleRows) el.rows.shift();
  }

  function elReset() {
    el.row = el.init === 'single' ? A.centeredRow(el.width) : A.randomRow(el.width, el.density / 100);
    el.rows = [el.row];
    el.generation = 0;
    el.acc = 0;
    dirty = true;
  }

  function elStep(n) {
    for (let i = 0; i < n; i++) {
      el.row = A.elementaryStep(el.row, el.table, el.wrap);
      el.rows.push(el.row);
      el.generation++;
    }
    while (el.rows.length > el.visibleRows) el.rows.shift();
    dirty = true;
  }

  function elRowsPerFrame() { return 0.1 * Math.pow(400, speedValue / 100); }

  function elRender() {
    const w = el.width, h = el.visibleRows;
    const img = ensureOff(w, h);
    const px = new Uint32Array(img.data.buffer);
    px.fill(pal.worldPx);
    const on = pal.cellPx;
    for (let r = 0; r < el.rows.length; r++) {
      const row = el.rows[r], base = r * w;
      for (let x = 0; x < w; x++) if (row[x]) px[base + x] = on;
    }
    offCtx.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = pal.world;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, canvas.width, Math.round(h * el.cell * dpr));
  }

  function setRule(rule, opts) {
    rule = ((rule % 256) + 256) % 256;
    el.rule = rule;
    el.table = A.ruleToTable(rule);
    const input = $('rule-input');
    if (document.activeElement !== input || !(opts && opts.fromInput)) input.value = String(rule);
    input.classList.remove('invalid');
    const preset = $('rule-preset');
    preset.value = A.ELEMENTARY_PRESETS.some((p) => p.rule === rule) ? String(rule) : 'custom';
    $('rule-binary').textContent = rule.toString(2).padStart(8, '0');
    updateRuleEditor();
    dirty = true;
    saveSettings();
  }

  function buildRuleEditor() {
    const host = $('rule-editor');
    host.innerHTML = '';
    for (const n of A.NEIGHBOURHOODS) {
      const wrap = document.createElement('div');
      wrap.className = 'rule-case';
      const inp = document.createElement('div');
      inp.className = 'rule-in';
      for (const bit of [(n >> 2) & 1, (n >> 1) & 1, n & 1]) {
        const c = document.createElement('i');
        c.className = 'rc' + (bit ? ' on' : '');
        inp.appendChild(c);
      }
      const out = document.createElement('button');
      out.type = 'button';
      out.className = 'rule-out';
      out.dataset.index = String(n);
      out.addEventListener('click', () => {
        const t = Uint8Array.from(el.table);
        t[n] ^= 1;
        setRule(A.tableToRule(t));
      });
      const label = document.createElement('span');
      label.className = 'rule-label';
      label.textContent = bits3(n);
      wrap.append(inp, out, label);
      host.appendChild(wrap);
    }
  }

  function updateRuleEditor() {
    $('rule-editor').querySelectorAll('.rule-out').forEach((b) => {
      const n = Number(b.dataset.index);
      b.classList.toggle('on', !!el.table[n]);
      b.setAttribute('aria-pressed', el.table[n] ? 'true' : 'false');
      b.title = I18n.t('el.editor.toggle', { bits: bits3(n) });
      b.setAttribute('aria-label', I18n.t('el.editor.out', { bits: bits3(n), value: el.table[n] }));
    });
  }

  /* =========================================================== Langton */

  const ant = { sim: null, rules: 'RL', size: 200, wrap: false, cell: 1, ox: 0, oy: 0 };
  if (saved.ant) {
    try { A.parseAntRules(saved.ant.rules); ant.rules = String(saved.ant.rules).toUpperCase(); } catch (e) { /* Standard */ }
    if ([100, 200, 300, 500].includes(saved.ant.size)) ant.size = saved.ant.size;
    if (typeof saved.ant.wrap === 'boolean') ant.wrap = saved.ant.wrap;
  }

  function antReset() {
    ant.sim = new A.LangtonAnt(ant.size, ant.size, { rules: ant.rules, wrap: ant.wrap });
    $('hud-highway').hidden = true;
    dirty = true;
  }

  function antStepsPerFrame() { return Math.round(Math.pow(10, speedValue / 25)); }

  function antLayout() {
    const s = ant.sim;
    ant.cell = Math.min(cssW / s.width, cssH / s.height);
    ant.ox = (cssW - s.width * ant.cell) / 2;
    ant.oy = (cssH - s.height * ant.cell) / 2;
  }

  function antRender() {
    const s = ant.sim;
    antLayout();
    const w = s.width, h = s.height;
    const img = ensureOff(w, h);
    const px = new Uint32Array(img.data.buffer);
    const cells = s.cells, colours = pal.ant, k = colours.length;
    for (let i = 0; i < cells.length; i++) px[i] = colours[cells[i] % k];
    offCtx.putImageData(img, 0, 0);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = pal.outside;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, ant.ox, ant.oy, w * ant.cell, h * ant.cell);

    const c = ant.cell;
    if (s.highwayAt) {
      // Autobahn hervorheben: die letzten Schritte der Ameise als Spur
      ctx.fillStyle = pal.highway;
      const trail = s.trail;
      for (let i = 0; i < trail.length; i++) {
        const idx = trail[i];
        if (idx < 0) continue;
        ctx.fillRect(ant.ox + (idx % w) * c, ant.oy + Math.floor(idx / w) * c, Math.max(c, 1), Math.max(c, 1));
      }
    }
    // Ameise
    const size = Math.max(c, 4);
    const ax = ant.ox + s.x * c + c / 2, ay = ant.oy + s.y * c + c / 2;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate((s.dir * Math.PI) / 2);
    ctx.fillStyle = pal.antMarker;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.9);
    ctx.lineTo(size * 0.75, size * 0.75);
    ctx.lineTo(-size * 0.75, size * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function applyAntRules(text) {
    const input = $('ant-rules');
    try {
      A.parseAntRules(text);
    } catch (e) {
      input.classList.add('invalid');
      toast(I18n.t('ant.error.rules'), true);
      return false;
    }
    input.classList.remove('invalid');
    ant.rules = String(text).trim().toUpperCase();
    input.value = ant.rules;
    antReset(); // neue Regel = neuer Lauf
    $('ant-preset').value = A.ANT_PRESETS.some((p) => p.rules === ant.rules) ? ant.rules : 'custom';
    buildAntLegend();
    dirty = true;
    saveSettings();
    return true;
  }

  function buildAntLegend() {
    const host = $('ant-legend');
    host.innerHTML = '';
    const k = ant.sim.colours;
    for (let i = 0; i < k; i++) {
      const s = document.createElement('span');
      const sw = document.createElement('i');
      sw.style.background = pal.antCss[i % pal.antCss.length];
      s.append(sw, document.createTextNode(I18n.t('ant.legend.item', { i: i, turn: I18n.t(TURN_KEY[ant.sim.rules[i]]) })));
      host.appendChild(s);
    }
  }

  function antRandom() {
    const s = ant.sim;
    const k = s.colours;
    for (let i = 0; i < s.cells.length; i++) if (Math.random() < 0.08) s.cells[i] = 1 + Math.floor(Math.random() * Math.max(1, k - 1));
    s.highwayAt = 0;
    s._samples = [];
    $('hud-highway').hidden = true;
    dirty = true;
  }

  /* ========================================================= Wireworld */

  const ww = {
    w: 96, h: 60, grid: null, next: null, generation: 0, tool: 'conductor',
    cell: 1, ox: 0, oy: 0, acc: 0, drawing: false, drawState: 0, last: null
  };
  ww.grid = new Uint8Array(ww.w * ww.h);
  ww.next = new Uint8Array(ww.w * ww.h);
  if (saved.wire && ['conductor', 'head', 'tail', 'erase'].includes(saved.wire.tool)) ww.tool = saved.wire.tool;
  const TOOL_STATE = { conductor: A.CONDUCTOR, head: A.HEAD, tail: A.TAIL, erase: A.EMPTY };

  function wwGps() { return Math.round(Math.pow(60, speedValue / 100)); }

  function wwStep(n) {
    for (let i = 0; i < n; i++) {
      A.wireworldStep(ww.grid, ww.w, ww.h, ww.next);
      const t = ww.grid; ww.grid = ww.next; ww.next = t;
      ww.generation++;
    }
    dirty = true;
  }

  function wwLayout() {
    ww.cell = Math.min(cssW / ww.w, cssH / ww.h);
    ww.ox = (cssW - ww.w * ww.cell) / 2;
    ww.oy = (cssH - ww.h * ww.cell) / 2;
  }

  function wwRender() {
    wwLayout();
    const c = ww.cell, w = ww.w, h = ww.h;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = pal.outside;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = pal.world;
    ctx.fillRect(ww.ox, ww.oy, w * c, h * c);
    const gap = c >= 5 ? 1 : 0;
    for (let s = 1; s <= 3; s++) {
      ctx.fillStyle = pal.ww[s];
      for (let y = 0; y < h; y++) {
        const base = y * w;
        for (let x = 0; x < w; x++) {
          if (ww.grid[base + x] !== s) continue;
          ctx.fillRect(ww.ox + x * c, ww.oy + y * c, c - gap, c - gap);
        }
      }
    }
    if (c >= 5) {
      ctx.strokeStyle = pal.gridline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x++) { const px = Math.round(ww.ox + x * c) + 0.5; ctx.moveTo(px, ww.oy); ctx.lineTo(px, ww.oy + h * c); }
      for (let y = 0; y <= h; y++) { const py = Math.round(ww.oy + y * c) + 0.5; ctx.moveTo(ww.ox, py); ctx.lineTo(ww.ox + w * c, py); }
      ctx.stroke();
    }
  }

  function wwCellAt(evt) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((evt.clientX - r.left - ww.ox) / ww.cell);
    const y = Math.floor((evt.clientY - r.top - ww.oy) / ww.cell);
    if (x < 0 || y < 0 || x >= ww.w || y >= ww.h) return null;
    return { x, y };
  }

  function wwPaintLine(from, to, state) {
    const dx = Math.abs(to.x - from.x), dy = Math.abs(to.y - from.y);
    const steps = Math.max(dx, dy);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      const x = Math.round(from.x + (to.x - from.x) * t), y = Math.round(from.y + (to.y - from.y) * t);
      ww.grid[y * ww.w + x] = state;
    }
    dirty = true;
  }

  function setTool(tool) {
    ww.tool = tool;
    $('wire-tools').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === tool ? 'true' : 'false'));
    canvas.dataset.tool = tool;
    saveSettings();
  }

  function wwLoadPreset(id, silent) {
    const preset = A.presetById(id);
    if (!preset) return;
    const p = A.parseWirePattern(preset.rows);
    ww.grid.fill(0);
    A.stampWirePattern(ww.grid, ww.w, ww.h, p, Math.floor((ww.w - p.width) / 2), Math.floor((ww.h - p.height) / 2));
    ww.generation = 0;
    setRunning(false);
    dirty = true;
    if (!silent) toast(I18n.t(LOADED_KEY[preset.id] || preset.key));
  }

  function wwRandom() {
    let conductors = 0;
    for (let i = 0; i < ww.grid.length; i++) if (ww.grid[i] === A.CONDUCTOR) conductors++;
    if (!conductors) { toast(I18n.t('wire.error.empty'), true); return; }
    for (let i = 0; i < ww.grid.length; i++) if (ww.grid[i] === A.CONDUCTOR && Math.random() < 0.03) ww.grid[i] = A.HEAD;
    dirty = true;
  }

  /* ============================================================ modes */

  let mode = MODES.includes(saved.mode) ? saved.mode : 'elementary';
  let running = false;
  let speedValue = 50;
  const speedByMode = { elementary: 50, ant: 50, wire: 65 };
  if (saved.speed && typeof saved.speed === 'object') {
    for (const m of MODES) if (Number.isFinite(saved.speed[m])) speedByMode[m] = Math.min(100, Math.max(0, saved.speed[m]));
  }

  function setMode(next) {
    if (!MODES.includes(next)) return;
    speedByMode[mode] = speedValue;
    mode = next;
    setRunning(false);
    canvas.dataset.mode = mode;
    document.querySelectorAll('#tabs [role="tab"]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === mode ? 'true' : 'false'));
    document.querySelectorAll('.panel[data-mode]').forEach((p) => { p.hidden = p.dataset.mode !== mode; });
    speedValue = speedByMode[mode];
    $('speed').value = String(speedValue);
    $('hud-highway').hidden = true;
    updateSpeedLabel();
    updateHud();
    dirty = true;
    saveSettings();
  }

  function updatePlayButton() {
    const b = $('btn-play');
    b.textContent = running ? I18n.t('sim.pause') : I18n.t('sim.start');
    b.setAttribute('aria-pressed', running ? 'true' : 'false');
  }

  function setRunning(on) {
    running = !!on;
    updatePlayButton();
  }

  function stepOnce() {
    if (mode === 'elementary') elStep(1);
    else if (mode === 'ant') { ant.sim.step(1); dirty = true; }
    else wwStep(1);
  }

  function clearCurrent() {
    if (mode === 'elementary') elReset();
    else if (mode === 'ant') antReset();
    else { ww.grid.fill(0); ww.generation = 0; dirty = true; }
  }

  function randomCurrent() {
    if (mode === 'elementary') {
      el.init = 'random';
      $('init-random').checked = true;
      elReset();
      saveSettings();
    } else if (mode === 'ant') antRandom();
    else wwRandom();
  }

  function updateSpeedLabel() {
    const label = $('speed-label'), out = $('speed-out');
    if (mode === 'elementary') {
      label.textContent = I18n.t('sim.speed');
      const rpf = elRowsPerFrame();
      out.textContent = rpf < 1
        ? I18n.t('sim.out.rows.second', { n: Math.round(rpf * 60) })
        : I18n.t('sim.out.rows.frame', { n: Math.round(rpf) });
    } else if (mode === 'ant') {
      label.textContent = I18n.t('sim.steps.frame');
      out.textContent = fmt(antStepsPerFrame());
    } else {
      label.textContent = I18n.t('sim.speed');
      out.textContent = I18n.t('sim.out.gens.second', { n: wwGps() });
    }
  }

  function updateHud() {
    const l1 = $('hud-1-label'), v1 = $('hud-1'), l2 = $('hud-2-label'), v2 = $('hud-2'), v3 = $('hud-3'), hint = $('hud-hint');
    if (mode === 'elementary') {
      l1.textContent = I18n.t('hud.generation'); v1.textContent = fmt(el.generation);
      l2.textContent = I18n.t('hud.rule'); v2.textContent = String(el.rule);
      v3.textContent = el.wrap ? I18n.t('hud.el.cells.ring', { n: el.width }) : I18n.t('hud.el.cells', { n: el.width });
      hint.textContent = I18n.t('hud.el.hint');
    } else if (mode === 'ant') {
      const s = ant.sim;
      const info = { n: s.colours, dir: I18n.t(DIR_KEY[s.dir]) };
      l1.textContent = I18n.t('hud.step'); v1.textContent = fmt(s.steps);
      l2.textContent = I18n.t('hud.rule'); v2.textContent = s.rulesText;
      v3.textContent = s.escaped ? I18n.t('hud.ant.info.escaped', info) : I18n.t('hud.ant.info', info);
      hint.textContent = s.escaped ? I18n.t('hud.ant.hint.escaped') : I18n.t('hud.ant.hint');
      if (s.highwayAt) { $('hud-highway').hidden = false; $('hud-highway-at').textContent = fmt(s.highwayAt); }
    } else {
      let heads = 0;
      for (let i = 0; i < ww.grid.length; i++) if (ww.grid[i] === A.HEAD) heads++;
      l1.textContent = I18n.t('hud.generation'); v1.textContent = fmt(ww.generation);
      l2.textContent = I18n.t('hud.electrons'); v2.textContent = String(heads);
      v3.textContent = I18n.t('hud.wire.tool', { tool: I18n.t(TOOL_KEY[ww.tool]) });
      hint.textContent = I18n.t('hud.wire.hint');
    }
  }

  /** Nach einem Sprachwechsel alles neu setzen, was JavaScript beschriftet hat (Zustand bleibt unberührt). */
  function refreshTexts() {
    updatePlayButton();
    updateRuleEditor();
    if (ant.sim) buildAntLegend();
    updateSpeedLabel();
    updateHud();
  }

  /* ------------------------------------------------------------- frame */

  let lastTime = 0, hudTime = 0;
  function frame(now) {
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (running) {
      if (mode === 'elementary') {
        el.acc += elRowsPerFrame();
        const n = Math.floor(el.acc);
        if (n > 0) { el.acc -= n; elStep(Math.min(n, 400)); }
      } else if (mode === 'ant') {
        ant.sim.step(antStepsPerFrame());
        if (ant.sim.escaped) setRunning(false);
        dirty = true;
      } else {
        ww.acc += dt * wwGps();
        const n = Math.floor(ww.acc);
        if (n > 0) { ww.acc -= n; wwStep(Math.min(n, 30)); }
      }
    }
    if (dirty) {
      if (mode === 'elementary') elRender();
      else if (mode === 'ant') antRender();
      else wwRender();
      dirty = false;
      if (now - hudTime > 80) { hudTime = now; updateHud(); }
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------- input */

  function bindPointer() {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      canvas.focus({ preventScroll: true });
      if (mode === 'ant') {
        antLayout();
        const r = canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left - ant.ox) / ant.cell);
        const y = Math.floor((e.clientY - r.top - ant.oy) / ant.cell);
        if (x >= 0 && y >= 0 && x < ant.sim.width && y < ant.sim.height) {
          ant.sim.place(x, y);
          dirty = true;
        }
        return;
      }
      if (mode !== 'wire') return;
      const cell = wwCellAt(e);
      if (!cell) return;
      ww.drawing = true;
      ww.drawState = e.button === 2 ? A.EMPTY : TOOL_STATE[ww.tool];
      ww.last = cell;
      canvas.setPointerCapture(e.pointerId);
      wwPaintLine(cell, cell, ww.drawState);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!ww.drawing || mode !== 'wire') return;
      const cell = wwCellAt(e);
      if (!cell) return;
      wwPaintLine(ww.last, cell, ww.drawState);
      ww.last = cell;
    });
    const stop = () => { ww.drawing = false; ww.last = null; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
  }

  function bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case ' ': e.preventDefault(); setRunning(!running); break;
        case 'n': case 'N': stepOnce(); break;
        case 'c': case 'C': clearCurrent(); break;
        case 'r': case 'R': randomCurrent(); break;
        case '1': setMode('elementary'); break;
        case '2': setMode('ant'); break;
        case '3': setMode('wire'); break;
        default: return;
      }
    });
  }

  function bindControls() {
    $('tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (b) setMode(b.dataset.mode);
    });
    $('btn-play').addEventListener('click', () => setRunning(!running));
    $('btn-step').addEventListener('click', stepOnce);
    $('btn-clear').addEventListener('click', clearCurrent);
    $('btn-random').addEventListener('click', randomCurrent);
    $('speed').addEventListener('input', (e) => { speedValue = Number(e.target.value); speedByMode[mode] = speedValue; updateSpeedLabel(); saveSettings(); });

    // Theme
    $('btn-theme').addEventListener('click', () => {
      const html = document.documentElement;
      html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
      $('btn-theme').textContent = html.dataset.theme === 'dark' ? '☾' : '☀';
      readPalette();
      if (ant.sim) buildAntLegend();
      dirty = true;
      saveSettings();
    });

    // 1D
    const ruleInput = $('rule-input');
    ruleInput.addEventListener('input', () => {
      const v = Number(ruleInput.value);
      if (ruleInput.value.trim() === '' || !Number.isInteger(v) || v < 0 || v > 255) { ruleInput.classList.add('invalid'); return; }
      setRule(v, { fromInput: true });
    });
    ruleInput.addEventListener('blur', () => { ruleInput.value = String(el.rule); ruleInput.classList.remove('invalid'); });
    ruleInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') { e.preventDefault(); setRule(el.rule + 1); }
      if (e.key === 'ArrowDown') { e.preventDefault(); setRule(el.rule - 1); }
    });
    $('btn-rule-prev').addEventListener('click', () => setRule(el.rule - 1));
    $('btn-rule-next').addEventListener('click', () => setRule(el.rule + 1));
    const presetSel = $('rule-preset');
    presetSel.appendChild(i18nOption('custom', 'el.custom'));
    for (const p of A.ELEMENTARY_PRESETS) presetSel.appendChild(i18nOption(String(p.rule), p.key));
    presetSel.addEventListener('change', () => { if (presetSel.value !== 'custom') setRule(Number(presetSel.value)); });
    document.querySelectorAll('input[name="init"]').forEach((r) => r.addEventListener('change', () => {
      el.init = r.value; elReset(); saveSettings();
    }));
    $('density').addEventListener('input', (e) => {
      el.density = Number(e.target.value);
      $('density-out').textContent = el.density + ' %';
      if (el.init === 'random' && !running) elReset();
      saveSettings();
    });
    $('width').addEventListener('change', (e) => { el.width = Number(e.target.value); elLayout(); elReset(); saveSettings(); });
    $('wrap-1d').addEventListener('change', (e) => { el.wrap = e.target.checked; dirty = true; saveSettings(); });

    // Ant
    const antInput = $('ant-rules');
    $('btn-ant-apply').addEventListener('click', () => applyAntRules(antInput.value));
    antInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyAntRules(antInput.value); });
    antInput.addEventListener('input', () => antInput.classList.remove('invalid'));
    const antSel = $('ant-preset');
    antSel.appendChild(i18nOption('custom', 'ant.custom'));
    for (const p of A.ANT_PRESETS) antSel.appendChild(i18nOption(p.rules, p.key));
    antSel.addEventListener('change', () => {
      if (antSel.value !== 'custom') applyAntRules(antSel.value);
    });
    $('ant-size').addEventListener('change', (e) => { ant.size = Number(e.target.value); antReset(); saveSettings(); });
    $('wrap-ant').addEventListener('change', (e) => { ant.wrap = e.target.checked; ant.sim.wrap = ant.wrap; ant.sim.escaped = false; dirty = true; saveSettings(); });

    // Wireworld
    $('wire-tools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]');
      if (b) { setTool(b.dataset.tool); updateHud(); }
    });
    const wireSel = $('wire-preset');
    for (const p of A.WIREWORLD_PRESETS) wireSel.appendChild(i18nOption(p.id, p.key));
    $('btn-wire-load').addEventListener('click', () => wwLoadPreset(wireSel.value));
    wireSel.addEventListener('change', () => wwLoadPreset(wireSel.value));
  }

  /* -------------------------------------------------------------- init */

  function init() {
    I18n.init(); // Sprache festlegen, bevor die ersten Texte gesetzt werden
    if (saved.theme === 'light' || saved.theme === 'dark') document.documentElement.dataset.theme = saved.theme;
    $('btn-theme').textContent = document.documentElement.dataset.theme === 'dark' ? '☾' : '☀';
    readPalette();

    // Formularwerte aus den Einstellungen
    $('rule-input').value = String(el.rule);
    $('width').value = String(el.width);
    $('wrap-1d').checked = el.wrap;
    $('density').value = String(el.density);
    $('density-out').textContent = el.density + ' %';
    $(el.init === 'random' ? 'init-random' : 'init-single').checked = true;
    $('ant-rules').value = ant.rules;
    $('ant-size').value = String(ant.size);
    $('wrap-ant').checked = ant.wrap;

    buildRuleEditor();
    bindControls();
    bindPointer();
    bindKeyboard();

    antReset();
    $('ant-preset').value = A.ANT_PRESETS.some((p) => p.rules === ant.rules) ? ant.rules : 'custom';
    buildAntLegend();
    setTool(ww.tool);
    wwLoadPreset('clock', true);
    setRule(el.rule);

    new ResizeObserver(resizeCanvas).observe(stage);
    resizeCanvas();
    elReset();
    setMode(mode);
    I18n.onChange(refreshTexts);
    requestAnimationFrame(frame);
  }

  init();
}());
