#!/usr/bin/env node
/* check-links.js – Prüfskript ohne Abhängigkeiten (npm test).
 *
 * 1. content/site.js und content/projects.js müssen JSON-formatiert sein ("window.X = { … };" bzw. "[ … ];"):
 *    Nach Abschneiden des Kopfes wird der Rest mit JSON.parse geprüft. site.js braucht de/en/ar mit
 *    hero/about/timeline/contact, projects.js eine Liste mit id, category, status, title/summary in drei
 *    Sprachen; jedes demo-/thumb-Feld muss auf eine vorhandene Datei unter demos/ bzw. thumbs/ zeigen.
 * 2. Jedes href/src in den Wurzel-HTML-Seiten und jedes url(...) in css/*.css muss auf eine vorhandene
 *    lokale Datei zeigen (relative Pfade, auch mit #anker: der Anker muss als id im Zieldokument existieren).
 *    demos/ wird bewusst NICHT durchsucht – die Demos sind eigenständige, unveränderte Kopien.
 * 3. Keine externen Skripte/Stylesheets (Seite darf nichts nachladen) und keine Altlasten
 *    (tsParticles, ms-solution.eu, Cookie-Banner, Webpack) in HTML/CSS/JS der Seite selbst. */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const errors = [];
const fail = (file, msg) => errors.push(path.relative(root, file).replace(/\\/g, '/') + ': ' + msg);
const read = (f) => fs.readFileSync(f, 'utf8');
const listFiles = (dir, ext) => fs.existsSync(dir)
  ? fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f))
  : [];

/* ------------------------------------------------------- Datendateien */
/* content/*.js haben die Form "window.NAME = <JSON>;" – Kopf abschneiden, Rest als JSON parsen.
 * (tools/make-thumbs.js liest projects.js auf dieselbe Weise.) */
const DATA = { 'site.js': 'PORTFOLIO_SITE', 'projects.js': 'PORTFOLIO_PROJECTS' };
function parseDataFile(file, globalName) {
  const src = read(file);
  const m = new RegExp('^\\s*window\\.' + globalName + '\\s*=\\s*', 'm').exec(src);
  if (!m) throw new Error('Kopf "window.' + globalName + ' = " fehlt');
  const body = src.slice(m.index + m[0].length).trim().replace(/;\s*$/, '');
  try { return JSON.parse(body); }
  catch (e) { throw new Error('Inhalt ist kein gültiges JSON (doppelte Anführungszeichen? kein Komma am Ende?) – ' + e.message); }
}
const dataFiles = Object.keys(DATA).map((f) => path.join(root, 'content', f));
const json = {};
for (const f of dataFiles) {
  if (!fs.existsSync(f)) { fail(f, 'Datei fehlt'); continue; }
  try { json[path.basename(f)] = parseDataFile(f, DATA[path.basename(f)]); } catch (e) { fail(f, e.message); }
}

const site = json['site.js'];
const sj = path.join(root, 'content/site.js');
if (site) {
  for (const lang of ['de', 'en', 'ar']) {
    const d = site[lang];
    if (!d) { fail(sj, 'Sprache fehlt: ' + lang); continue; }
    if (!d.hero || !d.hero.role || !d.hero.claim) fail(sj, lang + '.hero.role/claim fehlt');
    if (!d.about || !Array.isArray(d.about.paragraphs) || !Array.isArray(d.about.facts)) fail(sj, lang + '.about.paragraphs/facts fehlt');
    if (!Array.isArray(d.timeline) || !d.timeline.length) fail(sj, lang + '.timeline fehlt');
    else d.timeline.forEach((t, i) => { if (typeof t.when !== 'string' || !t.title) fail(sj, lang + '.timeline[' + i + '] braucht when (darf leer sein) + title'); });
    if (!Array.isArray(d.contact) || !d.contact.length) fail(sj, lang + '.contact fehlt');
    else d.contact.forEach((c, i) => { if (!/^(https?:\/\/|mailto:)/.test(c.href || '')) fail(sj, lang + '.contact[' + i + '] href muss http(s) oder mailto sein'); });
  }
}

