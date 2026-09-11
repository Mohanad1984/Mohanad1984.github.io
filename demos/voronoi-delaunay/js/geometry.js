/*!
 * geometry.js – Delaunay-Triangulierung (Bowyer-Watson), Voronoi-Dual,
 * Polygon-Clipping (Sutherland–Hodgman), Lloyd-Relaxation und Punktverteilungen.
 * Reine Logik ohne DOM. Läuft im Browser (window.Geometry) und in Node (require).
 *
 * Konventionen: Punkte sind Arrays [x, y]; Dreiecke sind Index-Tripel [i, j, k]
 * (mathematisch gegen den Uhrzeigersinn, d. h. Kreuzprodukt > 0);
 * eine Box ist { x, y, w, h }.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Geometry = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-12;          // relative Toleranz für Orientierungs-/Umkreistests
  const JITTER = 1e-6;        // relative Größe des deterministischen Jitters

  /* ------------------------------------------------------------------ RNG */

  /** mulberry32 – kleiner, schneller, seedbarer 32-Bit-Zufallsgenerator. Liefert Zahlen in [0, 1). */
  function mulberry32(seed) {
    let a = (Number(seed) || 0) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------ Grundlagen */

  /** Doppelte vorzeichenbehaftete Dreiecksfläche; > 0 bei Orientierung gegen den Uhrzeigersinn. */
  function orient(a, b, c) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  }

  /** Umkreis von drei Punkten: { x, y, r, r2 } oder null bei (fast) kollinearen Punkten. */
  function circumcircle(a, b, c) {
    const ax = a[0], ay = a[1], bx = b[0], by = b[1], cx = c[0], cy = c[1];
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const scale = Math.abs(bx - ax) + Math.abs(by - ay) + Math.abs(cx - ax) + Math.abs(cy - ay);
    if (Math.abs(d) <= EPS * scale * scale) return null;
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const dx = ax - x, dy = ay - y;
    const r2 = dx * dx + dy * dy;
    return { x, y, r: Math.sqrt(r2), r2 };
  }

  /**
   * Liegt p strikt innerhalb des Umkreises von a, b, c? Determinantentest mit
   * relativer Toleranz – Punkte auf dem Kreis (kozirkular) gelten als „nicht innen".
   */
  function inCircumcircle(p, a, b, c) {
    const adx = a[0] - p[0], ady = a[1] - p[1];
    const bdx = b[0] - p[0], bdy = b[1] - p[1];
    const cdx = c[0] - p[0], cdy = c[1] - p[1];
    const ad = adx * adx + ady * ady, bd = bdx * bdx + bdy * bdy, cd = cdx * cdx + cdy * cdy;
    let det = adx * (bdy * cd - bd * cdy) - ady * (bdx * cd - bd * cdx) + ad * (bdx * cdy - bdy * cdx);
    if (orient(a, b, c) < 0) det = -det;
    const scale = ad + bd + cd;
    return det > EPS * scale * scale;
  }

  /** Achsenparallele Hüllbox einer Punktmenge (null bei leerer Menge). */
  function boundingBox(points) {
    if (!points.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  /** Deterministischer Hash eines Index → Zahl in [0, 1). */
  function hash01(i, salt) {
    let h = (i * 0x9E3779B1 + salt * 0x85EBCA77) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7FEB352D);
    h = Math.imul(h ^ (h >>> 15), 0x846CA68B);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }

  /**
   * Winziger deterministischer Jitter (relativ zur Ausdehnung der Punktmenge),
   * damit exakt kozirkulare oder kollineare Eingaben (z. B. reine Gitter) die
   * inkrementelle Triangulierung nicht aus dem Tritt bringen. Wird identisch in
   * delaunay() und voronoi() angewendet, das Ergebnis bleibt konsistent.
   */
  function jitterPoints(points) {
    const bb = boundingBox(points);
    const scale = bb ? Math.max(bb.w, bb.h, 1) : 1;
    const amp = JITTER * scale;
    const out = new Array(points.length);
    for (let i = 0; i < points.length; i++) {
      out[i] = [points[i][0] + (hash01(i, 1) - 0.5) * amp, points[i][1] + (hash01(i, 2) - 0.5) * amp];
    }
    return out;
  }

  /* -------------------------------------------------------------- Delaunay */

  /**
   * Delaunay-Triangulierung nach Bowyer-Watson (inkrementelles Einfügen in ein
   * Super-Dreieck). Liefert Index-Tripel [i, j, k] gegen den Uhrzeigersinn.
   * Kollineare Eingaben oder weniger als 3 Punkte ergeben ein leeres Array.
   */
  function delaunay(points) {
    const n = points.length;
    if (n < 3) return [];
    const pts = jitterPoints(points);

    // Super-Dreieck weit außerhalb der Punktmenge
    const bb = boundingBox(pts);
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
    const M = Math.max(bb.w, bb.h, 1) * 1e3;
    pts.push([cx - 2 * M, cy - M], [cx + 2 * M, cy - M], [cx, cy + 2 * M]);

    const tris = []; // { a, b, c, x, y, r2 }
    function makeTri(a, b, c) {
      if (orient(pts[a], pts[b], pts[c]) < 0) { const t = b; b = c; c = t; }
      const cc = circumcircle(pts[a], pts[b], pts[c]);
      if (!cc) return null;
      return { a, b, c, x: cc.x, y: cc.y, r2: cc.r2 };
    }
    tris.push(makeTri(n, n + 1, n + 2));

    const bad = [];
    const edges = []; // flach: u0, v0, u1, v1, …
    for (let i = 0; i < n; i++) {
      const px = pts[i][0], py = pts[i][1];
      bad.length = 0;
      for (let t = 0; t < tris.length; t++) {
        const tr = tris[t];
        const dx = px - tr.x, dy = py - tr.y;
        // relative Toleranz: Punkte auf dem Kreis zählen nicht als innen
        if (dx * dx + dy * dy < tr.r2 * (1 - 1e-12)) bad.push(t);
      }
      // Randkanten der Höhle: Kanten, die nur in einem schlechten Dreieck vorkommen
      edges.length = 0;
      for (const t of bad) {
        const tr = tris[t];
        edges.push(tr.a, tr.b, tr.b, tr.c, tr.c, tr.a);
      }
      const m = edges.length / 2;
      const keep = new Array(m).fill(true);
      for (let e = 0; e < m; e++) {
        if (!keep[e]) continue;
        const u = edges[2 * e], v = edges[2 * e + 1];
        for (let f = e + 1; f < m; f++) {
          if (keep[f] && edges[2 * f] === v && edges[2 * f + 1] === u) { keep[e] = keep[f] = false; break; }
        }
      }
      // schlechte Dreiecke entfernen (von hinten, swap-pop)
      for (let k = bad.length - 1; k >= 0; k--) {
        const t = bad[k];
        const last = tris.pop();
        if (t < tris.length) tris[t] = last;
      }
      // Höhle neu triangulieren
      for (let e = 0; e < m; e++) {
        if (!keep[e]) continue;
        const tr = makeTri(edges[2 * e], edges[2 * e + 1], i);
        if (tr) tris.push(tr);
      }
    }

    const out = [];
    for (const tr of tris) {
      if (tr.a >= n || tr.b >= n || tr.c >= n) continue;
      out.push([tr.a, tr.b, tr.c]);
    }
    return out;
  }

  /* --------------------------------------------------------------- Polygone */

  /** Vorzeichenlose Fläche eines einfachen Polygons (Schnürsenkelformel). */
  function polygonArea(poly) {
    let s = 0;
    for (let i = 0, n = poly.length; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(s) / 2;
  }

  /** Flächenschwerpunkt eines Polygons; bei entarteten Polygonen der Punktmittelwert. */
  function polygonCentroid(poly) {
    const n = poly.length;
    if (n === 0) return null;
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n];
      const cross = p[0] * q[1] - q[0] * p[1];
      a += cross;
      cx += (p[0] + q[0]) * cross;
      cy += (p[1] + q[1]) * cross;
    }
    if (Math.abs(a) < 1e-12) {
      let sx = 0, sy = 0;
      for (const p of poly) { sx += p[0]; sy += p[1]; }
      return [sx / n, sy / n];
    }
    return [cx / (3 * a), cy / (3 * a)];
  }

  /** Punkt-in-Polygon (Strahltest, Rand zählt als innen bis auf Toleranz). */
  function pointInPolygon(p, poly) {
    let inside = false;
    for (let i = 0, n = poly.length, j = n - 1; i < n; j = i++) {
      const a = poly[i], b = poly[j];
      if (((a[1] > p[1]) !== (b[1] > p[1])) &&
          (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) inside = !inside;
    }
    return inside;
  }

  /** Clippt ein Polygon an einer Halbebene inside(p) mit Schnittpunkt-Interpolation. */
  function clipHalfPlane(poly, inside, intersect) {
    const out = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const cur = poly[i], prev = poly[(i + n - 1) % n];
      const cIn = inside(cur), pIn = inside(prev);
      if (cIn) {
        if (!pIn) out.push(intersect(prev, cur));
        out.push(cur);
      } else if (pIn) {
        out.push(intersect(prev, cur));
      }
    }
    return out;
  }

  function dedupe(poly) {
    const out = [];
    for (const p of poly) {
      const last = out[out.length - 1];
      if (last && Math.abs(last[0] - p[0]) < 1e-9 && Math.abs(last[1] - p[1]) < 1e-9) continue;
      out.push(p);
    }
    if (out.length > 1) {
      const a = out[0], b = out[out.length - 1];
      if (Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) out.pop();
    }
    return out;
  }

  /** Sutherland–Hodgman: Polygon an achsenparalleler Box { x, y, w, h } clippen. */
  function clipPolygon(poly, box) {
    if (!poly || poly.length === 0) return [];
    const x0 = box.x, y0 = box.y, x1 = box.x + box.w, y1 = box.y + box.h;
    const lerpX = (xc) => (p, q) => [xc, p[1] + (q[1] - p[1]) * (xc - p[0]) / (q[0] - p[0])];
    const lerpY = (yc) => (p, q) => [p[0] + (q[0] - p[0]) * (yc - p[1]) / (q[1] - p[1]), yc];
    let out = poly;
    out = clipHalfPlane(out, (p) => p[0] >= x0, lerpX(x0));
    if (!out.length) return [];
    out = clipHalfPlane(out, (p) => p[0] <= x1, lerpX(x1));
    if (!out.length) return [];
    out = clipHalfPlane(out, (p) => p[1] >= y0, lerpY(y0));
    if (!out.length) return [];
    out = clipHalfPlane(out, (p) => p[1] <= y1, lerpY(y1));
    return dedupe(out);
  }

  /** Clippt ein Polygon an der Halbebene der Punkte, die näher an s als an q liegen. */
  function clipBisector(poly, s, q) {
    const mx = (s[0] + q[0]) / 2, my = (s[1] + q[1]) / 2;
    const nx = q[0] - s[0], ny = q[1] - s[1];
    const f = (p) => (p[0] - mx) * nx + (p[1] - my) * ny; // < 0: näher an s
    return clipHalfPlane(poly, (p) => f(p) <= 0, (p, r) => {
      const fp = f(p), fr = f(r);
      const t = fp / (fp - fr);
      return [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
    });
  }

  function boxPolygon(box) {
    return [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]];
  }

  /* ---------------------------------------------------------------- Voronoi */

  /**
   * Voronoi-Zellen als Dual der Delaunay-Triangulierung. Für jeden Punkt werden
   * die Umkreismittelpunkte seiner Dreiecke nach Winkel sortiert; Hüllpunkte
   * erhalten zusätzlich weit entfernte Punkte entlang ihrer unendlichen
   * Voronoi-Kanten. Jede Zelle wird an der Box geclippt, die Zellen überdecken
   * die Box lückenlos. Rückgabe: Array von Polygonen (Index = Punktindex).
   */
  function voronoi(points, triangles, box) {
    const n = points.length;
    const cells = new Array(n);
    if (n === 0) return cells;
    if (n === 1) { cells[0] = clipPolygon(boxPolygon(box), box); return cells; }

    const pts = jitterPoints(points);
    const bp = boxPolygon(box);

    // Rückfall für entartete Fälle (kollinear / keine Dreiecke): Halbebenen-Schnitt
    // mit den Originalkoordinaten – dieser Weg braucht keinen Jitter.
    const bruteForce = (i) => {
      let poly = bp;
      for (let j = 0; j < n && poly.length; j++) if (j !== i) poly = clipBisector(poly, points[i], points[j]);
      return dedupe(poly);
    };
    if (!triangles || triangles.length === 0) {
      for (let i = 0; i < n; i++) cells[i] = bruteForce(i);
      return cells;
    }

    // Umkreismittelpunkte, Inzidenzen und Kantenzähler
    const centers = new Array(triangles.length);
    const incident = new Array(n);
    for (let i = 0; i < n; i++) incident[i] = [];
    const edgeCount = new Map();
    const key = (u, v) => (u < v ? u * n + v : v * n + u);
    for (let t = 0; t < triangles.length; t++) {
      const [a, b, c] = triangles[t];
      const cc = circumcircle(pts[a], pts[b], pts[c]);
      centers[t] = cc ? [cc.x, cc.y] : null;
      incident[a].push(t); incident[b].push(t); incident[c].push(t);
      edgeCount.set(key(a, b), (edgeCount.get(key(a, b)) || 0) + 1);
      edgeCount.set(key(b, c), (edgeCount.get(key(b, c)) || 0) + 1);
      edgeCount.set(key(c, a), (edgeCount.get(key(c, a)) || 0) + 1);
    }

    const diag = Math.hypot(box.w, box.h) + Math.hypot(box.x, box.y) + 1;

    for (let i = 0; i < n; i++) {
      const s = pts[i];
      const inc = incident[i];
      if (inc.length === 0) { cells[i] = bruteForce(i); continue; }

      const verts = [];
      const normals = [];
      let far = 1e3 * diag;
      let degenerate = false;
      for (const t of inc) {
        const c = centers[t];
        if (!c) { degenerate = true; break; }
        verts.push(c);
        const d = Math.hypot(c[0] - s[0], c[1] - s[1]);
        if (d * 4 > far) far = d * 4;
      }
      if (degenerate) { cells[i] = bruteForce(i); continue; }

      // Hüllkanten des Punktes → unendliche Voronoi-Kanten
      for (const t of inc) {
        const tri = triangles[t];
        for (let e = 0; e < 3; e++) {
          const u = tri[e], v = tri[(e + 1) % 3], w = tri[(e + 2) % 3];
          if ((u !== i && v !== i) || edgeCount.get(key(u, v)) !== 1) continue;
          const q = u === i ? v : u;
          // Normale zur Kante s–q, weg vom dritten Eckpunkt w
          let nx = -(pts[q][1] - s[1]), ny = pts[q][0] - s[0];
          const len = Math.hypot(nx, ny) || 1;
          nx /= len; ny /= len;
          const mx = (s[0] + pts[q][0]) / 2, my = (s[1] + pts[q][1]) / 2;
          if ((pts[w][0] - mx) * nx + (pts[w][1] - my) * ny > 0) { nx = -nx; ny = -ny; }
          const c = centers[t];
          verts.push([c[0] + nx * far, c[1] + ny * far]);
          normals.push([nx, ny]);
        }
      }
      if (normals.length === 2) {
        // Zusätzlicher Fernpunkt in der Winkelhalbierenden des Rezessionskegels
        const bx = normals[0][0] + normals[1][0], by = normals[0][1] + normals[1][1];
        const bl = Math.hypot(bx, by);
        if (bl > 1e-9) verts.push([s[0] + bx / bl * far, s[1] + by / bl * far]);
      }

      verts.sort((p, q) => Math.atan2(p[1] - s[1], p[0] - s[0]) - Math.atan2(q[1] - s[1], q[0] - s[0]));
      cells[i] = clipPolygon(verts, box);
    }
    return cells;
  }

  /** Nachbarn je Punkt aus der Triangulierung (Menge der Delaunay-Nachbarn). */
  function neighbourCounts(n, triangles) {
    const sets = new Array(n);
    for (let i = 0; i < n; i++) sets[i] = new Set();
    for (const [a, b, c] of triangles) {
      sets[a].add(b); sets[a].add(c);
      sets[b].add(a); sets[b].add(c);
      sets[c].add(a); sets[c].add(b);
    }
    return sets.map((s) => s.size);
  }

  /* ------------------------------------------------------------------ Lloyd */

  /**
   * Ein Schritt der Lloyd-Relaxation: jeder Punkt wandert zum Schwerpunkt
   * seiner (geclippten) Voronoi-Zelle. Liefert { points, movement, maxMovement,
   * triangles, cells } – Dreiecke/Zellen gehören zu den *alten* Punkten.
   * Optional können vorberechnete Zellen übergeben werden.
   */
  function lloydStep(points, box, cells) {
    let triangles = null;
    if (!cells) {
      triangles = delaunay(points);
      cells = voronoi(points, triangles, box);
    }
    const out = new Array(points.length);
    let movement = 0, maxMovement = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const cell = cells[i];
      let q = p;
      if (cell && cell.length >= 3) {
        const c = polygonCentroid(cell);
        if (c && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
          q = [Math.min(box.x + box.w, Math.max(box.x, c[0])), Math.min(box.y + box.h, Math.max(box.y, c[1]))];
        }
      }
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      movement += d;
      if (d > maxMovement) maxMovement = d;
      out[i] = [q[0], q[1]];
    }
    return { points: out, movement, maxMovement, triangles, cells };
  }

  /* ------------------------------------------------------------ Verteilungen */

  /** n gleichverteilte Zufallspunkte in der Box. */
  function randomPoints(n, box, rng) {
    rng = rng || Math.random;
    const out = [];
    for (let i = 0; i < n; i++) out.push([box.x + rng() * box.w, box.y + rng() * box.h]);
    return out;
  }

  /** Etwa n Punkte auf einem Gitter, jeder um `jitter` (Anteil des Zellabstands) verschoben. */
  function jitteredGridPoints(n, box, rng, jitter) {
    rng = rng || Math.random;
    if (jitter === undefined) jitter = 0.35;
    if (n <= 0) return [];
    const aspect = box.w / Math.max(box.h, 1e-9);
    let cols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
    let rows = Math.max(1, Math.round(n / cols));
    while (cols * rows < n) { if (cols / rows < aspect) cols++; else rows++; }
    const dx = box.w / cols, dy = box.h / rows;
    const out = [];
    for (let r = 0; r < rows && out.length < n; r++) {
      for (let c = 0; c < cols && out.length < n; c++) {
        const jx = (rng() - 0.5) * 2 * jitter * dx, jy = (rng() - 0.5) * 2 * jitter * dy;
        out.push([
          Math.min(box.x + box.w, Math.max(box.x, box.x + (c + 0.5) * dx + jx)),
          Math.min(box.y + box.h, Math.max(box.y, box.y + (r + 0.5) * dy + jy))
        ]);
      }
    }
    return out;
  }

  /** Standardnormalverteilte Zahl (Box-Muller). */
  function gaussian(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** n Punkte in `clusters` gaußförmigen Häufungen (in die Box geklemmt). */
  function gaussianPoints(n, box, rng, clusters) {
    rng = rng || Math.random;
    clusters = Math.max(1, clusters || 3);
    const centers = [];
    for (let k = 0; k < clusters; k++) {
      centers.push([box.x + box.w * (0.2 + 0.6 * rng()), box.y + box.h * (0.2 + 0.6 * rng())]);
    }
    const sigma = Math.min(box.w, box.h) / (2.5 * Math.sqrt(clusters));
    const out = [];
    for (let i = 0; i < n; i++) {
      const c = centers[i % clusters];
      const x = c[0] + gaussian(rng) * sigma, y = c[1] + gaussian(rng) * sigma;
      out.push([Math.min(box.x + box.w, Math.max(box.x, x)), Math.min(box.y + box.h, Math.max(box.y, y))]);
    }
    return out;
  }

  /**
   * Poisson-Disk-artige Verteilung durch Dart-Throwing mit Gitterbeschleunigung:
   * Kandidaten werden verworfen, wenn ein Punkt näher als r liegt. Kommt die
   * Zielanzahl nicht zustande, wird r schrittweise verkleinert.
   */
  function poissonDiskPoints(n, box, rng) {
    rng = rng || Math.random;
    if (n <= 0) return [];
    let r = Math.sqrt((box.w * box.h) / n) * 0.8;
    const out = [];
    for (let round = 0; round < 12 && out.length < n; round++) {
      const cell = r / Math.SQRT2;
      const gw = Math.max(1, Math.ceil(box.w / cell)), gh = Math.max(1, Math.ceil(box.h / cell));
      const grid = new Int32Array(gw * gh).fill(-1);
      const idx = (p) => Math.min(gh - 1, Math.floor((p[1] - box.y) / cell)) * gw + Math.min(gw - 1, Math.floor((p[0] - box.x) / cell));
      for (let i = 0; i < out.length; i++) grid[idx(out[i])] = i;
      const r2 = r * r;
      let tries = 0;
      const maxTries = Math.max(200, n * 30);
      while (out.length < n && tries < maxTries) {
        tries++;
        const p = [box.x + rng() * box.w, box.y + rng() * box.h];
        const gx = Math.min(gw - 1, Math.floor((p[0] - box.x) / cell)), gy = Math.min(gh - 1, Math.floor((p[1] - box.y) / cell));
        let ok = true;
        for (let yy = Math.max(0, gy - 2); yy <= Math.min(gh - 1, gy + 2) && ok; yy++) {
          for (let xx = Math.max(0, gx - 2); xx <= Math.min(gw - 1, gx + 2); xx++) {
            const j = grid[yy * gw + xx];
            if (j < 0) continue;
            const dx = out[j][0] - p[0], dy = out[j][1] - p[1];
            if (dx * dx + dy * dy < r2) { ok = false; break; }
          }
        }
        if (ok) { grid[gy * gw + gx] = out.length; out.push(p); }
      }
      r *= 0.85;
    }
    while (out.length < n) out.push([box.x + rng() * box.w, box.y + rng() * box.h]);
    return out;
  }

  const distributions = {
    uniform: randomPoints,
    grid: jitteredGridPoints,
    gaussian: gaussianPoints,
    poisson: poissonDiskPoints
  };

  /** Kleinster Punktabstand-Index: nächster Punkt zu p (oder -1). */
  function nearestPoint(points, p, maxDist) {
    let best = -1, bd = maxDist === undefined ? Infinity : maxDist * maxDist;
    for (let i = 0; i < points.length; i++) {
      const dx = points[i][0] - p[0], dy = points[i][1] - p[1];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  return {
    mulberry32,
    orient,
    circumcircle,
    inCircumcircle,
    boundingBox,
    jitterPoints,
    delaunay,
    voronoi,
    neighbourCounts,
    clipPolygon,
    clipBisector,
    boxPolygon,
    polygonArea,
    polygonCentroid,
    pointInPolygon,
    lloydStep,
    randomPoints,
    jitteredGridPoints,
    gaussianPoints,
    poissonDiskPoints,
    distributions,
    nearestPoint
  };
}));
