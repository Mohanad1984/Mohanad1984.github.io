#!/usr/bin/env node
/* sync-demos.js – kopiert die Hobby-Projekte aus tools/demos.config.js nach demos/<slug>/.
 * Ohne Abhängigkeiten. Aufruf: node tools/sync-demos.js [slug …]   (ohne Argument: alle)
 *
 * Statische Demos: Zielordner wird gelöscht und neu befüllt mit index.html, css/, js/ und allen
 *   Dateien, die index.html relativ referenziert (href/src). Entwicklungs-Dateien (test/, serve.js,
 *   package.json, README.md, docs/, .git …) werden nie kopiert.
 * Blazor-Demos (type "blazor"): `dotnet publish -c Release` in einen Temp-Ordner, dann wwwroot/
 *   übernehmen, .br/.gz-Duplikate und ungenutzte Bootstrap-Dateien löschen und <base href="./">
 *   setzen, damit die App in einem Unterordner läuft. Fehlt `dotnet`, wird nur diese Demo
 *   übersprungen (Warnung), die anderen laufen durch. */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const demos = require('./demos.config.js');

const root = path.resolve(__dirname, '..');
const demosDir = path.join(root, 'demos');
const SKIP = new Set(['test', 'tests', 'serve.js', 'package.json', 'package-lock.json', 'readme.md', 'docs', '.git',
  '.gitignore', '.gitattributes', 'node_modules', '.vscode', '.idea', '.editorconfig']);
const skipName = (name) => SKIP.has(name.toLowerCase()) || /\.code-workspace$/i.test(name);

const only = process.argv.slice(2);
const list = only.length ? demos.filter((d) => only.includes(d.slug)) : demos;
if (!list.length) { console.error('sync-demos: kein passender Eintrag in tools/demos.config.js'); process.exit(1); }

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function copyFile(src, dst) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
function copyDir(src, dst) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipName(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else copyFile(s, d);
  }
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function dirSize(dir) { return fs.existsSync(dir) ? walk(dir).reduce((n, f) => n + fs.statSync(f).size, 0) : 0; }
function mb(n) { return (n / 1048576).toFixed(2) + ' MB'; }

/* Relative Verweise aus index.html (href/src) – ohne data:, http(s):, #anker, absolute Pfade */
function referencedFiles(html) {
  const refs = new Set();
  const re = /\s(?:href|src)="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const ref = m[1].trim();
    if (!ref || /^(https?:)?\/\//i.test(ref) || /^(data|mailto|tel|javascript):/i.test(ref) || ref.startsWith('#') || ref.startsWith('/')) continue;
    refs.add(ref.split('#')[0].split('?')[0]);
  }
  return [...refs];
}

/* Feld autostart: kleines Skript vor </body>, das den Startknopf drückt, sobald er da und bedienbar ist */
function addAutostart(d) {
  if (!d.autostart) return;
  const idx = path.join(demosDir, d.slug, 'index.html');
  const js = '<script>/* Autostart (tools/sync-demos.js) */(function(c){var q=function(x){return document.querySelector(x)},calm=matchMedia("(prefers-reduced-motion: reduce)").matches,s=calm&&c.still||c.play,n=0,k;' +
    'if(c.first)q(c.first).click();for(k in c.set||{}){q(k).value=c.set[k];q(k).dispatchEvent(new Event("input",{bubbles:true}))}' +
    'if(calm&&c.touch)q(c.touch).addEventListener("pointerdown",function(){if(q(c.play).getAttribute("aria-pressed")!=="true")q(c.play).click()},{once:true});' +
    'var i=setInterval(function(){var b=q(s);if(b&&!b.disabled){clearInterval(i);for(k=calm&&c.stillClicks||1;k--;)b.click()}else if(++n>200)clearInterval(i)},150)}(' + JSON.stringify(d.autostart) + '))</script>';
  fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('</body>', js + '\n</body>'));
}

