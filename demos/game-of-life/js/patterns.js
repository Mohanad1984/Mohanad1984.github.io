/* Pattern library (RLE). Names follow LifeWiki; categories are translated in app.js. */
window.LIFE_PATTERNS = [
  { id: 'still', items: [
    { name: 'Block',   rle: '2o$2o!' },
    { name: 'Beehive', rle: 'b2o$o2bo$b2o!' },
    { name: 'Loaf',    rle: 'b2o$o2bo$bobo$2bo!' },
    { name: 'Boat',    rle: '2o$obo$bo!' },
    { name: 'Tub',     rle: 'bo$obo$bo!' }
  ]},
  { id: 'osc', items: [
    { name: 'Blinker',        rle: '3o!' },
    { name: 'Toad',           rle: 'b3o$3o!' },
    { name: 'Beacon',         rle: '2o$2o$2b2o$2b2o!' },
    { name: 'Clock',          rle: '2bo$obo$bobo$bo!' },
    { name: 'Pulsar',         rle: '2b3o3b3o2b2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b2$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o2b!' },
    { name: 'Pentadecathlon', rle: '2bo4bo$2ob4ob2o$2bo4bo!' },
    { name: 'Figure eight',   rle: '3o$3o$3o$3b3o$3b3o$3b3o!' },
    { name: "Kok's galaxy",   rle: '6ob2o$6ob2o$7b2o$2o5b2o$2o5b2o$2o5b2o$2o$2ob6o$2ob6o!' }
  ]},
  { id: 'ship', items: [
    { name: 'Glider', rle: 'bo$2bo$3o!' },
    { name: 'LWSS',   rle: 'bo2bo$o$o3bo$4o!' },
    { name: 'MWSS',   rle: '3bo$bo3bo$o$o4bo$5o!' },
    { name: 'HWSS',   rle: '3b2o$bo4bo$o$o5bo$6o!' }
  ]},
  { id: 'gun', items: [
    { name: 'Gosper glider gun',     rle: '24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!' },
    { name: 'Infinite growth (10)',  rle: '6bo$4bob2o$4bobo$4bo$2bo$obo!' },
    { name: 'Infinite growth (row)', rle: '8ob5o3b3o6b7ob5o!' }
  ]},
  { id: 'meth', items: [
    { name: 'R-pentomino', rle: 'b2o$2o$bo!' },
    { name: 'Diehard',     rle: '6bo$2o$bo3b3o!' },
    { name: 'Acorn',       rle: 'bo$3bo$2o2b3o!' }
  ]}
];
