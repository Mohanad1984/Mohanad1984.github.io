/*!
 * boids.js – Schwarmsimulation nach Craig Reynolds (Separation, Alignment, Cohesion).
 * Reine Logik ohne DOM. Läuft im Browser (window.Boids) und in Node (require).
 *
 * Vektoren der Hilfsfunktionen sind Arrays [x, y]; limit()/wrap() verändern ihr Argument
 * in place und geben es zurück. Positionen und Geschwindigkeiten des Schwarms liegen
 * verschachtelt in Float32Arrays: positions[2i] = x, positions[2i + 1] = y.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Boids = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const DEG = Math.PI / 180;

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

  /* -------------------------------------------------------- Vektorhelfer */

  /** Begrenzt die Länge von vec auf max (in place). */
  function limit(vec, max) {
    const x = vec[0], y = vec[1];
    const m2 = x * x + y * y;
    if (m2 > max * max && m2 > 0) {
      const s = max / Math.sqrt(m2);
      vec[0] = x * s; vec[1] = y * s;
    }
    return vec;
  }

  /** Reynolds-Lenkkraft: desired − velocity, auf maxForce begrenzt. Gibt einen neuen Vektor zurück. */
  function steer(desired, vel, maxForce) {
    return limit([desired[0] - vel[0], desired[1] - vel[1]], maxForce);
  }

  /**
   * Liegt der Richtungsvektor toOther innerhalb von ±fovRad/2 um heading?
   * Ein ruhender Boid (heading = 0) sieht alles; fov >= 2π ebenfalls. Der Rand zählt als sichtbar.
   */
  function inFieldOfView(heading, toOther, fovRad) {
    if (fovRad >= TWO_PI - 1e-9) return true;
    if (fovRad <= 0) return false;
    const hx = heading[0], hy = heading[1], dx = toOther[0], dy = toOther[1];
    const h2 = hx * hx + hy * hy, d2 = dx * dx + dy * dy;
    if (h2 === 0 || d2 === 0) return true;
    const cos = (hx * dx + hy * dy) / Math.sqrt(h2 * d2);
    return cos >= Math.cos(fovRad / 2) - 1e-9;
  }

  /** Torus-Umbruch: bringt pos in [0, w) × [0, h) (in place). */
  function wrap(pos, w, h) {
    let x = pos[0], y = pos[1];
    if (x < 0 || x >= w) x = ((x % w) + w) % w;
    if (y < 0 || y >= h) y = ((y % h) + h) % h;
    pos[0] = x; pos[1] = y;
    return pos;
  }

  /**
   * Ordnungsparameter φ = |Σ v̂| / N ∈ [0, 1]: 1 = alle fliegen parallel, 0 = Richtungen heben sich auf.
   * Nimmt ein verschachteltes Array [x0, y0, x1, y1, …] oder eine Liste von [x, y]-Paaren.
   */
  function polarisation(velocities) {
    if (!velocities || velocities.length === 0) return 0;
    let sx = 0, sy = 0, n = 0;
    if (typeof velocities[0] === 'number') {
      for (let i = 0; i + 1 < velocities.length; i += 2) {
        const vx = velocities[i], vy = velocities[i + 1];
        const m = Math.hypot(vx, vy);
        if (m > 0) { sx += vx / m; sy += vy / m; }
        n++;
      }
    } else {
      for (const v of velocities) {
        const m = Math.hypot(v[0], v[1]);
        if (m > 0) { sx += v[0] / m; sy += v[1] / m; }
        n++;
      }
    }
    return n ? Math.hypot(sx, sy) / n : 0;
  }

  /* ------------------------------------------------------------- Presets */

  const RULE_KEYS = ['separationWeight', 'separationRadius', 'alignmentWeight', 'alignmentRadius',
    'cohesionWeight', 'cohesionRadius', 'fov', 'maxSpeed', 'minSpeed', 'maxForce'];

  /**
   * Regelparameter der Vorlagen (Radien in px, Geschwindigkeiten in px/s, Kräfte in px/s², fov in Grad).
   * Der Objektschlüssel ist der stabile Name einer Vorlage; die Oberfläche übersetzt ihn (Schlüssel
   * `preset.<name>` in js/lang.js). Dieses Modul enthält bewusst keine Anzeigetexte.
   */
  const PRESETS = {
    klassisch: {
      params: { separationWeight: 1.5, separationRadius: 25, alignmentWeight: 1.0, alignmentRadius: 50,
        cohesionWeight: 1.0, cohesionRadius: 50, fov: 270, maxSpeed: 120, minSpeed: 40, maxForce: 200 }
    },
    eng: {
      params: { separationWeight: 1.2, separationRadius: 14, alignmentWeight: 1.6, alignmentRadius: 60,
        cohesionWeight: 2.2, cohesionRadius: 90, fov: 300, maxSpeed: 110, minSpeed: 50, maxForce: 260 }
    },
    fisch: {
      params: { separationWeight: 2.0, separationRadius: 18, alignmentWeight: 2.2, alignmentRadius: 45,
        cohesionWeight: 1.0, cohesionRadius: 70, fov: 330, maxSpeed: 90, minSpeed: 60, maxForce: 320 }
    },
    muecken: {
      params: { separationWeight: 2.5, separationRadius: 30, alignmentWeight: 0.1, alignmentRadius: 30,
        cohesionWeight: 1.6, cohesionRadius: 130, fov: 360, maxSpeed: 190, minSpeed: 60, maxForce: 700 }
    },
    vogelzug: {
      params: { separationWeight: 1.0, separationRadius: 26, alignmentWeight: 3.0, alignmentRadius: 100,
        cohesionWeight: 0.6, cohesionRadius: 100, fov: 240, maxSpeed: 140, minSpeed: 100, maxForce: 150 }
    }
  };

  const DEFAULT_PARAMS = Object.assign({
    boundary: 'wrap',        // 'wrap' (Torus) oder 'bounce' (weiches Abwenden in der Randzone)
    margin: 60,              // Breite der Randzone bei 'bounce'
    boundaryWeight: 2.0,
    obstacleRadius: 40,      // Sicherheitsabstand um ein Hindernis (zusätzlich zu dessen Radius)
    obstacleWeight: 3.0,
    mouseRadius: 160,        // Wirkradius von Räuber / Lockpunkt
    mouseWeight: 2.5
  }, PRESETS.klassisch.params);

  /* ----------------------------------------------------- Nachbarsucher */

  /**
   * Brute-Force: jeder Boid prüft jeden anderen – O(n²). `query` liefert die vollständige
   * Indexliste; das Zählen der Abstandsprüfungen übernimmt Flock.step.
   */
  function makeBruteForceFinder() {
    let all = [];
    return {
      name: 'brute',
      prepare(flock) {
        if (all.length !== flock.n) { all = new Array(flock.n); for (let i = 0; i < flock.n; i++) all[i] = i; }
      },
      query() { return all; }
    };
  }

  /**
   * Quadtree-Sucher: baut den Baum je Schritt neu auf (O(n log n)) und fragt je Boid einen Kreis
   * ab. Im Torus-Modus werden Kreise, die über den Rand ragen, zusätzlich gespiegelt abgefragt.
   * `tree` braucht setBounds/clear/insert/queryCircle – etwa die Klasse aus quadtree.js.
   */
  function makeQuadtreeFinder(tree) {
    let flock = null;
    return {
      name: 'quadtree',
      tree,
      prepare(f) {
        flock = f;
        const b = tree.bounds;
        if (!b || b.x !== 0 || b.y !== 0 || b.w !== f.width || b.h !== f.height) tree.setBounds({ x: 0, y: 0, w: f.width, h: f.height });
        else tree.clear();
        const pos = f.positions;
        for (let i = 0; i < f.n; i++) tree.insert(pos[2 * i], pos[2 * i + 1], i);
      },
      query(x, y, r, out) {
        tree.queryCircle(x, y, r, out);
        if (flock && flock.params.boundary === 'wrap') {
          const W = flock.width, H = flock.height;
          const left = x - r < 0, right = x + r > W, top = y - r < 0, bottom = y + r > H;
          if (left) tree.queryCircle(x + W, y, r, out);
          if (right) tree.queryCircle(x - W, y, r, out);
          if (top) tree.queryCircle(x, y + H, r, out);
          if (bottom) tree.queryCircle(x, y - H, r, out);
          if (left && top) tree.queryCircle(x + W, y + H, r, out);
          if (left && bottom) tree.queryCircle(x + W, y - H, r, out);
          if (right && top) tree.queryCircle(x - W, y + H, r, out);
          if (right && bottom) tree.queryCircle(x - W, y - H, r, out);
        }
        return out;
      }
    };
  }

  /* --------------------------------------------------------------- Flock */

  /**
   * Schreibt die begrenzte Lenkkraft in Richtung (dirX, dirY) nach `out`:
   * desired = dir/|dir| · maxSpeed, force = limit(desired − vel, maxForce).
   * Gibt false zurück, wenn dir der Nullvektor ist.
   */
  function steerTowards(out, dirX, dirY, vx, vy, maxSpeed, maxForce) {
    const len = Math.sqrt(dirX * dirX + dirY * dirY);
    if (len === 0) { out[0] = 0; out[1] = 0; return false; }
    const s = maxSpeed / len;
    out[0] = dirX * s - vx; out[1] = dirY * s - vy;
    limit(out, maxForce);
    return true;
  }

  class Flock {
    /**
     * @param {number} count   Anzahl Boids
     * @param {number} width   Weltbreite (px)
     * @param {number} height  Welthöhe (px)
     * @param {object} params  Überschreibt DEFAULT_PARAMS
     * @param {function} rng   Zufallsquelle in [0, 1) – z. B. mulberry32(seed)
     */
    constructor(count, width, height, params, rng) {
      this.width = Math.max(1, +width || 1);
      this.height = Math.max(1, +height || 1);
      this.params = Object.assign({}, DEFAULT_PARAMS, params || {});
      this.rng = typeof rng === 'function' ? rng : Math.random;
      this.obstacles = [];       // [{ x, y, r }]
      this.mouse = null;         // { x, y, mode: 'flee' | 'seek' } oder null
      this.steps = 0;
      this.stats = { checks: 0, neighbours: 0, avgSpeed: 0, polarisation: 0 };
      this._out = [];
      this._force = [0, 0];
      this._brute = makeBruteForceFinder();
      this.reset(count);
    }

    get count() { return this.n; }

    /** Erzeugt den Schwarm neu (optional andere Anzahl / andere Zufallsquelle). */
    reset(count, rng) {
      if (typeof rng === 'function') this.rng = rng;
      const n = Math.max(0, (count === undefined ? this.n : count) | 0);
      this.n = n;
      this.positions = new Float32Array(2 * n);
      this.velocities = new Float32Array(2 * n);
      this._acc = new Float32Array(2 * n);
      this.neighbourCount = new Uint16Array(n);
      const p = this.params;
      const lo = p.minSpeed > 0 ? p.minSpeed : p.maxSpeed * 0.5;
      const hi = p.maxSpeed;
      for (let i = 0; i < n; i++) {
        this.positions[2 * i] = this.rng() * this.width;
        this.positions[2 * i + 1] = this.rng() * this.height;
        const a = this.rng() * TWO_PI;
        const s = lo + this.rng() * Math.max(0, hi - lo);
        this.velocities[2 * i] = Math.cos(a) * s;
        this.velocities[2 * i + 1] = Math.sin(a) * s;
      }
      this.steps = 0;
      this.stats.checks = 0;
      this.stats.neighbours = 0;
      this.stats.avgSpeed = this.averageSpeed();
      this.stats.polarisation = polarisation(this.velocities);
      return this;
    }

    /** Passt die Welt an und skaliert die Positionen mit. */
    resize(width, height) {
      const w = Math.max(1, +width || 1), h = Math.max(1, +height || 1);
      const sx = w / this.width, sy = h / this.height;
      const pos = this.positions;
      for (let i = 0; i < this.n; i++) { pos[2 * i] *= sx; pos[2 * i + 1] *= sy; }
      for (const o of this.obstacles) { o.x *= sx; o.y *= sy; }
      this.width = w; this.height = h;
      return this;
    }

    addObstacle(x, y, r) { this.obstacles.push({ x, y, r: r || 24 }); return this; }
    clearObstacles() { this.obstacles.length = 0; return this; }
    /** Entfernt das Hindernis unter (x, y); gibt zurück, ob eines getroffen wurde. */
    removeObstacleAt(x, y) {
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        if ((o.x - x) ** 2 + (o.y - y) ** 2 <= o.r * o.r) { this.obstacles.splice(i, 1); return true; }
      }
      return false;
    }

    averageSpeed() {
      const v = this.velocities;
      let s = 0;
      for (let i = 0; i < this.n; i++) s += Math.hypot(v[2 * i], v[2 * i + 1]);
      return this.n ? s / this.n : 0;
    }

    polarisation() { return polarisation(this.velocities); }

    /**
     * Ein Simulationsschritt.
     * @param {number} dt  Zeitschritt in Sekunden (Standard 1/60)
     * @param {object|function} neighbourFinder  { prepare(flock), query(x, y, r, out) → Kandidaten-Indizes }
     *        oder direkt eine query-Funktion. Ohne Angabe: Brute-Force.
     */
    step(dt, neighbourFinder) {
      if (!(dt > 0)) dt = 1 / 60;
      const p = this.params, n = this.n, W = this.width, H = this.height;
      const pos = this.positions, vel = this.velocities, acc = this._acc, nc = this.neighbourCount;
      const finder = neighbourFinder || this._brute;
      const query = typeof finder === 'function' ? finder : finder.query;
      if (typeof finder.prepare === 'function') finder.prepare(this);

      const wSep = p.separationWeight, wAli = p.alignmentWeight, wCoh = p.cohesionWeight;
      const sepR = wSep > 0 ? p.separationRadius : 0;
      const aliR = wAli > 0 ? p.alignmentRadius : 0;
      const cohR = wCoh > 0 ? p.cohesionRadius : 0;
      const R = Math.max(sepR, aliR, cohR);
      const R2 = R * R, sepR2 = sepR * sepR, aliR2 = aliR * aliR, cohR2 = cohR * cohR;
      const fovRad = (p.fov === undefined ? 360 : p.fov) * DEG;
      const fullFov = fovRad >= TWO_PI - 1e-9;
      const fovCos = Math.cos(fovRad / 2) - 1e-9;
      const wrapMode = p.boundary === 'wrap';
      const halfW = W / 2, halfH = H / 2;
      const maxSpeed = p.maxSpeed, maxForce = p.maxForce, minSpeed = p.minSpeed || 0;
      const out = this._out, f = this._force;
      const obstacles = this.obstacles, mouse = this.mouse;
      let checks = 0, neighboursTotal = 0;

      for (let i = 0; i < n; i++) {
        const x = pos[2 * i], y = pos[2 * i + 1];
        const vx = vel[2 * i], vy = vel[2 * i + 1];
        let ax = 0, ay = 0;

        if (R > 0) {
          let sx = 0, sy = 0, sepCount = 0;
          let alx = 0, aly = 0, aliCount = 0;
          let cx = 0, cy = 0, cohCount = 0;
          out.length = 0;
          const cand = query(x, y, R, out) || out;
          const speed2 = vx * vx + vy * vy;
          for (let k = 0; k < cand.length; k++) {
            const j = cand[k];
            if (j === i) continue;
            checks++;
            let dx = pos[2 * j] - x, dy = pos[2 * j + 1] - y;
            if (wrapMode) {
              if (dx > halfW) dx -= W; else if (dx < -halfW) dx += W;
              if (dy > halfH) dy -= H; else if (dy < -halfH) dy += H;
            }
            const d2 = dx * dx + dy * dy;
            if (d2 > R2) continue;
            if (d2 === 0) {
              // exakt überlagert: nur auseinanderdrücken, Richtung pseudozufällig aus den Indizes
              if (sepR > 0) { const a = ((i * 7919 + j * 104729) % 360) * DEG; sx += Math.cos(a); sy += Math.sin(a); sepCount++; }
              continue;
            }
            if (!fullFov && speed2 > 0) {
              const cos = (vx * dx + vy * dy) / Math.sqrt(speed2 * d2);
              if (cos < fovCos) continue;
            }
            neighboursTotal++;
            if (d2 < sepR2) { sx -= dx / d2; sy -= dy / d2; sepCount++; }
            if (d2 < aliR2) { alx += vel[2 * j]; aly += vel[2 * j + 1]; aliCount++; }
            if (d2 < cohR2) { cx += dx; cy += dy; cohCount++; }
          }
          nc[i] = cohCount > 65535 ? 65535 : cohCount;

          if (sepCount > 0 && steerTowards(f, sx, sy, vx, vy, maxSpeed, maxForce)) { ax += wSep * f[0]; ay += wSep * f[1]; }
          if (aliCount > 0 && steerTowards(f, alx, aly, vx, vy, maxSpeed, maxForce)) { ax += wAli * f[0]; ay += wAli * f[1]; }
          if (cohCount > 0 && steerTowards(f, cx, cy, vx, vy, maxSpeed, maxForce)) { ax += wCoh * f[0]; ay += wCoh * f[1]; }
        } else {
          nc[i] = 0;
        }

        // Randzone: weich zur Mitte lenken
        if (!wrapMode && p.boundaryWeight > 0) {
          const m = p.margin;
          let dx = vx, dy = vy, turn = false;
          if (x < m) { dx = maxSpeed; turn = true; } else if (x > W - m) { dx = -maxSpeed; turn = true; }
          if (y < m) { dy = maxSpeed; turn = true; } else if (y > H - m) { dy = -maxSpeed; turn = true; }
          if (turn && steerTowards(f, dx, dy, vx, vy, maxSpeed, maxForce)) { ax += p.boundaryWeight * f[0]; ay += p.boundaryWeight * f[1]; }
        }

        // Hindernisse
        for (let k = 0; k < obstacles.length; k++) {
          const o = obstacles[k];
          let dx = x - o.x, dy = y - o.y;
          if (wrapMode) {
            if (dx > halfW) dx -= W; else if (dx < -halfW) dx += W;
            if (dy > halfH) dy -= H; else if (dy < -halfH) dy += H;
          }
          const avoid = o.r + p.obstacleRadius;
          const d2 = dx * dx + dy * dy;
          if (d2 < avoid * avoid && d2 > 0) {
            const d = Math.sqrt(d2);
            const strength = p.obstacleWeight * (1 + (avoid - d) / avoid);
            if (steerTowards(f, dx, dy, vx, vy, maxSpeed, maxForce)) { ax += strength * f[0]; ay += strength * f[1]; }
          }
        }

        // Maus als Räuber (flee) oder Lockpunkt (seek)
        if (mouse) {
          let dx = mouse.x - x, dy = mouse.y - y;
          if (wrapMode) {
            if (dx > halfW) dx -= W; else if (dx < -halfW) dx += W;
            if (dy > halfH) dy -= H; else if (dy < -halfH) dy += H;
          }
          const d2 = dx * dx + dy * dy, r = p.mouseRadius;
          if (d2 < r * r && d2 > 0) {
            const sign = mouse.mode === 'seek' ? 1 : -1;
            if (steerTowards(f, sign * dx, sign * dy, vx, vy, maxSpeed, maxForce)) { ax += p.mouseWeight * f[0]; ay += p.mouseWeight * f[1]; }
          }
        }

        acc[2 * i] = ax; acc[2 * i + 1] = ay;
      }

      // Integration
      let speedSum = 0;
      for (let i = 0; i < n; i++) {
        let vx = vel[2 * i] + acc[2 * i] * dt;
        let vy = vel[2 * i + 1] + acc[2 * i + 1] * dt;
        let s2 = vx * vx + vy * vy;
        if (s2 > maxSpeed * maxSpeed) { const k = maxSpeed / Math.sqrt(s2); vx *= k; vy *= k; s2 = maxSpeed * maxSpeed; }
        else if (minSpeed > 0 && s2 < minSpeed * minSpeed) {
          if (s2 > 0) { const k = minSpeed / Math.sqrt(s2); vx *= k; vy *= k; }
          else { const a = this.rng() * TWO_PI; vx = Math.cos(a) * minSpeed; vy = Math.sin(a) * minSpeed; }
          s2 = minSpeed * minSpeed;
        }
        let x = pos[2 * i] + vx * dt, y = pos[2 * i + 1] + vy * dt;
        if (wrapMode) {
          if (x < 0 || x >= W) x = ((x % W) + W) % W;
          if (y < 0 || y >= H) y = ((y % H) + H) % H;
        } else {
          if (x < 0) { x = 0; vx = Math.abs(vx); } else if (x > W) { x = W; vx = -Math.abs(vx); }
          if (y < 0) { y = 0; vy = Math.abs(vy); } else if (y > H) { y = H; vy = -Math.abs(vy); }
        }
        vel[2 * i] = vx; vel[2 * i + 1] = vy;
        pos[2 * i] = x; pos[2 * i + 1] = y;
        speedSum += Math.sqrt(s2);
      }

      this.steps++;
      this.stats.checks = checks;
      this.stats.neighbours = n ? neighboursTotal / n : 0;
      this.stats.avgSpeed = n ? speedSum / n : 0;
      this.stats.polarisation = polarisation(vel);
      return this;
    }
  }

  return {
    mulberry32, limit, steer, inFieldOfView, wrap, polarisation,
    Flock, PRESETS, DEFAULT_PARAMS, RULE_KEYS,
    makeBruteForceFinder, makeQuadtreeFinder
  };
}));