function syncStatic(d) {
  const src = path.resolve(d.source), dst = path.join(demosDir, d.slug);
  const index = path.join(src, 'index.html');
  if (!fs.existsSync(index)) throw new Error('index.html fehlt in ' + src);
  rmrf(dst);
  copyFile(index, path.join(dst, 'index.html'));
  for (const sub of ['css', 'js']) if (fs.existsSync(path.join(src, sub))) copyDir(path.join(src, sub), path.join(dst, sub));
  const missing = [];
  for (const ref of referencedFiles(fs.readFileSync(index, 'utf8'))) {
    const s = path.resolve(src, ref);
    if (!s.startsWith(src + path.sep)) continue;
    if (!fs.existsSync(s) || fs.statSync(s).isDirectory()) { missing.push(ref); continue; }
    const rel = path.relative(src, s);
    if (skipName(rel.split(path.sep)[0])) continue;
    const t = path.join(dst, rel);
    if (!fs.existsSync(t)) copyFile(s, t);
  }
  if (missing.length) console.warn('  Hinweis: in index.html referenziert, aber nicht gefunden: ' + missing.join(', '));
}

function syncBlazor(d) {
  const dst = path.join(demosDir, d.slug);
  try { execSync('dotnet --version', { stdio: 'ignore' }); }
  catch (e) {
    console.warn('  WARNUNG: `dotnet` nicht im PATH – ' + d.slug + ' wird übersprungen' + (fs.existsSync(dst) ? ' (bestehender Ordner bleibt).' : '.'));
    return false;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-publish-'));
  try {
    console.log('  dotnet publish ' + d.source + ' (kann 1–2 Minuten dauern) …');
    execSync('dotnet publish "' + d.source + '" -c Release -o "' + tmp + '" --nologo -v quiet -p:UseSharedCompilation=false -nodeReuse:false -m:1',
      { stdio: ['ignore', 'inherit', 'inherit'], timeout: 10 * 60 * 1000 });
    /* Regel des Rechners: keine Build-Knoten stehen lassen */
    try { execSync('dotnet build-server shutdown', { stdio: 'ignore', timeout: 60000 }); } catch (e) { /* egal */ }
    const wwwroot = path.join(tmp, 'wwwroot');
    if (!fs.existsSync(path.join(wwwroot, 'index.html'))) throw new Error('publish ohne wwwroot/index.html');
    rmrf(dst);
    copyDir(wwwroot, dst);
    /* Komprimierte Duplikate weg – statische Hoster liefern die Originale */
    for (const f of walk(dst)) if (/\.(br|gz)$/i.test(f)) fs.unlinkSync(f);
    /* Bootstrap: index.html referenziert nur bootstrap.min.css */
    const bs = path.join(dst, 'lib', 'bootstrap', 'dist');
    rmrf(path.join(bs, 'js'));
    const bsCss = path.join(bs, 'css');
    if (fs.existsSync(bsCss)) for (const f of fs.readdirSync(bsCss)) if (f !== 'bootstrap.min.css') rmrf(path.join(bsCss, f));
    /* Unterordner-tauglich machen */
    const idx = path.join(dst, 'index.html');
    const html = fs.readFileSync(idx, 'utf8').replace(/<base\s+href="\/"\s*\/?>/i, '<base href="./" />');
    if (!/<base\s+href="\.\/"/.test(html)) throw new Error('<base href="/"> in index.html nicht gefunden');
    /* Die Galerie verlinkt demos/<slug>/index.html; der Blazor-Router kennt diese Route nicht und zeigte
     * "Not Found". Deshalb vor dem Start die Adresse auf den Ordner kürzen. */
    const fix = "<script>/* Blazor-Router kennt die Route index.html nicht: Adresse vor dem Start auf den Ordner kuerzen */" +
      "if(location.pathname.endsWith('/index.html'))history.replaceState(null,'',location.pathname.slice(0,-10)+location.search+location.hash);</script>";
    fs.writeFileSync(idx, html.replace('<base href="./" />', '<base href="./" />\n    ' + fix));
  } finally { rmrf(tmp); }
  return true;
}

let failed = 0;
fs.mkdirSync(demosDir, { recursive: true });
for (const d of list) {
  console.log('sync-demos: ' + d.slug + '  <-  ' + d.source);
  try {
    if (d.type === 'blazor') { if (syncBlazor(d) === false) continue; }
    else syncStatic(d);
    addAutostart(d);
    const dst = path.join(demosDir, d.slug);
    console.log('  ok: ' + walk(dst).length + ' Dateien, ' + mb(dirSize(dst)));
  } catch (e) {
    failed++;
    console.error('  FEHLER: ' + e.message);
  }
}
console.log('sync-demos: fertig – demos/ gesamt ' + mb(dirSize(demosDir)) + (failed ? ', ' + failed + ' Fehler' : ''));
process.exit(failed ? 1 : 0);
