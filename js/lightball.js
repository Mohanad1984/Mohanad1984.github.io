/* lightball.js – Lichtkugel im Kopfbereich der Startseiten, ohne Abhängigkeiten.
 *
 * 900 Punkte liegen gleichmäßig auf einer Kugel (Fibonacci-Verteilung: Höhe y gleichmäßig,
 * Drehung je Punkt um den goldenen Winkel 137,5°). Helligkeit nach Lambert: max(0, n · l),
 * die Lichtrichtung l folgt dem Mauszeiger. Farbe von Himmelblau (Schatten) bis Bernstein (Licht).
 *
 * Verhalten: Pause außerhalb des Bildes und bei verstecktem Tab. Bei prefers-reduced-motion dreht
 * sich die Kugel nicht, das Licht folgt aber weiter der Maus. */
(function () {
  'use strict';

  var stage = document.querySelector('.lightball'), canvas = stage && stage.querySelector('canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d'), root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var N = 900, GOLDEN = Math.PI * (3 - Math.sqrt(5)), TILT = 0.38, SPIN = 0.16;   // SPIN in rad/s
  var PAD = 60;                                            // Rand der Zeichenfläche für den Lichtschein, wie in css/style.css
  var REST = { x: -0.55, y: -0.6, z: 0.58 };               // Licht von links oben, solange keine Maus da ist
  var w = 0, h = 0, R = 0, light = false, visible = true, raf = 0, last = 0, angle = 0.5;
  var L = { x: REST.x, y: REST.y, z: REST.z }, goal = REST;
  var pts = [], sprites = {}, i;
  for (i = 0; i < N; i++) { var py = 1 - 2 * (i + 0.5) / N; pts.push({ y: py, r: Math.sqrt(1 - py * py), a: i * GOLDEN }); }

  /* u = 0 Bernstein … 1 Himmelblau */
  function mix(u) {
    var a = light ? [180, 83, 9] : [251, 170, 40], m = light ? [130, 80, 120] : [255, 240, 214], b = light ? [3, 105, 161] : [56, 189, 248];
    var p = u < 0.45 ? a : m, q = u < 0.45 ? m : b, k = u < 0.45 ? u / 0.45 : (u - 0.45) / 0.55;
    return [0, 1, 2].map(function (c) { return Math.round(p[c] + (q[c] - p[c]) * k); }).join(',');
  }
  /* Vorgerenderte Leuchtpunkte in 32 Farbstufen: ein Bild je Punkt statt eines Verlaufs je Punkt */
  function sprite(u) {
    var k = Math.round(u * 31);
    if (sprites[k]) return sprites[k];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d'), rgb = mix(k / 31), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(' + (light ? rgb : '255,255,255') + ',1)');
    r.addColorStop(0.16, 'rgba(' + rgb + ',1)');
    r.addColorStop(0.26, 'rgba(' + rgb + ',' + (light ? 0.1 : 0.17) + ')');
    r.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (sprites[k] = c);
  }

  function measure() {
    var d = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight; R = (Math.min(w, h) - 2 * PAD) / 2;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function draw() {
    if (R <= 0) return;
    var cx = w / 2, cy = h / 2, ct = Math.cos(TILT), st = Math.sin(TILT);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h);
    if (!light) {
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(cx + L.x * R * 0.3, cy + L.y * R * 0.3, 0, cx, cy, R + PAD);
      g.addColorStop(0, 'rgba(56,189,248,.2)'); g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    for (var k = 0; k < N; k++) {
      var p = pts[k], x = p.r * Math.cos(p.a + angle), z0 = p.r * Math.sin(p.a + angle);
      var y = p.y * ct - z0 * st, z = p.y * st + z0 * ct;             // Achse zum Betrachter geneigt
      var lit = Math.max(0, x * L.x + y * L.y + z * L.z), front = (z + 1) / 2;
      var s = (1.2 + 1.7 * front + 1.5 * lit * front) * (R / 190) * 4;
      ctx.globalAlpha = Math.min(1, z < 0 ? 0.1 + 0.12 * front : 0.3 + 0.75 * lit);
      ctx.drawImage(sprite(1 - 0.95 * Math.pow(lit, 1.4)), cx + x * R - s, cy + y * R - s, 2 * s, 2 * s);
    }
  }

  function frame(t) {
    raf = 0;
    var still = reduce.matches, dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60, k = still ? 1 : 1 - Math.pow(0.88, dt * 60);
    last = t;
    if (!still) angle += SPIN * dt;
    L.x += (goal.x - L.x) * k; L.y += (goal.y - L.y) * k; L.z += (goal.z - L.z) * k;
    draw();
    if (!still) request();
  }
  function request() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  function resume() { last = 0; request(); }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || !visible) return;
    var b = canvas.getBoundingClientRect(), x = (e.clientX - b.left - w / 2) / (R * 1.3), y = (e.clientY - b.top - h / 2) / (R * 1.3), q = Math.sqrt(x * x + y * y + 0.64);
    goal = { x: x / q, y: y / q, z: 0.8 / q }; request();
  });
  document.addEventListener('mouseleave', function () { goal = REST; request(); });
  document.addEventListener('visibilitychange', resume);
  document.addEventListener('themechange', theme);
  window.addEventListener('resize', function () { measure(); draw(); });
  if (reduce.addEventListener) reduce.addEventListener('change', resume);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[en.length - 1].isIntersecting; if (visible) resume(); }).observe(stage);

  function theme() { light = root.getAttribute('data-theme') === 'light'; sprites = {}; draw(); }
  measure(); theme(); resume();
}());
