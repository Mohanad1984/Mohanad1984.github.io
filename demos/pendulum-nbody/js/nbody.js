/* nbody.js – N-Körper-Gravitation: Kräfte (Brute Force / Barnes-Hut), Integration, Energie, Voreinstellungen.
 * Reine Logik, ohne DOM. Läuft im Browser (globales Objekt `NBodyLib`) und in Node (`module.exports`).
 *
 * Koordinaten: mathematisch (x rechts, y oben). Positionen/Geschwindigkeiten liegen verschachtelt in
 * Float64Arrays: pos[2i] = x_i, pos[2i+1] = y_i. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./integrators.js'));
  else root.NBodyLib = factory(root.Integrators);
}(typeof self !== 'undefined' ? self : this, function (Integrators) {
  'use strict';

  /* ------------------------------------------------------------------ RNG */

  /** mulberry32 – kleiner, seedbarer Zufallsgenerator. Liefert Werte in [0, 1). */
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

  /* ------------------------------------------------------- Barnes-Hut-Baum */

  const EMPTY = 0, LEAF = 1, INTERNAL = 2, AGGREGATE = 3;
  const MAX_DEPTH = 48;

  /** Quadtree über alle Körper. Knoten liegen in flachen Arrays (kein Objekt je Knoten).
   *  kind: 0 leer, 1 Blatt mit genau einem Körper, 2 innerer Knoten, 3 Sammelblatt (zusammenfallende Körper in Maximaltiefe). */
  class BarnesHutTree {
    constructor(pos, mass, n) {
      this.n = n;
      this._alloc(Math.max(64, 4 * n + 16));
      this.count = 0;
      this.build(pos, mass, n);
    }

    _alloc(cap) {
      this.cap = cap;
      this.kind = new Uint8Array(cap);
      this.body = new Int32Array(cap);
      this.child = new Int32Array(cap * 4);
      this.cx = new Float64Array(cap);
      this.cy = new Float64Array(cap);
      this.half = new Float64Array(cap);
      this.mass = new Float64Array(cap);
      this.mx = new Float64Array(cap);
      this.my = new Float64Array(cap);
    }

    _grow() {
      const old = { kind: this.kind, body: this.body, child: this.child, cx: this.cx, cy: this.cy, half: this.half, mass: this.mass, mx: this.mx, my: this.my };
      this._alloc(this.cap * 2);
      this.kind.set(old.kind); this.body.set(old.body); this.child.set(old.child);
      this.cx.set(old.cx); this.cy.set(old.cy); this.half.set(old.half);
      this.mass.set(old.mass); this.mx.set(old.mx); this.my.set(old.my);
    }

    _newNode(cx, cy, half) {
      if (this.count >= this.cap) this._grow();
      const i = this.count++;
      this.kind[i] = EMPTY; this.body[i] = -1;
      this.child[4 * i] = this.child[4 * i + 1] = this.child[4 * i + 2] = this.child[4 * i + 3] = -1;
      this.cx[i] = cx; this.cy[i] = cy; this.half[i] = half;
      this.mass[i] = 0; this.mx[i] = 0; this.my[i] = 0;
      return i;
    }

    build(pos, mass, n) {
      this.count = 0;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = pos[2 * i], y = pos[2 * i + 1];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      if (n === 0) { minX = minY = -1; maxX = maxY = 1; }
      const half = Math.max(maxX - minX, maxY - minY, 1e-9) * 0.5 * 1.0001 + 1e-12;
      this.pos = pos;
      this._newNode((minX + maxX) * 0.5, (minY + maxY) * 0.5, half);
      for (let i = 0; i < n; i++) this._insert(i, pos[2 * i], pos[2 * i + 1], mass[i]);
      // Schwerpunkte fertigstellen
      for (let i = 0; i < this.count; i++) {
        if (this.mass[i] > 0) { this.mx[i] /= this.mass[i]; this.my[i] /= this.mass[i]; }
        else { this.mx[i] = this.cx[i]; this.my[i] = this.cy[i]; }
      }
      this.pos = pos;
    }

    _quadrant(node, x, y) {
      return (x > this.cx[node] ? 1 : 0) | (y > this.cy[node] ? 2 : 0);
    }

    _childFor(node, q) {
      let c = this.child[4 * node + q];
      if (c < 0) {
        const h = this.half[node] * 0.5;
        const cx = this.cx[node] + ((q & 1) ? h : -h);
        const cy = this.cy[node] + ((q & 2) ? h : -h);
        c = this._newNode(cx, cy, h);
        this.child[4 * node + q] = c;
      }
      return c;
    }

    _insert(i, x, y, m) {
      let node = 0, depth = 0;
      for (;;) {
        this.mass[node] += m; this.mx[node] += m * x; this.my[node] += m * y;
        const k = this.kind[node];
        if (k === EMPTY) { this.kind[node] = LEAF; this.body[node] = i; return; }
        if (k === AGGREGATE) return;
        if (k === LEAF) {
          if (depth >= MAX_DEPTH) { this.kind[node] = AGGREGATE; this.body[node] = -1; return; }
          // vorhandenen Körper eine Ebene tiefer schieben
          const b = this.body[node];
          const bx = this.pos[2 * b], by = this.pos[2 * b + 1];
          this.kind[node] = INTERNAL; this.body[node] = -1;
          const cb = this._childFor(node, this._quadrant(node, bx, by));
          this.kind[cb] = LEAF; this.body[cb] = b;
          const mb = this.mass[node] - m;
          this.mass[cb] += mb; this.mx[cb] += mb * bx; this.my[cb] += mb * by;
        }
        node = this._childFor(node, this._quadrant(node, x, y));
        depth++;
      }
    }

    /** Beschleunigung am Punkt (x, y) mit Öffnungswinkel theta, Softening eps und Gravitationskonstante G.
     *  `exclude` ist der Index des Körpers, der nicht auf sich selbst wirken soll (−1 = keiner).
     *  Liefert { ax, ay, evaluations }. */
    accelerationAt(x, y, theta, eps, G, exclude) {
      if (G == null) G = 1;
      if (exclude == null) exclude = -1;
      const eps2 = eps * eps;
      const kind = this.kind, body = this.body, child = this.child, half = this.half, mass = this.mass, mx = this.mx, my = this.my, pos = this.pos;
      let ax = 0, ay = 0, evaluations = 0;
      const stack = this._stack || (this._stack = new Int32Array(1024));
      let sp = 0;
      stack[sp++] = 0;
      while (sp > 0) {
        const node = stack[--sp];
        const k = kind[node];
        if (k === EMPTY) continue;
        let px, py, pm;
        if (k === LEAF) {
          const b = body[node];
          if (b === exclude) continue;
          px = pos[2 * b]; py = pos[2 * b + 1]; pm = mass[node];
        } else {
          px = mx[node]; py = my[node]; pm = mass[node];
          if (k === INTERNAL) {
            const dx0 = px - x, dy0 = py - y;
            const d = Math.sqrt(dx0 * dx0 + dy0 * dy0);
            if (!(2 * half[node] < theta * d)) {
              // öffnen
              if (sp + 4 > stack.length) { const s2 = new Int32Array(stack.length * 2); s2.set(stack); this._stack = s2; return this.accelerationAt(x, y, theta, eps, G, exclude); }
              for (let q = 0; q < 4; q++) { const c = child[4 * node + q]; if (c >= 0) stack[sp++] = c; }
              continue;
            }
          }
        }
        const dx = px - x, dy = py - y;
        const r2 = dx * dx + dy * dy + eps2;
        if (r2 === 0) continue;
        const inv = G * pm / (r2 * Math.sqrt(r2));
        ax += inv * dx; ay += inv * dy;
        evaluations++;
      }
      return { ax, ay, evaluations };
    }

    /** Alle belegten Knoten besuchen: cb(cx, cy, half, kind). Zum Zeichnen des Baums. */
    forEachNode(cb) {
      for (let i = 0; i < this.count; i++) if (this.kind[i] !== EMPTY) cb(this.cx[i], this.cy[i], this.half[i], this.kind[i]);
    }
  }

  /* ---------------------------------------------------------------- NBody */

  const INTEGRATORS = ['euler', 'leapfrog', 'rk4'];
  const FORCE_METHODS = ['brute', 'barneshut'];

  class NBody {
    constructor(options) {
      const o = options || {};
      this.G = o.G != null ? o.G : 1;
      this.eps = o.eps != null ? o.eps : 0.01;
      this.n = 0;
      this.cap = 0;
      this._resize(o.capacity || 64);
      this.t = 0;
      this.steps = 0;
      this.accValid = false;
      this.lastTree = null;
      this.stats = { evaluations: 0, stepMs: 0, method: 'brute' };
      this._rkState = null;
      this._rkDeriv = null;
    }

    _resize(cap) {
      const copy = (old, len) => { const a = new Float64Array(len); if (old) a.set(old.subarray(0, Math.min(old.length, len))); return a; };
      this.mass = copy(this.mass, cap);
      this.pos = copy(this.pos, 2 * cap);
      this.vel = copy(this.vel, 2 * cap);
      this.acc = copy(this.acc, 2 * cap);
      this.cap = cap;
    }

    /** Körper hinzufügen; liefert den Index. */
    addBody(x, y, vx, vy, m) {
      if (this.n >= this.cap) this._resize(this.cap * 2);
      const i = this.n++;
      this.pos[2 * i] = x; this.pos[2 * i + 1] = y;
      this.vel[2 * i] = vx || 0; this.vel[2 * i + 1] = vy || 0;
      this.mass[i] = m != null ? m : 1;
      this.accValid = false;
      return i;
    }

    removeBody(i) {
      if (i < 0 || i >= this.n) return;
      const last = this.n - 1;
      this.mass[i] = this.mass[last];
      this.pos[2 * i] = this.pos[2 * last]; this.pos[2 * i + 1] = this.pos[2 * last + 1];
      this.vel[2 * i] = this.vel[2 * last]; this.vel[2 * i + 1] = this.vel[2 * last + 1];
      this.n--;
      this.accValid = false;
    }

    clear() { this.n = 0; this.t = 0; this.steps = 0; this.accValid = false; this.lastTree = null; }

    /** Körper als Liste von Objekten { x, y, vx, vy, m } laden (ersetzt den Bestand). */
    load(bodies) {
      this.clear();
      for (const b of bodies) this.addBody(b.x, b.y, b.vx, b.vy, b.m);
      return this;
    }

    /** Beschleunigungen in this.acc berechnen. method: 'brute' | 'barneshut'. Liefert die Zahl der Kraftauswertungen. */
    computeAccelerations(method, theta, posArr, accArr) {
      const pos = posArr || this.pos, acc = accArr || this.acc;
      const n = this.n, m = this.mass, G = this.G, eps2 = this.eps * this.eps;
      for (let i = 0; i < 2 * n; i++) acc[i] = 0;
      let evaluations = 0;
      if (method === 'barneshut' && n > 1) {
        const th = theta != null ? theta : 0.5;
        const tree = new BarnesHutTree(pos, m, n);
        this.lastTree = tree;
        for (let i = 0; i < n; i++) {
          const r = tree.accelerationAt(pos[2 * i], pos[2 * i + 1], th, this.eps, G, i);
          acc[2 * i] = r.ax; acc[2 * i + 1] = r.ay;
          evaluations += r.evaluations;
        }
      } else {
        this.lastTree = null;
        for (let i = 0; i < n; i++) {
          const xi = pos[2 * i], yi = pos[2 * i + 1], mi = m[i];
          let axi = 0, ayi = 0;
          for (let j = i + 1; j < n; j++) {
            const dx = pos[2 * j] - xi, dy = pos[2 * j + 1] - yi;
            const r2 = dx * dx + dy * dy + eps2;
            const inv = G / (r2 * Math.sqrt(r2));
            const fj = inv * m[j], fi = inv * mi;
            axi += fj * dx; ayi += fj * dy;
            acc[2 * j] -= fi * dx; acc[2 * j + 1] -= fi * dy;
            evaluations++;
          }
          acc[2 * i] += axi; acc[2 * i + 1] += ayi;
        }
      }
      this.stats.evaluations = evaluations;
      this.stats.method = method === 'barneshut' ? 'barneshut' : 'brute';
      if (acc === this.acc && pos === this.pos) this.accValid = true;
      return evaluations;
    }

    /** Einen Zeitschritt. integrator: 'euler' | 'leapfrog' | 'rk4'; method/theta wie computeAccelerations. */
    step(dt, integrator, method, theta) {
      const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const n2 = 2 * this.n;
      switch (integrator || 'leapfrog') {
        case 'euler': {
          this.computeAccelerations(method, theta);
          const pos = this.pos, vel = this.vel, acc = this.acc;
          for (let i = 0; i < n2; i++) { pos[i] += vel[i] * dt; vel[i] += acc[i] * dt; }
          this.accValid = false;
          break;
        }
        case 'leapfrog': {
          if (!this.accValid) this.computeAccelerations(method, theta);
          const self = this;
          const pos = this.pos.subarray(0, n2), vel = this.vel.subarray(0, n2), acc = this.acc.subarray(0, n2);
          Integrators.velocityVerlet(pos, vel, acc, function () { self.computeAccelerations(method, theta); return acc; }, dt);
          this.accValid = true;
          break;
        }
        case 'rk4': {
          const n = this.n;
          if (!this._rkState || this._rkState.length !== 2 * n2) {
            this._rkState = new Float64Array(2 * n2);
            this._rkDeriv = new Float64Array(2 * n2);
            this._rkAcc = new Float64Array(n2);
          }
          const st = this._rkState, dv = this._rkDeriv, ra = this._rkAcc;
          st.set(this.pos.subarray(0, n2), 0); st.set(this.vel.subarray(0, n2), n2);
          const self = this;
          let evals = 0;
          const deriv = function (s) {
            evals += self.computeAccelerations(method, theta, s.subarray(0, n2), ra);
            for (let i = 0; i < n2; i++) { dv[i] = s[n2 + i]; dv[n2 + i] = ra[i]; }
            return dv;
          };
          const next = Integrators.rk4(st, deriv, dt);
          this.pos.set(next.subarray(0, n2), 0); this.vel.set(next.subarray(n2), 0);
          this.stats.evaluations = evals;
          this.accValid = false;
          break;
        }
        default: throw new Error('Unbekannter Integrator: ' + integrator);
      }
      this.t += dt;
      this.steps++;
      const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      this.stats.stepMs = t1 - t0;
    }

    /** Energie: kinetisch, potentiell (mit Softening, konsistent zur Kraft) und gesamt. */
    energy() {
      const n = this.n, m = this.mass, pos = this.pos, vel = this.vel, G = this.G, eps2 = this.eps * this.eps;
      let kinetic = 0, potential = 0;
      for (let i = 0; i < n; i++) {
        kinetic += 0.5 * m[i] * (vel[2 * i] * vel[2 * i] + vel[2 * i + 1] * vel[2 * i + 1]);
        for (let j = i + 1; j < n; j++) {
          const dx = pos[2 * j] - pos[2 * i], dy = pos[2 * j + 1] - pos[2 * i + 1];
          potential -= G * m[i] * m[j] / Math.sqrt(dx * dx + dy * dy + eps2);
        }
      }
      return { kinetic, potential, total: kinetic + potential };
    }

    momentum() {
      let px = 0, py = 0;
      for (let i = 0; i < this.n; i++) { px += this.mass[i] * this.vel[2 * i]; py += this.mass[i] * this.vel[2 * i + 1]; }
      return { px, py };
    }

    centerOfMass() {
      let M = 0, x = 0, y = 0, vx = 0, vy = 0;
      for (let i = 0; i < this.n; i++) {
        const m = this.mass[i];
        M += m; x += m * this.pos[2 * i]; y += m * this.pos[2 * i + 1];
        vx += m * this.vel[2 * i]; vy += m * this.vel[2 * i + 1];
      }
      if (M === 0) return { x: 0, y: 0, vx: 0, vy: 0, mass: 0 };
      return { x: x / M, y: y / M, vx: vx / M, vy: vy / M, mass: M };
    }

    /** Achsenparallele Hülle aller Körper (für „Einpassen"). */
    bounds() {
      if (this.n === 0) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < this.n; i++) {
        const x = this.pos[2 * i], y = this.pos[2 * i + 1];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      return { minX, minY, maxX, maxY };
    }

    /** Größte Geschwindigkeit (für die Farbskala). */
    maxSpeed() {
      let s = 0;
      for (let i = 0; i < this.n; i++) s = Math.max(s, this.vel[2 * i] * this.vel[2 * i] + this.vel[2 * i + 1] * this.vel[2 * i + 1]);
      return Math.sqrt(s);
    }

    static fromPreset(preset) {
      const sim = new NBody({ G: preset.G, eps: preset.eps, capacity: Math.max(64, preset.bodies.length) });
      sim.load(preset.bodies);
      return sim;
    }
  }

  /* -------------------------------------------------------------- Presets */

  const PRESETS = [
    { id: 'sun-planets', name: 'Sonne + Planeten', random: false, countLabel: 'Planeten', min: 1, max: 12, defaultN: 8 },
    { id: 'binary', name: 'Doppelstern', random: false },
    { id: 'figure8', name: 'Drei-Körper Figur-8', random: false },
    { id: 'galaxy', name: 'Galaxie-Scheibe', random: true, min: 100, max: 2000, defaultN: 800 },
    { id: 'cloud', name: 'Zufallswolke', random: true, min: 10, max: 2000, defaultN: 300 },
    { id: 'empty', name: 'Leer (selbst zeichnen)', random: false }
  ];

  /** Chenciner–Montgomery-Anfangsbedingungen der Figur-8 (G = 1, m = 1). Periode ≈ 6.32591398. */
  const FIGURE8 = {
    period: 6.32591398,
    bodies: [
      { x: -0.97000436, y: 0.24308753, vx: 0.4662036850, vy: 0.4323657300, m: 1 },
      { x: 0.97000436, y: -0.24308753, vx: 0.4662036850, vy: 0.4323657300, m: 1 },
      { x: 0, y: 0, vx: -0.93240737, vy: -0.86473146, m: 1 }
    ]
  };

  /** Voreinstellung erzeugen: { id, G, eps, bodies, scale (halbe sichtbare Weltbreite), dt (empfohlen) }. */
  function makePreset(name, n, rng) {
    rng = rng || mulberry32(1);
    const G = 1;
    switch (name) {
      case 'sun-planets': {
        const count = Math.max(1, Math.min(12, Math.round(n || 8)));
        const M = 1;
        const bodies = [{ x: 0, y: 0, vx: 0, vy: 0, m: M }];
        let r = 1;
        for (let k = 0; k < count; k++) {
          const phi = rng() * 2 * Math.PI;
          const v = Math.sqrt(G * M / r);
          const m = 1e-4 * (0.3 + 3 * rng());
          bodies.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), vx: -v * Math.sin(phi), vy: v * Math.cos(phi), m });
          r *= 1.42;
        }
        // Gesamtimpuls null: Sonne bekommt die Gegenbewegung
        let px = 0, py = 0;
        for (let i = 1; i < bodies.length; i++) { px += bodies[i].m * bodies[i].vx; py += bodies[i].m * bodies[i].vy; }
        bodies[0].vx = -px / M; bodies[0].vy = -py / M;
        return { id: name, G, eps: 1e-3, bodies, scale: r / 1.42 * 1.25, dt: 0.005 };
      }
      case 'binary': {
        const m = 1, d = 1;
        const v = Math.sqrt(G * m / (4 * d));
        const bodies = [
          { x: -d, y: 0, vx: 0, vy: -v, m },
          { x: d, y: 0, vx: 0, vy: v, m }
        ];
        // ein paar leichte Planeten auf weiten Bahnen um beide Sterne
        const count = Math.max(0, Math.min(6, Math.round((n || 0) / 100)));
        for (let k = 0; k < count; k++) {
          const r = 4 + 1.5 * k, phi = rng() * 2 * Math.PI, vc = Math.sqrt(G * 2 * m / r);
          bodies.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), vx: -vc * Math.sin(phi), vy: vc * Math.cos(phi), m: 1e-4 });
        }
        return { id: name, G, eps: 1e-3, bodies, scale: count ? 4 + 1.5 * count : 2.6, dt: 0.005 };
      }
      case 'figure8':
        return { id: name, G, eps: 0, bodies: FIGURE8.bodies.map((b) => Object.assign({}, b)), scale: 1.7, dt: 0.005, period: FIGURE8.period };
      case 'galaxy': {
        const N = Math.max(10, Math.round(n || 800));
        const M = 50, R = 10, diskMass = 0.25 * M, mEach = diskMass / N;
        const bodies = [{ x: 0, y: 0, vx: 0, vy: 0, m: M }];
        for (let i = 0; i < N; i++) {
          const u = rng();
          const r = R * (0.08 + 0.92 * Math.sqrt(u));
          const phi = rng() * 2 * Math.PI;
          const enclosed = M + diskMass * (r / R) * (r / R);
          const v = Math.sqrt(G * enclosed / r) * (0.97 + 0.06 * rng());
          bodies.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), vx: -v * Math.sin(phi), vy: v * Math.cos(phi), m: mEach });
        }
        return { id: name, G, eps: 0.08, bodies, scale: R * 1.15, dt: 0.01 };
      }
      case 'cloud': {
        const N = Math.max(2, Math.round(n || 300));
        const R = 5, total = 10, mEach = total / N;
        const bodies = [];
        for (let i = 0; i < N; i++) {
          const r = R * Math.sqrt(rng()), phi = rng() * 2 * Math.PI;
          bodies.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), vx: 0.15 * (rng() - 0.5), vy: 0.15 * (rng() - 0.5), m: mEach });
        }
        return { id: name, G, eps: 0.05, bodies, scale: R * 1.3, dt: 0.002 };
      }
      case 'empty':
      default:
        return { id: 'empty', G, eps: 0.01, bodies: [], scale: 5, dt: 0.005 };
    }
  }

  function presetById(id) {
    return PRESETS.find((p) => p.id === id) || PRESETS[0];
  }

  return { NBody, BarnesHutTree, PRESETS, FIGURE8, INTEGRATORS, FORCE_METHODS, makePreset, presetById, mulberry32 };
}));
