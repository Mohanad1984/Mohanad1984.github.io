/*!
 * particles.js – Partikelsystem mit Verbindungslinien, Mauskraft, Reibung und Federkraft zu einer Zielkurve.
 * Reine Logik ohne DOM. Läuft im Browser (window.Particles) und in Node (require).
 *
 * Einheiten: Positionen in px, Geschwindigkeiten in px/s, step(dt) bekommt dt in Sekunden –
 * 60 Hz und 144 Hz liefern dieselben Bahnen. Positionen, Geschwindigkeiten, Schubvektoren und
 * Zielpunkte liegen verschachtelt in Float32Arrays: pos[2i] = x, pos[2i + 1] = y.
 *
 * Bewegung eines Partikels i pro Schritt:
 *   x' = (1 − s)·v + p + u          v: freie Fluggeschwindigkeit (konstant, prallt an Wänden ab)
 *                                    p: Mausschub, zerfällt mit p ← p·f^(60·dt)   (Reibung)
 *                                    u: Federgeschwindigkeit, u' = −s·k(x − x₀) − c·u  (Hooke + Dämpfung)
 *                                    s: Formstärke 0…1, x₀: Zielpunkt auf der Kurve
 */
(function (root, factory) {
  'use strict';
  let Quadtree = root.Quadtree;
  if (!Quadtree && typeof require === 'function') { try { Quadtree = require('./quadtree.js'); } catch (e) { Quadtree = null; } }
  const api = factory(Quadtree || null);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Particles = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Quadtree) {
  'use strict';

  const TWO_PI = Math.PI * 2;
  /** Goldener Winkel – liefert eine deterministische Richtung, wenn Maus und Partikel exakt aufeinander liegen. */
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  /** Umrechnung des Original-Schubs (px/Frame je Frame bei 60 Hz) in px/s²: 60 · 60. */
  const MOUSE_GAIN = 3600;
  /** Bezugsfrequenz der Reibung: f gilt „pro Frame bei 60 Hz“. */
  const FRICTION_HZ = 60;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ---------------------------------------------------------------- RNG */

  /** mulberry32 – kleiner, schneller 32-Bit-Generator; gleicher Seed, gleiche Folge in [0, 1). */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------ Formeln */

  /**
   * Deckkraft einer Verbindungslinie: α = 1 − d/d_max (linear) oder α = (1 − d/d_max)² (quadratisch).
   * Außerhalb von d_max ist α = 0.
   */
  function lineAlpha(d, dmax, mode) {
    if (!(dmax > 0) || !(d >= 0)) return 0;
    const a = 1 - d / dmax;
    if (a <= 0) return 0;
    return mode === 'quadratic' ? a * a : Math.min(1, a);
  }

  /**
   * Mauskraft F = R / max(d, d_min). Die untere Schranke d_min verhindert die Division durch null
   * (im Original wurde F bei d = 0 unendlich und die Position NaN).
   */
  function mouseForce(d, radius, dMin) {
    const lo = dMin > 0 ? dMin : 1;
    return radius / Math.max(Math.abs(d) || 0, lo);
  }

  /** Halbwertszeit der Reibung in Frames: v_{n+1} = f·v_n  ⇒  n½ = ln 0,5 / ln f. */
  function frictionHalfLife(f) {
    if (!(f > 0) || !(f < 1)) return Infinity;
    return Math.log(0.5) / Math.log(f);
  }

  /** Reibungsfaktor für ein Zeitintervall dt: f^(dt · 60), damit die Abnahme bildratenunabhängig ist. */
  function frictionFactor(f, dt, hz) {
    return Math.pow(f, dt * (hz || FRICTION_HZ));
  }

  /** Federkraft nach Hooke mit Dämpfung: F = −k(x − x₀) − c·v. */
  function springForce(x, xTarget, v, k, c) {
    return -k * (x - xTarget) - c * v;
  }

  /** Kritische Dämpfung eines Feder-Masse-Systems (m = 1): c = 2√k. */
  function criticalDamping(k) {
    return 2 * Math.sqrt(Math.max(0, k));
  }

  /** Anzahl ungeordneter Paare: n(n − 1)/2 – so viele Abstände prüft Brute-Force. */
  function pairCount(n) {
    return n * (n - 1) / 2;
  }

  /* --------------------------------------------------------- Parameter */

  const DEFAULT_PARAMS = {
    maxSpeed: 40,          // px/s – Betrag der freien Fluggeschwindigkeit beim Erzeugen
    minRadius: 2,          // px
    maxRadius: 6,          // px
    connectDist: 100,      // d_max in px
    alphaMode: 'linear',   // 'linear' | 'quadratic'
    mouseMode: 'repel',    // 'repel' | 'attract' | 'off'
    mouseRadius: 150,      // R in px
    mouseMinDist: 1,       // d_min in px
    friction: 0.95,        // f pro Frame (60 Hz)
    walls: 'bounce',       // 'bounce' | 'wrap'
    shapeStrength: 0,      // s ∈ [0, 1]
    springK: 40,           // k in 1/s²
    springC: 12,           // c in 1/s  (kritisch wäre 2√40 ≈ 12,6)
    search: 'quadtree',    // 'quadtree' | 'brute'
    capacity: 8            // Punkte je Quadtree-Blatt
  };

  /* ------------------------------------------------------------ System */

  class ParticleSystem {
    /**
     * @param {number} count   Anzahl Partikel
     * @param {number} width   Breite der Fläche in px
     * @param {number} height  Höhe der Fläche in px
     * @param {object} params  Überschreibt DEFAULT_PARAMS
     * @param {function} rng   Zufallsquelle in [0, 1), z. B. mulberry32(seed)
     */
    constructor(count, width, height, params, rng) {
      this.params = Object.assign({}, DEFAULT_PARAMS, params || {});
      this.width = Math.max(1, +width || 1);
      this.height = Math.max(1, +height || 1);
      this.mouse = { x: 0, y: 0, active: false };
      this.tree = Quadtree ? new Quadtree({ x: 0, y: 0, w: this.width, h: this.height }, this.params.capacity) : null;
      this.stats = {
        checks: 0, bruteChecks: 0, links: 0, lastPair: null,
        mouseDist: NaN, mouseForce: NaN, affected: 0
      };
      this.steps = 0;
      this.hasTargets = false;
      this._out = [];
      this.reset(count, rng);
    }

    /** Erzeugt alle Partikel neu (Positionen, Radien, Richtungen) – gleicher rng, gleiche Aufstellung. */
    reset(count, rng) {
      const n = this.n = Math.max(1, count | 0);
      rng = rng || Math.random;
      const p = this.params;
      this.pos = new Float32Array(2 * n);
      this.vel = new Float32Array(2 * n);
      this.push = new Float32Array(2 * n);
      this.spring = new Float32Array(2 * n);
      this.target = new Float32Array(2 * n);
      this.radius = new Float32Array(n);
      this.degree = new Uint16Array(n);
      this.links = new Float32Array(3 * Math.max(64, n * 8));
      this.linkCount = 0;
      this.hasTargets = false;
      const w = this.width, h = this.height;
      for (let i = 0; i < n; i++) {
        const r = p.minRadius + rng() * Math.max(0, p.maxRadius - p.minRadius);
        this.radius[i] = r;
        this.pos[2 * i] = r + rng() * Math.max(0, w - 2 * r);
        this.pos[2 * i + 1] = r + rng() * Math.max(0, h - 2 * r);
        const ang = rng() * TWO_PI;
        const speed = p.maxSpeed * (0.25 + 0.75 * rng());
        this.vel[2 * i] = Math.cos(ang) * speed;
        this.vel[2 * i + 1] = Math.sin(ang) * speed;
      }
      this.steps = 0;
      this.computeLinks();
    }

    /** Neue Flächengröße: Positionen und Ziele werden proportional skaliert, nichts wird neu gewürfelt. */
    resize(width, height) {
      const w = Math.max(1, +width || 1), h = Math.max(1, +height || 1);
      const sx = w / this.width, sy = h / this.height;
      const pos = this.pos, tgt = this.target, n = this.n;
      for (let i = 0; i < n; i++) {
        pos[2 * i] *= sx; pos[2 * i + 1] *= sy;
        tgt[2 * i] *= sx; tgt[2 * i + 1] *= sy;
      }
      this.width = w; this.height = h;
      if (this.tree) this.tree.setBounds({ x: 0, y: 0, w, h });
      this.keepInside();
      this.computeLinks();
    }

    /** Schiebt alle Partikel in die Fläche (nach resize oder Radiusänderung). */
    keepInside() {
      const pos = this.pos, rad = this.radius, n = this.n, w = this.width, h = this.height;
      for (let i = 0; i < n; i++) {
        const r = Math.min(rad[i], w / 2, h / 2);
        pos[2 * i] = clamp(pos[2 * i], r, w - r);
        pos[2 * i + 1] = clamp(pos[2 * i + 1], r, h - r);
      }
    }

    /** Skaliert alle freien Geschwindigkeiten auf ein neues Höchsttempo (ohne Neuwürfeln). */
    setMaxSpeed(v) {
      const old = this.params.maxSpeed;
      this.params.maxSpeed = v;
      if (!(old > 0) || !(v >= 0)) return;
      const f = v / old, vel = this.vel;
      for (let i = 0; i < vel.length; i++) vel[i] *= f;
    }

    /** Skaliert alle Radien proportional auf einen neuen Bereich. */
    setRadiusRange(minR, maxR) {
      const p = this.params;
      const oldMid = (p.minRadius + p.maxRadius) / 2, newMid = (minR + maxR) / 2;
      p.minRadius = minR; p.maxRadius = maxR;
      if (!(oldMid > 0)) return;
      const f = newMid / oldMid, rad = this.radius;
      for (let i = 0; i < rad.length; i++) rad[i] *= f;
      this.keepInside();
    }

    /**
     * Zielpunkte für die Federkraft: points = [[x, y], …] in Flächenkoordinaten.
     * Partikel i bekommt points[i % points.length].
     */
    setTargets(points) {
      if (!points || !points.length) { this.clearTargets(); return; }
      const n = this.n, tgt = this.target, m = points.length;
      for (let i = 0; i < n; i++) {
        const q = points[i % m];
        tgt[2 * i] = q[0]; tgt[2 * i + 1] = q[1];
      }
      this.hasTargets = true;
    }

    clearTargets() { this.hasTargets = false; }

    /** Index des Partikels, das (x, y) am nächsten liegt (höchstens maxDist entfernt), sonst −1. */
    nearest(x, y, maxDist) {
      const pos = this.pos, n = this.n;
      let best = -1, bestD2 = maxDist === undefined ? Infinity : maxDist * maxDist;
      for (let i = 0; i < n; i++) {
        const dx = pos[2 * i] - x, dy = pos[2 * i + 1] - y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= bestD2) { bestD2 = d2; best = i; }
      }
      return best;
    }

    /** Betrag der Gesamtgeschwindigkeit von Partikel i (px/s). */
    speedOf(i) {
      const s = clamp(this.params.shapeStrength, 0, 1);
      const vx = (1 - s) * this.vel[2 * i] + this.push[2 * i] + this.spring[2 * i];
      const vy = (1 - s) * this.vel[2 * i + 1] + this.push[2 * i + 1] + this.spring[2 * i + 1];
      return Math.hypot(vx, vy);
    }

    /** Verbindungen eines Partikels: [{ j, d }, …] aus der letzten computeLinks(). */
    linksOf(i) {
      const out = [], L = this.links;
      for (let k = 0; k < this.linkCount; k++) {
        const a = L[3 * k], b = L[3 * k + 1];
        if (a === i) out.push({ j: b, d: L[3 * k + 2] });
        else if (b === i) out.push({ j: a, d: L[3 * k + 2] });
      }
      return out;
    }

    /**
     * Ein Zeitschritt von dt Sekunden. Mausschub, Reibung, Federkraft, Bewegung, Wände –
     * anschließend werden die Verbindungen neu bestimmt.
     */
    step(dt) {
      if (!(dt > 0)) dt = 1 / 60;
      const p = this.params, n = this.n, w = this.width, h = this.height;
      const pos = this.pos, vel = this.vel, push = this.push, spr = this.spring, tgt = this.target, rad = this.radius;
      const s = clamp(p.shapeStrength, 0, 1), free = 1 - s;
      const ff = frictionFactor(p.friction, dt);
      const mouseOn = this.mouse.active && p.mouseMode !== 'off';
      const dir = p.mouseMode === 'attract' ? -1 : 1;
      const R = p.mouseRadius, dMin = p.mouseMinDist, mx = this.mouse.x, my = this.mouse.y;
      const useSpring = this.hasTargets && s > 0;
      const k = Math.max(0, p.springK), c = Math.max(0, p.springC);
      const dampDiv = 1 + c * dt;                 // implizite Dämpfung – stabil auch bei großem c·dt
      const wrap = p.walls === 'wrap';
      let nearestD = Infinity, affected = 0;

      for (let i = 0; i < n; i++) {
        const ix = 2 * i, iy = ix + 1;
        let x = pos[ix], y = pos[iy];
        let px = push[ix], py = push[iy];
        let ux = spr[ix], uy = spr[iy];

        // Mausschub: F = R / max(d, d_min), Richtung vom Zeiger weg (oder zu ihm hin)
        if (mouseOn) {
          const dx = x - mx, dy = y - my;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < R) {
            const F = mouseForce(d, R, dMin);
            let ex, ey;
            if (d > 1e-9) { ex = dx / d; ey = dy / d; } else { const a = i * GOLDEN_ANGLE; ex = Math.cos(a); ey = Math.sin(a); }
            px += dir * ex * F * MOUSE_GAIN * dt;
            py += dir * ey * F * MOUSE_GAIN * dt;
            affected++;
            if (d < nearestD) nearestD = d;
          }
        }

        // Reibung: geometrischer Zerfall, bildratenunabhängig
        px *= ff; py *= ff;

        // Feder zum Zielpunkt (semi-implizit: erst Geschwindigkeit, dann Position)
        if (useSpring) {
          ux = (ux - s * k * (x - tgt[ix]) * dt) / dampDiv;
          uy = (uy - s * k * (y - tgt[iy]) * dt) / dampDiv;
        } else if (ux !== 0 || uy !== 0) {
          ux /= dampDiv; uy /= dampDiv;
          if (Math.abs(ux) < 1e-4) ux = 0;
          if (Math.abs(uy) < 1e-4) uy = 0;
        }

        // Bewegung
        let vx = vel[ix], vy = vel[iy];
        x += (free * vx + px + ux) * dt;
        y += (free * vy + py + uy) * dt;

        // Wände
        if (wrap) {
          if (x < 0 || x >= w) x = ((x % w) + w) % w;
          if (y < 0 || y >= h) y = ((y % h) + h) % h;
        } else {
          const r = Math.min(rad[i], w / 2, h / 2);
          if (x < r) { x = r; if (vx < 0) vx = -vx; if (px < 0) px = -px; if (ux < 0) ux = -ux; }
          else if (x > w - r) { x = w - r; if (vx > 0) vx = -vx; if (px > 0) px = -px; if (ux > 0) ux = -ux; }
          if (y < r) { y = r; if (vy < 0) vy = -vy; if (py < 0) py = -py; if (uy < 0) uy = -uy; }
          else if (y > h - r) { y = h - r; if (vy > 0) vy = -vy; if (py > 0) py = -py; if (uy > 0) uy = -uy; }
        }

        pos[ix] = x; pos[iy] = y;
        vel[ix] = vx; vel[iy] = vy;
        push[ix] = px; push[iy] = py;
        spr[ix] = ux; spr[iy] = uy;
      }

      const st = this.stats;
      st.affected = affected;
      st.mouseDist = affected ? nearestD : NaN;
      st.mouseForce = affected ? mouseForce(nearestD, R, dMin) : NaN;
      this.steps++;
      this.computeLinks();
    }

    _addLink(i, j, d) {
      if (3 * (this.linkCount + 1) > this.links.length) {
        const bigger = new Float32Array(this.links.length * 2);
        bigger.set(this.links);
        this.links = bigger;
      }
      const k = 3 * this.linkCount++;
      this.links[k] = i; this.links[k + 1] = j; this.links[k + 2] = d;
      this.degree[i]++; this.degree[j]++;
    }

    /**
     * Bestimmt alle Paare mit d < d_max. Brute-Force prüft n(n−1)/2 Paare, der Quadtree nur die
     * Kandidaten im umschließenden Quadrat des Suchkreises. stats.checks zählt die Abstandsprüfungen.
     */
    computeLinks() {
      const p = this.params, n = this.n, pos = this.pos;
      const dmax = p.connectDist, d2max = dmax * dmax;
      this.degree.fill(0);
      this.linkCount = 0;
      let checks = 0;
      const st = this.stats;
      st.bruteChecks = pairCount(n);

      if (p.search === 'brute' || !this.tree || !(dmax > 0)) {
        if (dmax > 0) {
          for (let a = 0; a < n; a++) {
            const ax = pos[2 * a], ay = pos[2 * a + 1];
            for (let b = a + 1; b < n; b++) {
              checks++;
              const dx = ax - pos[2 * b], dy = ay - pos[2 * b + 1];
              const d2 = dx * dx + dy * dy;
              if (d2 < d2max) this._addLink(a, b, Math.sqrt(d2));
            }
          }
        }
      } else {
        const tree = this.tree, w = this.width, h = this.height;
        tree.capacity = Math.max(1, p.capacity | 0);
        tree.rebuild({ x: 0, y: 0, w, h });
        for (let i = 0; i < n; i++) tree.insert(clamp(pos[2 * i], 0, w), clamp(pos[2 * i + 1], 0, h), i);
        const out = this._out;
        for (let a = 0; a < n; a++) {
          const ax = pos[2 * a], ay = pos[2 * a + 1];
          out.length = 0;
          tree.queryRect(ax - dmax, ay - dmax, 2 * dmax, 2 * dmax, out);
          for (let q = 0; q < out.length; q++) {
            const b = out[q];
            if (b <= a) continue;
            checks++;
            const dx = ax - pos[2 * b], dy = ay - pos[2 * b + 1];
            const d2 = dx * dx + dy * dy;
            if (d2 < d2max) this._addLink(a, b, Math.sqrt(d2));
          }
        }
      }

      st.checks = checks;
      st.links = this.linkCount;
      if (this.linkCount > 0) {
        const k = 3 * (this.linkCount - 1);
        st.lastPair = { i: this.links[k], j: this.links[k + 1], d: this.links[k + 2] };
      } else st.lastPair = null;
      return this.linkCount;
    }

    /** Sortierte Liste "i-j" aller Verbindungen – praktisch für Vergleiche in Tests. */
    linkKeys() {
      const keys = [];
      for (let k = 0; k < this.linkCount; k++) keys.push(this.links[3 * k] + '-' + this.links[3 * k + 1]);
      return keys.sort();
    }
  }

  return {
    mulberry32,
    lineAlpha,
    mouseForce,
    frictionHalfLife,
    frictionFactor,
    springForce,
    criticalDamping,
    pairCount,
    DEFAULT_PARAMS,
    MOUSE_GAIN,
    FRICTION_HZ,
    ParticleSystem
  };
}));
