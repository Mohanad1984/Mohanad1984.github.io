/* projects.js – rendert die Projekte-Seite aus content/projects.json.
 * Sprache = <html lang>; Filter-Chips nach Kategorie; Status-Badge je Karte.
 * Reihenfolge der Karten = Reihenfolge in der JSON (Projekte mit highlight:true zuerst). */
(function () {
  'use strict';

  var root = document.documentElement;
  var lang = (root.lang || 'de').slice(0, 2);
  var rtl = root.dir === 'rtl';
  var grid = document.getElementById('projects-grid');
  var filters = document.getElementById('project-filters');
  if (!grid || typeof fetch !== 'function') return;

  var UI = {
    de: { all: 'Alle', produkt: 'Produkte', 'mathe-demo': 'Mathe-Demos', lernprojekt: 'Lernprojekte',
          status: { live: 'Live', lokal: 'Lokal', privat: 'Nicht öffentlich', 'in-arbeit': 'In Arbeit' },
          demo: 'Demo ansehen', repo: 'Code auf GitHub', soon: 'Demo folgt', empty: 'Keine Projekte in dieser Kategorie.', error: 'Die Projektliste konnte nicht geladen werden.' },
    en: { all: 'All', produkt: 'Products', 'mathe-demo': 'Maths demos', lernprojekt: 'Learning projects',
          status: { live: 'Live', lokal: 'Local', privat: 'Private', 'in-arbeit': 'In progress' },
          demo: 'View demo', repo: 'Code on GitHub', soon: 'Coming soon', empty: 'No projects in this category.', error: 'The project list could not be loaded.' },
    ar: { all: 'الكل', produkt: 'منتجات', 'mathe-demo': 'عروض رياضية', lernprojekt: 'مشاريع تعلّم',
          status: { live: 'مباشر', lokal: 'محلي', privat: 'غير عام', 'in-arbeit': 'قيد العمل' },
          demo: 'عرض تجريبي', repo: 'الكود على GitHub', soon: 'قريباً', empty: 'لا توجد مشاريع في هذه الفئة.', error: 'تعذّر تحميل قائمة المشاريع.' }
  };
  var t = UI[lang] || UI.de;
  var CATEGORIES = ['produkt', 'mathe-demo', 'lernprojekt'];

  var LATIN = /(\.?[A-Za-z][A-Za-z0-9.#+\/-]*(?: [A-Za-z0-9.#+\/-]+)*)/g;
  function fill(node, text) {
    node.textContent = '';
    if (!rtl) { node.textContent = text; return; }
    var parts = String(text).split(LATIN);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      if (i % 2 === 1) { var s = document.createElement('span'); s.className = 'ltr'; s.textContent = parts[i]; node.appendChild(s); }
      else node.appendChild(document.createTextNode(parts[i]));
    }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) fill(e, text);
    return e;
  }
  function pick(obj) { return obj && (obj[lang] || obj.de || obj.en || '') || ''; }
  function safeHref(url) { return /^https?:\/\//i.test(url) ? url : null; }
  function link(href, label, primary) {
    var a = el('a', 'btn btn--small' + (primary ? ' btn--primary' : ''), label);
    a.href = href; a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  function card(p) {
    var art = el('article', 'card card--hover project');
    art.setAttribute('data-category', p.category);
    var head = el('div', 'project__head');
    head.appendChild(el('h3', null, pick(p.title)));
    var status = p.status || 'lokal';
    head.appendChild(el('span', 'badge badge--' + status, t.status[status] || status));
    art.appendChild(head);
    var meta = [t[p.category] || p.category];
    if (p.year) meta.push(String(p.year));
    art.appendChild(el('div', 'project__meta', meta.join(' · ')));
    art.appendChild(el('p', 'project__summary', pick(p.summary)));
    if (Array.isArray(p.tags) && p.tags.length) {
      var ul = el('ul', 'chips');
      p.tags.forEach(function (tag) { ul.appendChild(el('li', 'chip chip--small', tag)); });
      art.appendChild(ul);
    }
    var links = el('div', 'project__links');
    var L = p.links || {};
    var demo = safeHref(L.demo || '');
    if (demo) links.appendChild(link(demo, t.demo, true));
    var repos = Array.isArray(L.repo) ? L.repo : (L.repo ? [L.repo] : []);
    repos.forEach(function (r, i) {
      var href = safeHref(r);
      if (href) links.appendChild(link(href, repos.length > 1 ? t.repo + ' ' + (i + 1) : t.repo, false));
    });
    if (!demo && !repos.length) links.appendChild(el('span', 'project__soon', t.soon));
    art.appendChild(links);
    return art;
  }

  function render(projects) {
    var sorted = projects.slice().sort(function (a, b) { return (b.highlight ? 1 : 0) - (a.highlight ? 1 : 0); });
    grid.textContent = '';
    sorted.forEach(function (p) { grid.appendChild(card(p)); });

    if (!filters) return;
    filters.textContent = '';
    var counts = { all: projects.length };
    CATEGORIES.forEach(function (c) { counts[c] = projects.filter(function (p) { return p.category === c; }).length; });
    var current = 'all';
    function apply(cat) {
      current = cat;
      var shown = 0;
      Array.prototype.forEach.call(grid.children, function (c) {
        var show = cat === 'all' || c.getAttribute('data-category') === cat;
        c.hidden = !show; if (show) shown++;
      });
      Array.prototype.forEach.call(filters.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-filter') === cat ? 'true' : 'false'); });
      var empty = grid.parentNode.querySelector('.projects-empty');
      if (!shown) { if (!empty) { empty = el('p', 'projects-empty', t.empty); grid.parentNode.appendChild(empty); } }
      else if (empty) empty.parentNode.removeChild(empty);
      try { history.replaceState(null, '', location.pathname + (cat === 'all' ? '' : '?filter=' + cat)); } catch (e) { /* file:// */ }
    }
    ['all'].concat(CATEGORIES).forEach(function (c) {
      var b = el('button', 'filter', t[c] || c);
      b.type = 'button';
      b.setAttribute('data-filter', c);
      b.appendChild(document.createTextNode(' '));
      b.appendChild(el('span', 'filter__count', String(counts[c])));
      b.addEventListener('click', function () { apply(c); });
      filters.appendChild(b);
    });
    var initial = (/[?&]filter=([a-z-]+)/.exec(location.search) || [])[1] || '';
    apply(CATEGORIES.indexOf(initial) >= 0 ? initial : current);
  }

  fetch('content/projects.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (json) {
      var list = Array.isArray(json) ? json : json.projects;
      if (!Array.isArray(list)) throw new Error('projects.json: Liste erwartet');
      render(list);
    })
    .catch(function () { grid.textContent = ''; grid.appendChild(el('p', 'projects-empty', t.error)); });
}());
