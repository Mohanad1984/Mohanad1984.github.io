/* marching.js – Skalarfelder, Marching Squares, Polylinien, Metaballs und ein sicherer
 * Ausdrucks-Compiler. Reine Logik ohne DOM: läuft im Browser (global `Marching`) und in Node.
 *
 * Feld-Layout: Abtastwerte liegen an den Zellecken, ein Raster aus cols × rows Zellen hat
 * (cols + 1) × (rows + 1) Werte, Index = j * (cols + 1) + i.
 *
 * Ecken einer Zelle (Bit-Reihenfolge des Fall-Index):
 *   TL = Bit 0 (1), TR = Bit 1 (2), BR = Bit 2 (4), BL = Bit 3 (8)
 * Kanten einer Zelle:
 *   0 = oben (TL–TR), 1 = rechts (TR–BR), 2 = unten (BL–BR), 3 = links (TL–BL)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Marching = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ----------------------------------------------------------- Lookup-Tabelle */

  /** Kantenpaare je Fall-Index. Die Sattelfälle 5 und 10 stehen hier in der
   *  „getrennten" Variante; marchingSquares entscheidet per Mittelwert-Test. */
  const LOOKUP = [
    /* 0  ----   */ [],
    /* 1  TL     */ [[3, 0]],
    /* 2  TR     */ [[0, 1]],
    /* 3  TL TR  */ [[3, 1]],
    /* 4  BR     */ [[1, 2]],
    /* 5  TL BR  */ [[3, 0], [1, 2]],
    /* 6  TR BR  */ [[0, 2]],
    /* 7  TL TR BR */ [[3, 2]],
    /* 8  BL     */ [[2, 3]],
    /* 9  TL BL  */ [[0, 2]],
    /* 10 TR BL  */ [[0, 1], [2, 3]],
    /* 11 TL TR BL */ [[1, 2]],
    /* 12 BR BL  */ [[3, 1]],
    /* 13 TL BR BL */ [[0, 1]],
    /* 14 TR BR BL */ [[3, 0]],
    /* 15 alle   */ []
  ];

  /** Sattelfälle: Kantenpaare, wenn die beiden Innen-Ecken VERBUNDEN sind (Mittelpunkt innen). */
  const SADDLE_CONNECTED = {
    5: [[0, 1], [2, 3]],   // TL und BR innen, verbunden → TR und BL werden abgeschnitten
    10: [[3, 0], [1, 2]]   // TR und BL innen, verbunden → TL und BR werden abgeschnitten
  };
  /** Sattelfälle: Kantenpaare, wenn die beiden Innen-Ecken GETRENNT sind (Mittelpunkt außen). */
  const SADDLE_SEPARATED = { 5: LOOKUP[5], 10: LOOKUP[10] };

  /* ----------------------------------------------------------------- Felder */

  /**
   * Tastet fn(x, y, t) an allen Zellecken ab.
   * @returns {Float32Array} Länge (cols + 1) * (rows + 1)
   */
  function sampleField(fn, cols, rows, cellSize, t = 0, ox = 0, oy = 0, out) {
    const w = cols + 1, h = rows + 1;
    const f = out && out.length === w * h ? out : new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      const y = oy + j * cellSize;
      for (let i = 0; i < w; i++) f[j * w + i] = fn(ox + i * cellSize, y, t);
    }
    return f;
  }

  /**
   * Metaball-Feld: mode 'squared' → Σ r² / d²  (Wert 1 auf dem Kreisrand jeder Kugel),
   * mode 'linear' → Σ r / d.
   */
  function metaballField(balls, cols, rows, cellSize, mode = 'squared', ox = 0, oy = 0, out) {
    const w = cols + 1, h = rows + 1;
    const f = out && out.length === w * h ? out : new Float32Array(w * h);
    const n = balls.length;
    const linear = mode === 'linear';
    for (let j = 0; j < h; j++) {
      const y = oy + j * cellSize;
      for (let i = 0; i < w; i++) {
        const x = ox + i * cellSize;
        let sum = 0;
        for (let k = 0; k < n; k++) {
          const b = balls[k];
          const dx = x - b.x, dy = y - b.y;
          const d2 = Math.max(dx * dx + dy * dy, 1e-3);
          sum += linear ? b.r / Math.sqrt(d2) : (b.r * b.r) / d2;
        }
        f[j * w + i] = sum;
      }
    }
    return f;
  }

  /* ------------------------------------------------------- Marching Squares */

  /** Fall-Index 0–15 aus den vier Eckwerten (TL, TR, BR, BL); „innen" heißt Wert ≥ iso. */
  function caseIndex(a, b, c, d, iso) {
    return (a >= iso ? 1 : 0) | (b >= iso ? 2 : 0) | (c >= iso ? 4 : 0) | (d >= iso ? 8 : 0);
  }

  /** Lineare Interpolation des Schnittpunkts auf der Kante p1→p2 mit den Werten v1, v2. */
  function interpolate(p1, p2, v1, v2, iso) {
    if (v1 === v2) return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    let t = (iso - v1) / (v2 - v1);
    if (t < 0) t = 0; else if (t > 1) t = 1;
    return { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
  }

  /** Fall-Index je Zelle als Uint8Array(cols * rows). */
  function cellCases(field, cols, rows, iso) {
    const w = cols + 1;
    const out = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * w + i;
        out[j * cols + i] = caseIndex(field[k], field[k + 1], field[k + w + 1], field[k + w], iso);
      }
    }
    return out;
  }

  /**
   * Marching Squares.
   * @param {Float32Array|number[]} field  Werte an den Zellecken
   * @param {object} [opts]
   * @param {boolean} [opts.interpolate=true]  Schnittpunkt linear interpolieren, sonst Kantenmitte
   * @param {'center'|'connect'|'separate'} [opts.saddleRule='center']  Auflösung der Fälle 5 / 10
   * @param {number} [opts.ox=0] [opts.oy=0]  Ursprung der Zelle (0,0) in Ausgabekoordinaten
   * @returns {{x1:number,y1:number,x2:number,y2:number}[]}
   */
  function marchingSquares(field, cols, rows, cellSize, iso, opts = {}) {
    const lerp = opts.interpolate !== false;
    const rule = opts.saddleRule || 'center';
    const ox = opts.ox || 0, oy = opts.oy || 0;
    const w = cols + 1;
    const segments = [];
    // Kantenpunkte werden immer in kanonischer Richtung berechnet (links→rechts, oben→unten),
    // damit benachbarte Zellen bitgenau denselben Punkt liefern und joinSegments sauber greift.
    const pt = { x: 0, y: 0 };
    function edgePoint(e, x0, y0, x1, y1, a, b, c, d) {
      let px, py, qx, qy, va, vb;
      switch (e) {
        case 0: px = x0; py = y0; qx = x1; qy = y0; va = a; vb = b; break; // oben: TL→TR
        case 1: px = x1; py = y0; qx = x1; qy = y1; va = b; vb = c; break; // rechts: TR→BR
        case 2: px = x0; py = y1; qx = x1; qy = y1; va = d; vb = c; break; // unten: BL→BR
        default: px = x0; py = y0; qx = x0; qy = y1; va = a; vb = d; break; // links: TL→BL
      }
      if (!lerp || va === vb) { pt.x = (px + qx) / 2; pt.y = (py + qy) / 2; return pt; }
      let t = (iso - va) / (vb - va);
      if (t < 0) t = 0; else if (t > 1) t = 1;
      pt.x = px + (qx - px) * t; pt.y = py + (qy - py) * t;
      return pt;
    }

    for (let j = 0; j < rows; j++) {
      const y0 = oy + j * cellSize, y1 = y0 + cellSize;
      for (let i = 0; i < cols; i++) {
        const k = j * w + i;
        const a = field[k], b = field[k + 1], c = field[k + w + 1], d = field[k + w];
        const idx = caseIndex(a, b, c, d, iso);
        if (idx === 0 || idx === 15) continue;
        let pairs = LOOKUP[idx];
        if (idx === 5 || idx === 10) {
          if (rule === 'connect') pairs = SADDLE_CONNECTED[idx];
          else if (rule === 'separate') pairs = SADDLE_SEPARATED[idx];
          else {
            const centre = (a + b + c + d) / 4;
            pairs = centre >= iso ? SADDLE_CONNECTED[idx] : SADDLE_SEPARATED[idx];
          }
        }
        const x0 = ox + i * cellSize, x1 = x0 + cellSize;
        for (let p = 0; p < pairs.length; p++) {
          const e1 = edgePoint(pairs[p][0], x0, y0, x1, y1, a, b, c, d);
          const sx = e1.x, sy = e1.y;
          const e2 = edgePoint(pairs[p][1], x0, y0, x1, y1, a, b, c, d);
          // Läuft die Isolinie exakt durch eine Ecke, entstehen Segmente der Länge 0 – weglassen.
          if (sx === e2.x && sy === e2.y) continue;
          segments.push({ x1: sx, y1: sy, x2: e2.x, y2: e2.y });
        }
      }
    }
    return segments;
  }

  /* -------------------------------------------------------------- Polylinien */

  /**
   * Verbindet Segmente über gemeinsame Endpunkte zu Polylinien.
   * @returns {{points:{x:number,y:number}[], closed:boolean}[]}
   */
  function joinSegments(segments, eps = 1e-4) {
    const q = 1 / eps;
    const key = (x, y) => Math.round(x * q) + ',' + Math.round(y * q);
    const n = segments.length;
    const ends = new Map(); // key → Liste von [segmentIndex, endIndex]
    const add = (k, s, e) => { const l = ends.get(k); if (l) l.push([s, e]); else ends.set(k, [[s, e]]); };
    const used = new Uint8Array(n);
    for (let s = 0; s < n; s++) {
      const k1 = key(segments[s].x1, segments[s].y1), k2 = key(segments[s].x2, segments[s].y2);
      if (k1 === k2) { used[s] = 1; continue; } // entartetes Segment (Länge 0) ignorieren
      add(k1, s, 0);
      add(k2, s, 1);
    }
    const endPoint = (s, e) => (e === 0 ? { x: segments[s].x1, y: segments[s].y1 } : { x: segments[s].x2, y: segments[s].y2 });

    // Sucht am Punkt p ein noch ungenutztes Segment und liefert dessen anderes Ende.
    function next(p) {
      const list = ends.get(key(p.x, p.y));
      if (!list) return null;
      for (let m = 0; m < list.length; m++) {
        const [s, e] = list[m];
        if (used[s]) continue;
        used[s] = 1;
        return endPoint(s, 1 - e);
      }
      return null;
    }

    const polylines = [];
    for (let s = 0; s < n; s++) {
      if (used[s]) continue;
      used[s] = 1;
      const points = [endPoint(s, 0), endPoint(s, 1)];
      const startKey = key(points[0].x, points[0].y);
      let closed = false;
      // vorwärts verlängern
      for (;;) {
        const tail = points[points.length - 1];
        if (points.length > 2 && key(tail.x, tail.y) === startKey) { points.pop(); closed = true; break; }
        const p = next(tail);
        if (!p) break;
        points.push(p);
      }
      // rückwärts verlängern (nur bei offenen Zügen nötig)
      if (!closed) {
        for (;;) {
          const head = points[0];
          const p = next(head);
          if (!p) break;
          points.unshift(p);
          const tail = points[points.length - 1];
          if (key(p.x, p.y) === key(tail.x, tail.y)) { points.shift(); closed = true; break; }
        }
      }
      polylines.push({ points, closed });
    }
    return polylines;
  }

  /** SVG-Pfaddaten für eine Liste von Polylinien ("M … L … Z" je geschlossenem Zug). */
  function polylinesToSvgPath(polylines, precision = 2) {
    const f = (v) => {
      const s = v.toFixed(precision);
      return s.indexOf('.') >= 0 ? s.replace(/\.?0+$/, '') : s;
    };
    const parts = [];
    for (const pl of polylines) {
      const pts = pl.points;
      if (pts.length < 2) continue;
      let d = 'M' + f(pts[0].x) + ' ' + f(pts[0].y);
      for (let i = 1; i < pts.length; i++) d += 'L' + f(pts[i].x) + ' ' + f(pts[i].y);
      if (pl.closed) d += 'Z';
      parts.push(d);
    }
    return parts.join('');
  }

  /* ------------------------------------------------------------------ Bälle */

  class Ball {
    constructor(x, y, vx, vy, r) {
      this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.r = r;
    }
  }

  /** Bewegt alle Bälle um dt Sekunden und lässt sie an den Wänden (0..w, 0..h) abprallen. */
  function stepBalls(balls, w, h, dt) {
    for (const b of balls) {
      const m = Math.min(b.r, w / 2, h / 2);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx); }
      else if (b.x > w - m) { b.x = w - m; b.vx = -Math.abs(b.vx); }
      if (b.y < m) { b.y = m; b.vy = Math.abs(b.vy); }
      else if (b.y > h - m) { b.y = h - m; b.vy = -Math.abs(b.vy); }
    }
    return balls;
  }

  /* ---------------------------------------------------- sicherer Ausdrucks-Compiler */

  const MATH_NAMES = ['sin', 'cos', 'tan', 'exp', 'sqrt', 'abs', 'pow', 'min', 'max', 'hypot', 'atan2',
    'atan', 'asin', 'acos', 'floor', 'ceil', 'round', 'sign', 'log', 'PI', 'E'];
  const VAR_NAMES = ['x', 'y', 't', 'w', 'h'];
  const ALLOWED = new Set(MATH_NAMES.concat(VAR_NAMES));
  const TOKEN = /\s+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|\*\*|[+\-*\/%(),]/y;

  /** Stabile Fehlerschlüssel von compileExpression. Die Oberfläche übersetzt sie (js/lang.js);
   *  dieses Modul selbst enthält keine Meldungstexte. */
  const EXPR_ERRORS = Object.freeze({
    EMPTY: 'expr.empty',     // Ausdruck ist leer
    CHAR: 'expr.char',       // unerlaubtes Zeichen       – params: { char, pos } (pos zählt ab 1)
    NAME: 'expr.name',       // Name nicht in der Whitelist – params: { name }
    SYNTAX: 'expr.syntax',   // Ausdruck lässt sich nicht übersetzen
    EVAL: 'expr.eval',       // Probeauswertung wirft
    TYPE: 'expr.type'        // Ergebnis ist keine Zahl
  });

  /** Error mit stabilem Schlüssel in `code` (zugleich `message`) und Einzelheiten in `params`. */
  function exprError(code, params) {
    const e = new Error(code);
    e.name = 'ExpressionError';
    e.code = code;
    e.params = params || {};
    return e;
  }

  /**
   * Kompiliert einen mathematischen Ausdruck in x, y, t (optional w, h) zu einer Funktion.
   * Erlaubt sind Zahlen, + - * / % **, Klammern, Kommas und die Namen aus der Whitelist.
   * Wirft bei unerlaubten Namen oder Syntaxfehlern einen Error mit stabilem Schlüssel `code`
   * (siehe EXPR_ERRORS) und `params`; den Wortlaut liefert die Oberfläche in der gewählten Sprache.
   * @returns {(x:number, y:number, t:number, w?:number, h?:number) => number}
   */
  function compileExpression(text) {
    const src = String(text || '').trim();
    if (!src) throw exprError(EXPR_ERRORS.EMPTY);
    TOKEN.lastIndex = 0;
    let pos = 0;
    while (pos < src.length) {
      TOKEN.lastIndex = pos;
      const m = TOKEN.exec(src);
      if (!m) throw exprError(EXPR_ERRORS.CHAR, { char: src[pos], pos: pos + 1 });
      const tok = m[0];
      if (/^[A-Za-z_]/.test(tok) && !ALLOWED.has(tok)) throw exprError(EXPR_ERRORS.NAME, { name: tok });
      pos += tok.length;
    }
    let fn;
    try {
      // eslint-disable-next-line no-new-func
      fn = new Function(...VAR_NAMES,
        'const {' + MATH_NAMES.join(',') + '} = Math; return (' + src + ');');
    } catch (e) {
      throw exprError(EXPR_ERRORS.SYNTAX);
    }
    let probe;
    try { probe = fn(1, 2, 0.5, 100, 100); } catch (e) { throw exprError(EXPR_ERRORS.EVAL); }
    if (typeof probe !== 'number') throw exprError(EXPR_ERRORS.TYPE);
    return fn;
  }

  return {
    LOOKUP, SADDLE_CONNECTED, SADDLE_SEPARATED,
    sampleField, metaballField,
    caseIndex, interpolate, cellCases, marchingSquares,
    joinSegments, polylinesToSvgPath,
    Ball, stepBalls,
    compileExpression, EXPR_ERRORS, MATH_NAMES, VAR_NAMES
  };
});