const projects = json['projects.js'];
if (projects) {
  const list = Array.isArray(projects) ? projects : projects.projects;
  const CAT = ['produkt', 'werkzeug', 'fork', 'algorithmus', 'mathe-demo', 'lernprojekt'], ST = ['live', 'lokal', 'privat', 'in-arbeit', 'im-einsatz'];
  const pj = path.join(root, 'content/projects.js');
  if (!Array.isArray(list)) fail(pj, 'window.PORTFOLIO_PROJECTS muss eine Liste sein');
  else {
    const ids = new Set();
    list.forEach((p, i) => {
      const tag = 'projects[' + i + '] (' + (p.id || '?') + ')';
      if (!p.id) fail(pj, tag + ' ohne id');
      else if (ids.has(p.id)) fail(pj, tag + ' doppelte id'); else ids.add(p.id);
      if (!CAT.includes(p.category)) fail(pj, tag + ' category muss ' + CAT.join('|') + ' sein');
      if (!ST.includes(p.status)) fail(pj, tag + ' status muss ' + ST.join('|') + ' sein');
      for (const k of ['title', 'summary']) for (const l of ['de', 'en', 'ar']) if (!p[k] || !p[k][l]) fail(pj, tag + ' ' + k + '.' + l + ' fehlt');
      if (!Array.isArray(p.tags)) fail(pj, tag + ' tags muss eine Liste sein');
      const L = p.links || {};
      const urls = [L.demo].concat(Array.isArray(L.repo) ? L.repo : [L.repo]).filter(Boolean);
      urls.forEach((u) => { if (!/^https?:\/\//.test(u)) fail(pj, tag + ' Link muss mit http(s) beginnen: ' + u); });
      /* Erklärseite: Datei muss existieren und den Anker enthalten */
      Object.keys(p.explain || {}).forEach((l) => {
        const m = /^([a-z0-9-]+\.html)(?:#([a-z0-9-]+))?$/.exec(p.explain[l] || '');
        if (!m) return fail(pj, tag + ' explain.' + l + ' muss "seite.html#anker" sein: ' + p.explain[l]);
        const file = path.join(root, m[1]);
        if (!fs.existsSync(file)) return fail(pj, tag + ' Erklärseite fehlt: ' + m[1]);
        if (m[2] && !fs.readFileSync(file, 'utf8').includes('id="' + m[2] + '"')) fail(pj, tag + ' Anker fehlt in ' + m[1] + ': #' + m[2]);
      });
      /* Eigene Projektseite je Sprache (Feld page): Datei im Wurzelverzeichnis muss existieren */
      Object.keys(p.page || {}).forEach((l) => {
        if (!/^[a-z0-9-]+\.html$/.test(p.page[l] || '')) return fail(pj, tag + ' page.' + l + ' muss "seite.html" sein: ' + p.page[l]);
        if (!fs.existsSync(path.join(root, p.page[l]))) fail(pj, tag + ' Projektseite fehlt: ' + p.page[l]);
      });
      /* Gebündelte Demo + Vorschaubild: relative Pfade, Datei muss auf der Platte liegen */
      if (p.demo != null) {
        if (!/^demos\/[a-z0-9-]+\/index\.html$/.test(p.demo)) fail(pj, tag + ' demo muss "demos/<slug>/index.html" sein: ' + p.demo);
        else if (!fs.existsSync(path.join(root, p.demo))) fail(pj, tag + ' Demo fehlt auf der Platte (npm run sync-demos?): ' + p.demo);
      }
      if (p.thumb != null) {
        if (!/^thumbs\/[a-z0-9-]+\.(png|svg|webp|jpg)$/.test(p.thumb)) fail(pj, tag + ' thumb muss "thumbs/<slug>.png" sein: ' + p.thumb);
        else if (!fs.existsSync(path.join(root, p.thumb))) fail(pj, tag + ' Vorschaubild fehlt (npm run thumbs?): ' + p.thumb);
      }
      if (p.status === 'live' && p.demo == null && !L.demo) fail(pj, tag + ' status live, aber weder demo noch links.demo');
    });
  }
}

/* ------------------------------------------------------------ Verweise */
/* Nur die Seiten im Wurzelverzeichnis – demos/ wird nicht durchsucht. */
const htmlFiles = listFiles(root, '.html');
const cssFiles = listFiles(path.join(root, 'css'), '.css');
const idCache = {};
function idsOf(file) {
  if (!idCache[file]) {
    const ids = new Set();
    const re = /\s(?:id|name)="([^"]+)"/g;
    let m; const src = read(file);
    while ((m = re.exec(src))) ids.add(m[1]);
    idCache[file] = ids;
  }
  return idCache[file];
}

function checkRef(file, raw, kind) {
  const ref = raw.trim();
  if (!ref) { fail(file, 'leeres ' + kind); return; }
  if (/^(https?:)?\/\//i.test(ref) || /^(mailto|tel|data|javascript):/i.test(ref)) {
    if (kind === 'script src' || kind === 'stylesheet href') fail(file, 'externe Ressource nicht erlaubt: ' + ref);
    return;
  }
  if (ref.startsWith('/')) { fail(file, 'absoluter Pfad bricht in Unterordnern: ' + ref); return; }
  const [pathPart, hash] = ref.split('#');
  const target = pathPart ? path.resolve(path.dirname(file), pathPart.split('?')[0]) : file;
  if (!fs.existsSync(target)) { fail(file, 'Ziel fehlt: ' + ref); return; }
  if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) fail(file, 'Anker nicht gefunden: ' + ref);
}

const attrRe = /<(a|link|script|img|source|iframe|use)\b[^>]*?\s(href|src)="([^"]*)"/gi;
for (const f of htmlFiles) {
  const src = read(f);
  let m;
  while ((m = attrRe.exec(src))) {
    const tag = m[1].toLowerCase(), attr = m[2].toLowerCase();
    const isStylesheet = tag === 'link' && /rel="stylesheet"/i.test(m[0]);
    checkRef(f, m[3], tag === 'script' ? 'script src' : isStylesheet ? 'stylesheet href' : attr);
  }
  if (!/<html\b[^>]*\blang="/i.test(src)) fail(f, '<html lang> fehlt');
  if (/lang="ar"/i.test(src.slice(0, 200)) && !/dir="rtl"/i.test(src.slice(0, 200))) fail(f, 'arabische Seite ohne dir="rtl"');
  /* Seiten, die Datendateien rendern, müssen die Datendatei VOR dem Renderer laden */
  for (const [data, renderer] of [['content/site.js', 'js/site.js'], ['content/projects.js', 'js/projects.js']]) {
    const r = src.indexOf('src="' + renderer + '"'), d = src.indexOf('src="' + data + '"');
    if (r >= 0 && (d < 0 || d > r)) fail(f, data + ' muss vor ' + renderer + ' eingebunden sein');
  }
}

const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/g;
for (const f of cssFiles) {
  const src = read(f);
  let m;
  while ((m = urlRe.exec(src))) checkRef(f, m[1], 'css url');
  if (/@import/.test(src)) fail(f, '@import nicht erlaubt (externe Ladevorgänge)');
}

/* ------------------------------------------------------------ Altlasten */
const legacy = [/tsparticles/i, /ms-solution\.eu/i, /cookie[- ]?(banner|consent|hinweis)/i, /webpack/i, /cdn\.jsdelivr|googleapis|cdnjs/i];
const codeFiles = htmlFiles.concat(cssFiles, listFiles(path.join(root, 'js'), '.js'), dataFiles.filter(fs.existsSync));
for (const f of codeFiles) {
  const src = read(f);
  legacy.forEach((re) => { if (re.test(src)) fail(f, 'Altlast gefunden: ' + re); });
}

/* --------------------------------------------------------------- Ergebnis */
if (errors.length) {
  console.error('check-links: ' + errors.length + ' Problem(e)');
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}
console.log('check-links: OK – ' + htmlFiles.length + ' HTML-, ' + cssFiles.length + ' CSS-, ' + dataFiles.length +
  ' Datendateien geprüft, alle Verweise (inkl. Demos und Vorschaubilder) lokal vorhanden.');
