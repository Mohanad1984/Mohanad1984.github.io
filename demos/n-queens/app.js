(function () {
  'use strict';
  var q, api;
  Algo.start({
    aspect: function (w) { return w < 600 ? 1 : .6; }, speed: { min: 1, max: 1500, value: 14 },
    controls: [
      { id: 'size', type: 'select', value: 8, options: [4, 5, 6, 7, 8, 9, 10].map(function (n) { return [n, n]; }) },
      { id: 'more', type: 'button', click: function (a) { if (q.done) a.reset(); a.resume(); } }
    ],
    init: function (a) { api = a; },
    reset: function () { q = Logic.queens(Number(api.value('size'))); },
    step: function () { return q.step(); },
    status: function () {
      var s = [['tries', q.tries], ['back', q.back], ['solutions', q.solutions]];
      if (q.solved) s.push(['found', null]); else if (q.done) s.push(['all', null]);
      return s;
    },
    draw: function (g, w, h, c) {
      var m = 16, z = (h - 2 * m) / q.n, x0 = (w - z * q.n) / 2, row = q.cols.length, r, k;
      for (r = 0; r < q.n; r++) for (k = 0; k < q.n; k++) {
        g.fillStyle = (r + k) % 2 ? '#7d95b8' : '#e8edf5'; g.fillRect(x0 + k * z, m + r * z, z + .5, z + .5);
      }
      function mark(rr, cc, col, a) { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x0 + cc * z, m + rr * z, z, z); g.globalAlpha = 1; }
      function queen(rr, cc, col) {
        g.fillStyle = col; g.font = z * .82 + 'px "Segoe UI Symbol", "Noto Sans Symbols 2", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('\u265B\uFE0E', x0 + (cc + .5) * z, m + (rr + .54) * z);
      }
      if (q.tryCol >= 0) {
        mark(row, q.tryCol, q.conflict >= 0 ? '#ef4444' : '#22c55e', .6);
        if (q.conflict >= 0) {
          mark(q.conflict, q.cols[q.conflict], '#ef4444', .6);
          g.strokeStyle = '#b91c1c'; g.lineWidth = Math.max(3, z * .07); g.beginPath();
          g.moveTo(x0 + (q.tryCol + .5) * z, m + (row + .5) * z); g.lineTo(x0 + (q.cols[q.conflict] + .5) * z, m + (q.conflict + .5) * z); g.stroke();
        }
      }
      q.cols.forEach(function (cc, rr) { if (q.solved) mark(rr, cc, '#22c55e', .55); queen(rr, cc, '#0f172a'); });
      if (q.tryCol >= 0) queen(row, q.tryCol, q.conflict >= 0 ? '#7f1d1d' : '#0f172a');
      g.strokeStyle = c.line; g.lineWidth = 1; g.strokeRect(x0, m, z * q.n, z * q.n);
    },
    code: `
// Backtracking: place, go on, take back
bool Solve(int row, int[] cols)
{
    int n = cols.Length;
    if (row == n) return true;           // all placed
    for (int c = 0; c < n; c++)
    {
        bool safe = true;
        for (int r = 0; r < row; r++)
            if (cols[r] == c || Math.Abs(cols[r] - c) == row - r)
                safe = false;
        if (!safe) continue;
        cols[row] = c;                   // place queen
        if (Solve(row + 1, cols)) return true;
    }
    return false;                        // dead end: go back
}`,
    texts: {
      de: { title: 'Das Damenproblem', lead: 'Acht Damen sollen auf ein Schachbrett, ohne dass eine die andere schlagen kann. Der Computer probiert, irrt sich und nimmt Züge zurück.', hint: '',
        size: 'Brettgröße', more: 'Nächste Lösung', tries: 'Versuche:', back: 'Zurückgenommen:', solutions: 'Lösungen:', found: '✓ Lösung gefunden', all: '✓ Alles durchsucht',
        how: ['In jede Zeile kommt eine Dame, von oben nach unten.', 'Rot heißt: Diese Stelle wird schon bedroht. Also das nächste Feld probieren.', 'Geht in einer Zeile gar nichts mehr, wird die letzte Dame wieder weggenommen und weitergeschoben.'],
        why: 'Dieses Verfahren heißt Backtracking. Mit demselben Muster löst man auch Sudokus und baut Stundenpläne. Auf dem normalen Brett gibt es genau 92 Lösungen.' },
      en: { title: 'The eight queens puzzle', lead: 'Eight queens go on a chessboard so that none can capture another. The computer tries, makes mistakes and takes moves back.', hint: '',
        size: 'Board size', more: 'Next solution', tries: 'Attempts:', back: 'Taken back:', solutions: 'Solutions:', found: '✓ Solution found', all: '✓ Everything searched',
        how: ['Each row gets one queen, from top to bottom.', 'Red means the square is already under attack, so try the next one.', 'If nothing fits in a row, the last queen is taken back and moved along.'],
        why: 'The method is called backtracking. The same pattern solves Sudokus and builds timetables. The standard board has exactly 92 solutions.' },
      ar: { title: 'مسألة الوزراء الثمانية', lead: 'نريد وضع ثمانية وزراء على رقعة الشطرنج دون أن يهدّد أحدهم الآخر. الحاسوب يجرّب ويخطئ ويتراجع.', hint: '',
        size: 'حجم الرقعة', more: 'الحل التالي', tries: 'المحاولات:', back: 'مرات التراجع:', solutions: 'الحلول:', found: '✓ وُجد حل', all: '✓ انتهى البحث كله',
        how: ['في كل صف وزير واحد، من الأعلى إلى الأسفل.', 'الأحمر يعني أن الخانة مهدَّدة، فننتقل إلى الخانة التالية.', 'إذا لم تصلح أي خانة في الصف، نرفع الوزير الأخير ونحرّكه إلى مكان آخر.'],
        why: 'تُسمّى هذه الطريقة التراجع (Backtracking)، وبها تُحل السودوكو وتُبنى الجداول المدرسية. وللرقعة العادية 92 حلاً بالضبط.' }
    }
  });
}());
