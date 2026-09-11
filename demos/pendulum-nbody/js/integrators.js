/* integrators.js – generische numerische Integratoren für Systeme gewöhnlicher Differentialgleichungen.
 * Reine Logik, ohne DOM. Läuft im Browser (globales Objekt `Integrators`) und in Node (`module.exports`).
 *
 * Konventionen:
 *  - `state` ist ein Float64Array (oder Array) der Länge n, `deriv(state)` liefert dstate/dt gleicher Länge.
 *    `deriv` darf einen internen Puffer wiederverwenden – die Integratoren kopieren, was sie länger brauchen.
 *  - Für die symplektischen Verfahren gilt die Aufteilung state = [q_1..q_k, v_1..v_k] (Orte, dann Geschwindigkeiten). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Integrators = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Explizites Euler-Verfahren (1. Ordnung): y_{n+1} = y_n + dt·f(y_n). */
  function euler(state, deriv, dt) {
    const n = state.length, d = deriv(state), out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = state[i] + dt * d[i];
    return out;
  }

  /** Klassisches Runge-Kutta-Verfahren 4. Ordnung. */
  function rk4(state, deriv, dt) {
    const n = state.length, tmp = new Float64Array(n), out = new Float64Array(n);
    const k1 = Float64Array.from(deriv(state));
    for (let i = 0; i < n; i++) tmp[i] = state[i] + 0.5 * dt * k1[i];
    const k2 = Float64Array.from(deriv(tmp));
    for (let i = 0; i < n; i++) tmp[i] = state[i] + 0.5 * dt * k2[i];
    const k3 = Float64Array.from(deriv(tmp));
    for (let i = 0; i < n; i++) tmp[i] = state[i] + dt * k3[i];
    const k4 = deriv(tmp);
    const h6 = dt / 6;
    for (let i = 0; i < n; i++) out[i] = state[i] + h6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    return out;
  }

  /** Semi-implizites (symplektisches) Euler-Verfahren: erst v_{n+1} = v_n + dt·a(q_n, v_n), dann q_{n+1} = q_n + dt·v_{n+1}.
   *  Erwartet state = [q..., v...] mit gerader Länge. Erhält die Phasenraum-Fläche, daher bleibt der Energiefehler beschränkt. */
  function symplecticEuler(state, deriv, dt) {
    const n = state.length;
    if (n % 2 !== 0) throw new Error('symplecticEuler: state muss die Form [q..., v...] mit gerader Länge haben');
    const k = n / 2, d = deriv(state), out = new Float64Array(n);
    for (let i = 0; i < k; i++) {
      out[k + i] = state[k + i] + dt * d[k + i];
      out[i] = state[i] + dt * out[k + i];
    }
    return out;
  }

  let scratch = new Float64Array(0);

  /** Velocity-Verlet (Leapfrog, 2. Ordnung, symplektisch). Arbeitet IN PLACE auf pos/vel/acc.
   *  `acc` muss die Beschleunigung zu `pos` enthalten (oder null sein – dann wird sie berechnet).
   *  `accelFn(pos)` liefert die Beschleunigung (darf einen Puffer wiederverwenden, auch `acc` selbst).
   *  Gibt `acc` zurück, gefüllt mit der neuen Beschleunigung. */
  function velocityVerlet(pos, vel, acc, accelFn, dt) {
    const n = pos.length;
    if (!acc) { acc = new Float64Array(n); acc.set(accelFn(pos)); }
    if (scratch.length < n) scratch = new Float64Array(n);
    const old = scratch;
    for (let i = 0; i < n; i++) old[i] = acc[i];
    const hdt2 = 0.5 * dt * dt;
    for (let i = 0; i < n; i++) pos[i] += vel[i] * dt + old[i] * hdt2;
    const next = accelFn(pos);
    const hdt = 0.5 * dt;
    for (let i = 0; i < n; i++) vel[i] += (old[i] + next[i]) * hdt;
    if (next !== acc) acc.set(next);
    return acc;
  }

  /** Verfahrensordnung – für Anzeigen und Tests. */
  const ORDER = { euler: 1, symplectic: 1, leapfrog: 2, rk4: 4 };

  return { euler, rk4, symplecticEuler, velocityVerlet, leapfrog: velocityVerlet, ORDER };
}));
