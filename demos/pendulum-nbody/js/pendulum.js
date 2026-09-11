/* pendulum.js – Doppelpendel: Bewegungsgleichungen, Energie, Integration, Voreinstellungen.
 * Reine Logik, ohne DOM. Läuft im Browser (globales Objekt `Pendulum`) und in Node (`module.exports`).
 *
 * Zustand: Float64Array [θ1, θ2, ω1, ω2]. Winkel werden von der Senkrechten (nach unten) aus gemessen,
 * positive Winkel nach rechts. Bildschirmkoordinaten: x nach rechts, y nach unten (Aufhängung im Ursprung). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./integrators.js'));
  else root.Pendulum = factory(root.Integrators);
}(typeof self !== 'undefined' ? self : this, function (Integrators) {
  'use strict';

  const DEG = Math.PI / 180;
  const TWO_PI = 2 * Math.PI;

  /** Winkeldifferenz a − b, auf (−π, π] normiert. */
  function angleDiff(a, b) {
    let d = (a - b) % TWO_PI;
    if (d > Math.PI) d -= TWO_PI;
    if (d <= -Math.PI) d += TWO_PI;
    return d;
  }

  const METHODS = ['euler', 'rk4', 'symplectic'];

  class DoublePendulum {
    constructor(params) {
      const p = params || {};
      this.m1 = p.m1 != null ? p.m1 : 1;
      this.m2 = p.m2 != null ? p.m2 : 1;
      this.l1 = p.l1 != null ? p.l1 : 1;
      this.l2 = p.l2 != null ? p.l2 : 1;
      this.g = p.g != null ? p.g : 9.81;
      this.state = new Float64Array(4);
      this.t = 0;
      this.steps = 0;
      this._deriv = (s) => this.derivatives(s);
      this._buf = new Float64Array(4);
    }

    /** Zustand setzen (Winkel in rad). Setzt Zeit und Schrittzähler zurück. */
    setState(theta1, theta2, omega1, omega2) {
      this.state[0] = theta1; this.state[1] = theta2;
      this.state[2] = omega1 || 0; this.state[3] = omega2 || 0;
      this.t = 0; this.steps = 0;
      return this;
    }

    /** Bewegungsgleichungen in Lagrange-Form (siehe README): liefert [ω1, ω2, α1, α2]. */
    derivatives(s) {
      const th1 = s[0], th2 = s[1], w1 = s[2], w2 = s[3];
      const m1 = this.m1, m2 = this.m2, l1 = this.l1, l2 = this.l2, g = this.g;
      const d = th1 - th2, sd = Math.sin(d), cd = Math.cos(d);
      const den = 2 * m1 + m2 - m2 * Math.cos(2 * d);
      const a1 = (-g * (2 * m1 + m2) * Math.sin(th1) - m2 * g * Math.sin(th1 - 2 * th2)
        - 2 * sd * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cd)) / (l1 * den);
      const a2 = (2 * sd * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(th1) + w2 * w2 * l2 * m2 * cd)) / (l2 * den);
      const out = this._buf;
      out[0] = w1; out[1] = w2; out[2] = a1; out[3] = a2;
      return out;
    }

    /** Energie: kinetisch, potentiell (Nullpunkt in der Ruhelage, also V ≥ 0) und gesamt. */
    energy(s) {
      s = s || this.state;
      const th1 = s[0], th2 = s[1], w1 = s[2], w2 = s[3];
      const m1 = this.m1, m2 = this.m2, l1 = this.l1, l2 = this.l2, g = this.g;
      const kinetic = 0.5 * (m1 + m2) * l1 * l1 * w1 * w1 + 0.5 * m2 * l2 * l2 * w2 * w2
        + m2 * l1 * l2 * w1 * w2 * Math.cos(th1 - th2);
      const potential = (m1 + m2) * g * l1 * (1 - Math.cos(th1)) + m2 * g * l2 * (1 - Math.cos(th2));
      return { kinetic, potential, total: kinetic + potential };
    }

    /** Maximal mögliche potentielle Energie – als Bezugsgröße für relative Fehler. */
    energyScale() {
      return 2 * ((this.m1 + this.m2) * this.g * this.l1 + this.m2 * this.g * this.l2);
    }

    /** Einen Zeitschritt ausführen. method: 'euler' | 'rk4' | 'symplectic'. */
    step(dt, method) {
      const f = this._deriv;
      let next;
      switch (method || 'rk4') {
        case 'euler': next = Integrators.euler(this.state, f, dt); break;
        case 'symplectic': next = Integrators.symplecticEuler(this.state, f, dt); break;
        case 'rk4': next = Integrators.rk4(this.state, f, dt); break;
        default: throw new Error('Unbekannter Integrator: ' + method);
      }
      this.state = next;
      this.t += dt;
      this.steps++;
      return next;
    }

    /** Kartesische Positionen beider Kugeln (Aufhängung im Ursprung, y nach unten). */
    positions(s) {
      s = s || this.state;
      const x1 = this.l1 * Math.sin(s[0]), y1 = this.l1 * Math.cos(s[0]);
      return { x1, y1, x2: x1 + this.l2 * Math.sin(s[1]), y2: y1 + this.l2 * Math.cos(s[1]) };
    }

    /** Winkel so setzen, dass Kugel `index` (1 oder 2) in Richtung des Punktes (x, y) zeigt; Geschwindigkeiten null.
     *  Wird beim Ziehen mit der Maus benutzt. */
    pointBobAt(index, x, y) {
      if (index === 1) {
        this.state[0] = Math.atan2(x, y);
      } else {
        const p = this.positions();
        this.state[1] = Math.atan2(x - p.x1, y - p.y1);
      }
      this.state[2] = 0; this.state[3] = 0;
      this.t = 0; this.steps = 0;
      return this;
    }

    clone() {
      const c = new DoublePendulum({ m1: this.m1, m2: this.m2, l1: this.l1, l2: this.l2, g: this.g });
      c.state.set(this.state);
      c.t = this.t; c.steps = this.steps;
      return c;
    }
  }

  /** Voreinstellungen (Winkel in Grad). */
  const PRESETS = [
    { id: 'classic', name: 'Klassisch (θ₁ = θ₂ = 90°)', theta1: 90, theta2: 90, omega1: 0, omega2: 0, m1: 1, m2: 1, l1: 1, l2: 1 },
    { id: 'small', name: 'Kleine Schwingung', theta1: 6, theta2: 9, omega1: 0, omega2: 0, m1: 1, m2: 1, l1: 1, l2: 1 },
    { id: 'chaos', name: 'Chaos', theta1: 120, theta2: -170, omega1: 0, omega2: 0, m1: 1, m2: 1, l1: 1, l2: 1 },
    { id: 'equal', name: 'Gleiche Massen', theta1: 100, theta2: 60, omega1: 0, omega2: 0, m1: 1, m2: 1, l1: 1, l2: 1 },
    { id: 'light', name: 'Leichtes Ende', theta1: 90, theta2: 90, omega1: 0, omega2: 0, m1: 2, m2: 0.2, l1: 1, l2: 0.8 }
  ];

  function presetById(id) {
    return PRESETS.find((p) => p.id === id) || PRESETS[0];
  }

  /** Neues Pendel aus einer Voreinstellung (optional mit abweichender Gravitation). */
  function fromPreset(preset, g) {
    const p = typeof preset === 'string' ? presetById(preset) : preset;
    const pend = new DoublePendulum({ m1: p.m1, m2: p.m2, l1: p.l1, l2: p.l2, g: g != null ? g : 9.81 });
    pend.setState(p.theta1 * DEG, p.theta2 * DEG, (p.omega1 || 0), (p.omega2 || 0));
    return pend;
  }

  /** Ensemble für die Chaos-Demo: n Kopien, deren θ1 sich um i·delta unterscheidet (Index 0 = Referenz). */
  function makeEnsemble(base, n, delta) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const c = base.clone();
      c.state[0] += i * delta;
      list.push(c);
    }
    return list;
  }

  /** Größte Winkelabweichung (θ1 oder θ2) eines Ensemble-Mitglieds von der Referenz (Index 0). */
  function maxSeparation(list) {
    if (!list.length) return 0;
    const ref = list[0].state;
    let max = 0;
    for (let i = 1; i < list.length; i++) {
      const s = list[i].state;
      max = Math.max(max, Math.abs(angleDiff(s[0], ref[0])), Math.abs(angleDiff(s[1], ref[1])));
    }
    return max;
  }

  return { DoublePendulum, PRESETS, METHODS, DEG, angleDiff, presetById, fromPreset, makeEnsemble, maxSeparation };
}));
