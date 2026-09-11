/* ifs.js – Iterierte Funktionensysteme (Chaos-Spiel): reine Logik, ohne DOM.
 * Läuft im Browser (globales Objekt `IFS`) und in Node (`module.exports`). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.IFS = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ RNG */

  /** mulberry32 – kleiner, schneller, seedbarer Zufallsgenerator (32 Bit). Liefert Werte in [0, 1). */
  function mulberry32(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* --------------------------------------------------------- affine Abbildungen */

  /** Eine Abbildung: x' = a·x + b·y + e, y' = c·x + d·y + f, gewählt mit Wahrscheinlichkeit p. */
  function makeMap(a, b, c, d, e, f, p) {
    return { a: +a, b: +b, c: +c, d: +d, e: +e, f: +f, p: +p };
  }

  /** Wendet eine Abbildung auf einen Punkt an und liefert [x', y']. */
  function applyAffine(map, x, y) {
    return [map.a * x + map.b * y + map.e, map.c * x + map.d * y + map.f];
  }

  /** Summe aller (nicht negativen) Wahrscheinlichkeiten. */
  function totalProbability(maps) {
    let s = 0;
    for (let i = 0; i < maps.length; i++) s += Math.max(0, +maps[i].p || 0);
    return s;
  }

  /** Neue Abbildungsliste mit Wahrscheinlichkeiten, die sich zu 1 summieren.
   *  Ohne positive Gewichte werden alle gleich gewichtet. */
  function normalize(maps) {
    const total = totalProbability(maps);
    return maps.map((m) => {
      const p = total > 0 ? Math.max(0, +m.p || 0) / total : 1 / maps.length;
      return Object.assign({}, m, { p });
    });
  }

  /** Wählt anhand der kumulierten Wahrscheinlichkeiten und einer Zufallszahl u ∈ [0,1) den Index einer Abbildung.
   *  Die Wahrscheinlichkeiten müssen nicht normiert sein; u wird auf die Gesamtsumme skaliert. */
  function pickMap(maps, u) {
    const total = totalProbability(maps);
    if (!(total > 0)) return Math.min(maps.length - 1, Math.max(0, Math.floor(u * maps.length)));
    const target = u * total;
    let acc = 0;
    for (let i = 0; i < maps.length; i++) {
      acc += Math.max(0, +maps[i].p || 0);
      if (target < acc) return i;
    }
    return maps.length - 1;
  }

  /** Erzeugt n Punkte des Attraktors als Float32Array [x0,y0,x1,y1,…].
   *  rng: Funktion → [0,1). warmup: Anzahl verworfener Startschritte (Standard 20).
   *  state: optionales Objekt {x, y}; wird fortgeschrieben, damit sich mehrere Aufrufe nahtlos aneinanderreihen. */
  function iterate(maps, n, rng, warmup, state) {
    if (!maps || !maps.length) return new Float32Array(0);
    rng = rng || Math.random;
    warmup = warmup == null ? 20 : warmup;
    n = Math.max(0, Math.floor(n));
    const out = new Float32Array(n * 2);
    const k = maps.length;
    // Kumulierte Wahrscheinlichkeiten einmal vorab berechnen.
    const cum = new Float64Array(k);
    const total = totalProbability(maps);
    let acc = 0;
    for (let i = 0; i < k; i++) { acc += total > 0 ? Math.max(0, +maps[i].p || 0) / total : 1 / k; cum[i] = acc; }
    cum[k - 1] = 1;

    let x = state && Number.isFinite(state.x) ? state.x : 0;
    let y = state && Number.isFinite(state.y) ? state.y : 0;
    const steps = n + warmup;
    for (let s = 0, j = 0; s < steps; s++) {
      const u = rng();
      let i = 0;
      while (i < k - 1 && u >= cum[i]) i++;
      const m = maps[i];
      const nx = m.a * x + m.b * y + m.e;
      const ny = m.c * x + m.d * y + m.f;
      x = nx; y = ny;
      if (!Number.isFinite(x) || !Number.isFinite(y)) { x = 0; y = 0; }
      if (s >= warmup) { out[j++] = x; out[j++] = y; }
    }
    if (state) { state.x = x; state.y = y; }
    return out;
  }

  /** Achsenparallele Hülle einer Punktliste (Float32Array oder Array) → {minX, minY, maxX, maxY, width, height}. */
  function bounds(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i + 1 < points.length; i += 2) {
      const x = points[i], y = points[i + 1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (minX === Infinity) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  /** Vergrößert eine Hülle um einen relativen Rand (z. B. 0.05 = 5 %). Entartete Hüllen bekommen eine Mindestgröße. */
  function padBounds(b, margin) {
    margin = margin == null ? 0.05 : margin;
    let w = b.maxX - b.minX, h = b.maxY - b.minY;
    if (!(w > 0)) w = 1;
    if (!(h > 0)) h = 1;
    const dx = w * margin, dy = h * margin;
    const minX = b.minX - dx, maxX = b.maxX + dx, minY = b.minY - dy, maxY = b.maxY + dy;
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  /* --------------------------------------------------------- Polygon-Chaos-Spiel */

  /** Eckpunkte eines regelmäßigen n-Ecks auf dem Einheitskreis (erste Ecke oben) als Array von [x, y]. */
  function polygonVertices(n) {
    const v = [];
    for (let i = 0; i < n; i++) {
      const t = Math.PI / 2 + (2 * Math.PI * i) / n;
      v.push([Math.cos(t), Math.sin(t)]);
    }
    return v;
  }

  /** Klassisches Chaos-Spiel: Der Punkt springt um den Anteil r zu einer zufälligen Ecke eines n-Ecks.
   *  noRepeat: dieselbe Ecke darf nicht zweimal hintereinander gewählt werden.
   *  state: optional {x, y, last} zum nahtlosen Fortsetzen (dann kein erneutes Warm-up).
   *  Liefert Float32Array mit 2·steps Werten. */
  function polygonChaosGame(n, r, steps, rng, noRepeat, state) {
    rng = rng || Math.random;
    n = Math.max(3, Math.floor(n));
    steps = Math.max(0, Math.floor(steps));
    const verts = polygonVertices(n);
    const out = new Float32Array(steps * 2);
    let x = state && Number.isFinite(state.x) ? state.x : 0;
    let y = state && Number.isFinite(state.y) ? state.y : 0;
    let last = state && Number.isInteger(state.last) ? state.last : -1;
    const warm = state && state.warmed ? 0 : 20;
    for (let s = 0, j = 0; s < steps + warm; s++) {
      let i;
      if (noRepeat && last >= 0) {
        // Aus n−1 erlaubten Ecken wählen und die zuletzt benutzte überspringen.
        i = Math.floor(rng() * (n - 1));
        if (i >= last) i++;
      } else {
        i = Math.floor(rng() * n);
      }
      const v = verts[i];
      x += (v[0] - x) * r;
      y += (v[1] - y) * r;
      last = i;
      if (s >= warm) { out[j++] = x; out[j++] = y; }
    }
    if (state) { state.x = x; state.y = y; state.last = last; state.warmed = true; }
    return out;
  }

  /* --------------------------------------------------------------- Vorlagen */

  function carpetMaps() {
    const maps = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (i === 1 && j === 1) continue;
        maps.push(makeMap(1 / 3, 0, 0, 1 / 3, i / 3, j / 3, 1 / 8));
      }
    }
    return maps;
  }

  const S60 = Math.sin(Math.PI / 3), C60 = 0.5;

  const PRESETS = [
    { id: 'sierpinski', name: 'Sierpinski-Dreieck', maps: [
      makeMap(0.5, 0, 0, 0.5, 0, 0, 1 / 3),
      makeMap(0.5, 0, 0, 0.5, 0.5, 0, 1 / 3),
      makeMap(0.5, 0, 0, 0.5, 0.25, 0.5, 1 / 3)
    ] },
    { id: 'sierpinski-polygon', name: 'Sierpinski (klassisches Chaos-Spiel)', polygon: { n: 3, r: 0.5, noRepeat: false } },
    { id: 'pentagon', name: 'Fünfeck (Chaos-Spiel, r = 0,382)', polygon: { n: 5, r: 0.382, noRepeat: false } },
    { id: 'square-norepeat', name: 'Quadrat ohne Wiederholung (Chaos-Spiel)', polygon: { n: 4, r: 0.5, noRepeat: true } },
    { id: 'fern', name: 'Barnsley-Farn', maps: [
      makeMap(0, 0, 0, 0.16, 0, 0, 0.01),
      makeMap(0.85, 0.04, -0.04, 0.85, 0, 1.6, 0.85),
      makeMap(0.2, -0.26, 0.23, 0.22, 0, 1.6, 0.07),
      makeMap(-0.15, 0.28, 0.26, 0.24, 0, 0.44, 0.07)
    ] },
    { id: 'carpet', name: 'Sierpinski-Teppich', maps: carpetMaps() },
    { id: 'koch', name: 'Koch-ähnliche Kurve', maps: [
      makeMap(1 / 3, 0, 0, 1 / 3, 0, 0, 0.25),
      makeMap(C60 / 3, -S60 / 3, S60 / 3, C60 / 3, 1 / 3, 0, 0.25),
      makeMap(C60 / 3, S60 / 3, -S60 / 3, C60 / 3, 0.5, S60 / 3, 0.25),
      makeMap(1 / 3, 0, 0, 1 / 3, 2 / 3, 0, 0.25)
    ] },
    { id: 'dragon', name: 'Drachenkurve', maps: [
      makeMap(0.5, -0.5, 0.5, 0.5, 0, 0, 0.5),
      makeMap(-0.5, -0.5, 0.5, -0.5, 1, 0, 0.5)
    ] },
    { id: 'levy', name: 'Lévy-C-Kurve', maps: [
      makeMap(0.5, -0.5, 0.5, 0.5, 0, 0, 0.5),
      makeMap(0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5)
    ] },
    { id: 'maple', name: 'Ahornblatt', maps: [
      makeMap(0.14, 0.01, 0, 0.51, -0.08, -1.31, 0.1),
      makeMap(0.43, 0.52, -0.45, 0.5, 1.49, -0.75, 0.35),
      makeMap(0.45, -0.49, 0.47, 0.47, -1.62, -0.74, 0.35),
      makeMap(0.49, 0, 0, 0.51, 0.02, 1.62, 0.2)
    ] },
    { id: 'tree', name: 'Baum', maps: [
      makeMap(0, 0, 0, 0.5, 0, 0, 0.05),
      makeMap(0.42, -0.42, 0.42, 0.42, 0, 0.2, 0.4),
      makeMap(0.42, 0.42, -0.42, 0.42, 0, 0.2, 0.4),
      makeMap(0.1, 0, 0, 0.1, 0, 0.2, 0.15)
    ] }
  ];

  return {
    mulberry32, makeMap, applyAffine, pickMap, normalize, totalProbability,
    iterate, bounds, padBounds, polygonVertices, polygonChaosGame, PRESETS
  };
}));
