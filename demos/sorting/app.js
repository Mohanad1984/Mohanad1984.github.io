(function () {
  'use strict';
  var NAMES = ['bubble', 'insertion', 'merge', 'quick'], race = [], order = [], n, api;
  function reset() {
    n = api.value('size'); var v = [], i, j, t;
    for (i = 1; i <= n; i++) v.push(i);
    var kind = api.value('input');
    if (kind === 'reversed') v.reverse();
    else if (kind === 'nearly') { for (i = 2; i < n - 1; i += 6) { t = v[i]; v[i] = v[i + 1]; v[i + 1] = t; } }
    else for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = v[i]; v[i] = v[j]; v[j] = t; }
    race = NAMES.map(function (k) { return Logic.sorter(k, v); }); order = [];
  }
  Algo.start({
    aspect: function (w) { return w < 600 ? 1.5 : .56; }, speed: { min: 4, max: 1200, value: 90 },
    controls: [
      { id: 'input', type: 'select', value: 'random', options: [['random', 'random'], ['nearly', 'nearly'], ['reversed', 'reversed']] },
      { id: 'size', type: 'range', min: 8, max: 80, value: 36 }
    ],
    init: function (a) { api = a; }, reset: reset,
    step: function () {
      var tie = race.filter(function (s) { return !s.done && !s.step(); });
      if (tie.length) { var place = order.length + 1; tie.forEach(function (s) { s.place = place; order.push(s); }); }
      return race.some(function (s) { return !s.done; });
    },
    status: function () { return race.map(function (s) { return [s.name, s.cmp + s.mov]; }); },
    draw: function (g, w, h, c) {
      var cols = w < 600 ? 1 : 2, rows = 4 / cols, pw = w / cols, ph = h / rows, pad = 14;
      race.forEach(function (s, k) {
        var x0 = (k % cols) * pw + pad, y0 = Math.floor(k / cols) * ph, iw = pw - 2 * pad, top = 40, ih = ph - top - 12, b = iw / n;
        g.font = '600 15px "Segoe UI", Tahoma, sans-serif'; g.textAlign = 'left'; g.fillStyle = c.text; g.textBaseline = 'middle';
        g.fillText(api.t(s.name), x0, y0 + 22);
        if (s.place) { g.textAlign = 'right'; g.fillStyle = s.place === 1 ? c.accent2 : c.muted; g.fillText((s.place === 1 ? '★ ' : '') + s.place + '.', x0 + iw, y0 + 22); }
        s.a.forEach(function (v, i) {
          var bh = ih * v / n;
          g.fillStyle = s.hot.indexOf(i) >= 0 ? c.accent2 : s.done ? c.good : Algo.hue(v / n);
          g.fillRect(x0 + i * b, y0 + top + ih - bh, Math.max(1, b - (b > 5 ? 1.5 : .5)), bh);
        });
      });
      g.strokeStyle = c.line; g.lineWidth = 1; g.beginPath();
      for (var r = 1; r < rows; r++) { g.moveTo(0, r * ph); g.lineTo(w, r * ph); }
      if (cols === 2) { g.moveTo(pw, 0); g.lineTo(pw, h); } g.stroke();
    },
    code: `
// Quicksort: small values left, large values right
void QuickSort(int[] a, int lo, int hi)
{
    if (lo >= hi) return;
    int mid = (lo + hi) / 2;
    (a[mid], a[hi]) = (a[hi], a[mid]);   // pivot to the end
    int store = lo;
    for (int i = lo; i < hi; i++)
    {
        if (a[i] < a[hi])
        {
            (a[i], a[store]) = (a[store], a[i]);
            store++;
        }
    }
    (a[store], a[hi]) = (a[hi], a[store]);
    QuickSort(a, lo, store - 1);
    QuickSort(a, store + 1, hi);
}`,
    texts: {
      de: { title: 'Wettrennen der Sortierverfahren', lead: 'Vier Verfahren sortieren dieselben Zahlen, jedes macht gleich viele Schritte pro Sekunde. Wer ist zuerst fertig?', hint: 'Stelle die Zahlen auf «Fast sortiert» um: Der Sieger wechselt.',
        input: 'Zahlen am Anfang', random: 'Zufällig gemischt', nearly: 'Fast sortiert', reversed: 'Rückwärts sortiert', size: 'Anzahl der Zahlen', bubble: 'Bubble Sort', insertion: 'Insertion Sort', merge: 'Merge Sort', quick: 'Quick Sort',
        how: ['Bubble Sort vergleicht Nachbarn und lässt große Werte nach rechts aufsteigen.', 'Insertion Sort schiebt jede Zahl an ihren Platz, so wie man Spielkarten in der Hand ordnet.', 'Merge Sort halbiert die Liste immer wieder und fügt die sortierten Hälften zusammen.', 'Quick Sort wählt eine Zahl als Grenze und teilt den Rest in kleiner und größer.'],
        why: 'Bei doppelt so vielen Zahlen braucht Bubble Sort ungefähr viermal so viele Schritte, Merge Sort nur etwas mehr als doppelt so viele. Die Zahl unter der Grafik zählt Vergleiche und Verschiebungen.' },
      en: { title: 'Sorting algorithm race', lead: 'Four methods sort the same numbers, each taking the same number of steps per second. Which one finishes first?', hint: 'Switch the numbers to “Nearly sorted” and the winner changes.',
        input: 'Starting order', random: 'Shuffled', nearly: 'Nearly sorted', reversed: 'Reversed', size: 'How many numbers', bubble: 'Bubble Sort', insertion: 'Insertion Sort', merge: 'Merge Sort', quick: 'Quick Sort',
        how: ['Bubble sort compares neighbours and lets large values rise to the right.', 'Insertion sort slides each number into place, the way you arrange playing cards in your hand.', 'Merge sort keeps halving the list and joins the sorted halves.', 'Quick sort picks one number as a border and splits the rest into smaller and larger.'],
        why: 'With twice as many numbers, bubble sort needs about four times as many steps, merge sort only a little more than twice as many. The figures below the chart count comparisons and moves.' },
      ar: { title: 'سباق خوارزميات الترتيب', lead: 'أربع خوارزميات ترتّب الأعداد نفسها، ولكل واحدة العدد نفسه من الخطوات في الثانية. من ينتهي أولاً؟', hint: 'غيّر الأعداد إلى «شبه مرتبة» وسيتغيّر الفائز.',
        input: 'ترتيب البداية', random: 'عشوائي', nearly: 'شبه مرتبة', reversed: 'مرتبة بالعكس', size: 'عدد الأعداد', bubble: 'Bubble Sort', insertion: 'Insertion Sort', merge: 'Merge Sort', quick: 'Quick Sort',
        how: ['الترتيب الفقاعي (Bubble) يقارن كل عددين متجاورين، فتصعد الأعداد الكبيرة نحو اليمين.', 'الترتيب بالإدراج (Insertion) يضع كل عدد في مكانه، كما ترتّب أوراق اللعب في يدك.', 'الترتيب بالدمج (Merge) يقسم القائمة إلى نصفين مراراً ثم يدمج الأنصاف المرتبة.', 'الترتيب السريع (Quick) يختار عدداً كحدّ فاصل ويقسم الباقي إلى أصغر منه وأكبر.'],
        why: 'إذا ضاعفنا عدد الأعداد احتاج Bubble Sort إلى أربعة أضعاف الخطوات تقريباً، أما Merge Sort فإلى أكثر من الضعف بقليل. الأرقام تحت الرسم تعدّ المقارنات والنقلات.' }
    }
  });
}());
