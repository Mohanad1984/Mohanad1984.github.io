(function () {
  'use strict';
  var pegs, n, moves, solver, anim, picked, denied = 0, api;
  function solved() { return pegs[2].length === n; }
  function shift(from, to, now) { anim = { disc: pegs[to][pegs[to].length - 1], from: from, to: to, t0: now, h0: pegs[from].length, h1: pegs[to].length - 1 }; }
  Algo.start({
    aspect: function (w) { return w < 600 ? .7 : .45; }, speed: { min: .5, max: 30, value: 1.8 },
    controls: [{ id: 'discs', type: 'select', value: 4, options: [3, 4, 5, 6, 7, 8].map(function (k) { return [k, k]; }) }],
    init: function (a) { api = a; },
    reset: function () { n = Number(api.value('discs')); pegs = [[], [], []]; for (var d = n; d; d--) pegs[0].push(d); moves = 0; solver = null; anim = null; picked = -1; },
    step: function () {
      picked = -1;
      if (!solver) solver = Logic.hanoi(pegs, n, 2);
      var r = solver.next();
      if (r.done) return false;
      moves++; shift(r.value.from, r.value.to, performance.now());
      return !solved();
    },
    status: function () { var s = [['moves', moves], ['best', Math.pow(2, n) - 1]]; if (solved()) s.push(['done', null]); return s; },
    draw: function (g, w, h, c, now) {
      var base = h - 34, dh = Math.min((h - 110) / n, 34), pw = w / 3, max = pw * .86, dur = Math.min(450, 800 / api.speed());
      function disc(d, x, y, up) {
        var dw = max * (.28 + .72 * d / n);
        g.fillStyle = Algo.hue((d - 1) / Math.max(1, n - 1)); g.beginPath();
        if (g.roundRect) g.roundRect(x - dw / 2, y - dh + 2, dw, dh - 3, 8); else g.rect(x - dw / 2, y - dh + 2, dw, dh - 3);
        g.fill(); if (up) { g.strokeStyle = c.accent2; g.lineWidth = 3; g.stroke(); }
      }
      g.fillStyle = c.soft; g.fillRect(w * .02, base, w * .96, 10);
      for (var p = 0; p < 3; p++) {
        var x = pw * (p + .5);
        g.fillStyle = now - denied < 350 && p === picked ? c.bad : c.soft; g.fillRect(x - 5, base - n * dh - 22, 10, n * dh + 22);
        pegs[p].forEach(function (d, i) {
          if (anim && anim.disc === d && now - anim.t0 < dur) return;
          var up = p === picked && i === pegs[p].length - 1;
          disc(d, x, base - i * dh - (up ? 14 : 0), up);
        });
      }
      if (anim && now - anim.t0 < dur) {
        var f = (now - anim.t0) / dur, top = base - n * dh - 34, X0 = pw * (anim.from + .5), X1 = pw * (anim.to + .5), y0 = base - anim.h0 * dh, y1 = base - anim.h1 * dh;
        if (f < .3) disc(anim.disc, X0, y0 + (top - y0) * f / .3); else if (f < .7) disc(anim.disc, X0 + (X1 - X0) * (f - .3) / .4, top); else disc(anim.disc, X1, top + (y1 - top) * (f - .7) / .3);
      }
    },
    pointer: function (kind, x, y, w) {
      if (kind !== 'down') return;
      var p = Math.max(0, Math.min(2, Math.floor(x / (w / 3))));
      if (api.playing()) api.pause();
      solver = null;
      if (picked < 0) { if (pegs[p].length) picked = p; return; }
      if (picked === p) { picked = -1; return; }
      var d = pegs[picked][pegs[picked].length - 1], t = pegs[p][pegs[p].length - 1];
      if (t && t < d) { denied = performance.now(); return; }
      pegs[p].push(pegs[picked].pop()); moves++; shift(picked, p, performance.now()); picked = -1;
    },
    code: `
// Recursion: solve the smaller tower first
void Move(int discs, char from, char to, char via)
{
    if (discs == 0) return;
    Move(discs - 1, from, via, to);
    Console.WriteLine($"Disc {discs}: {from} -> {to}");
    Move(discs - 1, via, to, from);
}

// Move(4, 'A', 'C', 'B');  -> 15 moves`,
    texts: {
      de: { title: 'Die Türme von Hanoi', lead: 'Der ganze Turm soll nach rechts. Man darf immer nur eine Scheibe bewegen und nie eine größere auf eine kleinere legen.', hint: 'Spiele selbst: Tippe auf einen Stab, um die oberste Scheibe zu nehmen, dann auf den Zielstab. Mit «Start» löst der Computer von deiner Stellung aus weiter.',
        discs: 'Scheiben', moves: 'Züge:', best: 'Mindestens nötig:', done: '✓ Geschafft',
        how: ['Um die größte Scheibe zu bewegen, muss der kleinere Turm darüber erst zur Seite.', 'Dann wandert die größte Scheibe ans Ziel.', 'Danach kommt der kleinere Turm wieder oben drauf. Für ihn gilt genau dieselbe Regel.'],
        why: 'Das ist Rekursion: Ein Problem wird auf eine kleinere Ausgabe seiner selbst zurückgeführt. Jede weitere Scheibe verdoppelt die Arbeit; bei 64 Scheiben und einem Zug pro Sekunde wären es über 500 Milliarden Jahre.' },
      en: { title: 'The Tower of Hanoi', lead: 'Move the whole tower to the right. Only one disc at a time, and never a larger disc on a smaller one.', hint: 'Play yourself: tap a peg to pick up its top disc, then tap the target peg. “Start” lets the computer solve it from your position.',
        discs: 'Discs', moves: 'Moves:', best: 'Minimum needed:', done: '✓ Solved',
        how: ['To move the largest disc, the smaller tower above it has to step aside first.', 'Then the largest disc goes to the target.', 'Finally the smaller tower goes back on top. Exactly the same rule applies to it.'],
        why: 'This is recursion: a problem is reduced to a smaller version of itself. Each extra disc doubles the work; with 64 discs and one move per second it would take more than 500 billion years.' },
      ar: { title: 'أبراج هانوي', lead: 'المطلوب نقل البرج كله إلى اليمين. ننقل قرصاً واحداً في كل مرة، ولا نضع قرصاً كبيراً فوق أصغر منه أبداً.', hint: 'العب بنفسك: انقر على عمود لترفع القرص العلوي، ثم انقر على العمود الهدف. وزر «ابدأ» يجعل الحاسوب يكمل الحل من وضعك الحالي.',
        discs: 'عدد الأقراص', moves: 'النقلات:', best: 'أقل عدد ممكن:', done: '✓ تم الحل',
        how: ['لتحريك القرص الأكبر يجب أولاً إبعاد البرج الأصغر الذي فوقه.', 'ثم ينتقل القرص الأكبر إلى الهدف.', 'بعدها يعود البرج الأصغر فوقه، وتنطبق عليه القاعدة نفسها تماماً.'],
        why: 'هذا هو الاستدعاء الذاتي (Recursion): نحوّل المسألة إلى نسخة أصغر منها. كل قرص إضافي يضاعف العمل، ومع 64 قرصاً ونقلة كل ثانية نحتاج إلى أكثر من 500 مليار سنة.' }
    }
  });
}());
