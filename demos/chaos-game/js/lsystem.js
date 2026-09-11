/* lsystem.js – Lindenmayer-Systeme: Regeln parsen, Zeichenkette entwickeln, Turtle-Interpretation.
 * Reine Logik ohne DOM; läuft im Browser (globales Objekt `LSystem`) und in Node (`module.exports`). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.LSystem = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ----------------------------------------------------------------- Regeln */

  /** Liest Regeln aus Text, eine je Zeile: `F=F+F-F-F+F` oder `F->F+F`. Leerzeichen und Leerzeilen werden ignoriert,
   *  Zeilen ab `#` gelten als Kommentar. Mehrere Regeln für dasselbe Symbol ergeben ein stochastisches System.
   *  Ergebnis: { Symbol: [Nachfolger, …] }. Ein leerer Nachfolger (`F=`) löscht das Symbol. */
  function parseRules(text) {
    const rules = {};
    if (!text) return rules;
    const lines = String(text).split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line) continue;
      const m = /^(\S)\s*(?:->|=|→|:)\s*(.*)$/.exec(line);
      if (!m) throw new Error('Ungültige Regel: „' + raw.trim() + '“ (erwartet: Symbol=Nachfolger)');
      const sym = m[1];
      const succ = m[2].replace(/\s+/g, '');
      if (!rules[sym]) rules[sym] = [];
      rules[sym].push(succ);
    }
    return rules;
  }

  /** Normalisiert ein Regelobjekt: Werte dürfen String oder Array von Strings sein → immer Array. */
  function normalizeRules(rules) {
    const out = {};
    for (const k in rules) {
      const v = rules[k];
      out[k] = Array.isArray(v) ? v.map(String) : [String(v)];
    }
    return out;
  }

  /* ------------------------------------------------------------- Entwicklung */

  /** Wendet die Regeln `iterations`-mal parallel auf das Axiom an.
   *  opts: Funktion rng() → [0,1) für stochastische Regeln, oder { rng, maxLength }.
   *  Überschreitet die Zeichenkette maxLength, wird ein Fehler geworfen. */
  function expand(axiom, rules, iterations, opts) {
    const rng = typeof opts === 'function' ? opts : (opts && opts.rng) || Math.random;
    const maxLength = (opts && typeof opts === 'object' && opts.maxLength) || Infinity;
    const R = normalizeRules(rules || {});
    let s = String(axiom || '');
    for (let i = 0; i < (iterations | 0); i++) {
      const parts = [];
      for (let j = 0; j < s.length; j++) {
        const ch = s[j];
        const alts = R[ch];
        if (!alts) { parts.push(ch); continue; }
        parts.push(alts.length === 1 ? alts[0] : alts[Math.min(alts.length - 1, Math.floor(rng() * alts.length))]);
      }
      s = parts.join('');
      if (s.length > maxLength) {
        throw new Error('Zeichenkette zu lang (' + s.length + ' > ' + maxLength + ') nach ' + (i + 1) + ' Iterationen');
      }
    }
    return s;
  }

  /** Schätzt die Länge der Zeichenkette nach `iterations` Schritten, ohne sie aufzubauen
   *  (Symbolzählung; für deterministische Systeme exakt, für stochastische der Erwartungswert). */
  function estimateLength(axiom, rules, iterations) {
    const R = normalizeRules(rules || {});
    let counts = {};
    for (const ch of String(axiom || '')) counts[ch] = (counts[ch] || 0) + 1;
    for (let i = 0; i < (iterations | 0); i++) {
      const next = {};
      for (const ch in counts) {
        const n = counts[ch];
        const alts = R[ch];
        if (!alts) { next[ch] = (next[ch] || 0) + n; continue; }
        const w = n / alts.length;
        for (const succ of alts) for (const c of succ) next[c] = (next[c] || 0) + w;
      }
      counts = next;
    }
    let total = 0;
    for (const ch in counts) total += counts[ch];
    return Math.round(total);
  }

  /* ----------------------------------------------------------------- Turtle */

  /** Interpretiert eine Zeichenkette als Turtle-Grafik.
   *  Symbole: F/G vorwärts mit Strich, f vorwärts ohne Strich, + links, − rechts, | um 180° drehen, [ ] Zustand sichern / holen.
   *  opts: { angle (Grad, Standard 90), heading (Startrichtung in Grad, 0 = rechts, 90 = oben), step (Standard 1),
   *          x, y (Startpunkt), draw (Zeichensymbole, Standard 'FG') }.
   *  Ergebnis: Array von Segmenten {x1, y1, x2, y2, depth} in mathematischen Koordinaten (y nach oben). */
  function turtle(str, opts) {
    opts = opts || {};
    const angle = (opts.angle == null ? 90 : +opts.angle) * Math.PI / 180;
    const step = opts.step == null ? 1 : +opts.step;
    const draw = opts.draw || 'FG';
    let x = +opts.x || 0, y = +opts.y || 0;
    let h = (opts.heading == null ? 90 : +opts.heading) * Math.PI / 180;
    const stack = [];
    const segments = [];
    let maxDepth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (draw.indexOf(ch) >= 0) {
        const nx = x + Math.cos(h) * step, ny = y + Math.sin(h) * step;
        segments.push({ x1: x, y1: y, x2: nx, y2: ny, depth: stack.length });
        x = nx; y = ny;
      } else if (ch === 'f') {
        x += Math.cos(h) * step; y += Math.sin(h) * step;
      } else if (ch === '+') {
        h += angle;
      } else if (ch === '-' || ch === '−') {
        h -= angle;
      } else if (ch === '|') {
        h += Math.PI;
      } else if (ch === '[') {
        stack.push([x, y, h]);
        if (stack.length > maxDepth) maxDepth = stack.length;
      } else if (ch === ']') {
        const s = stack.pop();
        if (s) { x = s[0]; y = s[1]; h = s[2]; }
      }
      // Alle anderen Symbole (X, Y, A, …) sind reine Platzhalter der Grammatik.
    }
    segments.maxDepth = maxDepth;
    return segments;
  }

  /** Achsenparallele Hülle einer Segmentliste → { minX, minY, maxX, maxY, width, height }. */
  function boundingBox(segments) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of segments) {
      if (s.x1 < minX) minX = s.x1;
      if (s.x1 > maxX) maxX = s.x1;
      if (s.x2 < minX) minX = s.x2;
      if (s.x2 > maxX) maxX = s.x2;
      if (s.y1 < minY) minY = s.y1;
      if (s.y1 > maxY) maxY = s.y1;
      if (s.y2 < minY) minY = s.y2;
      if (s.y2 > maxY) maxY = s.y2;
    }
    if (minX === Infinity) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  /* --------------------------------------------------------------- Vorlagen */

  const PRESETS = [
    { id: 'koch', name: 'Koch-Kurve', axiom: 'F', rules: 'F=F+F-F-F+F', angle: 90, iterations: 4, heading: 0 },
    { id: 'snowflake', name: 'Koch-Schneeflocke', axiom: 'F++F++F', rules: 'F=F-F++F-F', angle: 60, iterations: 4, heading: 0 },
    { id: 'dragon', name: 'Drachenkurve', axiom: 'FX', rules: 'X=X+YF+\nY=-FX-Y', angle: 90, iterations: 12, heading: 0 },
    { id: 'hilbert', name: 'Hilbert-Kurve', axiom: 'A', rules: 'A=-BF+AFA+FB-\nB=+AF-BFB-FA+', angle: 90, iterations: 6, heading: 0 },
    { id: 'arrowhead', name: 'Sierpinski-Pfeilspitze', axiom: 'XF', rules: 'X=YF+XF+Y\nY=XF-YF-X', angle: 60, iterations: 7, heading: 0 },
    { id: 'plant', name: 'Pflanze', axiom: 'X', rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF', angle: 25, iterations: 6, heading: 65, plant: true },
    { id: 'bush', name: 'Busch', axiom: 'F', rules: 'F=FF+[+F-F-F]-[-F+F+F]', angle: 22.5, iterations: 4, heading: 90, plant: true },
    { id: 'bintree', name: 'Binärbaum', axiom: 'F', rules: 'F=G[+F][-F]\nG=GG', angle: 30, iterations: 8, heading: 90, plant: true },
    { id: 'stochastic', name: 'Zufallspflanze (stochastisch)', axiom: 'F', rules: 'F=F[+F]F[-F]F\nF=F[+F]F\nF=F[-F]F', angle: 25, iterations: 5, heading: 90, plant: true },
    { id: 'penrose', name: 'Penrose-Parkett', axiom: '[7]++[7]++[7]++[7]++[7]',
      rules: '6=8F++9F----7F[-8F----6F]++\n7=+8F--9F[---6F--7F]+\n8=-6F++7F[+++8F++9F]-\n9=--8F++++6F[+9F++++7F]--7F\nF=', angle: 36, iterations: 5, heading: 90 },
    { id: 'gosper', name: 'Gosper-Kurve', axiom: 'XF', rules: 'X=X+YF++YF-FX--FXFX-YF+\nY=-FX+YFYF++YF+FX--FX-Y', angle: 60, iterations: 4, heading: 0 }
  ];

  return { parseRules, normalizeRules, expand, estimateLength, turtle, boundingBox, PRESETS };
}));
