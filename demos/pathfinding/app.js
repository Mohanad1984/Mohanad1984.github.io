(function () {
  'use strict';
  var C = 41, R = 23, grid, start, goal, finder, results = {}, drag = null, api, shown = 0;
  function newField() {
    var kind = api ? api.value('field') : 'maze', i;
    if (kind === 'maze') grid = Logic.maze(C, R, Math.random, .07);
    else { grid = new Uint8Array(C * R); if (kind === 'random') for (i = 0; i < grid.length; i++) grid[i] = Math.random() < .27 ? 1 : 0; }
    start = C + 1; goal = (R - 2) * C + C - 2;
    if (kind !== 'maze') { start = 11 * C + 5; goal = 11 * C + C - 6; }
    grid[start] = grid[goal] = 0; results = {};
  }
  function reset() { finder = Logic.pathfinder(api.value('method'), grid, C, start, goal); shown = 0; }
  function edited() { results = {}; api.reset(); }
  Algo.start({
    aspect: R / C, fixed: true, speed: { min: 5, max: 1500, value: 110 },
    controls: [
      { id: 'method', type: 'select', value: 'bfs', options: [['bfs', 'bfs'], ['dfs', 'dfs'], ['astar', 'astar']] },
      { id: 'field', type: 'select', value: 'maze', options: [['maze', 'maze'], ['random', 'random'], ['empty', 'empty']], live: true },
      { id: 'fresh', type: 'button', click: function (a) { newField(); a.reset(); a.play(); } }
    ],
    init: function (a) {
      api = a; newField();
      document.querySelectorAll('select')[1].addEventListener('change', function () { newField(); a.reset(); if (a.value('field') !== 'empty') a.play(); });
    },
    reset: reset,
    step: function () {
      if (finder.step()) return true;
      if (finder.path && shown < finder.path.length) { shown += Math.max(1, Math.ceil(finder.path.length / 60)); return true; }
      results[finder.name] = finder.path ? finder.visited + ' / ' + (finder.path.length - 1) : '–';
      return false;
    },
    status: function () {
      var s = [['visited', finder.visited]];
      if (finder.done) s.push(finder.path ? ['length', finder.path.length - 1] : ['none', null]);
      if (Object.keys(results).length) { s.push(['compare', null]); ['bfs', 'dfs', 'astar'].forEach(function (n) { if (results[n]) s.push([n + 'S', results[n]]); }); }
      return s;
    },
    draw: function (g, w, h, c) {
      var z = w / C, i, x, y;
      for (i = 0; i < grid.length; i++) {
        x = i % C * z; y = Math.floor(i / C) * z;
        if (grid[i]) g.fillStyle = c.soft; else if (finder.seen[i] === 2) g.fillStyle = c.accent; else if (finder.seen[i] === 1) g.fillStyle = c.violet; else continue;
        g.globalAlpha = grid[i] ? 1 : finder.seen[i] === 2 ? .42 : .7;
        g.fillRect(x + .5, y + .5, z - 1, z - 1);
      }
      g.globalAlpha = 1;
      if (finder.path && shown) {
        g.strokeStyle = c.accent2; g.lineWidth = Math.max(3, z * .34); g.lineJoin = g.lineCap = 'round'; g.beginPath();
        finder.path.slice(0, shown).forEach(function (p, k) { var X = (p % C + .5) * z, Y = (Math.floor(p / C) + .5) * z; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); });
        g.stroke();
      }
      [[start, c.good], [goal, c.bad]].forEach(function (m) {
        g.fillStyle = m[1]; g.beginPath(); g.arc((m[0] % C + .5) * z, (Math.floor(m[0] / C) + .5) * z, z * .62, 0, 7); g.fill();
        g.strokeStyle = c.stage; g.lineWidth = 2; g.stroke();
      });
    },
    pointer: function (kind, x, y, w, h, down) {
      if (kind === 'up') { drag = null; return; }
      if (kind === 'move' && (!drag || !down)) return;
      var z = w / C, cx = Math.floor(x / z), cy = Math.floor(y / z);
      if (cx < 0 || cy < 0 || cx >= C || cy >= R) return;
      var i = cy * C + cx;
      if (kind === 'down') drag = Math.hypot(cx - start % C, cy - Math.floor(start / C)) < 1.5 ? 'start' : Math.hypot(cx - goal % C, cy - Math.floor(goal / C)) < 1.5 ? 'goal' : grid[i] ? 'erase' : 'wall';
      if (drag === 'start') { if (i !== goal && i !== start) { start = i; grid[i] = 0; edited(); } }
      else if (drag === 'goal') { if (i !== goal && i !== start) { goal = i; grid[i] = 0; edited(); } }
      else if (i !== start && i !== goal && grid[i] !== (drag === 'wall' ? 1 : 0)) { grid[i] = drag === 'wall' ? 1 : 0; edited(); }
    },
    code: `
// Breadth-first search: shortest path in a grid
int ShortestPath(bool[,] wall, (int X, int Y) start,
                 (int X, int Y) goal)
{
    var dist = new Dictionary<(int, int), int> { [start] = 0 };
    var queue = new Queue<(int X, int Y)>();
    queue.Enqueue(start);
    while (queue.Count > 0)
    {
        var p = queue.Dequeue();
        if (p == goal) return dist[p];
        foreach (var (dx, dy) in
                 new[] { (1, 0), (0, 1), (-1, 0), (0, -1) })
        {
            var n = (X: p.X + dx, Y: p.Y + dy);
            if (n.X < 0 || n.Y < 0 || n.X >= wall.GetLength(0)
                || n.Y >= wall.GetLength(1) || wall[n.X, n.Y])
                continue;
            if (dist.TryAdd(n, dist[p] + 1)) queue.Enqueue(n);
        }
    }
    return -1;   // goal cannot be reached
}`,
    texts: {
      de: { title: 'Der kürzeste Weg im Labyrinth', lead: 'Wie findet ein Navi den Weg? Drei Verfahren suchen im selben Labyrinth – vergleiche, wie viele Felder sie ansehen und wie lang ihr Weg ist.', hint: 'Zeichne Wände oder lösche sie, und ziehe Start (grün) und Ziel (rot) an eine andere Stelle.',
        method: 'Verfahren', bfs: 'Breitensuche (BFS)', dfs: 'Tiefensuche (DFS)', astar: 'A* – mit Richtungssinn', bfsS: 'BFS', dfsS: 'DFS', astarS: 'A*', field: 'Spielfeld', maze: 'Labyrinth', random: 'Zufällige Hindernisse', empty: 'Leer, selbst zeichnen', fresh: 'Neues Feld',
        visited: 'Besuchte Felder:', length: 'Weglänge:', none: 'Kein Weg vorhanden', compare: 'Vergleich (Felder / Weg)',
        how: ['Die Breitensuche breitet sich wie eine Welle aus. Wo sie das Ziel zuerst berührt, ist der Weg garantiert der kürzeste.', 'Die Tiefensuche läuft einen Gang bis zum Ende und kehrt erst dann um. Sie findet einen Weg, aber oft einen Umweg.', 'A* schätzt bei jedem Feld die restliche Entfernung und sucht zuerst in der günstigsten Richtung. Der Weg ist ebenso kurz, meist mit weniger Suche.'],
        why: 'Typische Interviewfrage: Warum liefert BFS den kürzesten Weg und DFS nicht? Lass beide im selben Feld laufen und sieh dir die Antwort an.' },
      en: { title: 'The shortest path through a maze', lead: 'How does a satnav find the way? Three methods search the same maze – compare how many squares they look at and how long their path is.', hint: 'Draw or erase walls, and drag the start (green) and the goal (red) to another place.',
        method: 'Method', bfs: 'Breadth-first (BFS)', dfs: 'Depth-first (DFS)', astar: 'A* – with a sense of direction', bfsS: 'BFS', dfsS: 'DFS', astarS: 'A*', field: 'Field', maze: 'Maze', random: 'Random obstacles', empty: 'Empty, draw your own', fresh: 'New field',
        visited: 'Squares visited:', length: 'Path length:', none: 'No path exists', compare: 'Comparison (squares / path)',
        how: ['Breadth-first search spreads like a wave. Where it first touches the goal, the path is guaranteed to be the shortest.', 'Depth-first search follows one corridor to its end and only then turns back. It finds a path, but often a detour.', 'A* estimates the remaining distance for every square and tries the most promising direction first. The path is just as short, usually with less searching.'],
        why: 'A typical interview question: why does BFS return the shortest path while DFS does not? Run both on the same field and see the answer.' },
      ar: { title: 'أقصر طريق في المتاهة', lead: 'كيف يجد جهاز الملاحة الطريق؟ ثلاث طرق تبحث في المتاهة نفسها، فقارن كم خانة زارت كل طريقة وكم طول مسارها.', hint: 'ارسم الجدران أو امسحها، واسحب البداية (الأخضر) والهدف (الأحمر) إلى مكان آخر.',
        method: 'الطريقة', bfs: 'البحث بالعرض (BFS)', dfs: 'البحث بالعمق (DFS)', astar: '\u2066A*\u2069 مع تقدير الاتجاه', bfsS: 'BFS', dfsS: 'DFS', astarS: '\u2066A*\u2069', field: 'الساحة', maze: 'متاهة', random: 'عوائق عشوائية', empty: 'فارغة، ارسمها بنفسك', fresh: 'ساحة جديدة',
        visited: 'الخانات المزارة:', length: 'طول المسار:', none: 'لا يوجد طريق', compare: 'المقارنة (الخانات / المسار)',
        how: ['البحث بالعرض ينتشر كالموجة، وعندما يلمس الهدف أول مرة يكون المسار هو الأقصر حتماً.', 'البحث بالعمق يمشي في ممر واحد حتى نهايته ثم يرجع، فيجد طريقاً لكنه كثيراً ما يكون ملتوياً.', 'خوارزمية \u2066A*\u2069 تقدّر المسافة المتبقية من كل خانة وتبدأ بالاتجاه الأفضل، فتجد مساراً بالقِصر نفسه وببحث أقل غالباً.'],
        why: 'سؤال شائع في المقابلات: لماذا يعطي BFS أقصر طريق ولا يعطيه DFS؟ شغّل الطريقتين على الساحة نفسها وسترى الجواب.' }
    }
  });
}());
