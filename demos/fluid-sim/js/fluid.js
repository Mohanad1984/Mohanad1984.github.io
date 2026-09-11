/* fluid.js – Stable Fluids nach Jos Stam („Real-Time Fluid Dynamics for Games“, GDC 2003).
 * Reine Simulationslogik ohne DOM-Zugriff: läuft im Browser (global `FluidSim`) und in Node (module.exports).
 *
 * Konventionen
 *  - Raster N×N Zellen plus ein Rand von einer Zelle: alle Felder sind Float32Arrays der Länge (N+2)².
 *  - Zelle (i, j) mit 1 ≤ i, j ≤ N ist innen, i = 0 / N+1 bzw. j = 0 / N+1 sind Randzellen.
 *  - Das Gebiet ist das Einheitsquadrat [0,1]², eine Zelle hat die Kantenlänge h = 1/N.
 *    Geschwindigkeiten sind in Gebietseinheiten pro Zeiteinheit angegeben, d. h. eine Geschwindigkeit
 *    von 1 durchquert das Gebiet in einer Zeiteinheit (= dt·N Zellen pro Schritt).
 *  - Die Bildschirmachse zeigt nach unten (j wächst nach unten), Auftrieb wirkt daher in −v-Richtung.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FluidSim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ----------------------------------------------------------- Hilfsfunktionen */

  /** Linearer Übergang zwischen a und b. */
  function lerp(a, b, t) { return a + (b - a) * t; }

  /** Index der Zelle (i, j) in einem (N+2)²-Feld. */
  function IX(N, i, j) { return i + (N + 2) * j; }

  /**
   * Bilineare Interpolation eines (N+2)²-Feldes an der kontinuierlichen Position (x, y)
   * in Zellkoordinaten (Zellmittelpunkte liegen auf ganzen Zahlen). Die Position wird wie im
   * Paper auf [0.5, N+0.5] begrenzt, so dass höchstens die Randzellen mitgelesen werden.
   */
  function bilinear(field, N, x, y) {
    const W = N + 2;
    if (x < 0.5) x = 0.5; else if (x > N + 0.5) x = N + 0.5;
    if (y < 0.5) y = 0.5; else if (y > N + 0.5) y = N + 0.5;
    const i0 = Math.floor(x), j0 = Math.floor(y);
    const i1 = i0 + 1, j1 = j0 + 1;
    const s1 = x - i0, s0 = 1 - s1;
    const t1 = y - j0, t0 = 1 - t1;
    return s0 * (t0 * field[i0 + W * j0] + t1 * field[i0 + W * j1])
         + s1 * (t0 * field[i1 + W * j0] + t1 * field[i1 + W * j1]);
  }

  /**
   * Wirbelstärke (Rotation, z-Komponente) ω = ∂v/∂x − ∂u/∂y per zentralem Differenzenquotienten
   * in Zelleinheiten. Ergebnis: neues (N+2)²-Feld (oder `out`), Randzellen bleiben 0.
   */
  function curl(u, v, N, out) {
    const W = N + 2;
    const w = out || new Float32Array(W * W);
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const k = i + W * j;
        w[k] = 0.5 * ((v[k + 1] - v[k - 1]) - (u[k + W] - u[k - W]));
      }
    }
    return w;
  }

  /* ----------------------------------------------------------- Kernschritte (Stam) */

  /**
   * Randbedingungen setzen.
   *  b = 0: Kontinuität – Randzelle übernimmt den Wert der Nachbarzelle (Dichte, Druck, Divergenz)
   *  b = 1: horizontale Geschwindigkeit u wird an linker/rechter Wand gespiegelt (u[0,j] = −u[1,j])
   *  b = 2: vertikale Geschwindigkeit v wird an oberer/unterer Wand gespiegelt (v[i,0] = −v[i,1])
   * Die Spiegelung erzwingt eine verschwindende Normalgeschwindigkeit auf der Wand,
   * die Ecken erhalten den Mittelwert ihrer beiden Nachbarn.
   */
  function setBoundary(N, b, x) {
    const W = N + 2;
    for (let k = 1; k <= N; k++) {
      // linke/rechte Wand (i = 0 bzw. N+1) in Zeile k
      x[W * k] = b === 1 ? -x[W * k + 1] : x[W * k + 1];
      x[W * k + N + 1] = b === 1 ? -x[W * k + N] : x[W * k + N];
      // obere/untere Wand (j = 0 bzw. N+1) in Spalte k
      x[k] = b === 2 ? -x[k + W] : x[k + W];
      x[k + W * (N + 1)] = b === 2 ? -x[k + W * N] : x[k + W * N];
    }
    x[0] = 0.5 * (x[1] + x[W]);
    x[N + 1] = 0.5 * (x[N] + x[W + N + 1]);
    x[W * (N + 1)] = 0.5 * (x[W * (N + 1) + 1] + x[W * N]);
    x[W * (N + 1) + N + 1] = 0.5 * (x[W * (N + 1) + N] + x[W * N + N + 1]);
  }

  /**
   * Gauß-Seidel-Löser für das lineare Gleichungssystem  c·x[i,j] − a·Σ x[Nachbarn] = x0[i,j].
   * Wird für die implizite Diffusion (a = dt·diff·N², c = 1 + 4a) und für die Druck-Poisson-Gleichung
   * (a = 1, c = 4) verwendet. `omega` > 1 ergibt SOR (Überrelaxation), 1 ist klassisches Gauß-Seidel.
   */
  function linSolve(N, b, x, x0, a, c, iterations, omega) {
    const W = N + 2;
    const w = omega || 1;
    // Randzellen werden algebraisch eliminiert: ein Geist-Nachbar ist ±x[k] (Kopie bzw. Spiegelung) und wandert
    // damit in die Diagonale. So löst jeder Sweep exakt dasselbe System wie mit setBoundary, aber ohne den um eine
    // Iteration nachhinkenden Rand – Gauß-Seidel/SOR konvergieren dann wie in der Theorie.
    const sx = b === 1 ? -1 : 1, sy = b === 2 ? -1 : 1;
    const invDiag = new Float64Array(9);
    for (let s = -4; s <= 4; s++) invDiag[s + 4] = 1 / (c - a * s);
    for (let it = 0; it < iterations; it++) {
      for (let j = 1; j <= N; j++) {
        const up = j > 1, down = j < N;
        const sj = (up ? 0 : sy) + (down ? 0 : sy);
        const row = W * j;
        for (let i = 1; i <= N; i++) {
          const k = i + row;
          let nb = 0, s = sj;
          if (i > 1) nb += x[k - 1]; else s += sx;
          if (i < N) nb += x[k + 1]; else s += sx;
          if (up) nb += x[k - W];
          if (down) nb += x[k + W];
          const gs = (x0[k] + a * nb) * invDiag[s + 4];
          x[k] = w === 1 ? gs : x[k] + w * (gs - x[k]);
        }
      }
    }
    setBoundary(N, b, x);
  }

  /**
   * Diffusion (implizit, rückwärts in der Zeit, daher stabil für beliebige dt·diff):
   * x wird so bestimmt, dass x0 durch Rückwärtsdiffusion aus x entsteht.
   */
  function diffuse(N, b, x, x0, diff, dt, iterations) {
    const a = dt * diff * N * N;
    if (a === 0) { x.set(x0); setBoundary(N, b, x); return; }
    linSolve(N, b, x, x0, a, 1 + 4 * a, iterations, 1);
  }

  /**
   * Advektion (semi-Lagrange): jede Zelle verfolgt ihr Fluidpartikel um dt zurück und liest den Wert
   * dort bilinear ab. Dadurch kann kein neuer Extremwert entstehen – das Verfahren ist unbedingt stabil.
   */
  function advect(N, b, d, d0, u, v, dt) {
    const W = N + 2;
    const dt0 = dt * N;
    for (let j = 1; j <= N; j++) {
      let k = 1 + W * j;
      for (let i = 1; i <= N; i++, k++) {
        d[k] = bilinear(d0, N, i - dt0 * u[k], j - dt0 * v[k]);
      }
    }
    setBoundary(N, b, d);
  }

  /**
   * Projektion (Helmholtz-Hodge): Divergenz berechnen, Druck-Poisson-Gleichung ∇²p = ∇·u lösen,
   * Gradient abziehen → das Geschwindigkeitsfeld ist anschließend (näherungsweise) divergenzfrei.
   * p und div sind Arbeitsfelder, die überschrieben werden.
   */
  function project(N, u, v, p, div, iterations, omega) {
    const W = N + 2;
    const h = 1 / N;
    for (let j = 1; j <= N; j++) {
      let k = 1 + W * j;
      for (let i = 1; i <= N; i++, k++) {
        div[k] = -0.5 * h * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]);
        p[k] = 0;
      }
    }
    setBoundary(N, 0, div);
    setBoundary(N, 0, p);
    linSolve(N, 0, p, div, 1, 4, iterations, omega);
    const g = 0.5 / h;
    for (let j = 1; j <= N; j++) {
      let k = 1 + W * j;
      for (let i = 1; i <= N; i++, k++) {
        u[k] -= g * (p[k + 1] - p[k - 1]);
        v[k] -= g * (p[k + W] - p[k - W]);
      }
    }
    setBoundary(N, 1, u);
    setBoundary(N, 2, v);
  }

  /**
   * Maximale Divergenz |∂u/∂x + ∂v/∂y| über alle inneren Zellen, zentrale Differenzen in Gebietseinheiten
   * (dieselbe Diskretisierung, die `project` zu null zu bringen versucht).
   */
  function maxDivergence(N, u, v) {
    const W = N + 2;
    const g = 0.5 * N;
    let max = 0;
    for (let j = 1; j <= N; j++) {
      let k = 1 + W * j;
      for (let i = 1; i <= N; i++, k++) {
        const d = Math.abs(g * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]));
        if (d > max) max = d;
      }
    }
    return max;
  }

  /**
   * Wirbelverstärkung („vorticity confinement“, Fedkiw et al. 2001): kleine Wirbel, die die numerische
   * Diffusion sonst verschluckt, werden durch eine Kraft ε·(N × ω) mit N = ∇|ω| / |∇|ω|| aufgefrischt.
   */
  function confineVorticity(N, u, v, w, eps, dt) {
    if (eps <= 0) return;
    const W = N + 2;
    curl(u, v, N, w);
    const s = eps * dt * N;
    for (let j = 2; j < N; j++) {
      let k = 2 + W * j;
      for (let i = 2; i < N; i++, k++) {
        let nx = Math.abs(w[k + 1]) - Math.abs(w[k - 1]);
        let ny = Math.abs(w[k + W]) - Math.abs(w[k - W]);
        const len = Math.sqrt(nx * nx + ny * ny) + 1e-6;
        nx /= len; ny /= len;
        u[k] += s * ny * w[k];
        v[k] -= s * nx * w[k];
      }
    }
  }

  /* ----------------------------------------------------------- Fluid-Klasse */

  class Fluid {
    /**
     * @param {number} N Zellen je Richtung (innen), Felder haben (N+2)² Einträge
     * @param {object} [opts]
     *   channels     Anzahl Farbstoffkanäle (1 = Graustufen, 3 = RGB), Standard 1
     *   viscosity    kinematische Viskosität (Gebietseinheiten), Standard 0
     *   diffusion    Diffusionskonstante des Farbstoffs, Standard 0
     *   iterations   Gauß-Seidel-Iterationen (Diffusion und Druck), Standard 20
     *   omega        Überrelaxation der Druckgleichung (1 = Gauß-Seidel, bis ≈1.9 = SOR), Standard 1
     *   dissipation  Anteil, um den der Farbstoff je Schritt abklingt (0 … 1), Standard 0
     *   vorticity    Stärke der Wirbelverstärkung, Standard 0
     *   buoyancy     Auftrieb: Kraft in −v-Richtung proportional zur Farbstoffdichte, Standard 0
     */
    constructor(N, opts = {}) {
      if (!Number.isInteger(N) || N < 2) throw new RangeError('N muss eine ganze Zahl ≥ 2 sein');
      this.N = N;
      this.size = (N + 2) * (N + 2);
      this.channels = opts.channels === 3 ? 3 : 1;
      this.viscosity = opts.viscosity ?? 0;
      this.diffusion = opts.diffusion ?? 0;
      this.iterations = opts.iterations ?? 20;
      this.omega = opts.omega ?? 1;
      this.dissipation = opts.dissipation ?? 0;
      this.vorticity = opts.vorticity ?? 0;
      this.buoyancy = opts.buoyancy ?? 0;

      this.u = new Float32Array(this.size);
      this.v = new Float32Array(this.size);
      this.u0 = new Float32Array(this.size);
      this.v0 = new Float32Array(this.size);
      this.dens = [];
      this.dens0 = [];
      for (let c = 0; c < this.channels; c++) {
        this.dens.push(new Float32Array(this.size));
        this.dens0.push(new Float32Array(this.size));
      }
      this.curlField = new Float32Array(this.size);
      this.lastDivergenceBefore = 0;   // Divergenz vor der letzten Projektion (Diagnose)
      this.lastDivergence = 0;         // Divergenz nach der letzten Projektion
      this.steps = 0;
    }

    /** Index der Zelle (i, j). */
    IX(i, j) { return i + (this.N + 2) * j; }

    /** Erster Farbstoffkanal (Kompatibilität für Ein-Kanal-Nutzung). */
    get density() { return this.dens[0]; }

    /** Farbstoff `amount` in Zelle (x, y) des Kanals `channel` hinzufügen (Koordinaten werden gerundet und begrenzt). */
    addDensity(x, y, amount, channel = 0) {
      const k = this.cellIndex(x, y);
      if (k < 0) return;
      this.dens[channel][k] += amount;
    }

    /** Geschwindigkeit (du, dv) in Zelle (x, y) hinzufügen. */
    addVelocity(x, y, du, dv) {
      const k = this.cellIndex(x, y);
      if (k < 0) return;
      this.u[k] += du;
      this.v[k] += dv;
    }

    /** Index einer inneren Zelle aus (ggf. gebrochenen) Koordinaten, −1 wenn außerhalb. */
    cellIndex(x, y) {
      const i = Math.round(x), j = Math.round(y);
      if (i < 1 || i > this.N || j < 1 || j > this.N) return -1;
      return this.IX(i, j);
    }

    /** Ein Simulationsschritt: erst Geschwindigkeit (vel_step), dann Farbstoff (dens_step) – wie im Paper. */
    step(dt) {
      this.velStep(dt);
      this.densStep(dt);
      this.steps++;
      return this.steps;
    }

    /**
     * vel_step: Kräfte (Auftrieb, Wirbelverstärkung) → diffuse → project → advect → project.
     * Die Quellen (addVelocity) sind bereits ins Feld geschrieben; das Paper addiert sie hier per add_source.
     */
    velStep(dt) {
      const N = this.N;
      if (this.buoyancy !== 0) this.applyBuoyancy(dt);
      if (this.vorticity > 0) confineVorticity(N, this.u, this.v, this.curlField, this.vorticity, dt);

      this.swapVelocity();
      diffuse(N, 1, this.u, this.u0, this.viscosity, dt, this.iterations);
      diffuse(N, 2, this.v, this.v0, this.viscosity, dt, this.iterations);
      project(N, this.u, this.v, this.u0, this.v0, this.iterations, this.omega);

      this.swapVelocity();
      advect(N, 1, this.u, this.u0, this.u0, this.v0, dt);
      advect(N, 2, this.v, this.v0, this.u0, this.v0, dt);
      this.lastDivergenceBefore = maxDivergence(N, this.u, this.v);
      project(N, this.u, this.v, this.u0, this.v0, this.iterations, this.omega);
      this.lastDivergence = maxDivergence(N, this.u, this.v);
    }

    /** dens_step: diffuse → advect (→ Abklingen) für jeden Farbstoffkanal. */
    densStep(dt) {
      const N = this.N;
      const keep = 1 - Math.min(1, Math.max(0, this.dissipation));
      for (let c = 0; c < this.channels; c++) {
        const d = this.dens[c], d0 = this.dens0[c];
        diffuse(N, 0, d0, d, this.diffusion, dt, this.iterations);
        advect(N, 0, d, d0, this.u, this.v, dt);
        if (keep < 1) for (let k = 0; k < this.size; k++) d[k] *= keep;
      }
    }

    /** Auftrieb: Farbstoff (Summe aller Kanäle) treibt nach oben (−v). */
    applyBuoyancy(dt) {
      const f = this.buoyancy * dt;
      const v = this.v;
      for (let j = 1; j <= this.N; j++) {
        let k = 1 + (this.N + 2) * j;
        for (let i = 1; i <= this.N; i++, k++) {
          let rho = 0;
          for (let c = 0; c < this.channels; c++) rho += this.dens[c][k];
          v[k] -= f * rho;
        }
      }
    }

    swapVelocity() {
      let t = this.u; this.u = this.u0; this.u0 = t;
      t = this.v; this.v = this.v0; this.v0 = t;
    }

    /* Die Einzelschritte auf beliebigen Feldern – für Tests, Experimente und eigene Pipelines. */
    diffuse(b, x, x0, diff, dt, iterations = this.iterations) { diffuse(this.N, b, x, x0, diff, dt, iterations); }
    advect(b, d, d0, u, v, dt) { advect(this.N, b, d, d0, u, v, dt); }
    project(u = this.u, v = this.v, iterations = this.iterations) {
      project(this.N, u, v, this.u0, this.v0, iterations, this.omega);
    }
    setBoundary(b, x) { setBoundary(this.N, b, x); }

    /** Maximale Divergenz des aktuellen Geschwindigkeitsfeldes. */
    divergence() { return maxDivergence(this.N, this.u, this.v); }

    /** Wirbelstärke des aktuellen Feldes (Rotation), Randzellen 0. */
    curl() { return curl(this.u, this.v, this.N, this.curlField); }

    /** Gesamter Farbstoff über alle Kanäle und alle Zellen inkl. Rand (Erhaltungsgröße). */
    totalDensity(channel) {
      let sum = 0;
      const from = channel ?? 0, to = channel ?? this.channels - 1;
      for (let c = from; c <= to; c++) {
        const d = this.dens[c];
        for (let k = 0; k < this.size; k++) sum += d[k];
      }
      return sum;
    }

    /** Größte Geschwindigkeit |(u, v)| im Feld. */
    maxSpeed() {
      let m = 0;
      for (let k = 0; k < this.size; k++) {
        const s = this.u[k] * this.u[k] + this.v[k] * this.v[k];
        if (s > m) m = s;
      }
      return Math.sqrt(m);
    }

    /** Alles auf null setzen. */
    clear() {
      this.u.fill(0); this.v.fill(0); this.u0.fill(0); this.v0.fill(0);
      for (let c = 0; c < this.channels; c++) { this.dens[c].fill(0); this.dens0[c].fill(0); }
      this.curlField.fill(0);
      this.lastDivergence = 0;
      this.lastDivergenceBefore = 0;
      this.steps = 0;
    }
  }

  return { Fluid, lerp, bilinear, curl, IX, setBoundary, linSolve, diffuse, advect, project, maxDivergence };
});
