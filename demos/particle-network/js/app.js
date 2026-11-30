/* app.js – UI, Rendering, Eingabe und Mathe-Panel für Particle Network.
 * Hängt von i18n.js, lang.js, quadtree.js, particles.js und shapes.js ab.
 *
 * Sprache: Alle Texte kommen aus js/lang.js. Formeln und Live-Werte bleiben lateinisch und laufen links nach
 * rechts; nur die erklärenden Sätze wechseln. Nach einem Sprachwechsel setzt refreshLanguage() alles neu,
 * was JavaScript beschriftet hat – der Zustand der Simulation bleibt unberührt. */
(function () {
  'use strict';

  I18n.init();   // einmal, bevor die Anwendung ihre ersten Texte setzt

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const SETTINGS_KEY = 'particle-network.settings.v1';
  const tr = (key, vars) => I18n.t(key, vars);

  /* Zahlformat je Sprache: Deutsch mit Komma, Englisch und Arabisch mit Punkt – immer westliche Ziffern. */
  let nf0, nf1, nf2;
  function setLocale() {
    const german = I18n.lang() === 'de';
    const loc = german ? 'de-DE' : 'en-US';
    nf0 = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
    nf1 = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    nf2 = new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    Shapes.setDecimalSeparator(german ? ',' : '.');
  }
  setLocale();

  const val = (s) => `<span class="val">${s}</span>`;
  /** Wort in einer Formelzeile: bekommt die Schreibrichtung der Sprache, die Formel drumherum bleibt ltr. */
  const word = (s) => `<span class="ftext" dir="${I18n.dir()}">${s}</span>`;

  /* ------------------------------------------------------------ settings */

  const DEFAULTS = {
    theme: 'dark', count: 400, seed: 2024, maxSpeed: 40, size: 4,
    connect: 100, alphaMode: 'linear', showLines: true,
    mouseMode: 'repel', mouseRadius: 150, friction: 0.95,
    shape: 'kreis', strength: 0, springK: 40, springC: 12, shapeParams: {}, showCurve: true,
    walls: 'bounce', search: 'quadtree', capacity: 8, showTree: false,
    colour: 'hue', showMath: true
  };

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(opts)); } catch (e) { /* privater Modus o. ä. */ }
  }

  const stored = loadSettings();
  const opts = Object.assign({}, DEFAULTS, stored);
  opts.shapeParams = Object.assign({}, stored.shapeParams || {});
  if (!Shapes.SHAPES[opts.shape]) opts.shape = 'kreis';
  if (opts.search !== 'brute') opts.search = 'quadtree';
  if (opts.walls !== 'wrap') opts.walls = 'bounce';
  if (!['repel', 'attract', 'off'].includes(opts.mouseMode)) opts.mouseMode = 'repel';
  if (!['hue', 'gradient', 'speed', 'degree'].includes(opts.colour)) opts.colour = 'hue';
  opts.count = clamp(opts.count | 0, 10, 2000);

  /* --------------------------------------------------------------- state */

  const canvas = $('view');
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  let dpr = 1, cssW = 0, cssH = 0;
  let running = false;
  let hoverIdx = -1;
  let curvePts = [];
  let gradient = null;

  function buildParams() {
    return {
      maxSpeed: opts.maxSpeed, minRadius: opts.size * 0.5, maxRadius: opts.size * 1.5,
      connectDist: opts.connect, alphaMode: opts.alphaMode,
      mouseMode: opts.mouseMode, mouseRadius: opts.mouseRadius, mouseMinDist: 1, friction: opts.friction,
      walls: opts.walls, shapeStrength: opts.strength, springK: opts.springK, springC: opts.springC,
      search: opts.search, capacity: opts.capacity
    };
  }

  const sys = new Particles.ParticleSystem(opts.count, 800, 600, buildParams(), Particles.mulberry32(opts.seed));

  function syncParams() {
    const p = buildParams();
    delete p.maxSpeed; delete p.minRadius; delete p.maxRadius;   // laufen über eigene Setter
    Object.assign(sys.params, p);
  }

  function respawn() {
    sys.reset(opts.count, Particles.mulberry32(opts.seed));
    applyShape();
    stepEma = 0;
    hoverIdx = -1;
    draw();
    updateHud(true);
    updateMath(true);
  }

  /* --------------------------------------------------------------- theme */

  let themeCache = null;

  function setTheme(theme) {
    opts.theme = theme;
    document.documentElement.dataset.theme = theme;
    $('btn-theme').textContent = theme === 'dark' ? '☾' : '☀';
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0b0f17' : '#f3f5f9';
    themeCache = null;
    saveSettings();
    draw();
  }

  function themeColours() {
    if (themeCache) return themeCache;
    const cs = getComputedStyle(document.documentElement);
    const v = (name) => cs.getPropertyValue(name).trim();
    themeCache = {
      world: v('--world') || '#0f1520',
      line: v('--line') || '#ffffff',
      treeLine: v('--tree-line'),
      curve: v('--curve'),
      hover: v('--hover'),
      mouseRing: v('--mouse-ring'),
      text: v('--text'),
      panel: v('--panel'),
      dark: opts.theme === 'dark'
    };
    return themeCache;
  }

  /* --------------------------------------------------------------- shape */

  function currentShape() { return Shapes.SHAPES[opts.shape]; }

  function shapeParams(id) {
    const shape = Shapes.SHAPES[id || opts.shape];
    return Object.assign({}, shape.params, opts.shapeParams[shape.id] || {});
  }

  function applyShape() {
    if (cssW < 2 || cssH < 2) return;
    const shape = currentShape(), p = shapeParams();
    const dense = Shapes.samplePoints(shape, 720, p);
    const margin = Math.max(24, Math.min(cssW, cssH) * 0.08);
    const tf = Shapes.fitTransform(dense, cssW, cssH, margin);
    curvePts = Shapes.applyTransform(dense, tf);
    sys.setTargets(Shapes.applyTransform(Shapes.samplePoints(shape, sys.n, p), tf));
  }

  function renderShapeControls() {
    const shape = currentShape(), p = shapeParams();
    const box = $('shape-controls');
    box.innerHTML = '';
    if (!shape.controls.length) box.hidden = true;
    else {
      box.hidden = false;
      const h = document.createElement('h3');
      h.textContent = tr('form.params', { name: tr(shape.nameKey) });
      box.appendChild(h);
      for (const c of shape.controls) {
        const label = document.createElement('label');
        label.className = 'field';
        const out = document.createElement('output');
        const fmtVal = (v) => c.angle ? Shapes.fmtAngle(v) : Shapes.fmt(v, 2);
        out.textContent = fmtVal(p[c.key]);
        const top = document.createElement('span');
        top.className = 'field-label';
        const name = document.createElement('span');
        name.textContent = tr(c.labelKey);
        top.appendChild(name); top.appendChild(out);
        const input = document.createElement('input');
        input.type = 'range'; input.min = c.min; input.max = c.max; input.step = c.step; input.value = p[c.key];
        input.addEventListener('input', () => {
          const v = parseFloat(input.value);
          opts.shapeParams[shape.id] = Object.assign({}, opts.shapeParams[shape.id], { [c.key]: v });
          out.textContent = fmtVal(v);
          applyShape();
          saveSettings();
          if (!running) draw();
          updateMath(true);
        });
        label.appendChild(top); label.appendChild(input);
        box.appendChild(label);
      }
    }
    const presets = $('shape-presets');
    presets.innerHTML = '';
    const list = Shapes.PRESETS.filter((pr) => pr.shape === shape.id);
    presets.hidden = list.length === 0;
    for (const pr of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn btn-sm'; b.textContent = tr(pr.nameKey);
      b.addEventListener('click', () => {
        opts.shapeParams[shape.id] = Object.assign({}, pr.params);
        renderShapeControls();
        applyShape();
        saveSettings();
        if (!running) draw();
        updateMath(true);
        toast(tr('toast.preset', { name: tr(pr.nameKey) }));
      });
      presets.appendChild(b);
    }
  }

  function setShape(id) {
    if (!Shapes.SHAPES[id]) return;
    opts.shape = id;
    $('shape').value = id;
    renderShapeControls();
    applyShape();
    saveSettings();
    if (!running) draw();
    updateMath(true);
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
    gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, 'white');
    gradient.addColorStop(0.5, 'gold');
    gradient.addColorStop(1, 'orangered');
    sys.resize(w, h);
    applyShape();
    draw();
  }

  /* ------------------------------------------------------------- drawing */

  const ALPHA_BUCKETS = 16;
  const HUE_BUCKETS = 72;
  let bucketOf = new Uint8Array(0), order = new Uint32Array(0);
  const counts = new Uint32Array(HUE_BUCKETS + 1);

  function drawLines(th) {
    const L = sys.links, m = sys.linkCount, pos = sys.pos;
    if (!m) return;
    const dmax = sys.params.connectDist, mode = opts.alphaMode;
    // Linien nach Deckkraft bündeln: ein Pfad je Stufe
    const buckets = new Array(ALPHA_BUCKETS);
    for (let b = 0; b < ALPHA_BUCKETS; b++) buckets[b] = [];
    for (let k = 0; k < m; k++) {
      const a = Particles.lineAlpha(L[3 * k + 2], dmax, mode);
      if (a <= 0.004) continue;
      buckets[Math.min(ALPHA_BUCKETS - 1, (a * ALPHA_BUCKETS) | 0)].push(k);
    }
    ctx.strokeStyle = th.line;
    ctx.lineWidth = 1;
    for (let b = 0; b < ALPHA_BUCKETS; b++) {
      const list = buckets[b];
      if (!list.length) continue;
      ctx.globalAlpha = (b + 0.5) / ALPHA_BUCKETS;
      ctx.beginPath();
      for (let q = 0; q < list.length; q++) {
        const k = list[q], i = L[3 * k], j = L[3 * k + 1];
        ctx.moveTo(pos[2 * i], pos[2 * i + 1]);
        ctx.lineTo(pos[2 * j], pos[2 * j + 1]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(th) {
    const n = sys.n, pos = sys.pos, rad = sys.radius;
    if (opts.colour === 'gradient') {
      ctx.fillStyle = gradient || 'gold';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = pos[2 * i], y = pos[2 * i + 1], r = rad[i];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      return;
    }
    if (bucketOf.length < n) { bucketOf = new Uint8Array(n); order = new Uint32Array(n); }
    counts.fill(0);
    const mode = opts.colour;
    const invSpeed = 1 / Math.max(1, opts.maxSpeed * 1.5);
    const deg = sys.degree;
    for (let i = 0; i < n; i++) {
      let t;
      if (mode === 'speed') t = clamp(sys.speedOf(i) * invSpeed, 0, 0.999);
      else if (mode === 'degree') t = clamp(deg[i] / 10, 0, 0.999);
      else t = ((pos[2 * i] * 0.5) % 360) / 360;                  // Original: hsl(x · 0,5, 100 %, 50 %)
      const b = (t * HUE_BUCKETS) | 0;
      bucketOf[i] = b;
      counts[b + 1]++;
    }
    for (let b = 1; b <= HUE_BUCKETS; b++) counts[b] += counts[b - 1];
    for (let i = 0; i < n; i++) order[counts[bucketOf[i]]++] = i;
    // counts[b] zeigt jetzt auf das Ende von Bucket b
    const light = th.dark ? 55 : 45;
    let start = 0;
    for (let b = 0; b < HUE_BUCKETS; b++) {
      const end = counts[b];
      if (end === start) continue;
      const t = (b + 0.5) / HUE_BUCKETS;
      let hue;
      if (mode === 'speed') hue = 220 - t * 220;
      else if (mode === 'degree') hue = 200 - t * 200;
      else hue = t * 360;
      ctx.fillStyle = mode === 'hue' ? `hsl(${Math.round(hue)}, 100%, 50%)` : `hsl(${Math.round(hue)}, 85%, ${light}%)`;
      ctx.beginPath();
      for (let q = start; q < end; q++) {
        const i = order[q], x = pos[2 * i], y = pos[2 * i + 1], r = rad[i];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      start = end;
    }
  }

  function drawTree(th) {
    if (!sys.tree || opts.search !== 'quadtree') return;
    ctx.strokeStyle = th.treeLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    sys.tree.forEachNode((node) => {
      if (node.children !== null) return;
      ctx.rect(node.x + 0.5, node.y + 0.5, node.w, node.h);
    });
    ctx.stroke();
  }

  function drawCurve(th) {
    if (!opts.showCurve || opts.strength <= 0 || curvePts.length < 2) return;
    ctx.strokeStyle = th.curve;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(curvePts[0][0], curvePts[0][1]);
    for (let i = 1; i < curvePts.length; i++) ctx.lineTo(curvePts[i][0], curvePts[i][1]);
    ctx.stroke();
  }

  function drawHover(th) {
    if (hoverIdx < 0 || hoverIdx >= sys.n) return;
    const pos = sys.pos, i = hoverIdx, x = pos[2 * i], y = pos[2 * i + 1];
    const links = sys.linksOf(i).sort((a, b) => a.d - b.d);
    ctx.strokeStyle = th.hover;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const l of links) { ctx.moveTo(x, y); ctx.lineTo(pos[2 * l.j], pos[2 * l.j + 1]); }
    ctx.stroke();
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const labels = Math.min(12, links.length);
    for (let q = 0; q < labels; q++) {
      const l = links[q], mx = (x + pos[2 * l.j]) / 2, my = (y + pos[2 * l.j + 1]) / 2;
      const text = nf0.format(l.d);
      const w = ctx.measureText(text).width + 8;
      ctx.fillStyle = th.panel;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(mx - w / 2, my - 8, w, 16);
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.hover;
      ctx.fillText(text, mx, my);
    }
    ctx.strokeStyle = th.hover;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, sys.radius[i] + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawMouse(th) {
    if (!sys.mouse.active || opts.mouseMode === 'off') return;
    ctx.strokeStyle = th.mouseRing;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(sys.mouse.x, sys.mouse.y, opts.mouseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function draw() {
    if (cssW < 2) return;
    const th = themeColours();
    ctx.fillStyle = th.world;
    ctx.fillRect(0, 0, cssW, cssH);
    drawCurve(th);
    if (opts.showTree) drawTree(th);
    if (opts.showLines) drawLines(th);
    drawParticles(th);
    drawHover(th);
    drawMouse(th);
  }

  /* ----------------------------------------------------------------- HUD */

  let fpsEma = 0, stepEma = 0, frameEma = 0, lastDt = 0, hudTick = 0;

  function updateHud(force) {
    if (!force && (++hudTick % 6) !== 0) return;
    const st = sys.stats;
    $('hud-n').textContent = nf0.format(sys.n);
    $('hud-fps').textContent = running && fpsEma ? nf0.format(fpsEma) : '—';
    $('hud-ms').textContent = frameEma ? nf1.format(frameEma) : '—';
    $('hud-links').textContent = nf0.format(st.links);
    $('hud-checks').textContent = nf0.format(st.checks);
    $('hud-checks-chip').classList.toggle('chip-warn', opts.search === 'brute' && st.checks > 5e5);
    $('hud-search').textContent = opts.search === 'brute' ? 'Brute-Force O(n²)' : 'Quadtree O(n log n)';
  }

  /* --------------------------------------------------------- Mathe-Panel */

  let mathTimer = 0;

  /** Das Paar, das im Panel steht: nächster Nachbar des angezeigten Partikels, sonst das letzte Paar. */
  function focusPair() {
    if (hoverIdx >= 0 && hoverIdx < sys.n) {
      const links = sys.linksOf(hoverIdx);
      if (links.length) {
        let best = links[0];
        for (const l of links) if (l.d < best.d) best = l;
        return { i: hoverIdx, j: best.j, d: best.d, hovered: true };
      }
      return { i: hoverIdx, j: -1, d: NaN, hovered: true };
    }
    return sys.stats.lastPair ? Object.assign({ hovered: false }, sys.stats.lastPair) : null;
  }

  function dampingNote(k, c) {
    const crit = Particles.criticalDamping(k);
    let state;
    if (Math.abs(c - crit) < 0.05 * crit) state = tr('math.spring.critical');
    else if (c < crit) state = tr('math.spring.under');
    else state = tr('math.spring.over');
    return tr('math.spring.note', { crit: nf1.format(crit), state });
  }

  /* Die acht Karten: Die Formelzeile (.formula) bleibt lateinisch und links nach rechts, einzelne Wörter darin
   * stehen in word(…). Die Notiz darunter (.note) ist ein Satz in der gewählten Sprache; seine Formelstücke
   * sind im Wörterbuch als <span class="ltr"> gekapselt. Eingesetzt werden nur Zahlen und eigene Texte. */
  function updateMath(force) {
    if (!opts.showMath && !force) return;
    const st = sys.stats, p = sys.params, n = sys.n;
    const dmax = p.connectDist;

    // Abstand
    const pair = focusPair();
    if (pair && pair.j >= 0) {
      const pos = sys.pos;
      const dx = Math.abs(pos[2 * pair.j] - pos[2 * pair.i]), dy = Math.abs(pos[2 * pair.j + 1] - pos[2 * pair.i + 1]);
      const nfD = pair.d < 10 ? nf1 : nf0;   // kleine Abstände mit einer Nachkommastelle, sonst wirkt „0² + 0² = 0,3“ falsch
      $('m-dist').innerHTML = `d = √(Δx² + Δy²) = √(${val(nfD.format(dx))}² + ${val(nfD.format(dy))}²) = ${val(nf1.format(pair.d))} px`;
      $('m-dist-note').innerHTML = pair.hovered
        ? tr('math.dist.note.hover', { i: pair.i, j: pair.j })
        : tr('math.dist.note.last', { i: pair.i, j: pair.j });
    } else {
      $('m-dist').innerHTML = `d = √(Δx² + Δy²) — <span class="dim">${word(tr('math.dist.nopair'))}</span>`;
      $('m-dist-note').innerHTML = pair && pair.hovered ? tr('math.dist.note.none', { i: pair.i }) : tr('math.dist.note.idle');
    }

    // Deckkraft
    if (pair && pair.j >= 0) {
      const a = Particles.lineAlpha(pair.d, dmax, opts.alphaMode);
      const q = `${val(nf0.format(pair.d))}/${val(nf0.format(dmax))}`;
      $('m-alpha').innerHTML = opts.alphaMode === 'quadratic'
        ? `α = (1 − d/d<sub>max</sub>)² = (1 − ${q})² = ${val(nf2.format(a))}`
        : `α = 1 − d/d<sub>max</sub> = 1 − ${q} = ${val(nf2.format(a))}`;
    } else {
      $('m-alpha').innerHTML = opts.alphaMode === 'quadratic'
        ? `α = (1 − d/d<sub>max</sub>)², d<sub>max</sub> = ${val(nf0.format(dmax))} px`
        : `α = 1 − d/d<sub>max</sub>, d<sub>max</sub> = ${val(nf0.format(dmax))} px`;
    }

    // Paare
    const brute = Particles.pairCount(n);
    $('m-pairs').innerHTML = `n(n−1)/2 = ${val(nf0.format(n))}·${val(nf0.format(n - 1))}/2 = ${val(nf0.format(brute))} ${word(tr('math.pairs.checks'))}`;
    $('m-pairs-note').innerHTML = opts.search === 'quadtree'
      ? tr('math.pairs.note.quadtree', { checks: nf0.format(st.checks), pct: brute ? nf1.format(100 * st.checks / brute) : '0', links: nf0.format(st.links) })
      : tr('math.pairs.note.brute', { checks: nf0.format(st.checks), links: nf0.format(st.links), est: nf0.format(n * Math.log2(Math.max(2, n))) });

    // Mauskraft
    if (Number.isFinite(st.mouseForce)) {
      $('m-mouse').innerHTML = `F = R / max(d, d<sub>min</sub>) = ${val(nf0.format(p.mouseRadius))}/${val(nf0.format(Math.max(st.mouseDist, p.mouseMinDist)))} = ${val(nf1.format(st.mouseForce))}`;
    } else {
      const why = opts.mouseMode === 'off' ? tr('math.mouse.off') : tr('math.mouse.idle');
      $('m-mouse').innerHTML = `F = R / max(d, d<sub>min</sub>) = ${val(nf0.format(p.mouseRadius))}/— <span class="dim">${word('(' + why + ')')}</span>`;
    }

    // Reibung
    const f = p.friction, half = Particles.frictionHalfLife(f);
    $('m-friction').innerHTML = `v<sub>n+1</sub> = ${val(nf2.format(f))}·v<sub>n</sub>, &nbsp; n<sub>½</sub> = ln ${nf1.format(0.5)} / ln ${val(nf2.format(f))} = ${val(Number.isFinite(half) ? nf1.format(half) : '∞')} ${word(tr('math.friction.frames'))}`;
    $('m-friction-note').innerHTML = tr('math.friction.note', { f: nf2.format(f), e: nf2.format(lastDt ? 60 * lastDt : 1) });

    // Feder
    const s = p.shapeStrength;
    $('m-spring').innerHTML = `F = −s·k(x − x₀) − c·v = −${val(nf2.format(s))}·${val(nf0.format(p.springK))}(x − x₀) − ${val(nf1.format(p.springC))}·v`;
    $('m-spring-note').innerHTML = (s > 0 ? '' : tr('math.spring.off') + ' ') + dampingNote(p.springK, p.springC);

    // Kurve: Formel aus shapes.js (lateinisch), Name und Zusatz (Blätterzahl, Periode) aus dem Wörterbuch
    const shape = currentShape(), sp = shapeParams();
    const info = shape.info(sp);
    $('m-curve-name').textContent = tr(shape.nameKey);
    $('m-curve').innerHTML = shape.formulaHtml(sp) + (info ? ` &nbsp;·&nbsp; ${word(tr(info.key, info.vars))}` : '');
    $('m-curve-note').innerHTML = tr('math.curve.note', { n: nf0.format(n), T: Shapes.fmt(shape.period(sp) / Math.PI, 2) }) +
      (s > 0 ? '' : ' ' + tr('math.curve.hint'));

    // Leistung
    $('m-perf').innerHTML = tr('math.perf.formula', {
      fps: val(running && fpsEma ? nf0.format(fpsEma) : '—'),
      frame: val(frameEma ? nf1.format(frameEma) : '—'),
      step: val(stepEma ? nf1.format(stepEma) : '—')
    });
    $('m-perf-note').innerHTML = lastDt
      ? tr('math.perf.note.dt', { dt: nf1.format(lastDt * 1000), ref: nf1.format(1000 / 60) })
      : tr('math.perf.note.idle');
  }

  /* ---------------------------------------------------------------- loop */

  let last = 0;

  function stepOnce(dt) {
    const t0 = performance.now();
    sys.step(dt);
    const ms = performance.now() - t0;
    stepEma = stepEma ? stepEma * 0.9 + ms * 0.1 : ms;
    lastDt = dt;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dtMs = last ? now - last : 16.7;
    last = now;
    if (!running) return;
    const t0 = performance.now();
    fpsEma = fpsEma ? fpsEma * 0.92 + (1000 / Math.max(1, dtMs)) * 0.08 : 1000 / Math.max(1, dtMs);
    stepOnce(Math.min(dtMs / 1000, 1 / 30));
    draw();
    const ms = performance.now() - t0;
    frameEma = frameEma ? frameEma * 0.9 + ms * 0.1 : ms;
    updateHud(false);
    mathTimer += dtMs;
    if (mathTimer >= 250) { mathTimer = 0; updateMath(false); }
  }

  function setPlayLabel() {
    $('btn-play').textContent = running ? tr('sim.pause') : tr('sim.start');
  }

  function setRunning(on) {
    running = on;
    setPlayLabel();
    $('btn-play').setAttribute('aria-pressed', String(on));
    if (!on) { fpsEma = 0; updateHud(true); updateMath(true); }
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

  const rangeOutputs = [];   // Anzeigen der Regler – nach einem Sprachwechsel im neuen Zahlformat neu setzen

  function bindRange(id, key, fmt, onChange) {
    const input = $(id), out = $(id + '-out');
    input.value = opts[key];
    const show = () => { if (out) out.textContent = fmt(opts[key]); };
    rangeOutputs.push(show);
    show();
    input.addEventListener('input', () => {
      opts[key] = parseFloat(input.value);
      show();
      onChange(opts[key]);
      saveSettings();
      if (!running) draw();
      updateMath(true);
    });
  }

  function bindSegmented(ids, key, values, onChange) {
    const apply = () => ids.forEach((id, k) => {
      const on = opts[key] === values[k];
      $(id).classList.toggle('active', on);
      $(id).setAttribute('aria-pressed', String(on));
    });
    apply();
    ids.forEach((id, k) => $(id).addEventListener('click', () => {
      opts[key] = values[k];
      apply();
      onChange(values[k]);
      saveSettings();
      if (!running) draw();
      updateHud(true);
      updateMath(true);
    }));
  }

  function bindCheck(id, key, onChange) {
    const input = $(id);
    input.checked = !!opts[key];
    input.addEventListener('change', () => {
      opts[key] = input.checked;
      if (onChange) onChange(input.checked);
      saveSettings();
      if (!running) draw();
    });
  }

  function toggleCheck(id, key, onChange) {
    opts[key] = !opts[key];
    $(id).checked = opts[key];
    if (onChange) onChange(opts[key]);
    saveSettings();
    if (!running) draw();
  }

  function setMathVisible(on) {
    opts.showMath = on;
    $('math-panel').hidden = !on;
    $('main').classList.toggle('with-math', on);
    $('btn-math').setAttribute('aria-pressed', String(on));
    $('show-math').checked = on;
    if (on) updateMath(true);
  }

  function exportPng() {
    const name = `particle-network-${opts.shape}-${sys.n}.png`;
    const finish = (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(tr('toast.png', { name }));
    };
    if (canvas.toBlob) canvas.toBlob((b) => b ? finish(b) : toast(tr('toast.export.failed'), true), 'image/png');
    else toast(tr('toast.export.unsupported'), true);
  }

  /** Auswahlliste der Zielkurven: beim Start füllen, nach einem Sprachwechsel nur die Beschriftung tauschen. */
  function fillShapeOptions() {
    const sel = $('shape');
    Shapes.SHAPE_ORDER.forEach((id, k) => {
      let o = sel.options[k];
      if (!o) { o = document.createElement('option'); o.value = id; sel.appendChild(o); }
      o.textContent = `${k + 1} · ${tr(Shapes.SHAPES[id].nameKey)}`;
    });
    sel.value = opts.shape;
  }

  /** Nach einem Sprachwechsel: alles neu beschriften, was JavaScript gesetzt hat. Die Simulation läuft weiter. */
  function refreshLanguage() {
    setLocale();
    setPlayLabel();
    rangeOutputs.forEach((show) => show());
    fillShapeOptions();
    renderShapeControls();
    $('toast').classList.remove('show');
    draw();              // Abstandszahlen an den Linien im neuen Zahlformat
    updateHud(true);
    updateMath(true);    // Karten sofort in der neuen Sprache; der 250-ms-Takt läuft unverändert weiter
  }

  function bindControls() {
    $('btn-play').addEventListener('click', () => setRunning(!running));
    $('btn-step').addEventListener('click', () => { stepOnce(1 / 60); draw(); updateHud(true); updateMath(true); });
    $('btn-reset').addEventListener('click', respawn);
    $('btn-theme').addEventListener('click', () => setTheme(opts.theme === 'dark' ? 'light' : 'dark'));
    $('btn-math').addEventListener('click', () => { setMathVisible(!opts.showMath); saveSettings(); });
    $('btn-export').addEventListener('click', exportPng);

    bindRange('count', 'count', (v) => nf0.format(v), () => respawn());
    bindRange('max-speed', 'maxSpeed', (v) => nf0.format(v) + ' px/s', (v) => sys.setMaxSpeed(v));
    bindRange('size', 'size', (v) => nf1.format(v) + ' px', (v) => sys.setRadiusRange(v * 0.5, v * 1.5));
    bindRange('connect', 'connect', (v) => nf0.format(v) + ' px', () => { syncParams(); sys.computeLinks(); });
    bindRange('mouse-radius', 'mouseRadius', (v) => nf0.format(v) + ' px', syncParams);
    bindRange('friction', 'friction', (v) => nf2.format(v), syncParams);
    bindRange('strength', 'strength', (v) => nf2.format(v), syncParams);
    bindRange('spring-k', 'springK', (v) => nf0.format(v), syncParams);
    bindRange('spring-c', 'springC', (v) => nf1.format(v), syncParams);
    bindRange('capacity', 'capacity', (v) => nf0.format(v), () => { syncParams(); sys.computeLinks(); });

    $('btn-critical').addEventListener('click', () => {
      opts.springC = Math.round(Particles.criticalDamping(opts.springK) * 2) / 2;
      $('spring-c').value = opts.springC;
      $('spring-c-out').textContent = nf1.format(opts.springC);
      syncParams(); saveSettings(); updateMath(true);
      toast(`c = 2√${nf0.format(opts.springK)} = ${nf1.format(opts.springC)}`);
    });

    bindSegmented(['alpha-linear', 'alpha-quadratic'], 'alphaMode', ['linear', 'quadratic'], syncParams);
    bindSegmented(['walls-bounce', 'walls-wrap'], 'walls', ['bounce', 'wrap'], syncParams);
    bindSegmented(['search-quadtree', 'search-brute'], 'search', ['quadtree', 'brute'], () => {
      syncParams(); sys.computeLinks();
      if (opts.search === 'brute' && sys.n >= 1000) toast(tr('toast.brute', { n: nf0.format(sys.n), pairs: nf0.format(Particles.pairCount(sys.n)) }));
    });

    bindCheck('show-lines', 'showLines');
    bindCheck('show-tree', 'showTree');
    bindCheck('show-curve', 'showCurve');
    bindCheck('show-math', 'showMath', (on) => setMathVisible(on));

    const mouseMode = $('mouse-mode');
    mouseMode.value = opts.mouseMode;
    mouseMode.addEventListener('change', () => { opts.mouseMode = mouseMode.value; syncParams(); saveSettings(); updateMath(true); });

    const colour = $('colour');
    colour.value = opts.colour;
    colour.addEventListener('change', () => { opts.colour = colour.value; saveSettings(); if (!running) draw(); });

    const shapeSel = $('shape');
    fillShapeOptions();
    shapeSel.addEventListener('change', () => setShape(shapeSel.value));
    renderShapeControls();

    const seed = $('seed');
    seed.value = String(opts.seed);
    const applySeed = () => {
      const v = seed.value.trim();
      if (!/^-?\d+$/.test(v)) { toast(tr('toast.seed'), true); return; }
      opts.seed = parseInt(v, 10) >>> 0;
      seed.value = String(opts.seed);
      saveSettings();
      respawn();
    };
    seed.addEventListener('change', applySeed);
    seed.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applySeed(); seed.blur(); } });
    $('btn-seed').addEventListener('click', () => {
      opts.seed = (Math.random() * 0xFFFFFFFF) >>> 0;
      seed.value = String(opts.seed);
      saveSettings();
      respawn();
    });
  }

  function bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.code === 'Space') { e.preventDefault(); setRunning(!running); return; }
      if (key === 'n') { stepOnce(1 / 60); draw(); updateHud(true); updateMath(true); return; }
      if (key === 'r') { respawn(); return; }
      if (key === 'q') { toggleCheck('show-tree', 'showTree'); return; }
      if (key === 'l') { toggleCheck('show-lines', 'showLines'); return; }
      if (key === 'm') { setMathVisible(!opts.showMath); saveSettings(); return; }
      if (/^[1-6]$/.test(key)) {
        const id = Shapes.SHAPE_ORDER[parseInt(key, 10) - 1];
        setShape(id);
        toast(tr('toast.curve', { name: tr(Shapes.SHAPES[id].nameKey) }) + (opts.strength <= 0 ? tr('toast.curve.hint') : ''));
      }
    });
  }

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (cssW / Math.max(1, r.width)), (e.clientY - r.top) * (cssH / Math.max(1, r.height))];
  }

  function bindPointer() {
    canvas.addEventListener('pointermove', (e) => {
      const [x, y] = canvasPoint(e);
      sys.mouse.x = x; sys.mouse.y = y;
      hoverIdx = sys.mouse.active ? -1 : sys.nearest(x, y, 18);
      if (!running) { draw(); updateMath(true); }
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      canvas.focus({ preventScroll: true });
      const [x, y] = canvasPoint(e);
      sys.mouse.x = x; sys.mouse.y = y; sys.mouse.active = true;
      hoverIdx = -1;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
      e.preventDefault();
    });
    const release = () => { sys.mouse.active = false; if (!running) { draw(); updateMath(true); } };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => { hoverIdx = -1; if (!sys.mouse.active && !running) draw(); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ---------------------------------------------------------------- init */

  function init() {
    bindControls();
    bindKeyboard();
    bindPointer();
    setTheme(opts.theme);
    setMathVisible(!!opts.showMath);
    new ResizeObserver(resizeCanvas).observe(stage);
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    respawn();
    setRunning(true);
    I18n.onChange(refreshLanguage);
    requestAnimationFrame(frame);
  }

  init();
}());
