/* background.js – sanftes Licht als Seitenhintergrund, ohne Abhängigkeiten.
 *
 * Eine gedachte Lampe in Höhe h über der Seite beleuchtet Karopapier und Kartenränder nach dem
 * Abstandsgesetz I = I₀ · h² / (r² + h²). Sie folgt dem Mauszeiger; ohne Maus steht sie oben auf
 * der Gegenseite des Textes. Gezeichnet wird nur, solange sich etwas ändert, im Ruhezustand also
 * gar nicht. Bei prefers-reduced-motion folgt das Licht direkt, ohne Nachlauf.
 * Farben hängen vom Theme ab (Ereignis "themechange" aus js/ui.js). */
(function () {
  'use strict';

  var canvas = document.getElementById('bg-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d'), root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var cards = document.querySelectorAll('.card:not(.gallery__card)');
  var H0 = 170;                                            // Lampenhöhe h in px
  var GRID = 32;                                           // Rasterweite wie in css/style.css
  var REACH = 1000;                                        // Reichweite des Verlaufs in px
  var STOPS = [0, 40, 80, 120, 170, 230, 300, 400, 540, 720, REACH];
  var lamp = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, mouse = false, raf = 0;

  function level(r, gain) { return (gain * H0 * H0 / (r * r + H0 * H0)).toFixed(3); }

  function radial(rgb, gain) {
    var g = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, REACH);
    STOPS.forEach(function (r) { g.addColorStop(r / REACH, 'rgba(' + rgb + ',' + level(r, gain) + ')'); });
    return g;
  }

  function draw() {
    var light = root.getAttribute('data-theme') === 'light', i;
    var w = window.innerWidth, h = window.innerHeight, rgb = light ? '3,105,161' : '186,230,253';
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = radial(light ? '3,105,161' : '56,189,248', 0.12);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = radial(rgb, 0.18);
    for (i = 0; i < w; i += GRID) ctx.fillRect(i, 0, 1, h);
    for (i = h - 1; i >= 0; i -= GRID) ctx.fillRect(0, i, w, 1);
    Array.prototype.forEach.call(cards, function (c) {
      var b = c.getBoundingClientRect();
      if (b.bottom < 0 || b.top > h) return;
      c.style.setProperty('--card-light', 'radial-gradient(circle at ' + (lamp.x - b.left).toFixed(1) + 'px ' +
        (lamp.y - b.top).toFixed(1) + 'px,' + STOPS.map(function (r) { return 'rgba(' + rgb + ',' + level(r, 1) + ') ' + r + 'px'; }).join(',') + ')');
    });
  }

  function home() {
    goal.x = window.innerWidth * (root.dir === 'rtl' ? 0.25 : 0.75);
    goal.y = window.innerHeight * 0.45;
  }

  function frame() {
    raf = 0;
    var k = reduce.matches ? 1 : 0.12, dx = goal.x - lamp.x, dy = goal.y - lamp.y;
    if (Math.abs(dx) + Math.abs(dy) < 0.5) k = 1;
    lamp.x += dx * k; lamp.y += dy * k;
    draw();
    if (k !== 1) request();
  }
  function request() { if (!raf) raf = requestAnimationFrame(frame); }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    mouse = true; goal.x = e.clientX; goal.y = e.clientY; request();
  });
  document.addEventListener('mouseleave', function () { mouse = false; home(); request(); });
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { if (!mouse) home(); request(); });
  document.addEventListener('themechange', request);

  home();
  lamp.x = goal.x; lamp.y = goal.y;
  draw();
}());
