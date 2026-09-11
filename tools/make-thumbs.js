#!/usr/bin/env node
/* make-thumbs.js – rendert thumbs/<slug>.png (1200×750, 16:10) für jedes Projekt mit thumb-Feld in
 * content/projects.js, per headless Edge. Ohne Abhängigkeiten.
 *
 * Aufruf: node tools/make-thumbs.js [slug …] [--file]      (ohne slug: alle; --file = file:// statt Server)
 *
 * Ablauf: Der eigene serve.js wird auf Port 8108 gestartet (oder ein dort schon laufender genutzt), dann
 * wird jede Demo unter http://localhost:8108/demos/<slug>/ geladen und nach thumbWait ms (Standard 6000,
 * je Demo in tools/demos.config.js) abfotografiert. http statt file://, weil Blazor WebAssembly und Web
 * Worker (Fraktal-Explorer) von file:// nicht laden. Produkte ohne demo-Feld, aber mit links.demo
 * (z. B. Jadaul) werden direkt von ihrer URL fotografiert; schlägt das fehl, entsteht thumbs/<slug>.svg
 * als Platzhalter mit Initialen – dann das thumb-Feld in content/projects.js auf .svg ändern.
 *
 * Manueller Fallback (falls Server oder Edge zicken): eine Demo im Browser öffnen, 1200×750 ausschneiden
 * und als thumbs/<slug>.png ablegen; npm test prüft nur, dass die Datei existiert. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync, spawn } = require('child_process');
const demos = require('./demos.config.js');

const root = path.resolve(__dirname, '..');
const thumbsDir = path.join(root, 'thumbs');
const PORT = 8108;
const EDGE = [process.env.EDGE_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].filter(Boolean).find((p) => fs.existsSync(p));
const args = process.argv.slice(2);
const useFile = args.includes('--file');
const only = args.filter((a) => !a.startsWith('--'));

if (!EDGE) { console.error('make-thumbs: msedge.exe nicht gefunden (EDGE_PATH setzen).'); process.exit(1); }

/* content/projects.js lesen: "window.PORTFOLIO_PROJECTS = <JSON>;" */
function readProjects() {
  const src = fs.readFileSync(path.join(root, 'content', 'projects.js'), 'utf8');
  const m = /^\s*window\.PORTFOLIO_PROJECTS\s*=\s*/m.exec(src);
  if (!m) throw new Error('content/projects.js: Kopf "window.PORTFOLIO_PROJECTS = " fehlt');
  return JSON.parse(src.slice(m.index + m[0].length).trim().replace(/;\s*$/, ''));
}
const waitFor = Object.fromEntries(demos.map((d) => [d.slug, d.thumbWait || 6000]));

/* Aufträge: slug, Ziel-PNG, URL (lokal oder extern) */
function jobs(serverUrl) {
  const out = [];
  for (const p of readProjects()) {
    if (!p.thumb) continue;
    const slug = path.basename(p.thumb).replace(/\.[a-z]+$/, '');
    if (only.length && !only.includes(slug)) continue;
    const png = path.join(thumbsDir, slug + '.png');
    let url = null, external = false;
    if (p.demo) {
      const isBlazor = demos.some((d) => d.slug === slug && d.type === 'blazor');
      if (serverUrl) url = serverUrl + '/' + p.demo.replace(/index\.html$/, '');
      else if (!isBlazor) url = 'file:///' + path.join(root, p.demo).replace(/\\/g, '/');
      else { console.warn('  ' + slug + ': Blazor braucht http – ohne Server übersprungen'); continue; }
    } else if (p.links && /^https?:\/\//.test(p.links.demo || '')) { url = p.links.demo; external = true; }
    else continue;
    out.push({ slug, png, url, external, wait: waitFor[slug] || 6000, title: (p.title && (p.title.en || p.title.de)) || slug });
  }
  return out;
}

function ping(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => { req.destroy(); resolve(false); });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer() {
  const url = 'http://localhost:' + PORT;
  if (await ping(url + '/index.html')) { console.log('make-thumbs: nutze bereits laufenden Server ' + url); return { url, child: null }; }
  const child = spawn(process.execPath, [path.join(root, 'serve.js'), String(PORT)], { cwd: root, stdio: 'ignore', windowsHide: true });
  for (let i = 0; i < 40; i++) { await sleep(250); if (await ping(url + '/index.html')) return { url, child }; }
  child.kill();
  return null;
}

/* Ein Edge-Aufruf je Bild mit eigenem, frischem Profilordner: Mit geteiltem Profil würde der zweite Aufruf
 * nur an die schon laufende Instanz weitergereicht und sofort zurückkehren. Außerdem kehrt msedge.exe
 * mitunter zurück, bevor das PNG fertig geschrieben ist – deshalb anschließend auf die Datei warten. */
async function screenshot(job) {
  fs.mkdirSync(path.dirname(job.png), { recursive: true });
  if (fs.existsSync(job.png)) fs.unlinkSync(job.png);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-edge-'));
  try {
    execFileSync(EDGE, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + userDataDir,
      '--hide-scrollbars', '--window-size=1200,750', '--virtual-time-budget=' + job.wait,
      '--screenshot=' + job.png, job.url
    ], { stdio: 'ignore', timeout: job.wait + 90000, windowsHide: true });
    let size = 0;
    for (let i = 0; i < 120; i++) { /* bis 60 s: Datei da und Größe zwei Messungen lang stabil */
      await sleep(500);
      if (!fs.existsSync(job.png)) continue;
      const s = fs.statSync(job.png).size;
      if (s > 0 && s === size) return s;
      size = s;
    }
    throw new Error(fs.existsSync(job.png) ? 'PNG wurde nicht fertig geschrieben' : 'kein PNG entstanden');
  } finally {
    for (let i = 0; i < 10; i++) { try { fs.rmSync(userDataDir, { recursive: true, force: true }); break; } catch (e) { await sleep(500); } }
  }
}

