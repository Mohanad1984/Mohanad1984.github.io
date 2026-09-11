/* site.js – füllt die Startseite aus content/site.json (Sprache = <html lang>).
 * Progressiv: Das HTML enthält denselben Text als Fallback; ohne JS oder ohne Netz (file://)
 * bleibt die Seite vollständig. Sobald die JSON geladen ist, werden die markierten Stellen
 * (data-site="…") überschrieben. Es wird nur Text eingesetzt, kein HTML aus der JSON. */
(function () {
  'use strict';

  var root = document.documentElement;
  var lang = (root.lang || 'de').slice(0, 2);
  var rtl = root.dir === 'rtl';
  var targets = document.querySelectorAll('[data-site]');
  if (!targets.length || typeof fetch !== 'function') return;

  /* Lateinische Wortfolgen (".NET", "ASP.NET Core", "C#") auf RTL-Seiten isolieren,
   * damit Punkte und Klammern nicht auf die falsche Seite springen. */
  var LATIN = /(\.?[A-Za-z][A-Za-z0-9.#+\/-]*(?: [A-Za-z0-9.#+\/-]+)*)/g;
  function fill(el, text) {
    el.textContent = '';
    if (!rtl) { el.textContent = text; return; }
    var parts = String(text).split(LATIN);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      if (i % 2 === 1) { var s = document.createElement('span'); s.className = 'ltr'; s.textContent = parts[i]; el.appendChild(s); }
      else el.appendChild(document.createTextNode(parts[i]));
    }
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) fill(e, text);
    return e;
  }

  function safeHref(url) { return /^(https?:\/\/|mailto:)/i.test(url) ? url : null; }

  var renderers = {
    'hero.role': function (node, d) { if (d.hero && d.hero.role) fill(node, d.hero.role); },
    'hero.claim': function (node, d) { if (d.hero && d.hero.claim) fill(node, d.hero.claim); },
    'about.paragraphs': function (node, d) {
      var ps = d.about && d.about.paragraphs;
      if (!Array.isArray(ps) || !ps.length) return;
      node.textContent = '';
      ps.forEach(function (t) { node.appendChild(el('p', null, t)); });
    },
    'about.factsTitle': function (node, d) { if (d.about && d.about.factsTitle) fill(node, d.about.factsTitle); },
    'about.facts': function (node, d) {
      var fs = d.about && d.about.facts;
      if (!Array.isArray(fs) || !fs.length) return;
      node.textContent = '';
      fs.forEach(function (t) { node.appendChild(el('li', null, t)); });
    },
    'timeline': function (node, d) {
      if (!Array.isArray(d.timeline) || !d.timeline.length) return;
      node.textContent = '';
      d.timeline.forEach(function (t) {
        var li = el('li', 'timeline__item');
        li.appendChild(el('span', 'timeline__when', t.when || ''));
        li.appendChild(el('h3', null, t.title || ''));
        if (t.text) li.appendChild(el('p', null, t.text));
        node.appendChild(li);
      });
    },
    'contact': function (node, d) {
      if (!Array.isArray(d.contact) || !d.contact.length) return;
      node.textContent = '';
      d.contact.forEach(function (c) {
        var href = safeHref(c.href || '');
        if (!href) return;
        var a = el('a', 'btn', c.label || href);
        a.href = href;
        if (href.indexOf('mailto:') !== 0) { a.target = '_blank'; a.rel = 'noopener'; }
        node.appendChild(a);
      });
    }
  };

  fetch('content/site.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (json) {
      var d = json && json[lang];
      if (!d) return;
      Array.prototype.forEach.call(targets, function (node) {
        var key = node.getAttribute('data-site');
        try { if (renderers[key]) renderers[key](node, d); } catch (e) { /* Fallback-Text bleibt stehen */ }
      });
    })
    .catch(function () { /* file:// oder offline: statischer Text bleibt */ });
}());
