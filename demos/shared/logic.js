/* logic.js – die reinen Algorithmen der Algorithmen-Demos, ohne Oberfläche.
 * Jeder Algorithmus ist ein Generator: ein yield = ein sichtbarer Schritt.
 * Wird im Browser als window.Logic und in tools/test-logic.js per require geladen. */
(function (root) {
  'use strict';

  /* Kleiner Zufallsgenerator mit Startwert (mulberry32), damit Tests wiederholbar sind */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------------------------------------------------- Sortieren
   * s = { a: Feld, cmp, mov, hot: zuletzt berührte Stellen }; ein yield je Vergleich oder Verschiebung */
  function sorter(name, values) {
    var s = { name: name, a: values.slice(), cmp: 0, mov: 0, hot: [], done: false };
    function less(i, j) { s.cmp++; s.hot = [i, j]; return s.a[i] < s.a[j]; }
    function swap(i, j) { var t = s.a[i]; s.a[i] = s.a[j]; s.a[j] = t; s.mov++; s.hot = [i, j]; }
    var algos = {
      bubble: function* () {
        for (var end = s.a.length - 1; end > 0; end--) {
          var swapped = false;
          for (var i = 0; i < end; i++) {
            var l = less(i + 1, i); yield;
            if (l) { swap(i, i + 1); swapped = true; yield; }
          }
          if (!swapped) return;
        }
      },
      insertion: function* () {
        for (var i = 1; i < s.a.length; i++) {
          for (var j = i; j > 0; j--) {
            var l = less(j, j - 1); yield;
            if (!l) break;
            swap(j, j - 1); yield;
          }
        }
      },
      merge: function* () { yield* mergeSort(0, s.a.length); },
      quick: function* () { yield* quickSort(0, s.a.length - 1); }
    };
    function* mergeSort(lo, hi) {
      if (hi - lo < 2) return;
      var mid = (lo + hi) >> 1;
      yield* mergeSort(lo, mid);
      yield* mergeSort(mid, hi);
      var out = [], i = lo, j = mid;
      while (i < mid && j < hi) {
        var right = less(j, i); yield;
        out.push(right ? s.a[j++] : s.a[i++]);
      }
      while (i < mid) out.push(s.a[i++]);
      while (j < hi) out.push(s.a[j++]);
      for (var k = 0; k < out.length; k++) { s.a[lo + k] = out[k]; s.mov++; s.hot = [lo + k]; yield; }
    }
    function* quickSort(lo, hi) {
      if (lo >= hi) return;
      swap((lo + hi) >> 1, hi); yield;           // mittleres Element als Pivot ans Ende
      var store = lo;
      for (var i = lo; i < hi; i++) {
        var l = less(i, hi); yield;
        if (l) { if (i !== store) { swap(i, store); yield; } store++; }
      }
      swap(store, hi); yield;
      yield* quickSort(lo, store - 1);
      yield* quickSort(store + 1, hi);
    }
    var it = algos[name]();
    s.step = function () {
      if (!s.done && it.next().done) { s.done = true; s.hot = []; }
      return !s.done;
    };
    return s;
  }

  /* ------------------------------------------------------------ Wegsuche
   * grid: Uint8Array (1 = Wand). r.seen: 0 neu, 1 vorgemerkt, 2 besucht */
  function maze(cols, rows, rand, extra) {
    var g = new Uint8Array(cols * rows).fill(1), stack = [[1, 1]];
    g[cols + 1] = 0;
    while (stack.length) {
      var c = stack[stack.length - 1], opts = [];
      [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(function (d) {
        var x = c[0] + d[0], y = c[1] + d[1];
        if (x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && g[y * cols + x]) opts.push(d);
      });
      if (!opts.length) { stack.pop(); continue; }
      var o = opts[Math.floor(rand() * opts.length)];
      g[(c[1] + o[1] / 2) * cols + c[0] + o[0] / 2] = 0;
      g[(c[1] + o[1]) * cols + c[0] + o[0]] = 0;
      stack.push([c[0] + o[0], c[1] + o[1]]);
    }
    /* Einige Wände öffnen: erst mit mehreren möglichen Wegen unterscheiden sich die Verfahren */
    for (var y = 1; y < rows - 1; y++) for (var x = 1; x < cols - 1; x++) {
      if (g[y * cols + x] && (x + y) % 2 && rand() < (extra || 0)) g[y * cols + x] = 0;
    }
    return g;
  }
  function pathfinder(name, grid, cols, start, goal) {
    var rows = grid.length / cols;
    var r = { name: name, seen: new Uint8Array(grid.length), visited: 0, path: null, done: false, current: -1 };
    var prev = new Int32Array(grid.length).fill(-1), dist = new Int32Array(grid.length).fill(1e9);
    function h(i) { return Math.abs(i % cols - goal % cols) + Math.abs(Math.floor(i / cols) - Math.floor(goal / cols)); }
    function neighbours(i) {
      var x = i % cols, y = Math.floor(i / cols), n = [];
      if (x < cols - 1) n.push(i + 1);
      if (y < rows - 1) n.push(i + cols);
      if (x > 0) n.push(i - 1);
      if (y > 0) n.push(i - cols);
      return n.filter(function (k) { return !grid[k]; });
    }
    function* run() {
      var open = [start];
      dist[start] = 0; r.seen[start] = 1;
      while (open.length) {
        var at = 0;
        if (name === 'dfs') at = open.length - 1;
        else if (name === 'astar') {
          for (var i = 1; i < open.length; i++) {
            var a = dist[open[i]] + h(open[i]), b = dist[open[at]] + h(open[at]);
            if (a < b || (a === b && h(open[i]) < h(open[at]))) at = i;
          }
        }
        var c = open.splice(at, 1)[0];
        if (r.seen[c] === 2) continue;
        r.seen[c] = 2; r.visited++; r.current = c;
        if (c === goal) {
          r.path = [];
          for (var p = c; p !== -1; p = prev[p]) r.path.unshift(p);
          return;
        }
        yield;
        var ns = neighbours(c);
        for (var k = 0; k < ns.length; k++) {
          var n = ns[k];
          if (r.seen[n] === 2) continue;
          if (name === 'dfs' ? true : dist[c] + 1 < dist[n]) {
            dist[n] = dist[c] + 1; prev[n] = c; r.seen[n] = 1; open.push(n);
          }
        }
      }
    }
    var it = run();
    r.step = function () { if (!r.done && it.next().done) r.done = true; return !r.done; };
    return r;
  }

  /* ------------------------------------------------------------ n Damen */
  function queens(n) {
    var q = { n: n, cols: [], tryCol: -1, conflict: -1, tries: 0, back: 0, solutions: 0, solved: false, done: false };
    function clash(row, col) {
      for (var r = 0; r < row; r++) if (q.cols[r] === col || Math.abs(q.cols[r] - col) === row - r) return r;
      return -1;
    }
    function* place(row) {
      if (row === n) { q.solutions++; q.solved = true; q.tryCol = -1; yield; q.solved = false; return; }
      for (var c = 0; c < n; c++) {
        q.tryCol = c; q.tries++; q.conflict = clash(row, c); yield;
        if (q.conflict >= 0) continue;
        q.cols.push(c); q.tryCol = -1; yield;
        yield* place(row + 1);
        q.cols.pop(); q.back++; q.tryCol = -1; q.conflict = -1; yield;
      }
    }
    var it = place(0);
    /* false = Lösung gefunden (weiter möglich) oder alles durchsucht (done) */
    q.step = function () {
      if (q.done) return false;
      if (it.next().done) { q.done = true; q.tryCol = -1; q.conflict = -1; return false; }
      return !q.solved;
    };
    return q;
  }

  /* -------------------------------------------------------- Türme von Hanoi
   * pegs = [[unten … oben], [], []], Scheibe 1 = kleinste. Löst jede erlaubte Stellung. */
  function pegOf(pegs, d) { for (var i = 0; i < 3; i++) if (pegs[i].indexOf(d) >= 0) return i; return -1; }
  function* hanoi(pegs, disc, target) {
    if (!disc) return;
    var from = pegOf(pegs, disc);
    if (from === target) { yield* hanoi(pegs, disc - 1, target); return; }
    yield* hanoi(pegs, disc - 1, 3 - from - target);
    pegs[target].push(pegs[from].pop());
    yield { disc: disc, from: from, to: target };
    yield* hanoi(pegs, disc - 1, target);
  }

  /* --------------------------------------------------------- Regenwasser */
  function rain(heights) {
    var r = { h: heights, water: heights.map(function () { return 0; }), known: heights.map(function () { return false; }),
      l: 0, r: heights.length - 1, maxL: 0, maxR: 0, total: 0, steps: 0, done: false };
    r.step = function () {
      if (r.done) return false;
      var left = r.h[r.l] <= r.h[r.r], i = left ? r.l : r.r;
      if (left) r.maxL = Math.max(r.maxL, r.h[i]); else r.maxR = Math.max(r.maxR, r.h[i]);
      r.water[i] = (left ? r.maxL : r.maxR) - r.h[i];
      r.known[i] = true; r.total += r.water[i]; r.steps++;
      if (r.l === r.r) { r.done = true; return false; }
      if (left) r.l++; else r.r--;
      return true;
    };
    return r;
  }

  /* ------------------------------------------------------------- Fourier */
  function resample(pts, n) {
    var closed = pts.concat([pts[0]]), len = [0], i;
    for (i = 1; i < closed.length; i++) len.push(len[i - 1] + Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1]));
    var total = len[len.length - 1], out = [], k = 1;
    for (i = 0; i < n; i++) {
      var t = total * i / n;
      while (k < closed.length - 1 && len[k] < t) k++;
      var f = (t - len[k - 1]) / ((len[k] - len[k - 1]) || 1);
      out.push([closed[k - 1][0] + (closed[k][0] - closed[k - 1][0]) * f, closed[k - 1][1] + (closed[k][1] - closed[k - 1][1]) * f]);
    }
    return out;
  }
  /* Kreise { freq, re, im, r }, der Mittelpunkt (freq 0) zuerst, dann nach Größe */
  function dft(pts) {
    var n = pts.length, out = [];
    for (var k = 0; k < n; k++) {
      var f = k <= n / 2 ? k : k - n, re = 0, im = 0;
      for (var j = 0; j < n; j++) {
        var a = -2 * Math.PI * f * j / n, c = Math.cos(a), s = Math.sin(a);
        re += pts[j][0] * c - pts[j][1] * s;
        im += pts[j][0] * s + pts[j][1] * c;
      }
      out.push({ freq: f, re: re / n, im: im / n, r: Math.hypot(re, im) / n });
    }
    return [out[0]].concat(out.slice(1).sort(function (p, q) { return q.r - p.r; }));
  }
  /* Kette der Kreismittelpunkte zur Zeit t (0…1) mit count Kreisen; der letzte Punkt ist der Stift */
  function chain(circles, count, t) {
    var x = circles[0].re, y = circles[0].im, out = [[x, y]];
    for (var i = 1; i <= count && i < circles.length; i++) {
      var c = circles[i], a = 2 * Math.PI * c.freq * t;
      x += c.re * Math.cos(a) - c.im * Math.sin(a);
      y += c.re * Math.sin(a) + c.im * Math.cos(a);
      out.push([x, y]);
    }
    return out;
  }

  var Logic = { rng: rng, sorter: sorter, maze: maze, pathfinder: pathfinder, queens: queens, hanoi: hanoi, pegOf: pegOf,
    rain: rain, resample: resample, dft: dft, chain: chain };
  if (typeof module !== 'undefined' && module.exports) module.exports = Logic; else root.Logic = Logic;
}(typeof window !== 'undefined' ? window : globalThis));
