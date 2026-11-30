/* Pattern library (RLE). Each entry has a stable `id`; the visible name comes from js/lang.js (key "pat.<id>"),
 * the category title from "cat.<id>". `name` is the LifeWiki name and is only kept as a reference. */
(function (root) {
  'use strict';

  var PATTERNS = [
    { id: 'still', items: [
      { id: 'block',   name: 'Block',   rle: '2o$2o!' },
      { id: 'beehive', name: 'Beehive', rle: 'b2o$o2bo$b2o!' },
      { id: 'loaf',    name: 'Loaf',    rle: 'b2o$o2bo$bobo$2bo!' },
      { id: 'boat',    name: 'Boat',    rle: '2o$obo$bo!' },
      { id: 'tub',     name: 'Tub',     rle: 'bo$obo$bo!' }
    ]},
    { id: 'osc', items: [
      { id: 'blinker',        name: 'Blinker',        rle: '3o!' },
      { id: 'toad',           name: 'Toad',           rle: 'b3o$3o!' },
      { id: 'beacon',         name: 'Beacon',         rle: '2o$2o$2b2o$2b2o!' },
      { id: 'clock',          name: 'Clock',          rle: '2bo$obo$bobo$bo!' },
      { id: 'pulsar',         name: 'Pulsar',         rle: '2b3o3b3o2b2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b2$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o2b!' },
      { id: 'pentadecathlon', name: 'Pentadecathlon', rle: '2bo4bo$2ob4ob2o$2bo4bo!' },
      { id: 'figure8',        name: 'Figure eight',   rle: '3o$3o$3o$3b3o$3b3o$3b3o!' },
      { id: 'galaxy',         name: "Kok's galaxy",   rle: '6ob2o$6ob2o$7b2o$2o5b2o$2o5b2o$2o5b2o$2o$2ob6o$2ob6o!' }
    ]},
    { id: 'ship', items: [
      { id: 'glider', name: 'Glider', rle: 'bo$2bo$3o!' },
      { id: 'lwss',   name: 'LWSS',   rle: 'bo2bo$o$o3bo$4o!' },
      { id: 'mwss',   name: 'MWSS',   rle: '3bo$bo3bo$o$o4bo$5o!' },
      { id: 'hwss',   name: 'HWSS',   rle: '3b2o$bo4bo$o$o5bo$6o!' }
    ]},
    { id: 'gun', items: [
      { id: 'gosper',    name: 'Gosper glider gun',     rle: '24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!' },
      { id: 'growth10',  name: 'Infinite growth (10)',  rle: '6bo$4bob2o$4bobo$4bo$2bo$obo!' },
      { id: 'growthrow', name: 'Infinite growth (row)', rle: '8ob5o3b3o6b7ob5o!' }
    ]},
    { id: 'meth', items: [
      { id: 'rpentomino', name: 'R-pentomino', rle: 'b2o$2o$bo!' },
      { id: 'diehard',    name: 'Diehard',     rle: '6bo$2o$bo3b3o!' },
      { id: 'acorn',      name: 'Acorn',       rle: 'bo$3bo$2o2b3o!' }
    ]}
  ];

  root.LIFE_PATTERNS = PATTERNS;
  if (typeof module !== 'undefined' && module.exports) module.exports = PATTERNS;
}(typeof window !== 'undefined' ? window : globalThis));
