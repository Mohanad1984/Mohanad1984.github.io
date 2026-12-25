#!/usr/bin/env node
/* test-logic.js – prüft die Algorithmen in demos/shared/logic.js gegen unabhängige Lösungen. */
'use strict';
const assert = require('assert');
const L = require('../demos/shared/logic.js');
const drain = (o, max = 5e6) => { let n = 0; while (o.step()) if (++n > max) throw new Error('kein Ende'); return n; };
const rand = L.rng(7);

/* Sortieren */
for (const name of ['bubble', 'insertion', 'merge', 'quick']) for (let n = 0; n < 60; n++) {
  const v = Array.from({ length: n }, () => Math.floor(rand() * 30));
  for (const inp of [v, v.slice().sort((a, b) => a - b), v.slice().sort((a, b) => b - a)]) {
    const s = L.sorter(name, inp); drain(s);
    assert.deepStrictEqual(s.a, inp.slice().sort((a, b) => a - b), name + ' n=' + n);
  }
}
/* Wegsuche: Vergleich mit Abständen aus Bellman-Ford */
let dfsLonger = 0, astarFewer = 0, unreachable = 0;
for (let k = 0; k < 150; k++) {
  const cols = 21, rows = 13;
  const g = k % 2 ? L.maze(cols, rows, rand, .08) : Uint8Array.from({ length: cols * rows }, () => rand() < .33 ? 1 : 0);
  const s = cols + 1, t = (rows - 2) * cols + cols - 2; g[s] = g[t] = 0;
  const d = Array(cols * rows).fill(Infinity); d[s] = 0;
  for (let ch = true; ch;) { ch = false; for (let i = 0; i < d.length; i++) if (!g[i]) {
    const x = i % cols; for (const j of [x ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols])
      if (j >= 0 && j < d.length && !g[j] && d[j] + 1 < d[i]) { d[i] = d[j] + 1; ch = true; } } }
  const res = {};
  for (const name of ['bfs', 'dfs', 'astar']) {
    const r = res[name] = L.pathfinder(name, g, cols, s, t); drain(r);
    assert.strictEqual(!!r.path, d[t] < Infinity, name + ' Erreichbarkeit');
    if (!r.path) { unreachable++; continue; }
    assert.strictEqual(r.path[0], s); assert.strictEqual(r.path[r.path.length - 1], t);
    for (let i = 1; i < r.path.length; i++) {
      const dx = Math.abs(r.path[i] % cols - r.path[i - 1] % cols), dy = Math.abs(Math.floor(r.path[i] / cols) - Math.floor(r.path[i - 1] / cols));
      assert.strictEqual(dx + dy, 1); assert.strictEqual(g[r.path[i]], 0);
    }
    if (name !== 'dfs') assert.strictEqual(r.path.length - 1, d[t], name + ' nicht der kürzeste Weg');
    else if (r.path.length - 1 > d[t]) dfsLonger++;
  }
  if (res.astar.path) { assert(res.astar.visited <= res.bfs.visited); if (res.astar.visited < res.bfs.visited) astarFewer++; }
}
assert(dfsLonger && astarFewer && unreachable);
/* n Damen: bekannte Anzahl der Lösungen */
[[4, 2], [5, 10], [6, 4], [7, 40], [8, 92]].forEach(([n, want]) => {
  const q = L.queens(n); while (!q.done) q.step();
  assert.strictEqual(q.solutions, want, 'Damen n=' + n);
});
/* Hanoi: 2^n − 1 Züge vom Start, richtig auch aus jeder Zwischenstellung */
for (let n = 1; n <= 9; n++) for (let k = 0; k < 20; k++) {
  const pegs = [[], [], []];
  for (let d = n; d; d--) pegs[k ? Math.floor(rand() * 3) : 0].push(d);
  let moves = 0;
  for (const m of L.hanoi(pegs, n, 2)) { moves++; pegs.forEach((p) => p.forEach((d, i) => assert(!i || p[i - 1] > d))); }
  assert.strictEqual(pegs[2].length, n); if (!k) assert.strictEqual(moves, 2 ** n - 1);
}
/* Regenwasser gegen die einfache Lösung */
for (let k = 0; k < 500; k++) {
  const h = Array.from({ length: 1 + Math.floor(rand() * 20) }, () => Math.floor(rand() * 9));
  const want = h.map((v, i) => Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - v);
  const r = L.rain(h); drain(r);
  assert.deepStrictEqual(r.water, want); assert.strictEqual(r.total, want.reduce((a, b) => a + b, 0)); assert.strictEqual(r.steps, h.length);
}
/* Fourier: mit allen Kreisen wird jeder Punkt genau getroffen */
const pts = L.resample([[0, 0], [3, 0], [3, 2], [1, 5]], 64), c = L.dft(pts);
pts.forEach((p, j) => { const e = L.chain(c, c.length, j / 64).pop(); assert(Math.hypot(e[0] - p[0], e[1] - p[1]) < 1e-9); });
console.log('test-logic: OK');
