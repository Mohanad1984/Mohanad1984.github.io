/*!
 * automata.js – Engine für drei zelluläre Automaten jenseits von Life:
 *   • elementare 1D-Automaten (Wolfram-Regeln 0–255)
 *   • Langtons Ameise (klassisch „RL“ und Mehrfarb-Varianten)
 *   • Wireworld (Leiter / Elektronenkopf / Elektronenschweif)
 * Reine Logik ohne DOM – läuft im Browser (window.Automata) und in Node (require).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Automata = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ================================================================ 1D */

  /** Reihenfolge der acht Nachbarschaften, wie Wolfram sie notiert: 111, 110, …, 000. */
  const NEIGHBOURHOODS = [7, 6, 5, 4, 3, 2, 1, 0];

  const ELEMENTARY_PRESETS = [
    { rule: 30, name: 'Regel 30 – Chaos (Zufallsgenerator)' },
    { rule: 90, name: 'Regel 90 – Sierpinski-Dreieck' },
    { rule: 110, name: 'Regel 110 – Turing-vollständig' },
    { rule: 184, name: 'Regel 184 – Verkehrsmodell' },
    { rule: 54, name: 'Regel 54 – Gleiter & Kollisionen' },
    { rule: 150, name: 'Regel 150 – Additiv (XOR aller drei)' },
    { rule: 254, name: 'Regel 254 – Ausbreitung' }
  ];

  function normalizeRule(rule) {
    const n = Number(rule);
    if (!Number.isInteger(n) || n < 0 || n > 255) {
      throw new RangeError('Regelnummer muss eine ganze Zahl von 0 bis 255 sein: ' + rule);
    }
    return n;
  }

  /** Regelnummer → Tabelle mit 8 Einträgen; Index = links·4 + mitte·2 + rechts. */
  function ruleToTable(rule) {
    const n = normalizeRule(rule);
    const table = new Uint8Array(8);
    for (let i = 0; i < 8; i++) table[i] = (n >> i) & 1;
    return table;
  }

  /** Tabelle (8 Einträge, Index wie oben) → Regelnummer. */
  function tableToRule(table) {
    if (!table || table.length !== 8) throw new RangeError('Regeltabelle braucht genau 8 Einträge');
    let rule = 0;
    for (let i = 0; i < 8; i++) if (table[i]) rule |= 1 << i;
    return rule;
  }

  /** Eine Generation eines elementaren Automaten. Liefert eine neue Uint8Array. */
  function elementaryStep(row, rule, wrap) {
    const table = typeof rule === 'number' ? ruleToTable(rule) : rule;
    const n = row.length;
    const out = new Uint8Array(n);
    if (n === 0) return out;
    const doWrap = wrap !== false;
    for (let x = 0; x < n; x++) {
      const l = x > 0 ? row[x - 1] : (doWrap ? row[n - 1] : 0);
      const r = x < n - 1 ? row[x + 1] : (doWrap ? row[0] : 0);
      out[x] = table[(l << 2) | (row[x] << 1) | r];
    }
    return out;
  }

  /** Startzeile mit genau einer lebenden Zelle in der Mitte. */
  function centeredRow(width) {
    const row = new Uint8Array(width);
    if (width > 0) row[width >> 1] = 1;
    return row;
  }

  /** Startzeile mit zufälliger Dichte (0–1). `rng` ist für Tests austauschbar. */
  function randomRow(width, density, rng) {
    const rand = rng || Math.random;
    const row = new Uint8Array(width);
    for (let x = 0; x < width; x++) row[x] = rand() < density ? 1 : 0;
    return row;
  }

  /** Mehrere Generationen auf einmal (inkl. Startzeile) – praktisch für Tests. */
  function elementaryRun(row, rule, generations, wrap) {
    const table = ruleToTable(rule);
    const rows = [Uint8Array.from(row)];
    for (let g = 0; g < generations; g++) rows.push(elementaryStep(rows[rows.length - 1], table, wrap));
    return rows;
  }

  function rowToString(row) {
    let s = '';
    for (let i = 0; i < row.length; i++) s += row[i] ? '1' : '0';
    return s;
  }

  /* ========================================================= Langton */

  const TURNS = { R: 1, L: 3, N: 0, U: 2 };
  const ANT_PRESETS = [
    { rules: 'RL', name: 'RL – klassische Ameise (Autobahn nach ≈10 000 Schritten)' },
    { rules: 'RLR', name: 'RLR – chaotisches Wachstum' },
    { rules: 'LLRR', name: 'LLRR – symmetrisches Muster' },
    { rules: 'LRRRRRLLR', name: 'LRRRRRLLR – füllt ein Quadrat' },
    { rules: 'LLRRRLRLRLLR', name: 'LLRRRLRLRLLR – gewachsene Autobahn' },
    { rules: 'RRLLLRLLLRRR', name: 'RRLLLRLLLRRR – dreieckige Autobahn' }
  ];

  /** Regel-String wie „RL“ oder „RRLLLRLLLRRR“ → Array von Drehungen (Vielfache von 90°). */
  function parseAntRules(text) {
    const s = String(text || '').trim().toUpperCase();
    if (!/^[RLNU]{1,16}$/.test(s)) {
      throw new RangeError('Regel-String darf nur R, L, N, U enthalten (1–16 Zeichen)');
    }
    return Array.from(s, (ch) => TURNS[ch]);
  }

  /** Richtungen: 0 = Norden (y−1), 1 = Osten (x+1), 2 = Süden (y+1), 3 = Westen (x−1). */
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const DIRECTION_NAMES = ['N', 'O', 'S', 'W'];

  class LangtonAnt {
    constructor(width, height, options) {
      const o = options || {};
      this.width = width;
      this.height = height;
      this.wrap = o.wrap !== false;
      this.rulesText = String(o.rules || 'RL').trim().toUpperCase();
      this.rules = parseAntRules(this.rulesText);
      this.highwayPeriod = o.highwayPeriod || 104;
      this.trailLength = o.trailLength || 2048;
      this.cells = new Uint8Array(width * height);
      this.trail = new Int32Array(this.trailLength).fill(-1);
      this.reset(o.x, o.y, o.dir);
    }

    get colours() { return this.rules.length; }

    /** Leert das Gitter und setzt die Ameise (Standard: Mitte, Blick nach Norden). */
    reset(x, y, dir) {
      this.cells.fill(0);
      this.trail.fill(-1);
      this.x = x === undefined ? this.width >> 1 : x;
      this.y = y === undefined ? this.height >> 1 : y;
      this.dir = dir === undefined ? 0 : dir & 3;
      this.steps = 0;
      this.escaped = false;
      this.highwayAt = 0;
      this._samples = [];
      return this;
    }

    /** Neue Regel; vorhandene Zellfarben werden in den neuen Bereich gefaltet. */
    setRules(text) {
      this.rules = parseAntRules(text);
      this.rulesText = String(text).trim().toUpperCase();
      const k = this.rules.length;
      for (let i = 0; i < this.cells.length; i++) if (this.cells[i] >= k) this.cells[i] %= k;
      this.highwayAt = 0;
      this._samples = [];
      return this;
    }

    /** Setzt die Ameise an eine Position (z. B. per Klick). */
    place(x, y, dir) {
      this.x = x; this.y = y;
      if (dir !== undefined) this.dir = dir & 3;
      this.escaped = false;
      return this;
    }

    /** n Schritte. Ohne Wrap stoppt die Ameise am Rand (`escaped`). */
    step(n) {
      let count = n === undefined ? 1 : n;
      const { cells, rules, width, height, trail } = this;
      const k = rules.length;
      while (count-- > 0 && !this.escaped) {
        const i = this.y * width + this.x;
        const c = cells[i];
        this.dir = (this.dir + rules[c]) & 3;
        cells[i] = (c + 1) % k;
        trail[this.steps % this.trailLength] = i;
        let nx = this.x + DX[this.dir];
        let ny = this.y + DY[this.dir];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
          if (!this.wrap) { this.escaped = true; this.steps++; break; }
          nx = (nx + width) % width;
          ny = (ny + height) % height;
        }
        this.x = nx; this.y = ny;
        this.steps++;
        if (this.steps % this.highwayPeriod === 0 && !this.highwayAt) this._sample();
      }
      return this;
    }

    /* Autobahn-Erkennung: alle `highwayPeriod` Schritte wird die Position notiert;
       drei gleiche, von Null verschiedene Verschiebungen hintereinander = periodische Bewegung. */
    _sample() {
      const s = this._samples;
      s.push([this.x, this.y]);
      if (s.length > 4) s.shift();
      if (s.length < 4) return;
      const d = [];
      for (let i = 1; i < 4; i++) {
        let dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1];
        if (this.wrap) {
          if (dx > this.width / 2) dx -= this.width; else if (dx < -this.width / 2) dx += this.width;
          if (dy > this.height / 2) dy -= this.height; else if (dy < -this.height / 2) dy += this.height;
        }
        d.push([dx, dy]);
      }
      const same = d.every((v) => v[0] === d[0][0] && v[1] === d[0][1]);
      if (same && (d[0][0] !== 0 || d[0][1] !== 0)) this.highwayAt = this.steps;
    }

    /** Anzahl Zellen, die nicht in Farbe 0 sind. */
    population() {
      let n = 0;
      for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) n++;
      return n;
    }
  }

  /* ======================================================= Wireworld */

  const EMPTY = 0, CONDUCTOR = 1, HEAD = 2, TAIL = 3;
  const WW_CHARS = { '.': EMPTY, ' ': EMPTY, '#': CONDUCTOR, 'H': HEAD, 'T': TAIL };
  const WW_CHAR_OF = ['.', '#', 'H', 'T'];

  /** Eine Wireworld-Generation (Moore-Nachbarschaft, keine Randverbindung). */
  function wireworldStep(grid, w, h, out) {
    const next = out || new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const r = y * w, up = r - w, down = r + w;
      const hasU = y > 0, hasD = y < h - 1;
      for (let x = 0; x < w; x++) {
        const i = r + x, v = grid[i];
        if (v === EMPTY) { next[i] = EMPTY; continue; }
        if (v === HEAD) { next[i] = TAIL; continue; }
        if (v === TAIL) { next[i] = CONDUCTOR; continue; }
        const hasL = x > 0, hasR = x < w - 1;
        let n = 0;
        if (hasU) {
          if (grid[up + x] === HEAD) n++;
          if (hasL && grid[up + x - 1] === HEAD) n++;
          if (hasR && grid[up + x + 1] === HEAD) n++;
        }
        if (hasL && grid[r + x - 1] === HEAD) n++;
        if (hasR && grid[r + x + 1] === HEAD) n++;
        if (hasD) {
          if (grid[down + x] === HEAD) n++;
          if (hasL && grid[down + x - 1] === HEAD) n++;
          if (hasR && grid[down + x + 1] === HEAD) n++;
        }
        next[i] = (n === 1 || n === 2) ? HEAD : CONDUCTOR;
      }
    }
    return next;
  }

  /** Muster aus Textzeilen: „.“ leer, „#“ Leiter, „H“ Kopf, „T“ Schweif. */
  function parseWirePattern(rows) {
    const lines = Array.isArray(rows) ? rows.slice() : String(rows).replace(/\r/g, '').split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    const height = lines.length;
    const width = lines.reduce((m, l) => Math.max(m, l.length), 0);
    const cells = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < lines[y].length; x++) {
        const ch = lines[y][x];
        if (!(ch in WW_CHARS)) throw new RangeError('Unbekanntes Zeichen im Wireworld-Muster: ' + ch);
        cells[y * width + x] = WW_CHARS[ch];
      }
    }
    return { width, height, cells };
  }

  function wirePatternToText(grid, w, h) {
    const lines = [];
    for (let y = 0; y < h; y++) {
      let s = '';
      for (let x = 0; x < w; x++) s += WW_CHAR_OF[grid[y * w + x]];
      lines.push(s);
    }
    return lines;
  }

  /** Kopiert ein Muster an (ox, oy) in ein Gitter; Zellen außerhalb werden ignoriert. */
  function stampWirePattern(grid, w, h, pattern, ox, oy) {
    for (let y = 0; y < pattern.height; y++) {
      const gy = oy + y;
      if (gy < 0 || gy >= h) continue;
      for (let x = 0; x < pattern.width; x++) {
        const gx = ox + x;
        if (gx < 0 || gx >= w) continue;
        grid[gy * w + gx] = pattern.cells[y * pattern.width + x];
      }
    }
    return grid;
  }

  function countState(grid, state) {
    let n = 0;
    for (let i = 0; i < grid.length; i++) if (grid[i] === state) n++;
    return n;
  }

  /* --- Bausteine für die Vorlagen ------------------------------------ */

  /* Die Diode: drei Leiter in einer Spalte, dahinter zwei mit Loch. In Durchlassrichtung
     teilt sich das Elektron in zwei Köpfe, die sich wieder vereinen (2 Nachbarn → Kopf).
     Rückwärts entstehen drei Köpfe übereinander – die Zelle davor sieht 3 und sperrt. */
  const DIODE_FORWARD = [
    '....##..........',
    'TH###.##########',
    '....##..........'
  ];
  const DIODE_REVERSE = [
    '....##..........',
    'TH##.###########',
    '....##..........'
  ];

  /* Taktgeber: ein Elektron kreist in einer Schleife; an der Abzweigung wird bei jedem
     Umlauf ein Elektron in den Ausgangsdraht abgegeben. */
  const CLOCK = [
    '.######.........',
    '#......#........',
    '#......#........',
    '#......#########',
    '#TH#####........'
  ];

  /* XOR-Gatter: Eingang A kommt von oben (Spalte 10) durch eine Diode, Eingang B von links
     (Zeile 9) durch eine Diode. Die Ausgabezelle (9,9) hat drei „scharfe“ Nachbarn: (10,8)
     von A sowie (8,8) und (8,10) von B. Nur A → 1 Kopf, nur B → 2 Köpfe (feuert),
     A und B gleichzeitig → 3 Köpfe (sperrt). Die Dioden verhindern, dass ein feuernder
     Ausgang in den jeweils anderen Eingang zurückläuft. */
  const XOR_GATE = [
    '..........#.....',
    '..........#.....',
    '..........#.....',
    '..........#.....',
    '.........###....',
    '.........#.#....',
    '..........#.....',
    '..........#.....',
    '....##..#.#.....',
    '#####.##.#......',
    '....##..#.######',
    '................'
  ];

  /* ODER-Gatter: gleiche Geometrie, aber B erreicht die Ausgabezelle über eine einzelne
     Zelle (8,9). Nur A → 1, nur B → 1, beide → 2 Köpfe: feuert in allen drei Fällen. */
  const OR_GATE = XOR_GATE.map((line, y) => {
    const c = line.split('');
    if (y === 8 || y === 10) c[8] = '.';
    if (y === 9) c[8] = '#';
    return c.join('');
  });

  function xorGate(a, b) {
    const g = XOR_GATE.map((l) => l.split(''));
    if (a) g[0][10] = 'H';
    if (b) g[9][0] = 'H';
    return g.map((l) => l.join(''));
  }

  /* --- kleiner Zeichen-Baukasten für zusammengesetzte Schaltungen --- */
  function makeGrid(w, h) { return Array.from({ length: h }, () => new Array(w).fill('.')); }
  function put(g, x, y, ch) { g[y][x] = ch; }
  function stamp(g, rows, ox, oy, flipV) {
    const h = rows.length;
    rows.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (line[x] !== '.') put(g, ox + x, oy + (flipV ? h - 1 - y : y), line[x]);
      }
    });
  }
  function hline(g, x1, x2, y) { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) put(g, x, y, '#'); }
  function vline(g, x, y1, y2) { for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) put(g, x, y, '#'); }

  /* UND-Gatter als (A ODER B) XOR (A XOR B): links übereinander ein gespiegeltes XOR und ein
     ODER, dazwischen der A-Draht (von rechts), links der B-Draht mit Verzweigung nach oben und
     unten. Beide Ausgänge laufen in ein drittes XOR (rechts). Die Drahtlängen sind so gewählt,
     dass alle Signale taktgenau ankommen (A und B starten gleichzeitig). Ausgang: (57,13). */
  function andGate(a, b) {
    const g = makeGrid(58, 27);
    stamp(g, XOR_GATE, 8, 0, true);   // XOR: A von unten (18,11), B von links (8,2), Ausgang Zeile 1
    stamp(g, OR_GATE, 8, 15, false);  // ODER: A von oben (18,15), B von links (8,24), Ausgang Zeile 25
    hline(g, 18, 34, 13); put(g, 18, 12, '#'); put(g, 18, 14, '#');           // A-Draht + Abzweige
    hline(g, 0, 2, 13); vline(g, 2, 2, 24); hline(g, 3, 7, 2); hline(g, 3, 7, 24); // B-Draht + Abzweige
    hline(g, 24, 50, 1); put(g, 50, 2, '#');                                  // XOR-Ausgang → G3 (A)
    hline(g, 24, 38, 25); vline(g, 38, 12, 24); put(g, 39, 12, '#');          // ODER-Ausgang → G3 (B)
    stamp(g, XOR_GATE, 40, 3, false); // G3: A von oben (50,3), B von links (40,12), Ausgang Zeile 13
    hline(g, 56, 57, 13);
    if (a) { put(g, 34, 13, 'T'); put(g, 33, 13, 'H'); }
    if (b) { put(g, 0, 13, 'T'); put(g, 1, 13, 'H'); }
    return g.map((r) => r.join(''));
  }

  const PRESETS = [
    {
      id: 'diode',
      name: 'Diode – oben durchlässig, unten sperrend',
      rows: [].concat(DIODE_FORWARD, ['................'], DIODE_REVERSE)
    },
    {
      id: 'clock',
      name: 'Taktgeber – Schleife mit einem Elektron',
      rows: CLOCK
    },
    {
      id: 'xor',
      name: 'XOR-Gatter – nur A · nur B · A und B',
      rows: (function () {
        const A = xorGate(true, false), B = xorGate(false, true), AB = xorGate(true, true);
        return A.map((l, i) => l + '...' + B[i] + '...' + AB[i]);
      }())
    },
    {
      id: 'and',
      name: 'UND-Gatter – (A ∨ B) ⊕ (A ⊕ B), beide Eingänge aktiv',
      rows: andGate(true, true)
    }
  ];

  function presetById(id) {
    return PRESETS.find((p) => p.id === id) || null;
  }

  return {
    // 1D
    NEIGHBOURHOODS, ELEMENTARY_PRESETS,
    ruleToTable, tableToRule, elementaryStep, elementaryRun, centeredRow, randomRow, rowToString,
    // Langton
    LangtonAnt, parseAntRules, ANT_PRESETS, DIRECTION_NAMES, DX, DY,
    // Wireworld
    EMPTY, CONDUCTOR, HEAD, TAIL,
    wireworldStep, parseWirePattern, wirePatternToText, stampWirePattern, countState,
    WIREWORLD_PRESETS: PRESETS, presetById, xorGate, andGate
  };
}));
