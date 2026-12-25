(function () {
  'use strict';
  var MAX = 9, h = [3, 0, 2, 0, 4, 1, 0, 2, 1, 6, 2, 0, 3, 1, 5, 0, 2, 4], r, api, drag = -1;
  function reset() { r = Logic.rain(h); }
  Algo.start({
    aspect: function (w) { return w < 600 ? .75 : .45; }, speed: { min: 1, max: 40, value: 2.5 },
    controls: [{ id: 'fresh', type: 'button', click: function (a) {
      h = h.map(function () { return Math.random() < .25 ? 0 : 1 + Math.floor(Math.random() * 7); }); a.reset(); a.play();
    } }],
    init: function (a) { api = a; }, reset: reset,
    step: function () { return r.step(); },
    status: function () { var s = [['water', r.total], ['steps', r.steps + ' / ' + h.length]]; if (r.done) s.push(['done', null]); return s; },
    draw: function (g, w, H, c) {
      var m = 20, z = (w - 2 * m) / h.length, base = H - 40, u = (base - 20) / MAX;
      h.forEach(function (v, i) {
        var x = m + i * z;
        if (r.water[i]) { g.fillStyle = c.accent; g.globalAlpha = .55; g.fillRect(x, base - (v + r.water[i]) * u, z + .5, r.water[i] * u); g.globalAlpha = 1; }
        g.fillStyle = r.known[i] ? '#64748b' : c.muted; g.fillRect(x + 1, base - v * u, z - 2, v * u);
        if (r.water[i] && z > 24) { g.fillStyle = c.text; g.font = '600 14px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.water[i], x + z / 2, base - (v + r.water[i] / 2) * u); }
      });
      g.fillStyle = c.line; g.fillRect(m, base, w - 2 * m, 2);
      if (!r.done) [[r.l, r.maxL, c.accent2, 0], [r.r, r.maxR, c.violet, 1]].forEach(function (p) {
        var x = m + (p[0] + .5) * z, y = base - p[1] * u;
        g.fillStyle = g.strokeStyle = p[2]; g.beginPath(); g.moveTo(x, base + 7); g.lineTo(x - 9, base + 24); g.lineTo(x + 9, base + 24); g.fill();
        if (p[1]) { g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(p[3] ? w - m : m, y); g.lineTo(x, y); g.stroke(); g.setLineDash([]); }
      });
    },
    pointer: function (kind, x, y, w, H, down) {
      if (kind === 'up') { if (drag >= 0) { drag = -1; api.play(); } return; }
      if (kind === 'move' && (drag < 0 || !down)) return;
      var z = (w - 40) / h.length, base = H - 40, u = (base - 20) / MAX, i = Math.floor((x - 20) / z);
      if (kind === 'down') drag = i;
      if (drag < 0 || drag >= h.length) { drag = -1; return; }
      h[drag] = Math.max(0, Math.min(MAX - 1, Math.round((base - y) / u))); api.reset();
    },
    code: `
// Two pointers: one pass, no extra memory
int Trap(int[] h)
{
    int left = 0, right = h.Length - 1;
    int maxLeft = 0, maxRight = 0, water = 0;
    while (left <= right)
    {
        if (h[left] <= h[right])
        {
            maxLeft = Math.Max(maxLeft, h[left]);
            water += maxLeft - h[left++];
        }
        else
        {
            maxRight = Math.Max(maxRight, h[right]);
            water += maxRight - h[right--];
        }
    }
    return water;
}`,
    texts: {
      de: { title: 'Wie viel Regenwasser bleibt stehen?', lead: 'Zwischen unterschiedlich hohen Mauern sammelt sich Regen. Wie viel? Eine der bekanntesten Aufgaben aus Bewerbungsgesprächen für Programmierer.', hint: 'Ziehe eine Mauer höher oder tiefer – das Wasser wird neu berechnet.',
        fresh: 'Neue Mauern', water: 'Wasser:', steps: 'Mauern geprüft:', done: '✓ Fertig',
        how: ['Zwei Zeiger starten ganz links und ganz rechts.', 'Es bewegt sich immer der Zeiger an der niedrigeren Mauer. Auf der anderen Seite steht sicher etwas mindestens so Hohes.', 'Über jeder Mauer steht das Wasser bis zur höchsten Mauer, die der Zeiger bisher gesehen hat (gestrichelte Linie).'],
        why: 'Die naheliegende Lösung sucht für jede Mauer immer wieder nach links und rechts. Mit zwei Zeigern genügt ein einziger Durchgang.' },
      en: { title: 'How much rainwater is trapped?', lead: 'Rain collects between walls of different heights. How much? One of the best-known tasks from programming interviews.', hint: 'Drag a wall up or down – the water is recalculated.',
        fresh: 'New walls', water: 'Water:', steps: 'Walls checked:', done: '✓ Finished',
        how: ['Two pointers start at the far left and the far right.', 'The pointer at the lower wall always moves. On the other side there is certainly something at least as high.', 'Above each wall the water reaches up to the highest wall that pointer has seen so far (dashed line).'],
        why: 'The obvious solution searches left and right again for every wall. With two pointers a single pass is enough.' },
      ar: { title: 'كم يتجمّع من ماء المطر؟', lead: 'يتجمّع المطر بين جدران مختلفة الارتفاع، فكم تكون كميته؟ من أشهر الأسئلة في مقابلات المبرمجين.', hint: 'اسحب أي جدار إلى الأعلى أو الأسفل وسيُحسب الماء من جديد.',
        fresh: 'جدران جديدة', water: 'الماء:', steps: 'الجدران المفحوصة:', done: '✓ انتهى',
        how: ['مؤشران يبدآن من أقصى اليسار وأقصى اليمين.', 'يتحرك دائماً المؤشر الواقف عند الجدار الأخفض، ففي الجهة الأخرى جدار لا يقل عنه ارتفاعاً.', 'يصل الماء فوق كل جدار إلى ارتفاع أعلى جدار رآه ذلك المؤشر حتى الآن (الخط المتقطع).'],
        why: 'الحل البديهي يبحث يميناً ويساراً من جديد لكل جدار، أما بالمؤشرين فتكفي جولة واحدة.' }
    }
  });
}());
