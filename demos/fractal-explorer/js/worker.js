/* worker.js – Web Worker: berechnet einen horizontalen Streifen und schickt den Puffer per Transfer zurück. */
'use strict';
importScripts('fractal.js');

self.onmessage = function (e) {
  const task = e.data;
  const values = self.Fractal.renderBand(task);
  self.postMessage({ gen: task.gen, pass: task.pass, y0: task.y0, y1: task.y1, width: task.width, values }, [values.buffer]);
};
