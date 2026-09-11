/* app.js – UI, rendering and input for the Game of Life page. Depends on life.js and patterns.js. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ i18n */

  const I18N = {
    en: {
      'nav.about': 'About',
      'lang.toggle': 'Auf Deutsch umschalten',
      'theme.toggle': 'Toggle light / dark theme',
      'sim.title': 'Simulation',
      'sim.play': 'Play', 'sim.pause': 'Pause', 'sim.step': 'Step', 'sim.clear': 'Clear', 'sim.random': 'Random',
      'sim.speed': 'Speed', 'sim.gps': 'gen/s', 'sim.density': 'Random density',
      'world.title': 'World', 'world.size': 'Grid size',
      'world.wrap': 'Wrap around edges (torus)', 'world.grid': 'Show grid lines', 'world.trails': 'Colour cells by age',
      'rules.title': 'Rules', 'rules.preset': 'Preset', 'rules.customOpt': 'Custom …', 'rules.custom': 'Rule string',
      'rules.apply': 'Apply', 'rules.invalid': 'Invalid rule – use the form B3/S23', 'rules.applied': 'Rule set to {rule}',
      'patterns.title': 'Pattern library', 'patterns.hint': 'Pick a pattern, then click on the canvas to place it.',
      'patterns.rotate': 'Rotate', 'patterns.flip': 'Flip', 'patterns.done': 'Done',
      'cat.still': 'Still lifes', 'cat.osc': 'Oscillators', 'cat.ship': 'Spaceships', 'cat.gun': 'Guns & growth', 'cat.meth': 'Methuselahs',
      'io.title': 'Import / Export (RLE)', 'io.placeholder': 'Paste RLE here, e.g. from conwaylife.com …',
      'io.import': 'Import', 'io.export': 'Export', 'io.copy': 'Copy', 'io.download': 'Download',
      'io.copied': 'Copied to clipboard', 'io.imported': 'Pattern loaded ({n} cells)', 'io.grown': 'Pattern loaded ({n} cells) – grid enlarged to fit',
      'io.empty': 'The grid is empty – nothing to export', 'io.error': 'Could not read RLE: {msg}', 'io.nothing': 'Nothing to import – paste RLE first',
      'tool.draw': 'Draw (D)', 'tool.erase': 'Erase (E)', 'tool.pan': 'Pan (H)',
      'tool.zoomin': 'Zoom in (+)', 'tool.zoomout': 'Zoom out (−)', 'tool.fit': 'Fit to screen (F)',
      'hud.gen': 'Gen', 'hud.pop': 'Cells', 'hud.zoom': 'Zoom',
      'hint.draw': 'Click or drag to draw · right-drag to pan · wheel to zoom',
      'hint.erase': 'Click or drag to erase',
      'hint.pan': 'Drag to pan · wheel to zoom',
      'hint.place': 'Click to place “{name}” · X rotate · V flip · Esc done',
      'about.title': 'About the Game of Life',
      'about.p1': "Conway's Game of Life is a cellular automaton devised by the British mathematician John Horton Conway in 1970. It is a zero-player game: you choose a starting configuration and then watch how it evolves. Every cell of the grid is either alive or dead, and each new generation is computed from the previous one using four simple rules:",
      'about.r1': 'A live cell with fewer than two live neighbours dies (underpopulation).',
      'about.r2': 'A live cell with two or three live neighbours survives.',
      'about.r3': 'A live cell with more than three live neighbours dies (overpopulation).',
      'about.r4': 'A dead cell with exactly three live neighbours becomes alive (reproduction).',
      'about.p2': 'Written as a rule string this is B3/S23 – born with 3 neighbours, survives with 2 or 3. Despite its simplicity the Game of Life is Turing complete: gliders, guns and logic gates can be combined into arbitrary computations. Try the other rule sets in the sidebar to see how a single digit changes everything.',
      'shortcuts.title': 'Keyboard shortcuts',
      'shortcuts.space': 'Play / pause', 'shortcuts.n': 'Next generation', 'shortcuts.c': 'Clear the grid', 'shortcuts.r': 'Random fill',
      'shortcuts.g': 'Toggle grid lines', 'shortcuts.f': 'Fit to screen', 'shortcuts.tools': 'Draw / erase / pan tool',
      'shortcuts.zoom': 'Zoom in / out', 'shortcuts.xv': 'Rotate / flip the pattern being placed', 'shortcuts.esc': 'Stop placing',
      'tech.title': 'Under the hood',
      'tech.1': 'The world is a flat Uint8Array; each generation is computed by a tight neighbour-count loop with optional toroidal wrapping.',
      'tech.2': 'Rendering uses a single HTML5 canvas. Cells are bucketed by age so colour changes never touch the DOM.',
      'tech.3': 'Patterns use the standard RLE format, so anything from LifeWiki can be pasted in and your own creations exported.',
      'tech.4': 'Pointer events power drawing, panning and pinch-to-zoom on touch devices. The engine is covered by unit tests.',
      'footer.text': 'Built with vanilla JavaScript and HTML5 Canvas – no frameworks, no dependencies.'
    },
    de: {
      'nav.about': 'Über',
      'lang.toggle': 'Switch to English',
      'theme.toggle': 'Helles / dunkles Design umschalten',
      'sim.title': 'Simulation',
      'sim.play': 'Start', 'sim.pause': 'Pause', 'sim.step': 'Schritt', 'sim.clear': 'Leeren', 'sim.random': 'Zufall',
      'sim.speed': 'Geschwindigkeit', 'sim.gps': 'Gen/s', 'sim.density': 'Zufallsdichte',
      'world.title': 'Welt', 'world.size': 'Rastergröße',
      'world.wrap': 'Ränder verbinden (Torus)', 'world.grid': 'Gitterlinien anzeigen', 'world.trails': 'Zellen nach Alter färben',
      'rules.title': 'Regeln', 'rules.preset': 'Vorlage', 'rules.customOpt': 'Eigene Regel …', 'rules.custom': 'Regel-String',
      'rules.apply': 'Anwenden', 'rules.invalid': 'Ungültige Regel – Form B3/S23 verwenden', 'rules.applied': 'Regel gesetzt: {rule}',
      'patterns.title': 'Muster-Bibliothek', 'patterns.hint': 'Muster wählen und dann auf die Fläche klicken.',
      'patterns.rotate': 'Drehen', 'patterns.flip': 'Spiegeln', 'patterns.done': 'Fertig',
      'cat.still': 'Stillleben', 'cat.osc': 'Oszillatoren', 'cat.ship': 'Raumschiffe', 'cat.gun': 'Kanonen & Wachstum', 'cat.meth': 'Methusalems',
      'io.title': 'Import / Export (RLE)', 'io.placeholder': 'RLE hier einfügen, z. B. von conwaylife.com …',
      'io.import': 'Importieren', 'io.export': 'Exportieren', 'io.copy': 'Kopieren', 'io.download': 'Download',
      'io.copied': 'In die Zwischenablage kopiert', 'io.imported': 'Muster geladen ({n} Zellen)', 'io.grown': 'Muster geladen ({n} Zellen) – Raster passend vergrößert',
      'io.empty': 'Das Raster ist leer – nichts zu exportieren', 'io.error': 'RLE konnte nicht gelesen werden: {msg}', 'io.nothing': 'Nichts zu importieren – zuerst RLE einfügen',
      'tool.draw': 'Zeichnen (D)', 'tool.erase': 'Radieren (E)', 'tool.pan': 'Verschieben (H)',
      'tool.zoomin': 'Vergrößern (+)', 'tool.zoomout': 'Verkleinern (−)', 'tool.fit': 'Einpassen (F)',
      'hud.gen': 'Gen', 'hud.pop': 'Zellen', 'hud.zoom': 'Zoom',
      'hint.draw': 'Klicken oder ziehen zeichnet · Rechtsklick-Ziehen verschiebt · Mausrad zoomt',
      'hint.erase': 'Klicken oder ziehen radiert',
      'hint.pan': 'Ziehen verschiebt · Mausrad zoomt',
      'hint.place': 'Klick platziert „{name}“ · X drehen · V spiegeln · Esc beendet',
      'about.title': 'Über das Game of Life',
      'about.p1': 'Conways Game of Life ist ein zellulärer Automat, den der britische Mathematiker John Horton Conway 1970 entworfen hat. Es ist ein Spiel ohne Spieler: Man wählt eine Anfangskonfiguration und beobachtet dann, wie sie sich entwickelt. Jede Zelle des Rasters ist entweder lebendig oder tot, und jede neue Generation wird aus der vorherigen mit vier einfachen Regeln berechnet:',
      'about.r1': 'Eine lebende Zelle mit weniger als zwei lebenden Nachbarn stirbt (Einsamkeit).',
      'about.r2': 'Eine lebende Zelle mit zwei oder drei lebenden Nachbarn überlebt.',
      'about.r3': 'Eine lebende Zelle mit mehr als drei lebenden Nachbarn stirbt (Überbevölkerung).',
      'about.r4': 'Eine tote Zelle mit genau drei lebenden Nachbarn wird geboren (Fortpflanzung).',
      'about.p2': 'Als Regel-String geschrieben ist das B3/S23 – Geburt bei 3 Nachbarn, Überleben bei 2 oder 3. Trotz seiner Einfachheit ist das Game of Life Turing-vollständig: Gleiter, Kanonen und Logikgatter lassen sich zu beliebigen Berechnungen kombinieren. Probiere die anderen Regelsätze in der Seitenleiste aus und sieh, wie eine einzige Ziffer alles verändert.',
      'shortcuts.title': 'Tastaturkürzel',
      'shortcuts.space': 'Start / Pause', 'shortcuts.n': 'Nächste Generation', 'shortcuts.c': 'Raster leeren', 'shortcuts.r': 'Zufällig füllen',
      'shortcuts.g': 'Gitterlinien ein/aus', 'shortcuts.f': 'Einpassen', 'shortcuts.tools': 'Zeichnen / Radieren / Verschieben',
      'shortcuts.zoom': 'Vergrößern / Verkleinern', 'shortcuts.xv': 'Muster drehen / spiegeln', 'shortcuts.esc': 'Platzieren beenden',
      'tech.title': 'Unter der Haube',
      'tech.1': 'Die Welt ist ein flaches Uint8Array; jede Generation entsteht in einer engen Nachbarzähl-Schleife mit optionalem Torus-Umbruch.',
      'tech.2': 'Gerendert wird auf einem einzigen HTML5-Canvas. Zellen werden nach Alter gebündelt, Farbwechsel berühren nie das DOM.',
      'tech.3': 'Muster nutzen das Standardformat RLE – alles aus dem LifeWiki lässt sich einfügen, eigene Kreationen exportieren.',
      'tech.4': 'Pointer-Events steuern Zeichnen, Verschieben und Pinch-Zoom auf Touch-Geräten. Die Engine ist mit Unit-Tests abgedeckt.',
      'footer.text': 'Gebaut mit reinem JavaScript und HTML5 Canvas – ohne Frameworks, ohne Abhängigkeiten.'
    }
  };

  let lang = 'en';
  let theme = 'dark';

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
      el.setAttribute('aria-label', el.title);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $('btn-lang').textContent = lang === 'en' ? 'DE' : 'EN';
    numberFormat = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US');
    updatePlayButton();
    updateHint();
    updateSpeedLabel();
    buildRulePresets();
    buildPatternList();
  }

  /* ----------------------------------------------------------------- state */

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const SIZES = { s: [120, 70], m: [240, 140], l: [480, 280], xl: [960, 560] };
  const MIN_CELL = 1, MAX_CELL = 64;
  const MAX_STEPS_PER_FRAME = 50;
  const SETTINGS_KEY = 'game-of-life.settings.v1';

  const RULE_PRESETS = [
    ["Conway's Life", 'B3/S23'],
    ['HighLife', 'B36/S23'],
    ['Day & Night', 'B3678/S34678'],
    ['Seeds', 'B2/S'],
    ['Life without Death', 'B3/S012345678'],
    ['2x2', 'B36/S125'],
    ['Diamoeba', 'B35678/S5678'],
    ['Morley', 'B368/S245'],
    ['Anneal', 'B4678/S35678'],
    ['Replicator', 'B1357/S1357']
  ];

  const grid = new Life.Grid(240, 140);
  const state = {
    running: false,
    speed: 10,          // generations per second
    showGrid: true,
    trails: true,
    tool: 'draw',
    placing: null,      // { name, cells, w, h }
    hover: null,        // { x, y } in cell coordinates
    needsDraw: true
  };
  const view = { ox: 0, oy: 0, cell: 6 };

  const canvas = $('life');
  const ctx = canvas.getContext('2d', { alpha: false });
  const stage = canvas.parentElement;
  let cssW = 0, cssH = 0;
  let viewTouched = false; // true once the user zoomed or panned; until then resizes re-fit the world
  let colors = {};
  let numberFormat = new Intl.NumberFormat('en-US');

  /* -------------------------------------------------------------- settings */

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        theme, lang,
        speed: $('speed').value,
        density: $('density').value,
        size: $('size').value,
        wrap: grid.wrap,
        showGrid: state.showGrid,
        trails: state.trails,
        rule: grid.ruleName
      }));
    } catch (e) { /* storage unavailable – ignore */ }
  }

  /* ----------------------------------------------------------------- theme */

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    colors = {
      world: v('--world'), outside: v('--outside'), gridline: v('--gridline'), border: v('--border'),
      accent: v('--accent'), flat: v('--cell-flat'),
      cell: [v('--cell-1'), v('--cell-2'), v('--cell-3'), v('--cell-4'), v('--cell-5')]
    };
  }
  function setTheme(next) {
    theme = next;
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☀' : '☾';
    readColors();
    buildPatternList();
    state.needsDraw = true;
    saveSettings();
  }

  /* ------------------------------------------------------------- rendering */

  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const first = cssW === 0;
    cssW = Math.max(1, Math.round(r.width));
    cssH = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (first || !viewTouched) fitView(); else clampView();
    state.needsDraw = true;
  }

  function fitView() {
    const c = clamp(Math.min(cssW / grid.cols, cssH / grid.rows) * 0.96, MIN_CELL, MAX_CELL);
    view.cell = c;
    view.ox = (cssW - grid.cols * c) / 2;
    view.oy = (cssH - grid.rows * c) / 2;
    viewTouched = false;
    state.needsDraw = true;
  }

  function clampView() {
    const ww = grid.cols * view.cell, wh = grid.rows * view.cell, m = 48;
    view.ox = clamp(view.ox, m - ww, cssW - m);
    view.oy = clamp(view.oy, m - wh, cssH - m);
  }

  function zoomAt(px, py, factor) {
    const nc = clamp(view.cell * factor, MIN_CELL, MAX_CELL);
    const k = nc / view.cell;
    view.ox = px - (px - view.ox) * k;
    view.oy = py - (py - view.oy) * k;
    view.cell = nc;
    viewTouched = true;
    clampView();
    state.needsDraw = true;
  }

  const bucketOf = (a) => (a <= 1 ? 0 : a <= 3 ? 1 : a <= 8 ? 2 : a <= 20 ? 3 : 4);
  const buckets = [[], [], [], [], []];

  function placeOrigin() {
    const p = state.placing;
    return { x: state.hover.x - Math.floor(p.w / 2), y: state.hover.y - Math.floor(p.h / 2) };
  }

  function draw() {
    const W = cssW, H = cssH, c = view.cell, cols = grid.cols, rows = grid.rows;
    const wx = view.ox, wy = view.oy;

    ctx.fillStyle = colors.outside;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = colors.world;
    ctx.fillRect(wx, wy, cols * c, rows * c);

    const x0 = Math.max(0, Math.floor(-wx / c)), x1 = Math.min(cols - 1, Math.ceil((W - wx) / c));
    const y0 = Math.max(0, Math.floor(-wy / c)), y1 = Math.min(rows - 1, Math.ceil((H - wy) / c));

    if (x0 <= x1 && y0 <= y1) {
      for (const b of buckets) b.length = 0;
      const cells = grid.cells, age = grid.age, trails = state.trails;
      for (let y = y0; y <= y1; y++) {
        const r = y * cols;
        for (let x = x0; x <= x1; x++) {
          const i = r + x;
          if (cells[i]) buckets[trails ? bucketOf(age[i]) : 0].push(i);
        }
      }
      for (let b = 0; b < 5; b++) {
        const arr = buckets[b];
        if (!arr.length) continue;
        ctx.fillStyle = trails ? colors.cell[b] : colors.flat;
        for (let k = 0; k < arr.length; k++) {
          const i = arr[k], x = i % cols, y = (i - x) / cols;
          ctx.fillRect(wx + x * c, wy + y * c, c, c);
        }
      }
      if (state.showGrid && c >= 7) {
        ctx.strokeStyle = colors.gridline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const top = Math.max(0, wy), bottom = Math.min(H, wy + rows * c);
        const left = Math.max(0, wx), right = Math.min(W, wx + cols * c);
        for (let x = x0; x <= x1 + 1; x++) { const px = Math.round(wx + x * c) + 0.5; ctx.moveTo(px, top); ctx.lineTo(px, bottom); }
        for (let y = y0; y <= y1 + 1; y++) { const py = Math.round(wy + y * c) + 0.5; ctx.moveTo(left, py); ctx.lineTo(right, py); }
        ctx.stroke();
      }
    }

    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(wx - 0.5, wy - 0.5, cols * c + 1, rows * c + 1);

    if (state.placing && state.hover) {
      const o = placeOrigin();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = colors.accent;
      for (const [dx, dy] of state.placing.cells) {
        let x = o.x + dx, y = o.y + dy;
        if (grid.wrap) { x = ((x % cols) + cols) % cols; y = ((y % rows) + rows) % rows; }
        else if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        ctx.fillRect(wx + x * c, wy + y * c, c, c);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ------------------------------------------------------------------ loop */

  let last = 0, acc = 0, gpsT = 0, gpsN = 0, gps = 0;

  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (state.running) {
      acc += dt * state.speed;
      let steps = Math.floor(acc);
      if (steps > MAX_STEPS_PER_FRAME) { steps = MAX_STEPS_PER_FRAME; acc = 0; } else acc -= steps;
      for (let i = 0; i < steps; i++) grid.step();
      if (steps) { gpsN += steps; state.needsDraw = true; }
    } else {
      acc = 0;
    }
    if (now - gpsT >= 500) { gps = gpsN / ((now - gpsT) / 1000); gpsN = 0; gpsT = now; }
    if (state.needsDraw) { draw(); state.needsDraw = false; }
    updateHud();
    requestAnimationFrame(frame);
  }

  const hud = { gen: $('hud-gen'), pop: $('hud-pop'), gps: $('hud-gps'), zoom: $('hud-zoom'), rule: $('hud-rule') };
  function setText(el, s) { if (el.textContent !== s) el.textContent = s; }
  function updateHud() {
    setText(hud.gen, numberFormat.format(grid.generation));
    setText(hud.pop, numberFormat.format(grid.population));
    setText(hud.gps, state.running ? Math.round(gps) + ' ' + t('sim.gps') : '⏸');
    setText(hud.zoom, view.cell.toFixed(1) + ' px');
    setText(hud.rule, grid.ruleName);
  }
  function updateHint() {
    setText($('hud-hint'), state.placing ? t('hint.place', { name: state.placing.name }) : t('hint.' + state.tool));
  }

  /* -------------------------------------------------------------- controls */

  function setRunning(r) {
    state.running = !!r;
    acc = 0;
    updatePlayButton();
  }
  function updatePlayButton() {
    const b = $('btn-play');
    b.textContent = state.running ? '❚❚ ' + t('sim.pause') : '▶ ' + t('sim.play');
    b.setAttribute('aria-pressed', String(state.running));
  }
  function sliderToGps(v) { return Math.round(Math.pow(10, (v * 3) / 100)); }
  function updateSpeedLabel() {
    state.speed = sliderToGps(+$('speed').value);
    setText($('speed-out'), state.speed + ' ' + t('sim.gps'));
  }
  function updateDensityLabel() { setText($('density-out'), $('density').value + ' %'); }

  function setTool(tool) {
    state.tool = tool;
    for (const k of ['draw', 'erase', 'pan']) $('tool-' + k).classList.toggle('active', k === tool);
    canvas.dataset.tool = tool;
    updateHint();
  }

  function randomFill() {
    grid.randomize(+$('density').value / 100);
    state.needsDraw = true;
  }

  function applySize(key, keepView) {
    const dims = SIZES[key];
    if (!dims) return;
    grid.resize(dims[0], dims[1]);
    if (!keepView) fitView(); else clampView();
    state.needsDraw = true;
  }

  function syncSizeSelect() {
    const sel = $('size');
    let match = '';
    for (const k in SIZES) if (SIZES[k][0] === grid.cols && SIZES[k][1] === grid.rows) match = k;
    let custom = sel.querySelector('option[value="custom"]');
    if (match) {
      if (custom) custom.remove();
      sel.value = match;
    } else {
      if (!custom) { custom = document.createElement('option'); custom.value = 'custom'; sel.appendChild(custom); }
      custom.textContent = grid.cols + ' × ' + grid.rows;
      sel.value = 'custom';
    }
  }

  /* ----------------------------------------------------------------- rules */

  function buildRulePresets() {
    const sel = $('rule-preset');
    sel.innerHTML = '';
    for (const [name, rule] of RULE_PRESETS) {
      const o = document.createElement('option');
      o.value = rule; o.textContent = name + '  (' + rule + ')';
      sel.appendChild(o);
    }
    const custom = document.createElement('option');
    custom.value = ''; custom.textContent = t('rules.customOpt');
    sel.appendChild(custom);
    syncRulePreset();
  }
  function syncRulePreset() {
    const found = RULE_PRESETS.find((p) => p[1] === grid.ruleName);
    $('rule-preset').value = found ? found[1] : '';
  }
  function applyRule(str, quiet) {
    const input = $('rule-input');
    const ok = grid.setRule(str);
    input.classList.remove('invalid');
    if (!ok) {
      void input.offsetWidth; // restart the shake animation
      input.classList.add('invalid');
      toast(t('rules.invalid'), true);
      return false;
    }
    input.value = grid.ruleName;
    syncRulePreset();
    saveSettings();
    if (!quiet) toast(t('rules.applied', { rule: grid.ruleName }));
    return true;
  }

  /* -------------------------------------------------------------- patterns */

  function makePattern(name, rle) {
    const p = Life.parseRLE(rle);
    return { name, cells: p.cells, w: p.width, h: p.height };
  }

  function thumbnail(pat) {
    const W = 44, H = 30, dpr = window.devicePixelRatio || 1;
    const cv = document.createElement('canvas');
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const s = Math.max(1, Math.min(4, Math.floor(Math.min((W - 4) / pat.w, (H - 4) / pat.h))));
    const ox = Math.round((W - pat.w * s) / 2), oy = Math.round((H - pat.h * s) / 2);
    const size = s > 2 ? s - 1 : s;
    c.fillStyle = colors.flat;
    for (const [x, y] of pat.cells) c.fillRect(ox + x * s, oy + y * s, size, size);
    return cv;
  }

  function buildPatternList() {
    const root = $('patterns');
    root.innerHTML = '';
    for (const cat of window.LIFE_PATTERNS) {
      const h = document.createElement('h3');
      h.textContent = t('cat.' + cat.id);
      root.appendChild(h);
      const list = document.createElement('div');
      list.className = 'pattern-grid';
      for (const item of cat.items) {
        const pat = item._pat || (item._pat = makePattern(item.name, item.rle));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pattern-btn';
        btn.title = item.name + ' · ' + pat.w + ' × ' + pat.h;
        btn.appendChild(thumbnail(pat));
        const label = document.createElement('span');
        label.textContent = item.name;
        btn.appendChild(label);
        btn.addEventListener('click', () => startPlacing({ name: pat.name, cells: pat.cells, w: pat.w, h: pat.h }));
        list.appendChild(btn);
      }
      root.appendChild(list);
    }
  }

  function startPlacing(pat) {
    state.placing = pat;
    $('placing-bar').hidden = false;
    $('placing-name').textContent = pat.name;
    canvas.classList.add('placing');
    updateHint();
    state.needsDraw = true;
    if (window.innerWidth <= 960) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function stopPlacing() {
    if (!state.placing) return;
    state.placing = null;
    $('placing-bar').hidden = true;
    canvas.classList.remove('placing');
    updateHint();
    state.needsDraw = true;
  }
  function stampPattern() {
    const o = placeOrigin();
    grid.stamp(state.placing.cells, o.x, o.y);
    state.needsDraw = true;
  }
  function transformPlacing(fn) {
    const p = state.placing;
    if (!p) return;
    const cells = fn(p.cells), b = Life.boundsOf(cells);
    state.placing = { name: p.name, cells, w: b.w, h: b.h };
    state.needsDraw = true;
  }

  /* ------------------------------------------------------------------- RLE */

  function importRLE() {
    const text = $('rle').value.trim();
    if (!text) { toast(t('io.nothing'), true); return; }
    let p;
    try { p = Life.parseRLE(text); } catch (err) { toast(t('io.error', { msg: err.message }), true); return; }
    setRunning(false);
    if (p.rule && Life.parseRule(p.rule)) applyRule(p.rule, true);
    let grown = false;
    if (p.width > grid.cols || p.height > grid.rows) {
      grid.resize(Math.max(grid.cols, p.width + 40), Math.max(grid.rows, p.height + 40));
      syncSizeSelect();
      grown = true;
    }
    grid.clear();
    grid.stamp(p.cells, Math.floor((grid.cols - p.width) / 2), Math.floor((grid.rows - p.height) / 2));
    fitView();
    toast(t(grown ? 'io.grown' : 'io.imported', { n: p.cells.length }));
  }
  function exportRLE() {
    const cells = grid.liveCells();
    if (!cells.length) { toast(t('io.empty'), true); return null; }
    const text = Life.toRLE(cells, grid.ruleName);
    $('rle').value = text;
    return text;
  }
  function copyRLE() {
    const text = $('rle').value.trim() || exportRLE();
    if (!text) return;
    const done = () => toast(t('io.copied'));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = $('rle'); ta.value = text; ta.focus(); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
  }
  function downloadRLE() {
    const text = $('rle').value.trim() || exportRLE();
    if (!text) return;
    const blob = new Blob([text + '\n'], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pattern-gen' + grid.generation + '.rle';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ----------------------------------------------------------------- toast */

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ----------------------------------------------------------------- input */

  const pointers = new Map();
  let stroke = null, pan = null, pinch = null;

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function toCell(p) {
    return { x: Math.floor((p.x - view.ox) / view.cell), y: Math.floor((p.y - view.oy) / view.cell) };
  }
  function paintCell(x, y, v) { if (grid.set(x, y, v)) state.needsDraw = true; }
  function paintLine(a, b, v) {
    let x0 = a.x, y0 = a.y;
    const x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      paintCell(x0, y0, v);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  function pinchInfo() {
    const [a, b] = Array.from(pointers.values());
    const r = canvas.getBoundingClientRect();
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top };
  }
  function startPinch() {
    const i = pinchInfo();
    pinch = { d0: i.d, cell0: view.cell, mx0: i.mx, my0: i.my, ox0: view.ox, oy0: view.oy };
  }
  function updatePinch() {
    const i = pinchInfo();
    const nc = clamp(pinch.cell0 * (i.d / pinch.d0), MIN_CELL, MAX_CELL);
    const k = nc / pinch.cell0;
    view.cell = nc;
    view.ox = i.mx - (pinch.mx0 - pinch.ox0) * k;
    view.oy = i.my - (pinch.my0 - pinch.oy0) * k;
    viewTouched = true;
    clampView();
    state.needsDraw = true;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { stroke = null; pan = null; startPinch(); return; }
    if (pointers.size > 2) return;

    const p = canvasPos(e), cell = toCell(p);
    const wantPan = e.button === 1 || e.button === 2 || state.tool === 'pan';
    if (wantPan) {
      if (e.button === 2 && state.placing) { stopPlacing(); return; }
      pan = { sx: p.x, sy: p.y, ox: view.ox, oy: view.oy };
      return;
    }
    if (e.button !== 0) return;
    if (state.placing) { state.hover = cell; stampPattern(); return; }

    const value = state.tool === 'erase' ? 0 : (grid.get(cell.x, cell.y) ? 0 : 1);
    stroke = { value, last: cell };
    paintCell(cell.x, cell.y, value);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { updatePinch(); return; }
    const p = canvasPos(e), cell = toCell(p);
    if (pan) {
      view.ox = pan.ox + (p.x - pan.sx);
      view.oy = pan.oy + (p.y - pan.sy);
      viewTouched = true;
      clampView();
      state.needsDraw = true;
      return;
    }
    if (stroke) {
      paintLine(stroke.last, cell, stroke.value);
      stroke.last = cell;
      return;
    }
    if (!state.hover || state.hover.x !== cell.x || state.hover.y !== cell.y) {
      state.hover = cell;
      if (state.placing) state.needsDraw = true;
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) { stroke = null; pan = null; }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => {
    if (!stroke && !pan && state.hover) { state.hover = null; if (state.placing) state.needsDraw = true; }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = canvasPos(e);
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(p.x, p.y, Math.exp(-delta * 0.0012));
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) return;
    switch (e.key) {
      case ' ': e.preventDefault(); setRunning(!state.running); break;
      case 'n': case 'N': grid.step(); state.needsDraw = true; break;
      case 'c': case 'C': grid.clear(); state.needsDraw = true; break;
      case 'r': case 'R': randomFill(); break;
      case 'g': case 'G': $('showgrid').click(); break;
      case 'f': case 'F': fitView(); break;
      case 'd': case 'D': case '1': setTool('draw'); break;
      case 'e': case 'E': case '2': setTool('erase'); break;
      case 'h': case 'H': case '3': setTool('pan'); break;
      case '+': case '=': zoomAt(cssW / 2, cssH / 2, 1.25); break;
      case '-': case '_': zoomAt(cssW / 2, cssH / 2, 0.8); break;
      case 'x': case 'X': transformPlacing(Life.rotate); break;
      case 'v': case 'V': transformPlacing(Life.flipH); break;
      case 'Escape': stopPlacing(); break;
      default: return;
    }
  });

  // Mouse clicks on buttons must not leave them focused, otherwise Space would re-trigger them.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && e.detail > 0) b.blur();
  });

  /* ----------------------------------------------------------------- wiring */

  function wire() {
    $('btn-play').addEventListener('click', () => setRunning(!state.running));
    $('btn-step').addEventListener('click', () => { grid.step(); state.needsDraw = true; });
    $('btn-clear').addEventListener('click', () => { grid.clear(); state.needsDraw = true; });
    $('btn-random').addEventListener('click', randomFill);
    $('speed').addEventListener('input', () => { updateSpeedLabel(); saveSettings(); });
    $('density').addEventListener('input', () => { updateDensityLabel(); saveSettings(); });

    $('size').addEventListener('change', (e) => { applySize(e.target.value); saveSettings(); });
    $('wrap').addEventListener('change', (e) => { grid.wrap = e.target.checked; state.needsDraw = true; saveSettings(); });
    $('showgrid').addEventListener('change', (e) => { state.showGrid = e.target.checked; state.needsDraw = true; saveSettings(); });
    $('trails').addEventListener('change', (e) => { state.trails = e.target.checked; state.needsDraw = true; saveSettings(); });

    $('rule-preset').addEventListener('change', (e) => {
      if (e.target.value) applyRule(e.target.value);
      else $('rule-input').focus();
    });
    $('btn-rule').addEventListener('click', () => applyRule($('rule-input').value));
    $('rule-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyRule(e.target.value); });
    $('rule-input').addEventListener('input', (e) => e.target.classList.remove('invalid'));

    $('btn-rotate').addEventListener('click', () => transformPlacing(Life.rotate));
    $('btn-flip').addEventListener('click', () => transformPlacing(Life.flipH));
    $('btn-place-done').addEventListener('click', stopPlacing);

    $('btn-import').addEventListener('click', importRLE);
    $('btn-export').addEventListener('click', () => { if (exportRLE()) $('rle').scrollTop = 0; });
    $('btn-copy').addEventListener('click', copyRLE);
    $('btn-download').addEventListener('click', downloadRLE);

    $('tool-draw').addEventListener('click', () => setTool('draw'));
    $('tool-erase').addEventListener('click', () => setTool('erase'));
    $('tool-pan').addEventListener('click', () => setTool('pan'));
    $('btn-zoom-in').addEventListener('click', () => zoomAt(cssW / 2, cssH / 2, 1.25));
    $('btn-zoom-out').addEventListener('click', () => zoomAt(cssW / 2, cssH / 2, 0.8));
    $('btn-fit').addEventListener('click', fitView);

    $('btn-theme').addEventListener('click', () => setTheme(theme === 'dark' ? 'light' : 'dark'));
    $('btn-lang').addEventListener('click', () => { lang = lang === 'en' ? 'de' : 'en'; applyI18n(); saveSettings(); });

    new ResizeObserver(resizeCanvas).observe(stage);
  }

  /* ------------------------------------------------------------------ seed */

  function seedDemo() {
    const find = (name) => {
      for (const cat of window.LIFE_PATTERNS) for (const it of cat.items) if (it.name === name) return it._pat || (it._pat = makePattern(it.name, it.rle));
      return null;
    };
    const gun = find('Gosper glider gun'), pulsar = find('Pulsar'), lwss = find('LWSS'), penta = find('Pentadecathlon');
    grid.clear();
    if (gun) grid.stamp(gun.cells, 12, 10);
    if (pulsar) grid.stamp(pulsar.cells, grid.cols - 60, 14);
    if (penta) grid.stamp(Life.rotate(penta.cells), grid.cols - 30, Math.floor(grid.rows / 2) + 10);
    if (lwss) grid.stamp(Life.flipH(lwss.cells), 40, grid.rows - 30);
    state.needsDraw = true;
  }

  /* ------------------------------------------------------------------ init */

  function init() {
    const s = loadSettings();
    lang = s.lang || ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en');
    theme = s.theme || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☀' : '☾';
    readColors();

    if (s.speed != null) $('speed').value = s.speed;
    if (s.density != null) $('density').value = s.density;
    if (s.size && SIZES[s.size]) $('size').value = s.size;
    else if (window.innerWidth < 600) $('size').value = 's'; // phones start with the small world
    if (s.wrap != null) $('wrap').checked = !!s.wrap;
    if (s.showGrid != null) $('showgrid').checked = !!s.showGrid;
    if (s.trails != null) $('trails').checked = !!s.trails;

    grid.wrap = $('wrap').checked;
    state.showGrid = $('showgrid').checked;
    state.trails = $('trails').checked;
    if (!grid.setRule(s.rule || Life.DEFAULT_RULE)) grid.setRule(Life.DEFAULT_RULE);
    $('rule-input').value = grid.ruleName;
    applySize($('size').value, true);
    updateDensityLabel();

    wire();
    applyI18n();
    setTool('draw');
    seedDemo();
    resizeCanvas();
    setRunning(true);
    requestAnimationFrame(frame);
  }

  // Small public hook for the browser console (and for automated checks).
  window.GameOfLife = { grid, state, view, Life };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
