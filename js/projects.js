/* projects.js – rendert die Projekte-Galerie aus content/projects.js (window.PORTFOLIO_PROJECTS).
 * Die Datendatei wird davor per <script> geladen – kein fetch(), funktioniert auch per file://.
 * Sprache = <html lang>; Filter-Chips nach Kategorie (auch per ?filter=…); Status-Badge je Karte.
 * Jede Karte: Vorschaubild (16:10, lazy), Titel, Zusammenfassung, Tags, Badge und die Hauptaktion
 * „Öffnen ↗“ – gebündelte Demos (Feld demo) und externe Produkte (links.demo) öffnen in neuem Tab;
 * die ganze Karte ist klickbar. Ohne Link: Platzhalter-Kachel mit Initialen, kein Button.
 * Reihenfolge der Karten = Reihenfolge in der Datei (Projekte mit highlight:true zuerst). */
(function () {
  'use strict';

  var root = document.documentElement;
  var lang = (root.lang || 'de').slice(0, 2);
  var rtl = root.dir === 'rtl';
  var grid = document.getElementById('projects-grid');
  var filters = document.getElementById('project-filters');
  if (!grid) return;

  var UI = {
    de: { all: 'Alle', produkt: 'Produkte', werkzeug: 'Werkzeuge', fork: 'Weiterentwickelt', algorithmus: 'Algorithmen', 'mathe-demo': 'Mathe-Demos', lernprojekt: 'Lernprojekte',
          status: { live: 'Live', lokal: 'Lokal', privat: 'Nicht öffentlich', 'in-arbeit': 'In Arbeit', 'im-einsatz': 'Im Einsatz' },
          open: 'Öffnen ↗', details: 'Details', repo: 'Code auf GitHub', preview: 'Vorschau: ', empty: 'Keine Projekte in dieser Kategorie.', error: 'Die Projektliste konnte nicht geladen werden (content/projects.js fehlt oder ist fehlerhaft).' },
    en: { all: 'All', produkt: 'Products', werkzeug: 'Tools', fork: 'Reworked', explain: 'How it works', algorithmus: 'Algorithms', 'mathe-demo': 'Maths demos', lernprojekt: 'Learning projects',
          status: { live: 'Live', lokal: 'Local', privat: 'Private', 'in-arbeit': 'In progress', 'im-einsatz': 'In production' },
          open: 'Open ↗', details: 'Details', repo: 'Code on GitHub', preview: 'Preview: ', empty: 'No projects in this category.', error: 'The project list could not be loaded (content/projects.js missing or invalid).' },
    ar: { all: 'الكل', produkt: 'منتجات', werkzeug: 'أدوات', fork: 'أعدتُ تطويرها', explain: 'الشرح', algorithmus: 'خوارزميات', 'mathe-demo': 'عروض رياضية', lernprojekt: 'مشاريع تعلّم',
          status: { live: 'مباشر', lokal: 'محلي', privat: 'غير عام', 'in-arbeit': 'قيد العمل', 'im-einsatz': 'قيد الاستخدام' },
          open: 'افتح ↗', details: 'التفاصيل', repo: 'الكود على GitHub', preview: 'معاينة: ', empty: 'لا توجد مشاريع في هذه الفئة.', error: 'تعذّر تحميل قائمة المشاريع (content/projects.js مفقود أو غير صالح).' }
  };
  var t = UI[lang] || UI.de;
  var CATEGORIES = ['produkt', 'werkzeug', 'fork', 'algorithmus', 'mathe-demo', 'lernprojekt'];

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
  function externalHref(url) { return /^https?:\/\//i.test(url) ? url : null; }
  /* Gebündelte Demos und Vorschaubilder: nur relative Pfade innerhalb der Seite */
  function localHref(p) { return typeof p === 'string' && /^(demos|thumbs)\/[A-Za-z0-9._\/-]+$/.test(p) ? p : null; }
  function newTab(a) { a.target = '_blank'; a.rel = 'noopener'; return a; }
  function link(href, label, primary) {
    var a = el('a', 'btn btn--small' + (primary ? ' btn--primary' : ''), label);
    a.href = href;
    return newTab(a);
  }
  /* Initialen für die Platzhalter-Kachel, immer aus dem lateinischen Titel (en/de) */
  function initials(p) {
    var title = (p.title && (p.title.en || p.title.de)) || p.id || '?';
    var words = String(title).split(/[\s–—-]+/).filter(function (w) { return /^[A-Za-z0-9]/.test(w); });
    if (words.length >= 2) return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
    return (words[0] || title).slice(0, 2);
  }
  function placeholder(p) {
    var ph = el('div', 'gallery__thumb gallery__thumb--placeholder');
    ph.setAttribute('aria-hidden', 'true');
    ph.appendChild(el('span', 'gallery__initials', initials(p)));
    return ph;
  }
  function thumb(p, href) {
    var wrap = href ? newTab(el('a', 'gallery__media')) : el('div', 'gallery__media');
    if (href) { wrap.href = href; wrap.tabIndex = -1; wrap.setAttribute('aria-hidden', 'true'); }
    var src = localHref(p.thumb);
    if (src) {
      var img = document.createElement('img');
      img.className = 'gallery__thumb';
      img.src = src;
      img.alt = t.preview + pick(p.title);
      img.width = 1200; img.height = 750;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', function () { wrap.replaceChild(placeholder(p), img); });
      wrap.appendChild(img);
    } else wrap.appendChild(placeholder(p));
    return wrap;
  }

  function card(p) {
    var art = el('article', 'card card--hover project gallery__card');
    art.setAttribute('data-category', p.category);
    var L = p.links || {};
    /* Gebündelte Demos sind dreisprachig (tools/demo-i18n): in der Sprache dieser Seite öffnen */
    var local = localHref(p.demo);
    /* Eigene Projektseite (Feld page, je Sprache) hat Vorrang: z. B. Produktseite mit Bildern */
    var pg = p.page && p.page[lang];
    var page = typeof pg === 'string' && /^[a-z0-9-]+\.html$/.test(pg) ? pg : null;
    var href = page || (local ? local + '?lang=' + lang : null) || externalHref(L.demo || '');

    art.appendChild(thumb(p, href));
    var body = el('div', 'gallery__body');
    var head = el('div', 'project__head');
    head.appendChild(el('h3', null, pick(p.title)));
    var status = p.status || 'lokal';
    head.appendChild(el('span', 'badge badge--' + status, t.status[status] || status));
    body.appendChild(head);
    var meta = [t[p.category] || p.category];
    if (p.year) meta.push(String(p.year));
    body.appendChild(el('div', 'project__meta', meta.join(' · ')));
    body.appendChild(el('p', 'project__summary', pick(p.summary)));
    if (Array.isArray(p.tags) && p.tags.length) {
      var ul = el('ul', 'chips');
      p.tags.forEach(function (tag) { ul.appendChild(el('li', 'chip chip--small', tag)); });
      body.appendChild(ul);
    }
    var links = el('div', 'project__links');
    if (href) links.appendChild(link(href, page ? t.details : t.open, true));
    var online = page && externalHref(L.demo || '');
    if (online) links.appendChild(link(online, t.open, false));
    var repos = Array.isArray(L.repo) ? L.repo : (L.repo ? [L.repo] : []);
    repos.forEach(function (r, i) {
      var u = externalHref(r);
      if (u) links.appendChild(link(u, repos.length > 1 ? t.repo + ' ' + (i + 1) : t.repo, false));
    });
    /* Erklärseite (nur Sprachen, für die es eine gibt): gleicher Tab, relative Adresse innerhalb der Seite */
    var ex = p.explain && p.explain[lang];
    if (t.explain && typeof ex === 'string' && /^[a-z0-9-]+\.html(#[a-z0-9-]+)?$/.test(ex)) {
      var a = el('a', 'btn btn--small', t.explain);
      a.href = ex;
      links.appendChild(a);
    }
    if (links.childNodes.length) body.appendChild(links);
    art.appendChild(body);

    if (href) {
      art.classList.add('gallery__card--link');
      art.addEventListener('click', function (ev) {
        if (ev.defaultPrevented || ev.button !== 0) return;
        var n = ev.target;
        while (n && n !== art) { if (n.tagName === 'A' || n.tagName === 'BUTTON') return; n = n.parentNode; }
        if (window.getSelection && String(window.getSelection())) return; /* Text markieren, nicht öffnen */
        window.open(href, '_blank', 'noopener');
      });
    }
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

  var data = window.PORTFOLIO_PROJECTS;
  var list = Array.isArray(data) ? data : (data && data.projects);
  if (Array.isArray(list)) render(list);
  else { grid.textContent = ''; grid.appendChild(el('p', 'projects-empty', t.error)); }
}());
