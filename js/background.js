/* background.js – Partikelnetz als Seitenhintergrund, ohne Abhängigkeiten.
 *
 * Schlanke Fassung der Ideen aus dem eigenen Projekt „Particle Network“
 * (C:\dev\ParticleNetwork, js/particles.js): Geschwindigkeiten in px/s und dt-basierte
 * Bewegung (60 Hz und 144 Hz ergeben dieselben Bahnen), Linien-Deckkraft α = 1 − d/d_max,
 * Mauskraft F = R / max(d, d_min) als eigener Schubvektor, der mit Reibung f^(60·dt) zerfällt.
 *
 * Verhalten: 80–110 Partikel je nach Fläche, Linien unter 130 px, DPR-bewusst, resize-sicher,
 * Pause bei verstecktem Tab, komplett aus bei prefers-reduced-motion. Der Zeiger zieht nahe
 * Partikel sanft an. Farbe kommt aus --accent (reagiert auf das Ereignis "themechange"). */
(function () {
  'use strict';

  var canvas = document.getElementById('bg-canvas');
  if (!canvas || !canvas.getContext) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce && reduce.matches) { canvas.hidden = true; return; }

  var ctx = canvas.getContext('2d');
  var LINK = 130;          // d_max in px
  var SPEED = 26;          // Betrag der freien Fluggeschwindigkeit in px/s (± 50 %)
  var MOUSE_R = 170;       // Wirkradius des Zeigers in px
  var MOUSE_GAIN = 900;    // Verstärkung des Mausschubs in px/s²
  var FRICTION = 0.94;     // Reibung pro Frame bei 60 Hz
  var MAX_PUSH = 90;       // Deckel für den Mausschub in px/s
  var DOT_ALPHA = 0.75, LINE_ALPHA = 0.32;

  var w = 0, h = 0, dpr = 1, n = 0;
  var pos = new Float32Array(0), vel = new Float32Array(0), push = new Float32Array(0), rad = new Float32Array(0);
  var mouse = { x: 0, y: 0, on: false };
  var rgb = '56,189,248';
  var last = 0, raf = 0;

  function readColor() {
    var v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(v);
    if (m) rgb = parseInt(m[1].slice(0, 2), 16) + ',' + parseInt(m[1].slice(2, 4), 16) + ',' + parseInt(m[1].slice(4, 6), 16);
  }

  function targetCount() {
    return Math.round(Math.min(110, Math.max(80, (w * h) / 11000)));
  }

  function spawn(i) {
    rad[i] = 1.4 + Math.random() * 1.4;
    pos[2 * i] = Math.random() * w;
    pos[2 * i + 1] = Math.random() * h;
    var a = Math.random() * Math.PI * 2, s = SPEED * (0.5 + Math.random());
    vel[2 * i] = Math.cos(a) * s;
    vel[2 * i + 1] = Math.sin(a) * s;
    push[2 * i] = 0; push[2 * i + 1] = 0;
  }

  function grow(arr, len) { var b = new Float32Array(len); b.set(arr.subarray(0, Math.min(arr.length, len))); return b; }

  function resize() {
    var ow = w, oh = h;
    w = window.innerWidth; h = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var m = targetCount();
    if (m !== n) { pos = grow(pos, 2 * m); vel = grow(vel, 2 * m); push = grow(push, 2 * m); rad = grow(rad, m); }
    // Bestehende Partikel proportional mitskalieren, neue frisch würfeln
    var sx = ow > 0 ? w / ow : 1, sy = oh > 0 ? h / oh : 1;
    for (var i = 0; i < m; i++) {
      if (i < n && ow > 0) { pos[2 * i] *= sx; pos[2 * i + 1] *= sy; } else spawn(i);
    }
    n = m;
  }

  function step(dt) {
    var ff = Math.pow(FRICTION, dt * 60);
    for (var i = 0; i < n; i++) {
      var ix = 2 * i, iy = ix + 1;
      var x = pos[ix], y = pos[iy], px = push[ix], py = push[iy];
      if (mouse.on) {                           // sanfte Anziehung zum Zeiger
        var dx = mouse.x - x, dy = mouse.y - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < MOUSE_R && d > 1) {
          var F = (MOUSE_R / Math.max(d, 24)) * (1 - d / MOUSE_R);   // R/max(d, d_min), am Rand ausgeblendet
          px += dx / d * F * MOUSE_GAIN * dt;
          py += dy / d * F * MOUSE_GAIN * dt;
          var mag = Math.sqrt(px * px + py * py);
          if (mag > MAX_PUSH) { px *= MAX_PUSH / mag; py *= MAX_PUSH / mag; }
        }
      }
      px *= ff; py *= ff;                       // Reibung, bildratenunabhängig
      x += (vel[ix] + px) * dt; y += (vel[iy] + py) * dt;
      if (x < 0) { x = 0; vel[ix] = Math.abs(vel[ix]); px = Math.abs(px); }
      else if (x > w) { x = w; vel[ix] = -Math.abs(vel[ix]); px = -Math.abs(px); }
      if (y < 0) { y = 0; vel[iy] = Math.abs(vel[iy]); py = Math.abs(py); }
      else if (y > h) { y = h; vel[iy] = -Math.abs(vel[iy]); py = -Math.abs(py); }
      pos[ix] = x; pos[iy] = y; push[ix] = px; push[iy] = py;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (var a = 0; a < n; a++) {
      var ax = pos[2 * a], ay = pos[2 * a + 1];
      for (var b = a + 1; b < n; b++) {
        var dx = ax - pos[2 * b], dy = ay - pos[2 * b + 1], d2 = dx * dx + dy * dy;
        if (d2 >= LINK * LINK) continue;
        var alpha = (1 - Math.sqrt(d2) / LINK) * LINE_ALPHA;      // α = 1 − d/d_max
        ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pos[2 * b], pos[2 * b + 1]); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(' + rgb + ',' + DOT_ALPHA + ')';
    for (var i = 0; i < n; i++) {
      ctx.beginPath(); ctx.arc(pos[2 * i], pos[2 * i + 1], rad[i], 0, Math.PI * 2); ctx.fill();
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    step(dt); draw();
  }

  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType !== 'touch'; });
  window.addEventListener('pointerleave', function () { mouse.on = false; });
  document.addEventListener('mouseleave', function () { mouse.on = false; });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  document.addEventListener('themechange', readColor);
  if (reduce && reduce.addEventListener) reduce.addEventListener('change', function (e) { if (e.matches) { stop(); canvas.hidden = true; } else { canvas.hidden = false; start(); } });

  readColor();
  resize();
  start();
}());
