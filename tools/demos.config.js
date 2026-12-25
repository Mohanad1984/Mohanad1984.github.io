/* demos.config.js – Tabelle aller gebündelten Demos (Quelle → demos/<slug>/).
 * Wird von tools/sync-demos.js und tools/make-thumbs.js gelesen.
 *
 * Eine Demo hinzufügen = eine Zeile hier + ein Eintrag in content/projects.js
 * (demo: "demos/<slug>/index.html", thumb: "thumbs/<slug>.png"), danach
 * `npm run sync-demos` und `npm run thumbs`.
 *
 * Felder: slug (Ordnername unter demos/ und Dateiname unter thumbs/),
 *         source (Quellordner mit index.html; bei type "blazor" der Ordner mit der .csproj),
 *         title (nur für die Konsolenausgabe),
 *         type: "static" (Standard: index.html + css/ + js/ + referenzierte Dateien kopieren)
 *               oder "blazor" (dotnet publish, wwwroot/ wird übernommen),
 *         autostart: { first?, set?, play, still?, stillClicks?, touch? } = CSS-Selektoren; die Demo startet beim Laden von selbst (erst first, z. B. eine Szene wählen, dann play).
 *               Bei „Bewegung reduzieren“ wird stattdessen still geklickt (fertiges Bild) bzw. erst beim Berühren von touch gestartet,
 *         thumbWait: Renderzeit in ms für das Vorschaubild (Standard 6000). */
'use strict';

module.exports = [
  { slug: 'game-of-life',           source: 'C:\\dev\\GameOfLife',        title: 'Game of Life' },
  { slug: 'fractal-explorer',       source: 'C:\\dev\\FractalExplorer',   title: 'Fraktal-Explorer' },
  { slug: 'chaos-game',             source: 'C:\\dev\\ChaosGame',         title: 'Chaos-Spiel & L-Systeme' },
  { slug: 'voronoi-delaunay',       source: 'C:\\dev\\VoronoiDelaunay',   title: 'Voronoi & Delaunay' },
  { slug: 'boids',                  source: 'C:\\dev\\Boids',             title: 'Boids' },
  { slug: 'fluid-sim',              source: 'C:\\dev\\FluidSim',          title: 'Fluid-Simulation', autostart: { first: '[data-preset="strahlen"]', set: { '#dissip': 1 }, play: '#btn-play', still: '#btn-step', stillClicks: 70, touch: 'canvas' } },
  { slug: 'wave-function-collapse', source: 'C:\\dev\\WaveFunctionCollapse\\src\\Wfc.Web', title: 'Wave Function Collapse', type: 'blazor', thumbWait: 15000, autostart: { play: '.btn-primary', still: '.btn-primary + .btn-tool + .btn-tool' } }
];
