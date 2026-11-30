/* grayscott.js – Reaktions-Diffusions-Engine (Gray-Scott-Modell).
 * Reine Logik ohne DOM: läuft im Browser (globales `GrayScottLib`) und in Node (module.exports).
 *
 *   A' = A + (Da·∇²A − A·B² + f·(1 − A)) · dt
 *   B' = B + (Db·∇²B + A·B² − (k + f)·B) · dt
 *
 * ∇² ist der diskrete 9-Punkt-Laplace-Operator (Mitte −1, orthogonal 0.2, diagonal 0.05).
 */
(function (root) {
  'use strict';

  const W_ORTHO = 0.2;
  const W_DIAG = 0.05;

  /** Bekannte (f, k)-Parameterpaare nach Pearson (1993). `name` ist ein Wörterbuch-Schlüssel (js/lang.js), kein Anzeigetext. */
  const PRESETS = Object.freeze([
    { id: 'koralle', name: 'preset.koralle', feed: 0.0545, kill: 0.062 },
    { id: 'mitose', name: 'preset.mitose', feed: 0.0367, kill: 0.0649 },
    { id: 'flecken', name: 'preset.flecken', feed: 0.035, kill: 0.065 },
    { id: 'streifen', name: 'preset.streifen', feed: 0.022, kill: 0.051 },
    { id: 'wuermer', name: 'preset.wuermer', feed: 0.078, kill: 0.061 },
    { id: 'wellen', name: 'preset.wellen', feed: 0.014, kill: 0.045 },
    { id: 'chaos', name: 'preset.chaos', feed: 0.026, kill: 0.051 },
    { id: 'loecher', name: 'preset.loecher', feed: 0.039, kill: 0.058 }
  ].map(Object.freeze));

  const DEFAULTS = Object.freeze({
    feed: PRESETS[0].feed,
    kill: PRESETS[0].kill,
    da: 1.0,
    db: 0.5,
    dt: 1.0,
    wrap: true
  });

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /** Deterministischer Zufallsgenerator (mulberry32) – für reproduzierbare Tests und Seeds. */
  function mulberry32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 9-Punkt-Laplace-Operator an der Stelle (x, y) eines Feldes der Größe w × h.
   * wrap = true: Torus (Ränder verbunden); wrap = false: Randzellen werden geklemmt
   * (Neumann-Rand, kein Fluss über den Rand).
   */
  function laplacian9(arr, w, h, x, y, wrap) {
    let xl = x - 1, xr = x + 1, yu = y - 1, yd = y + 1;
    if (xl < 0) xl = wrap ? w - 1 : 0;
    if (xr >= w) xr = wrap ? 0 : w - 1;
    if (yu < 0) yu = wrap ? h - 1 : 0;
    if (yd >= h) yd = wrap ? 0 : h - 1;
    const r = y * w, ru = yu * w, rd = yd * w;
    return -arr[r + x]
      + W_ORTHO * (arr[r + xl] + arr[r + xr] + arr[ru + x] + arr[rd + x])
      + W_DIAG * (arr[ru + xl] + arr[ru + xr] + arr[rd + xl] + arr[rd + xr]);
  }

  class GrayScott {
    /**
     * @param {number} width  Rasterbreite
     * @param {number} height Rasterhöhe
     * @param {object} [params] feed, kill, da, db, dt, wrap
     */
    constructor(width, height, params = {}) {
      if (!(width >= 3 && height >= 3)) throw new RangeError('Raster muss mindestens 3 × 3 groß sein');
      this.width = width | 0;
      this.height = height | 0;
      this.size = this.width * this.height;
      this._a = new Float32Array(this.size);
      this._b = new Float32Array(this.size);
      this._a2 = new Float32Array(this.size);
      this._b2 = new Float32Array(this.size);
      this.generation = 0;
      Object.assign(this, DEFAULTS);
      this.setParams(params);
      this.clear();
    }

    /** Aktuelles A-Feld (Float32Array, zeilenweise). */
    get A() { return this._a; }
    /** Aktuelles B-Feld (Float32Array, zeilenweise). */
    get B() { return this._b; }

    get params() {
      return { feed: this.feed, kill: this.kill, da: this.da, db: this.db, dt: this.dt, wrap: this.wrap };
    }

    /** Setzt einen oder mehrere Parameter (feed, kill, da, db, dt, wrap). Unbekannte Schlüssel werden ignoriert. */
    setParams(params = {}) {
      for (const key of ['feed', 'kill', 'da', 'db', 'dt']) {
        if (params[key] !== undefined) {
          const v = Number(params[key]);
          if (!Number.isFinite(v)) throw new TypeError('Parameter ' + key + ' muss eine Zahl sein');
          this[key] = v;
        }
      }
      if (params.wrap !== undefined) this.wrap = !!params.wrap;
      return this;
    }

    /** Übernimmt f und k eines Presets (Objekt oder id). */
    applyPreset(preset) {
      const p = typeof preset === 'string' ? PRESETS.find((q) => q.id === preset) : preset;
      if (!p) throw new Error('Unbekanntes Preset: ' + preset);
      return this.setParams({ feed: p.feed, kill: p.kill });
    }

    /** Grundzustand: überall A = 1, B = 0; Generation 0. */
    clear() {
      this._a.fill(1);
      this._b.fill(0);
      this.generation = 0;
      return this;
    }

    index(x, y) { return y * this.width + x; }

    /** Setzt B (oder A) in einem achsenparallelen Rechteck. Bereiche außerhalb werden abgeschnitten. */
    seedRect(x, y, w, h, value = 1, target = 'B') {
      const arr = target === 'A' ? this._a : this._b;
      const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
      const x1 = Math.min(this.width, (x + w) | 0), y1 = Math.min(this.height, (y + h) | 0);
      const v = clamp01(value);
      for (let yy = y0; yy < y1; yy++) {
        const r = yy * this.width;
        for (let xx = x0; xx < x1; xx++) arr[r + xx] = v;
      }
      return this;
    }

    /** Quadrat der Kantenlänge `side` in der Rastermitte mit B = 1. */
    seedCenter(side = Math.max(4, Math.round(Math.min(this.width, this.height) / 12))) {
      const x = Math.round((this.width - side) / 2), y = Math.round((this.height - side) / 2);
      return this.seedRect(x, y, side, side, 1);
    }

    /**
     * Zufällige B-Sprenkel: jede Zelle erhält mit Wahrscheinlichkeit `density` den Wert 1.
     * @param {number} density 0…1
     * @param {function} [rng] Zufallsquelle, liefert Zahlen in [0, 1)
     */
    seedRandom(density, rng = Math.random) {
      const d = clamp01(density);
      const b = this._b;
      for (let i = 0; i < this.size; i++) if (rng() < d) b[i] = 1;
      return this;
    }

    /**
     * Malt einen Kreis (euklidischer Radius) mit konstantem Wert in B (oder A).
     * Bei wrap = true wird der Pinsel über den Rand hinweg fortgesetzt, sonst abgeschnitten.
     * @returns {number} Anzahl geänderter Zellen
     */
    paint(x, y, radius, value = 1, target = 'B') {
      const arr = target === 'A' ? this._a : this._b;
      const w = this.width, h = this.height;
      const cx = Math.round(x), cy = Math.round(y);
      const r = Math.max(0, radius), r2 = r * r, ri = Math.ceil(r);
      const v = clamp01(value);
      let n = 0;
      for (let dy = -ri; dy <= ri; dy++) {
        let yy = cy + dy;
        if (yy < 0 || yy >= h) {
          if (!this.wrap) continue;
          yy = ((yy % h) + h) % h;
        }
        const row = yy * w;
        for (let dx = -ri; dx <= ri; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          let xx = cx + dx;
          if (xx < 0 || xx >= w) {
            if (!this.wrap) continue;
            xx = ((xx % w) + w) % w;
          }
          arr[row + xx] = v;
          n++;
        }
      }
      return n;
    }

    /** Anzahl Zellen mit B > threshold. */
    countB(threshold = 0.1) {
      const b = this._b;
      let n = 0;
      for (let i = 0; i < this.size; i++) if (b[i] > threshold) n++;
      return n;
    }

    /** Größter B-Wert im Raster. */
    maxB() {
      const b = this._b;
      let m = 0;
      for (let i = 0; i < this.size; i++) if (b[i] > m) m = b[i];
      return m;
    }

    /**
     * Rechnet n Zeitschritte (explizites Euler-Verfahren, doppelt gepuffert).
     * Werte werden auf [0, 1] begrenzt.
     * @returns {number} neuer Generationszähler
     */
    step(n = 1) {
      const w = this.width, h = this.height, wrap = this.wrap;
      const f = this.feed, k = this.kill, da = this.da, db = this.db, dt = this.dt;
      const decay = k + f;
      for (let it = 0; it < n; it++) {
        const A = this._a, B = this._b, A2 = this._a2, B2 = this._b2;
        for (let y = 0; y < h; y++) {
          let yu = y - 1, yd = y + 1;
          if (yu < 0) yu = wrap ? h - 1 : 0;
          if (yd >= h) yd = wrap ? 0 : h - 1;
          const r = y * w, ru = yu * w, rd = yd * w;
          for (let x = 0; x < w; x++) {
            let xl = x - 1, xr = x + 1;
            if (xl < 0) xl = wrap ? w - 1 : 0;
            if (xr >= w) xr = wrap ? 0 : w - 1;
            const i = r + x;
            const a = A[i], b = B[i];
            const lapA = -a
              + W_ORTHO * (A[r + xl] + A[r + xr] + A[ru + x] + A[rd + x])
              + W_DIAG * (A[ru + xl] + A[ru + xr] + A[rd + xl] + A[rd + xr]);
            const lapB = -b
              + W_ORTHO * (B[r + xl] + B[r + xr] + B[ru + x] + B[rd + x])
              + W_DIAG * (B[ru + xl] + B[ru + xr] + B[rd + xl] + B[rd + xr]);
            const abb = a * b * b;
            const na = a + (da * lapA - abb + f * (1 - a)) * dt;
            const nb = b + (db * lapB + abb - decay * b) * dt;
            A2[i] = na < 0 ? 0 : na > 1 ? 1 : na;
            B2[i] = nb < 0 ? 0 : nb > 1 ? 1 : nb;
          }
        }
        this._a = A2; this._a2 = A;
        this._b = B2; this._b2 = B;
        this.generation++;
      }
      return this.generation;
    }
  }

  const api = { GrayScott, laplacian9, PRESETS, DEFAULTS, mulberry32 };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GrayScottLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
