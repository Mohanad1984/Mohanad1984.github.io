(function () {
  'use strict';
  var N = 400, circles, count, time, trail, mine = null, drawing = null, api;
  function param(f) { var p = []; for (var i = 0; i < 300; i++) p.push(f(2 * Math.PI * i / 300)); return p; }
  var SHAPES = {
    heart: param(function (a) { return [16 * Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }),
    pi: [[-10, -9], [11, -9], [11, -5], [6, -5], [6, 5], [7, 7], [9, 7], [10, 5], [11, 5], [10, 10], [5, 11], [2, 8], [2, -5], [-3, -5], [-4, 4], [-7, 11], [-10, 11], [-7, 3], [-6, -5], [-10, -5]],
    star: Array.from({ length: 10 }, function (_, i) { var r = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; }),
    flower: param(function (a) { var r = 8 + 4 * Math.cos(6 * a); return [r * Math.cos(a), r * Math.sin(a)]; })
  };
  /* Figur mittig auf Größe 2 × 2 bringen, damit sie in jede Bühne passt */
  function normalise(p) {
    var xs = p.map(function (q) { return q[0]; }), ys = p.map(function (q) { return q[1]; });
    var a = Math.min.apply(0, xs), b = Math.max.apply(0, xs), c = Math.min.apply(0, ys), d = Math.max.apply(0, ys), s = 2 / Math.max(b - a, d - c, 1e-6);
    return p.map(function (q) { return [(q[0] - (a + b) / 2) * s, (q[1] - (c + d) / 2) * s]; });
  }
  function reset() {
    var shape = mine || SHAPES[api.value('shape')];
    circles = Logic.dft(Logic.resample(normalise(shape), N));
    time = 0; trail = [];
  }
  function howMany() { return Math.max(1, Math.round(Math.pow(api.value('count') / 100, 2) * 150)); }
  function tip() { var c = Logic.chain(circles, count, time); return c[c.length - 1]; }
  Algo.start({
    category: 'mathe-demo', aspect: function (w) { return w < 600 ? 1 : .56; }, noStep: true,
    speed: { min: 15, max: 400, value: 110 },
    controls: [
      { id: 'shape', type: 'select', value: 'heart', options: [['heart', 'heart'], ['pi', 'pi'], ['star', 'star'], ['flower', 'flower']] },
      { id: 'count', type: 'range', min: 1, max: 100, value: 45, live: true }
    ],
    init: function (a) {
      api = a; count = howMany();
      document.querySelector('select').addEventListener('change', function () { mine = null; reset(); api.play(); });
    },
    reset: reset,
    step: function () {
      count = howMany(); time += 1 / N; trail.push(tip());
      if (trail.length > N) trail.shift();
    },
    status: function () { return [['circles', count]]; },
    draw: function (g, w, h, c) {
      var s = Math.min(w, h) * .39, X = function (p) { return w / 2 + p[0] * s; }, Y = function (p) { return h / 2 + p[1] * s; };
      g.lineJoin = g.lineCap = 'round';
      if (drawing) {
        g.strokeStyle = c.accent2; g.lineWidth = 3; g.beginPath();
        drawing.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
        return;
      }
      if (howMany() !== count) { count = howMany(); trail = []; }
      var ch = Logic.chain(circles, count, time), i;
      g.lineWidth = 1;
      for (i = 0; i < ch.length - 1; i++) {
        var r = circles[i + 1].r * s; if (r < .6) continue;
        g.strokeStyle = c.accent; g.globalAlpha = .38; g.beginPath(); g.arc(X(ch[i]), Y(ch[i]), r, 0, 7); g.stroke(); g.globalAlpha = 1;
      }
      g.strokeStyle = c.muted; g.beginPath();
      ch.forEach(function (p, k) { if (k) g.lineTo(X(p), Y(p)); else g.moveTo(X(p), Y(p)); }); g.stroke();
      g.lineWidth = 3.5; g.lineCap = 'butt'; g.strokeStyle = c.accent2;
      for (i = 1; i < trail.length; i++) {
        g.globalAlpha = .15 + .85 * i / trail.length; g.beginPath(); g.moveTo(X(trail[i - 1]), Y(trail[i - 1])); g.lineTo(X(trail[i]), Y(trail[i])); g.stroke();
      }
      g.globalAlpha = 1; var e = ch[ch.length - 1];
      g.fillStyle = c.text; g.beginPath(); g.arc(X(e), Y(e), 5, 0, 7); g.fill();
    },
    pointer: function (kind, x, y, w, h, down) {
      if (kind === 'down') { drawing = [[x, y]]; api.pause(); }
      else if (kind === 'move' && drawing && down) {
        var l = drawing[drawing.length - 1]; if (Math.hypot(l[0] - x, l[1] - y) > 3) drawing.push([x, y]);
      } else if (kind === 'up' && drawing) {
        if (drawing.length > 8) { mine = drawing; reset(); }
        drawing = null; api.play();
      }
    },
    code: `
// Splits a drawing into rotating circles
Complex[] Circles(Complex[] points)
{
    int n = points.Length;
    var circles = new Complex[n];
    for (int k = 0; k < n; k++)
    {
        for (int j = 0; j < n; j++)
        {
            double angle = -2 * Math.PI * k * j / n;
            circles[k] += points[j]
                * Complex.FromPolarCoordinates(1, angle);
        }
        circles[k] /= n;   // size and starting angle
    }
    return circles;
}`,
    texts: {
      de: { title: 'Zeichnen mit Kreisen', lead: 'Kreise, die sich auf Kreisen drehen, zeichnen jede beliebige Figur – auch deine eigene.', hint: 'Zeichne mit Maus oder Finger eine Figur auf die Fläche. Sobald du loslässt, zeichnen die Kreise sie nach.',
        shape: 'Figur', heart: 'Herz', pi: 'Buchstabe π', star: 'Stern', flower: 'Blume', count: 'Anzahl der Kreise', circles: 'Kreise:',
        how: ['Jeder Kreis dreht sich gleichmäßig, manche langsam, manche schnell.', 'Der Mittelpunkt jedes Kreises sitzt auf dem Rand des vorigen. Am letzten hängt der Stift.', 'Mit wenigen Kreisen entsteht nur eine grobe Form, mit jedem weiteren kommen feinere Details dazu.'],
        why: 'Diese Idee stammt von Joseph Fourier. Sie steckt heute in MP3-Musik, JPEG-Bildern und der Mobilfunktechnik.' },
      en: { title: 'Drawing with circles', lead: 'Circles rotating on circles can draw any shape you like – including your own.', hint: 'Draw a shape on the canvas with the mouse or a finger. As soon as you let go, the circles redraw it.',
        shape: 'Shape', heart: 'Heart', pi: 'Letter π', star: 'Star', flower: 'Flower', count: 'Number of circles', circles: 'Circles:',
        how: ['Every circle turns at a steady speed, some slowly, some quickly.', 'The centre of each circle sits on the rim of the previous one. The pen is attached to the last.', 'A few circles give only a rough outline; every further circle adds finer detail.'],
        why: 'The idea goes back to Joseph Fourier. Today it is at work in MP3 music, JPEG images and mobile communications.' },
      ar: { title: 'الرسم بالدوائر', lead: 'دوائر تدور فوق دوائر تستطيع رسم أي شكل، حتى الشكل الذي ترسمه أنت.', hint: 'ارسم شكلاً على اللوحة بالفأرة أو بإصبعك، وحين ترفع يدك ستعيد الدوائر رسمه.',
        shape: 'الشكل', heart: 'قلب', pi: 'الحرف π', star: 'نجمة', flower: 'زهرة', count: 'عدد الدوائر', circles: 'الدوائر:',
        how: ['كل دائرة تدور بسرعة ثابتة، بعضها بطيء وبعضها سريع.', 'مركز كل دائرة يقع على محيط الدائرة التي قبلها، والقلم مثبّت على الأخيرة.', 'الدوائر القليلة تعطي شكلاً تقريبياً، وكل دائرة إضافية تضيف تفاصيل أدق.'],
        why: 'صاحب الفكرة هو جوزيف فورييه، وهي مستخدمة اليوم في موسيقى MP3 وصور JPEG والاتصالات الخلوية.' }
    }
  });
}());
