#!/usr/bin/env node
/* check-links.js – Prüfskript ohne Abhängigkeiten (npm test).
 *
 * 1. content/*.json müssen gültiges JSON sein; site.json braucht de/en/ar mit hero/about/timeline/contact,
 *    projects.json eine Liste mit id, category, status, title/summary in drei Sprachen.
 * 2. Jedes href/src in *.html und jedes url(...) in css/*.css muss auf eine vorhandene lokale Datei zeigen
 *    (relative Pfade, auch mit #anker: der Anker muss als id im Zieldokument existieren).
 * 3. Keine externen Skripte/Stylesheets (Seite darf nichts nachladen) und keine Altlasten
 *    (tsParticles, ms-solution.eu, Cookie-Banner, Webpack) in HTML/CSS/JS. */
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

/* ---------------------------------------------------------------- JSON */
const jsonFiles = listFiles(path.join(root, 'content'), '.json');
if (!jsonFiles.length) errors.push('content/: keine JSON-Dateien gefunden');
const json = {};
for (const f of jsonFiles) {
  try { json[path.basename(f)] = JSON.parse(read(f)); } catch (e) { fail(f, 'ungültiges JSON – ' + e.message); }
}

const site = json['site.json'];
if (site) {
  for (const lang of ['de', 'en', 'ar']) {
    const d = site[lang];
    if (!d) { fail(path.join(root, 'content/site.json'), 'Sprache fehlt: ' + lang); continue; }
    if (!d.hero || !d.hero.role || !d.hero.claim) fail(path.join(root, 'content/site.json'), lang + '.hero.role/claim fehlt');
    if (!d.about || !Array.isArray(d.about.paragraphs) || !Array.isArray(d.about.facts)) fail(path.join(root, 'content/site.json'), lang + '.about.paragraphs/facts fehlt');
    if (!Array.isArray(d.timeline) || !d.timeline.length) fail(path.join(root, 'content/site.json'), lang + '.timeline fehlt');
    else d.timeline.forEach((t, i) => { if (!t.when || !t.title) fail(path.join(root, 'content/site.json'), lang + '.timeline[' + i + '] braucht when + title'); });
    if (!Array.isArray(d.contact) || !d.contact.length) fail(path.join(root, 'content/site.json'), lang + '.contact fehlt');
    else d.contact.forEach((c, i) => { if (!/^(https?:\/\/|mailto:)/.test(c.href || '')) fail(path.join(root, 'content/site.json'), lang + '.contact[' + i + '] href muss http(s) oder mailto sein'); });
  }
}

const projects = json['projects.json'];
if (projects) {
  const list = Array.isArray(projects) ? projects : projects.projects;
  const CAT = ['produkt', 'mathe-demo', 'lernprojekt'], ST = ['live', 'lokal', 'privat', 'in-arbeit'];
  const pj = path.join(root, 'content/projects.json');
  if (!Array.isArray(list)) fail(pj, '"projects" muss eine Liste sein');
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
    });
  }
}

/* ------------------------------------------------------------ Verweise */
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
const codeFiles = htmlFiles.concat(cssFiles, listFiles(path.join(root, 'js'), '.js'));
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
console.log('check-links: OK – ' + htmlFiles.length + ' HTML-, ' + cssFiles.length + ' CSS-, ' + jsonFiles.length + ' JSON-Dateien geprüft, alle Verweise lokal vorhanden.');
