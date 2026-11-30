/*!
 * shapes.js – Parametrische Kurven als Zielformen für das Partikelnetz.
 * Reine Logik ohne DOM. Läuft im Browser (window.Shapes) und in Node (require).
 *
 * Jede Form liefert { id, nameKey, params, controls, period(p), point(t, p), formulaHtml(p), info(p) }.
 * Texte stehen hier nicht: nameKey, labelKey und info(p).key sind stabile Schlüssel, die die Oberfläche
 * über ihr Wörterbuch (js/lang.js) übersetzt. info(p) liefert einen Zusatz zur Formel oder null.
 * point(t, p) gibt [x, y] in mathematischen Koordinaten (y nach oben) für t ∈ [0, period).
 * fitToBox() skaliert eine Punktliste seitenverhältnistreu in ein Rechteck und spiegelt y
 * für das Canvas (y nach unten).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Shapes = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PI = Math.PI, TWO_PI = 2 * Math.PI;

  /* ---------------------------------------------------------- Formatierung */

  /* Dezimaltrennzeichen: Standard deutsches Komma; die Oberfläche stellt es je Sprache um
   * (setDecimalSeparator('.') für Englisch und Arabisch). */
  let decimalSep = ',';
  function setDecimalSeparator(sep) { decimalSep = sep === '.' ? '.' : ','; }

  /** Zahl mit bis zu `digits` Nachkommastellen, ohne Nachnullen (Trennzeichen siehe oben). */
  function fmt(v, digits) {
    if (!Number.isFinite(v)) return '—';
    const d = digits === undefined ? 2 : digits;
    let s = (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toString();
    return s.replace('.', decimalSep).replace(/^-/, '−');
  }

  const PI_FRACTIONS = [
    [0, '0'], [1 / 12, 'π/12'], [1 / 6, 'π/6'], [1 / 4, 'π/4'], [1 / 3, 'π/3'], [5 / 12, '5π/12'],
    [1 / 2, 'π/2'], [7 / 12, '7π/12'], [2 / 3, '2π/3'], [3 / 4, '3π/4'], [5 / 6, '5π/6'], [11 / 12, '11π/12'], [1, 'π'],
    [7 / 6, '7π/6'], [5 / 4, '5π/4'], [4 / 3, '4π/3'], [3 / 2, '3π/2'], [5 / 3, '5π/3'], [7 / 4, '7π/4'], [11 / 6, '11π/6'], [2, '2π']
  ];

  /** Winkel als Vielfaches von π, wenn er (fast) ein gängiger Bruch ist – sonst in rad. */
  function fmtAngle(rad) {
    for (const [m, label] of PI_FRACTIONS) if (Math.abs(rad - m * PI) < 1e-6) return label;
    return fmt(rad, 2);
  }

  /** Multiplikator lesbar: 1·sin → sin, sonst „3·“. */
  function coef(v) { return Math.abs(v - 1) < 1e-9 ? '' : fmt(v) + '·'; }

  /* -------------------------------------------------------------- Helfer */

  /**
   * Beste rationale Näherung p/q von x mit q ≤ maxDen – für die Periode der Rosenkurve
   * bei gebrochenem k. Rückgabe { p, q }.
   */
  function rationalApprox(x, maxDen) {
    const md = Math.max(1, maxDen | 0 || 12);
    let best = { p: Math.round(x), q: 1 }, bestErr = Math.abs(x - Math.round(x));
    for (let q = 1; q <= md; q++) {
      const p = Math.round(x * q);
      const err = Math.abs(x - p / q);
      if (err < bestErr - 1e-12) { best = { p, q }; bestErr = err; }
      if (bestErr < 1e-9) break;
    }
    return best;
  }

  /** Achsenparalleles Rechteck um eine Punktliste. */
  function bbox(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of points) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (!Number.isFinite(minX)) { minX = maxX = 0; minY = maxY = 0; }
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  }

  /**
   * Transformation, die die Punkte seitenverhältnistreu in ein w×h-Rechteck mit Rand `margin`
   * einpasst. flipY (Standard true) spiegelt y für das Canvas.
   */
  function fitTransform(points, w, h, margin, flipY) {
    const m = margin || 0;
    const b = bbox(points);
    const bw = b.w > 1e-12 ? b.w : 1, bh = b.h > 1e-12 ? b.h : 1;
    const scale = Math.max(0, Math.min((w - 2 * m) / bw, (h - 2 * m) / bh));
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
    return { scale, cx, cy, ox: w / 2, oy: h / 2, flipY: flipY !== false };
  }

  function applyTransform(points, tf) {
    const sy = tf.flipY ? -tf.scale : tf.scale;
    return points.map(([x, y]) => [tf.ox + (x - tf.cx) * tf.scale, tf.oy + (y - tf.cy) * sy]);
  }

  /** Punkte in ein w×h-Rechteck mit Rand einpassen (zentriert, Seitenverhältnis bleibt, y gespiegelt). */
  function fitToBox(points, w, h, margin, flipY) {
    return applyTransform(points, fitTransform(points, w, h, margin, flipY));
  }

  /** n Punkte einer Form: t_i = i/n · Periode. */
  function samplePoints(shape, n, params) {
    const p = Object.assign({}, shape.params, params || {});
    const T = shape.period(p);
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = shape.point((i / n) * T, p);
    return out;
  }

  /* --------------------------------------------------------------- Formen */

  const noInfo = () => null;

  const kreis = {
    id: 'kreis', nameKey: 'shape.kreis', params: {}, controls: [],
    period: () => TWO_PI,
    polar: () => 1,
    point: (t) => [Math.cos(t), Math.sin(t)],
    formulaHtml: () => 'x = cos t, y = sin t',
    info: noInfo
  };

  const lissajous = {
    id: 'lissajous', nameKey: 'shape.lissajous',
    params: { a: 3, b: 2, delta: PI / 2, A: 1, B: 1 },
    controls: [
      { key: 'a', labelKey: 'ctl.lissajous.a', min: 1, max: 9, step: 1 },
      { key: 'b', labelKey: 'ctl.lissajous.b', min: 1, max: 9, step: 1 },
      { key: 'delta', labelKey: 'ctl.lissajous.delta', min: 0, max: PI, step: PI / 12, angle: true }
    ],
    info: noInfo,
    period: (p) => {
      // geschlossen nach 2π·q, wenn a/b = p/q gekürzt – für ganzzahlige a, b genügt 2π
      const r = rationalApprox(p.a / p.b, 12);
      return TWO_PI * (Number.isInteger(p.a) && Number.isInteger(p.b) ? 1 : r.q);
    },
    point: (t, p) => [p.A * Math.sin(p.a * t + p.delta), p.B * Math.sin(p.b * t)],
    formulaHtml: (p) => `x = ${coef(p.A)}sin(${coef(p.a)}t + ${fmtAngle(p.delta)}), y = ${coef(p.B)}sin(${coef(p.b)}t)`
  };

  const rose = {
    id: 'rose', nameKey: 'shape.rose',
    params: { k: 3 },
    controls: [{ key: 'k', labelKey: 'ctl.rose.k', min: 0.5, max: 9, step: 0.5 }],
    period: (p) => TWO_PI * rationalApprox(p.k, 12).q,
    polar: (t, p) => Math.cos(p.k * t),
    point: (t, p) => { const r = Math.cos(p.k * t); return [r * Math.cos(t), r * Math.sin(t)]; },
    formulaHtml: (p) => `r = cos(${coef(p.k)}θ)`,
    /** Ganzes k: Zahl der Blätter (gerade → 2k, ungerade → k); gebrochenes k = p/q: Periode 2π·q. */
    info: (p) => Number.isInteger(p.k)
      ? { key: 'shape.rose.petals', vars: { n: p.k % 2 === 0 ? 2 * p.k : p.k } }
      : { key: 'shape.rose.period', vars: { q: rationalApprox(p.k, 12).q } }
  };

  const spirale = {
    id: 'spirale', nameKey: 'shape.spirale',
    params: { a: 0, b: 1, turns: 4 },
    controls: [
      { key: 'turns', labelKey: 'ctl.spirale.turns', min: 1, max: 10, step: 1 },
      { key: 'b', labelKey: 'ctl.spirale.b', min: 0.2, max: 2, step: 0.1 }
    ],
    info: noInfo,
    period: () => TWO_PI,
    polar: (t, p) => p.a + p.b * t * p.turns,
    point: (t, p) => { const th = t * p.turns, r = p.a + p.b * th; return [r * Math.cos(th), r * Math.sin(th)]; },
    formulaHtml: (p) => `r = ${fmt(p.a)} + ${coef(p.b)}θ, &nbsp;0 ≤ θ ≤ ${fmt(p.turns)}·2π`
  };

  const herz = {
    id: 'herz', nameKey: 'shape.herz', params: {}, controls: [], info: noInfo,
    period: () => TWO_PI,
    point: (t) => {
      const s = Math.sin(t);
      return [16 * s * s * s, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
    },
    formulaHtml: () => 'x = 16 sin³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t'
  };

  function superRadius(phi, p) {
    const m4 = p.m * phi / 4;
    const base = Math.pow(Math.abs(Math.cos(m4) / p.a), p.n2) + Math.pow(Math.abs(Math.sin(m4) / p.b), p.n3);
    const r = Math.pow(base, -1 / p.n1);
    return Number.isFinite(r) ? r : 0;
  }

  const superformel = {
    id: 'superformel', nameKey: 'shape.superformel',
    params: { m: 5, n1: 2, n2: 7, n3: 7, a: 1, b: 1 },
    controls: [
      { key: 'm', labelKey: 'ctl.superformel.m', min: 1, max: 12, step: 1 },
      { key: 'n1', labelKey: 'ctl.superformel.n1', min: 0.2, max: 20, step: 0.1 },
      { key: 'n2', labelKey: 'ctl.superformel.n2', min: 0.2, max: 20, step: 0.1 },
      { key: 'n3', labelKey: 'ctl.superformel.n3', min: 0.2, max: 20, step: 0.1 }
    ],
    info: noInfo,
    period: () => TWO_PI,
    polar: superRadius,
    point: (t, p) => { const r = superRadius(t, p); return [r * Math.cos(t), r * Math.sin(t)]; },
    formulaHtml: (p) =>
      `r(φ) = (|cos(${coef(p.m)}φ/4)/${fmt(p.a)}|<sup>${fmt(p.n2, 1)}</sup> + |sin(${coef(p.m)}φ/4)/${fmt(p.b)}|<sup>${fmt(p.n3, 1)}</sup>)<sup>−1/${fmt(p.n1, 1)}</sup>`
  };

  const SHAPES = { kreis, lissajous, rose, spirale, herz, superformel };
  const SHAPE_ORDER = ['kreis', 'lissajous', 'rose', 'spirale', 'herz', 'superformel'];

  /** Voreinstellungen für die Superformel. */
  const PRESETS = [
    { id: 'stern', shape: 'superformel', nameKey: 'preset.stern', params: { m: 5, n1: 2, n2: 7, n3: 7, a: 1, b: 1 } },
    { id: 'blume', shape: 'superformel', nameKey: 'preset.blume', params: { m: 6, n1: 1, n2: 7, n3: 8, a: 1, b: 1 } },
    { id: 'quadrat', shape: 'superformel', nameKey: 'preset.quadrat', params: { m: 4, n1: 12, n2: 15, n3: 15, a: 1, b: 1 } }
  ];

  return {
    SHAPES, SHAPE_ORDER, PRESETS,
    samplePoints, fitToBox, fitTransform, applyTransform, bbox,
    rationalApprox, fmt, fmtAngle, setDecimalSeparator
  };
}));
