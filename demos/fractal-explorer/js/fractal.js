/* fractal.js – Rechenkern des Fraktal-Explorers (Mandelbrot, Julia, Paletten, Ansichts-Transformationen, URL-Hash).
 * Reine Logik ohne DOM – läuft im Browser (window.Fractal), im Web Worker (self.Fractal) und in Node (module.exports). */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------ Iteration */

  // Großer Fluchtradius (256) statt 2: nötig, damit die kontinuierliche Formel keine sichtbaren Stufen erzeugt.
  const BAILOUT_SQ = 1 << 16;
  const LN2 = Math.LN2;

  /** Escape-Time-Iteration z ← z² + c ab Startwert z0. Liefert den geglätteten Iterationswert
   *  n + 1 − log2(log|z_n|) oder maxIter, wenn der Punkt nach maxIter Schritten nicht entkommen ist. */
  function iterate(zx, zy, cx, cy, maxIter) {
    let x = zx, y = zy, x2 = x * x, y2 = y * y, n = 0;
    while (n < maxIter && x2 + y2 <= BAILOUT_SQ) {
      y = 2 * x * y + cy;
      x = x2 - y2 + cx;
      x2 = x * x; y2 = y * y;
      n++;
    }
    if (x2 + y2 <= BAILOUT_SQ) return maxIter;
    // |z| > 256 ⇒ log|z| > 5,5 ⇒ beide Logarithmen sind gut definiert
    const smooth = n + 1 - Math.log(0.5 * Math.log(x2 + y2)) / LN2;
    return smooth > 0 ? smooth : 0;
  }

  /** Schneller Innen-Test: Hauptkardioide und Periode-2-Knospe der Mandelbrot-Menge. */
  function inMainBulbs(cx, cy) {
    const xm = cx - 0.25, y2 = cy * cy;
    const q = xm * xm + y2;
    if (q * (q + xm) <= 0.25 * y2) return true;          // Kardioide
    const xp = cx + 1;
    return xp * xp + y2 <= 0.0625;                       // Kreis um −1 mit Radius 1/4
  }

  /** Geglätteter Iterationswert für den Mandelbrot-Punkt c = cx + i·cy (maxIter = innen). */
  function mandelbrotIter(cx, cy, maxIter) {
    if (inMainBulbs(cx, cy)) return maxIter;
    return iterate(0, 0, cx, cy, maxIter);
  }

  /** Geglätteter Iterationswert für den Startpunkt z0 = zx + i·zy der Julia-Menge zu c = cx + i·cy. */
  function juliaIter(zx, zy, cx, cy, maxIter) {
    return iterate(zx, zy, cx, cy, maxIter);
  }

  /* ---------------------------------------------------------------- Ansicht */

  /** Standardansicht je Modus für eine Zeichenfläche width × height (scale = komplexe Einheiten je Pixel). */
  function defaultView(mode, width, height) {
    const w = Math.max(1, width), h = Math.max(1, height);
    if (mode === 'julia') return { centerX: 0, centerY: 0, scale: Math.max(4 / w, 3 / h) };
    return { centerX: -0.6, centerY: 0, scale: Math.max(3.2 / w, 2.4 / h) };
  }

  /** Pixel → komplexe Zahl. view = { width, height, centerX, centerY, scale }. Imaginärachse zeigt nach oben. */
  function viewToComplex(px, py, view) {
    return [
      view.centerX + (px - view.width / 2) * view.scale,
      view.centerY - (py - view.height / 2) * view.scale
    ];
  }

  /** Komplexe Zahl → Pixel (Umkehrung von viewToComplex). */
  function complexToView(re, im, view) {
    return [
      (re - view.centerX) / view.scale + view.width / 2,
      (view.centerY - im) / view.scale + view.height / 2
    ];
  }

  /** Berechnet die Zeilen y0 … y1−1 eines Bildes width × height (Pixelmitten) und liefert ein Float32Array
   *  mit (y1−y0)·width geglätteten Iterationswerten. params: { width, height, y0, y1, centerX, centerY, scale,
   *  maxIter, mode: 'mandelbrot'|'julia', juliaX, juliaY }. */
  function renderBand(p) {
    const width = p.width | 0, y0 = p.y0 | 0, y1 = p.y1 | 0;
    const rows = Math.max(0, y1 - y0);
    const out = new Float32Array(rows * width);
    const maxIter = p.maxIter | 0;
    const halfW = p.width / 2, halfH = p.height / 2, scale = p.scale;
    const julia = p.mode === 'julia';
    const jx = julia ? +p.juliaX : 0, jy = julia ? +p.juliaY : 0;
    let i = 0;
    for (let py = y0; py < y1; py++) {
      const im = p.centerY - (py + 0.5 - halfH) * scale;
      for (let px = 0; px < width; px++) {
        const re = p.centerX + (px + 0.5 - halfW) * scale;
        out[i++] = julia ? iterate(re, im, jx, jy, maxIter) : mandelbrotIter(re, im, maxIter);
      }
    }
    return out;
  }

  /* --------------------------------------------------------------- Paletten */

  /** Farbverläufe als Stützstellen [position 0…1, r, g, b]; erste und letzte Farbe gleich ⇒ nahtlos zyklisch.
   *  Der Objektschlüssel (ultra, fire …) ist zugleich der stabile Name; den Anzeigenamen liefert die Oberfläche. */
  const PALETTES = {
    ultra: { stops: [[0, 0, 7, 100], [0.16, 32, 107, 203], [0.42, 237, 255, 255], [0.6425, 255, 170, 0], [0.8575, 0, 2, 0], [1, 0, 7, 100]] },
    fire: { stops: [[0, 0, 0, 0], [0.2, 120, 10, 0], [0.45, 255, 90, 0], [0.7, 255, 220, 60], [0.85, 255, 255, 240], [1, 0, 0, 0]] },
    ice: { stops: [[0, 0, 0, 10], [0.25, 10, 40, 140], [0.5, 40, 170, 230], [0.75, 235, 250, 255], [1, 0, 0, 10]] },
    forest: { stops: [[0, 5, 20, 10], [0.3, 20, 110, 50], [0.55, 200, 230, 90], [0.75, 250, 250, 220], [0.9, 90, 60, 20], [1, 5, 20, 10]] },
    gray: { stops: [[0, 0, 0, 0], [0.5, 255, 255, 255], [1, 0, 0, 0]] }
  };

  /** Baut aus Stützstellen eine Lookup-Tabelle mit size Einträgen (Uint8Array, 3 Bytes RGB je Eintrag). */
  function buildPalette(stops, size) {
    size = Math.max(2, size | 0);
    const sorted = stops.slice().sort((a, b) => a[0] - b[0]);
    const out = new Uint8Array(size * 3);
    let k = 0;
    for (let i = 0; i < size; i++) {
      const t = i / (size - 1);
      while (k < sorted.length - 2 && t > sorted[k + 1][0]) k++;
      const a = sorted[k], b = sorted[Math.min(k + 1, sorted.length - 1)];
      const span = b[0] - a[0];
      const f = span > 0 ? Math.min(1, Math.max(0, (t - a[0]) / span)) : 0;
      out[i * 3] = Math.round(a[1] + (b[1] - a[1]) * f);
      out[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * f);
      out[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * f);
    }
    return out;
  }

  /** Paletten-Index für einen geglätteten Iterationswert. density = Zyklen je √Iteration, offset = Verschiebung 0…1. */
  function paletteIndex(value, size, offset, density) {
    let t = (Math.sqrt(value) * density + offset) % 1;
    if (t < 0) t += 1;
    return Math.min(size - 1, (t * size) | 0);
  }

  /** Färbt Iterationswerte in einen RGBA-Puffer (Uint8ClampedArray, 4 Bytes je Pixel). Innenpunkte (≥ maxIter) werden schwarz. */
  function colorize(values, palette, maxIter, offset, density, out) {
    const n = values.length;
    if (!out) out = new Uint8ClampedArray(n * 4);
    const size = palette.length / 3;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const v = values[i];
      if (v >= maxIter) { out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; }
      else {
        const k = paletteIndex(v, size, offset, density) * 3;
        out[o] = palette[k]; out[o + 1] = palette[k + 1]; out[o + 2] = palette[k + 2];
      }
      out[o + 3] = 255;
    }
    return out;
  }

  /* -------------------------------------------------------------- URL-Hash */

  const HASH_KEYS = { mode: 'm', cx: 'x', cy: 'y', scale: 's', iter: 'i', palette: 'p', jx: 'jx', jy: 'jy', offset: 'o', density: 'd' };
  const NUMERIC = new Set(['cx', 'cy', 'scale', 'iter', 'jx', 'jy', 'offset', 'density']);

  /** Zustand → Hash-String (mit führendem #). Nur definierte Felder werden geschrieben. */
  function buildHash(state) {
    const parts = [];
    for (const key in HASH_KEYS) {
      const v = state[key];
      if (v === undefined || v === null || v === '') continue;
      if (NUMERIC.has(key) && !Number.isFinite(+v)) continue;
      parts.push(HASH_KEYS[key] + '=' + encodeURIComponent(String(v)));
    }
    return '#' + parts.join('&');
  }

  /** Hash-String → Zustand (nur gültige Felder). Ungültige oder fehlende Werte fehlen im Ergebnis. */
  function parseHash(hash) {
    const out = {};
    if (!hash) return out;
    const s = hash.charAt(0) === '#' ? hash.slice(1) : hash;
    if (!s) return out;
    const byShort = {};
    for (const key in HASH_KEYS) byShort[HASH_KEYS[key]] = key;
    for (const pair of s.split('&')) {
      const eq = pair.indexOf('=');
      if (eq < 0) continue;
      const key = byShort[pair.slice(0, eq)];
      if (!key) continue;
      let raw;
      try { raw = decodeURIComponent(pair.slice(eq + 1)); } catch (e) { continue; }
      if (NUMERIC.has(key)) {
        const num = Number(raw);
        if (!Number.isFinite(num)) continue;
        if (key === 'scale' && num <= 0) continue;
        if (key === 'iter' && num < 1) continue;
        out[key] = key === 'iter' ? Math.round(num) : num;
      } else if (key === 'mode') {
        if (raw === 'mandelbrot' || raw === 'julia') out.mode = raw;
      } else if (key === 'palette') {
        if (/^[a-z0-9_-]{1,32}$/i.test(raw)) out.palette = raw;
      }
    }
    return out;
  }

  /** Bekannte Julia-Parameter als Vorlagen. Die Beschriftung baut die Oberfläche aus re/im; key ist der stabile
   *  Schlüssel eines Beinamens (San Marco, Douady-Hase, Dendrit), den die Oberfläche übersetzt. */
  const JULIA_PRESETS = [
    { re: -0.8, im: 0.156 },
    { re: -0.4, im: 0.6 },
    { re: 0.285, im: 0.01 },
    { re: -0.7269, im: 0.1889 },
    { re: -0.1, im: 0.651 },
    { key: 'sanmarco', re: -0.75, im: 0 },
    { key: 'rabbit', re: -0.123, im: 0.745 },
    { key: 'dendrite', re: 0, im: 1 }
  ];

  const Fractal = {
    BAILOUT_SQ, PALETTES, JULIA_PRESETS,
    iterate, mandelbrotIter, juliaIter, renderBand,
    defaultView, viewToComplex, complexToView,
    buildPalette, paletteIndex, colorize,
    buildHash, parseHash
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Fractal;
  else root.Fractal = Fractal;
}(typeof self !== 'undefined' ? self : this));
