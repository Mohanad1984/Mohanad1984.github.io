/*!
 * quadtree.js – Punkt-Quadtree für die Nachbarsuche (übernommen aus dem Boids-Projekt).
 * Hier findet er die Verbindungs-Kandidaten im Umkreis d_max jedes Partikels.
 * Reine Logik ohne DOM. Läuft im Browser (window.Quadtree) und in Node (require).
 *
 * Verwendung:
 *   const tree = new Quadtree({ x: 0, y: 0, w: 800, h: 600 }, 8);
 *   tree.insert(x, y, id);                 // id = beliebiger Wert, z. B. Boid-Index
 *   tree.queryCircle(cx, cy, r, out);      // ids aller Punkte mit Abstand <= r
 *   tree.queryRect(x, y, w, h, out);       // ids aller Punkte im Rechteck (Ränder inklusive)
 *   tree.clear();                          // vor jedem Frame neu aufbauen
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Quadtree = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Ein Knoten des Baums: entweder Blatt mit Punkten oder innerer Knoten mit vier Kindern. */
  class Node {
    constructor(x, y, w, h, depth) {
      this.x = x; this.y = y; this.w = w; this.h = h;
      this.depth = depth;
      this.xs = []; this.ys = []; this.ids = [];
      this.children = null;
    }
    get isLeaf() { return this.children === null; }
    get length() { return this.xs.length; }
  }

  /** Index des Kindes, in das (x, y) gehört – Punkte auf der Mittellinie gehen nach rechts bzw. unten. */
  function childIndex(node, x, y) {
    const mx = node.x + node.w / 2, my = node.y + node.h / 2;
    return (x >= mx ? 1 : 0) + (y >= my ? 2 : 0);
  }

  function subdivide(node) {
    const hw = node.w / 2, hh = node.h / 2, d = node.depth + 1;
    node.children = [
      new Node(node.x, node.y, hw, hh, d),
      new Node(node.x + hw, node.y, hw, hh, d),
      new Node(node.x, node.y + hh, hw, hh, d),
      new Node(node.x + hw, node.y + hh, hw, hh, d)
    ];
    const xs = node.xs, ys = node.ys, ids = node.ids;
    for (let i = 0; i < xs.length; i++) {
      const c = node.children[childIndex(node, xs[i], ys[i])];
      c.xs.push(xs[i]); c.ys.push(ys[i]); c.ids.push(ids[i]);
    }
    node.xs = []; node.ys = []; node.ids = [];
  }

  /** Quadrat des Abstands von (cx, cy) zum nächsten Punkt des Rechtecks (0, wenn innen). */
  function rectDistSq(node, cx, cy) {
    const dx = cx < node.x ? node.x - cx : (cx > node.x + node.w ? cx - node.x - node.w : 0);
    const dy = cy < node.y ? node.y - cy : (cy > node.y + node.h ? cy - node.y - node.h : 0);
    return dx * dx + dy * dy;
  }

  class Quadtree {
    /**
     * @param {{x:number,y:number,w:number,h:number}} bounds Weltausschnitt (Ränder inklusive)
     * @param {number} capacity  Punkte pro Blatt, bevor es geteilt wird
     * @param {number} maxDepth  Tiefenbegrenzung (schützt vor Endlosteilung bei identischen Punkten)
     */
    constructor(bounds, capacity = 8, maxDepth = 12) {
      this.capacity = Math.max(1, capacity | 0);
      this.maxDepth = Math.max(0, maxDepth | 0);
      this.size = 0;
      this.setBounds(bounds || { x: 0, y: 0, w: 1, h: 1 });
    }

    /** Setzt neue Grenzen und leert den Baum. */
    setBounds(bounds) {
      this.bounds = { x: +bounds.x || 0, y: +bounds.y || 0, w: +bounds.w || 0, h: +bounds.h || 0 };
      this.clear();
    }

    /** Entfernt alle Punkte (Grenzen bleiben). */
    clear() {
      const b = this.bounds;
      this.root = new Node(b.x, b.y, b.w, b.h, 0);
      this.size = 0;
    }

    /** Alias – für den Frame-Aufbau lesbarer. */
    rebuild(bounds) {
      if (bounds) this.setBounds(bounds); else this.clear();
      return this;
    }

    contains(x, y) {
      const b = this.bounds;
      return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    }

    /** Fügt einen Punkt ein. Gibt false zurück, wenn er außerhalb liegt oder nicht endlich ist. */
    insert(x, y, id) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !this.contains(x, y)) return false;
      if (id === undefined) id = this.size;
      let node = this.root;
      for (;;) {
        if (node.children !== null) { node = node.children[childIndex(node, x, y)]; continue; }
        node.xs.push(x); node.ys.push(y); node.ids.push(id);
        if (node.xs.length > this.capacity && node.depth < this.maxDepth) subdivide(node);
        break;
      }
      this.size++;
      return true;
    }

    /** Baut den Baum aus einem verschachtelten Positions-Array [x0, y0, x1, y1, …] auf. */
    insertAll(positions, count) {
      const n = count === undefined ? positions.length / 2 : count;
      for (let i = 0; i < n; i++) this.insert(positions[2 * i], positions[2 * i + 1], i);
      return this;
    }

    /** Anzahl eingefügter Punkte. */
    count() { return this.size; }

    /** Alle ids der Punkte im Rechteck (Ränder inklusive) – hängt an `out` an und gibt es zurück. */
    queryRect(rx, ry, rw, rh, out) {
      if (!out) out = [];
      const x1 = rx + rw, y1 = ry + rh;
      const stack = [this.root];
      while (stack.length) {
        const node = stack.pop();
        if (node.x > x1 || node.x + node.w < rx || node.y > y1 || node.y + node.h < ry) continue;
        if (node.children !== null) {
          stack.push(node.children[0], node.children[1], node.children[2], node.children[3]);
          continue;
        }
        const xs = node.xs, ys = node.ys, ids = node.ids;
        for (let i = 0; i < xs.length; i++) {
          const x = xs[i], y = ys[i];
          if (x >= rx && x <= x1 && y >= ry && y <= y1) out.push(ids[i]);
        }
      }
      return out;
    }

    /** Alle ids der Punkte mit Abstand <= r zu (cx, cy) – hängt an `out` an und gibt es zurück. */
    queryCircle(cx, cy, r, out) {
      if (!out) out = [];
      if (!(r >= 0)) return out;
      const r2 = r * r;
      const stack = [this.root];
      while (stack.length) {
        const node = stack.pop();
        if (rectDistSq(node, cx, cy) > r2) continue;
        if (node.children !== null) {
          stack.push(node.children[0], node.children[1], node.children[2], node.children[3]);
          continue;
        }
        const xs = node.xs, ys = node.ys, ids = node.ids;
        for (let i = 0; i < xs.length; i++) {
          const dx = xs[i] - cx, dy = ys[i] - cy;
          if (dx * dx + dy * dy <= r2) out.push(ids[i]);
        }
      }
      return out;
    }

    /** Generische Abfrage: {x, y, r} = Kreis, {x, y, w, h} = Rechteck. */
    query(shape, out) {
      if (shape && typeof shape.r === 'number') return this.queryCircle(shape.x, shape.y, shape.r, out);
      return this.queryRect(shape.x, shape.y, shape.w, shape.h, out);
    }

    /** Ruft cb(node) für jeden Knoten auf (Wurzel zuerst). Praktisch zum Zeichnen der Zellen. */
    forEachNode(cb) {
      const stack = [this.root];
      while (stack.length) {
        const node = stack.pop();
        cb(node);
        if (node.children !== null) stack.push(node.children[0], node.children[1], node.children[2], node.children[3]);
      }
    }

    /** Anzahl aller Knoten (innere + Blätter). */
    nodeCount() { let n = 0; this.forEachNode(() => n++); return n; }

    /** Anzahl der Blätter. */
    leafCount() { let n = 0; this.forEachNode((node) => { if (node.children === null) n++; }); return n; }

    /** Größte Tiefe im Baum (Wurzel = 0). */
    depth() { let d = 0; this.forEachNode((node) => { if (node.depth > d) d = node.depth; }); return d; }
  }

  Quadtree.Node = Node;
  Quadtree.Quadtree = Quadtree;
  return Quadtree;
}));
