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
 *         thumbWait: Renderzeit in ms für das Vorschaubild (Standard 6000). */
'use strict';

module.exports = [
  { slug: 'game-of-life',           source: 'C:\\dev\\GameOfLife',        title: 'Game of Life' },
  { slug: 'cellular-automata',      source: 'C:\\dev\\CellularAutomata',  title: 'Zelluläre Automaten' },
  { slug: 'fractal-explorer',       source: 'C:\\dev\\FractalExplorer',   title: 'Fraktal-Explorer' },
  { slug: 'reaction-diffusion',     source: 'C:\\dev\\ReactionDiffusion', title: 'Reaktions-Diffusion' },
  { slug: 'chaos-game',             source: 'C:\\dev\\ChaosGame',         title: 'Chaos-Spiel & L-Systeme' },
  { slug: 'voronoi-delaunay',       source: 'C:\\dev\\VoronoiDelaunay',   title: 'Voronoi & Delaunay' },
  { slug: 'boids',                  source: 'C:\\dev\\Boids',             title: 'Boids' },
  { slug: 'pendulum-nbody',         source: 'C:\\dev\\PendulumNBody',     title: 'Doppelpendel & N-Körper' },
  { slug: 'fluid-sim',              source: 'C:\\dev\\FluidSim',          title: 'Fluid-Simulation' },
  { slug: 'metaballs',              source: 'C:\\dev\\Metaballs',         title: 'Marching Squares & Metaballs' },
  { slug: 'particle-network',       source: 'C:\\dev\\ParticleNetwork',   title: 'Particle Network' },
  { slug: 'particle-effects',       source: 'C:\\dev\\Particle Effects',  title: 'Particle Effects (2024)' },
  { slug: 'particle-physics',       source: 'C:\\dev\\Particle Physics',  title: 'Particle Physics (2024)' },
  { slug: 'wave-function-collapse', source: 'C:\\dev\\WaveFunctionCollapse\\src\\Wfc.Web', title: 'Wave Function Collapse', type: 'blazor', thumbWait: 15000 }
];