function initials(title) {
  const words = String(title).split(/[\s–—-]+/).filter((w) => /^[A-Za-z0-9]/.test(w));
  return words.length >= 2 ? (words[0][0] + words[1][0]).toUpperCase() : (words[0] || title).slice(0, 2);
}
function svgPlaceholder(job) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" width="1200" height="750">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#111833"/><stop offset="1" stop-color="#0b1020"/></linearGradient>' +
    '<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(56,189,248,.14)"/></pattern></defs>' +
    '<rect width="1200" height="750" fill="url(#g)"/><rect width="1200" height="750" fill="url(#p)"/>' +
    '<text x="600" y="420" text-anchor="middle" font-family="Cambria Math, Cambria, Georgia, serif" font-size="220" font-weight="600" fill="#38bdf8" opacity=".9">' +
    initials(job.title).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text></svg>\n';
  const file = job.png.replace(/\.png$/, '.svg');
  fs.writeFileSync(file, svg);
  return file;
}

(async function main() {
  const server = useFile ? null : await startServer();
  if (!useFile && !server) console.warn('make-thumbs: Server auf Port ' + PORT + ' startet nicht – weiche auf file:// aus (Blazor wird übersprungen).');
  const list = jobs(server && server.url);
  if (!list.length) { console.error('make-thumbs: nichts zu tun (kein Projekt mit thumb-Feld' + (only.length ? ' für ' + only.join(', ') : '') + ')'); if (server && server.child) server.child.kill(); process.exit(1); }
  const small = [], failed = [];
  try {
    for (const job of list) {
      process.stdout.write('make-thumbs: ' + job.slug + '  <-  ' + job.url + '  ');
      try {
        const size = await screenshot(job);
        console.log('ok (' + Math.round(size / 1024) + ' KB)');
        if (size < 20 * 1024) small.push(job.slug); /* fast einfarbig = vermutlich leer, Demo braucht Klick */
      } catch (e) {
        console.log('FEHLER: ' + e.message);
        if (job.external) { const f = svgPlaceholder(job); console.log('  -> Platzhalter ' + path.relative(root, f) + ' erzeugt; thumb-Feld in content/projects.js auf .svg ändern.'); }
        failed.push(job.slug);
      }
    }
  } finally {
    if (server && server.child) server.child.kill();
  }
  console.log('make-thumbs: fertig – ' + (list.length - failed.length) + '/' + list.length + ' Bilder in thumbs/');
  if (small.length) console.log('  Hinweis, sehr kleine (vermutlich leere) Bilder – Demo braucht evtl. einen Klick: ' + small.join(', '));
  if (failed.length) { console.log('  fehlgeschlagen: ' + failed.join(', ')); process.exit(1); }
}());
