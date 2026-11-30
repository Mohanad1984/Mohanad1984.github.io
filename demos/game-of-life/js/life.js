/*!
 * life.js – engine for Conway's Game of Life and other "Life-like" rules.
 * Pure logic, no DOM. Works in the browser (window.Life) and in Node (require).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Life = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_RULE = 'B3/S23';

  /* ------------------------------------------------------------ rules */

  function uniqueSortedDigits(s) {
    return Array.from(new Set(s.split(''))).sort().join('');
  }

  /**
   * Parses a rule string such as "B3/S23" (birth/survival) or the older
   * "23/3" (survival/birth) notation. Returns null when the string is invalid.
   */
  function parseRule(str) {
    if (typeof str !== 'string') return null;
    const s = str.trim().toUpperCase().replace(/\s+/g, '');
    let birth, survive;
    let m = /^B([0-8]*)\/S([0-8]*)$/.exec(s);
    if (m) {
      birth = m[1]; survive = m[2];
    } else {
      m = /^([0-8]*)\/([0-8]*)$/.exec(s);
      if (!m) return null;
      survive = m[1]; birth = m[2];
    }
    const b = new Uint8Array(9), sv = new Uint8Array(9);
    for (const ch of birth) b[+ch] = 1;
    for (const ch of survive) sv[+ch] = 1;
    return {
      birth: b,
      survive: sv,
      name: 'B' + uniqueSortedDigits(birth) + '/S' + uniqueSortedDigits(survive)
    };
  }

  /* -------------------------------------------------------- geometry */

  function boundsOf(cells) {
    if (!cells || !cells.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of cells) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  /** Shifts a cell list so that its bounding box starts at (0, 0). */
  function normalize(cells) {
    const b = boundsOf(cells);
    if (!b) return [];
    return cells.map(([x, y]) => [x - b.x0, y - b.y0]);
  }

  /** Rotates 90° clockwise. */
  function rotate(cells) { return normalize(cells.map(([x, y]) => [-y, x])); }
  function flipH(cells) { return normalize(cells.map(([x, y]) => [-x, y])); }
  function flipV(cells) { return normalize(cells.map(([x, y]) => [x, -y])); }

  /* ------------------------------------------------------------- RLE */

  /** Stable error codes of parseRLE; the UI translates them (the message stays English for logs and tests). */
  const RLE_ERRORS = ['text', 'char', 'empty'];

  function rleError(code, message, detail) {
    const e = new Error(message);
    e.code = code;
    if (detail !== undefined) e.detail = detail;
    return e;
  }

  /**
   * Parses Run Length Encoded patterns (the de-facto standard used by
   * LifeWiki / Golly). Supports "#" comments, the "x = , y = , rule = " header,
   * multi-line bodies and run counts for b, o, $ and "!" as terminator.
   * Throws an Error with `code` ('text' | 'char' | 'empty') and, for 'char', `detail` (the character).
   */
  function parseRLE(text) {
    if (typeof text !== 'string') throw rleError('text', 'RLE text expected');
    let name = null, rule = null, body = '';
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line[0] === '#') {
        if (/^#N/i.test(line)) name = line.slice(2).trim();
        continue;
      }
      if (/^x\s*=/i.test(line)) {
        const r = /rule\s*=\s*([^,\s]+)/i.exec(line);
        if (r) rule = r[1];
        continue;
      }
      body += line;
    }
    const cells = [];
    let x = 0, y = 0, count = '';
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch >= '0' && ch <= '9') { count += ch; continue; }
      const n = count ? parseInt(count, 10) : 1;
      count = '';
      if (ch === 'b' || ch === '.') {
        x += n;
      } else if (ch === '$') {
        y += n; x = 0;
      } else if (ch === '!') {
        break;
      } else if (/[A-Za-z]/.test(ch)) {
        for (let k = 0; k < n; k++) cells.push([x++, y]);
      } else if (!/\s/.test(ch)) {
        throw rleError('char', 'unexpected character "' + ch + '"', ch);
      }
    }
    if (!cells.length) throw rleError('empty', 'pattern is empty');
    const b = boundsOf(cells);
    return { name, rule, width: b.w, height: b.h, cells: normalize(cells) };
  }

  /** Encodes a cell list as RLE, wrapped at 70 characters like Golly does. */
  function toRLE(cells, rule, name) {
    rule = rule || DEFAULT_RULE;
    const header = (name ? '#N ' + name + '\n' : '');
    if (!cells || !cells.length) return header + 'x = 0, y = 0, rule = ' + rule + '\n!';
    const b = boundsOf(cells);
    const rows = new Map();
    for (const [x, y] of cells) {
      const ry = y - b.y0;
      if (!rows.has(ry)) rows.set(ry, []);
      rows.get(ry).push(x - b.x0);
    }
    const out = [];
    const run = (n, ch) => out.push(n > 1 ? n + ch : ch);
    let prevY = -1;
    for (let y = 0; y < b.h; y++) {
      const xs = rows.get(y);
      if (!xs) continue;
      if (prevY >= 0) run(y - prevY, '$');
      prevY = y;
      xs.sort((p, q) => p - q);
      let cursor = 0;
      for (let i = 0; i < xs.length; i++) {
        const start = xs[i];
        while (i + 1 < xs.length && xs[i + 1] <= xs[i] + 1) i++;
        const end = xs[i];
        if (start > cursor) run(start - cursor, 'b');
        run(end - start + 1, 'o');
        cursor = end + 1;
      }
    }
    out.push('!');
    const body = out.join('');
    const lines = [];
    for (let i = 0; i < body.length; i += 70) lines.push(body.slice(i, i + 70));
    return header + 'x = ' + b.w + ', y = ' + b.h + ', rule = ' + rule + '\n' + lines.join('\n');
  }

  /* ------------------------------------------------------------ grid */

  class Grid {
    constructor(cols, rows) {
      this.cols = 0; this.rows = 0;
      this.cells = null; this.next = null; this.age = null;
      this.generation = 0;
      this.population = 0;
      this.wrap = true;
      this.setRule(DEFAULT_RULE);
      this.resize(cols, rows);
    }

    setRule(str) {
      const r = parseRule(str);
      if (!r) return false;
      this.birth = r.birth; this.survive = r.survive; this.ruleName = r.name;
      return true;
    }

    /** Resizes the world; existing content is kept centred. */
    resize(cols, rows) {
      cols = Math.max(1, cols | 0); rows = Math.max(1, rows | 0);
      const cells = new Uint8Array(cols * rows);
      const age = new Uint16Array(cols * rows);
      let pop = 0;
      if (this.cells) {
        const dx = Math.floor((cols - this.cols) / 2), dy = Math.floor((rows - this.rows) / 2);
        for (let y = 0; y < this.rows; y++) {
          const ny = y + dy;
          if (ny < 0 || ny >= rows) continue;
          for (let x = 0; x < this.cols; x++) {
            const nx = x + dx;
            if (nx < 0 || nx >= cols) continue;
            const v = this.cells[y * this.cols + x];
            if (v) { cells[ny * cols + nx] = 1; age[ny * cols + nx] = this.age[y * this.cols + x]; pop++; }
          }
        }
      }
      this.cols = cols; this.rows = rows;
      this.cells = cells; this.age = age; this.next = new Uint8Array(cols * rows);
      this.population = pop;
    }

    inside(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }

    get(x, y) { return this.inside(x, y) ? this.cells[y * this.cols + x] : 0; }

    /** Sets one cell (no wrapping). Returns true when the cell changed. */
    set(x, y, v) {
      if (!this.inside(x, y)) return false;
      v = v ? 1 : 0;
      const i = y * this.cols + x;
      if (this.cells[i] === v) return false;
      this.cells[i] = v;
      this.age[i] = v;
      this.population += v ? 1 : -1;
      return true;
    }

    toggle(x, y) { return this.set(x, y, !this.get(x, y)); }

    clear() {
      this.cells.fill(0); this.age.fill(0);
      this.generation = 0; this.population = 0;
    }

    randomize(density, rng) {
      rng = rng || Math.random;
      let pop = 0;
      for (let i = 0; i < this.cells.length; i++) {
        const v = rng() < density ? 1 : 0;
        this.cells[i] = v; this.age[i] = v; pop += v;
      }
      this.generation = 0; this.population = pop;
    }

    /** Stamps a cell list at (ox, oy); wraps around when `wrap` is on, clips otherwise. */
    stamp(cells, ox, oy) {
      const { cols, rows } = this;
      let changed = 0;
      for (const [dx, dy] of cells) {
        let x = ox + dx, y = oy + dy;
        if (this.wrap) { x = ((x % cols) + cols) % cols; y = ((y % rows) + rows) % rows; }
        if (this.set(x, y, 1)) changed++;
      }
      return changed;
    }

    liveCells() {
      const out = [], { cols, rows, cells } = this;
      for (let y = 0; y < rows; y++) {
        const r = y * cols;
        for (let x = 0; x < cols; x++) if (cells[r + x]) out.push([x, y]);
      }
      return out;
    }

    bounds() { return boundsOf(this.liveCells()); }

    /** Advances the world by one generation. */
    step() {
      const { cols, rows, cells, next, age, birth, survive, wrap } = this;
      let pop = 0;
      for (let y = 0; y < rows; y++) {
        let yu = y - 1, yd = y + 1;
        if (wrap) { if (yu < 0) yu = rows - 1; if (yd >= rows) yd = 0; }
        const hasU = yu >= 0, hasD = yd < rows;
        const r = y * cols, ru = yu * cols, rd = yd * cols;
        for (let x = 0; x < cols; x++) {
          let xl = x - 1, xr = x + 1;
          if (wrap) { if (xl < 0) xl = cols - 1; if (xr >= cols) xr = 0; }
          const hasL = xl >= 0, hasR = xr < cols;
          let n = 0;
          if (hasU) { n += cells[ru + x]; if (hasL) n += cells[ru + xl]; if (hasR) n += cells[ru + xr]; }
          if (hasL) n += cells[r + xl];
          if (hasR) n += cells[r + xr];
          if (hasD) { n += cells[rd + x]; if (hasL) n += cells[rd + xl]; if (hasR) n += cells[rd + xr]; }
          const i = r + x, alive = cells[i];
          const v = alive ? survive[n] : birth[n];
          next[i] = v;
          if (v) { pop++; age[i] = alive ? (age[i] < 65535 ? age[i] + 1 : 65535) : 1; }
          else age[i] = 0;
        }
      }
      this.next = cells; this.cells = next;
      this.generation++;
      this.population = pop;
    }
  }

  return { Grid, parseRule, parseRLE, toRLE, boundsOf, normalize, rotate, flipH, flipV, DEFAULT_RULE, RLE_ERRORS };
}));
