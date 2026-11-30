/* i18n.js – gemeinsame Sprachumschaltung der Mathe-Demos (Deutsch, Englisch, Arabisch).
 * Referenzfassung: C:\dev\Portfolio-Altahhan\tools\demo-i18n\i18n.js – in jedes Demo-Projekt als js/i18n.js
 * kopieren und NICHT je Projekt umbauen (Vertrag: CONTRACT.md im selben Ordner).
 *
 * Sprache beim Laden:  ?lang=de|en|ar  >  localStorage "mathdemos.lang"  >  "de".
 * Die Portfolio-Galerie hängt ?lang=… an, damit eine Demo in der Sprache der Seite öffnet, von der man kommt.
 *
 * Markup:
 *   data-i18n="key"                       -> textContent
 *   data-i18n-html="key"                  -> innerHTML (nur für eigene, feste Texte mit <strong>, <sub>, <br> …)
 *   data-i18n-attr="title:key;aria-label:key2;placeholder:key3"
 *   <div data-lang-switch></div>          -> hier entsteht der Umschalter DE | EN | AR
 *
 * API:  I18n.register({ de: {...}, en: {...}, ar: {...} })   Wörterbücher anmelden (mehrfach möglich)
 *       I18n.init()                                          einmal nach dem Laden des DOM aufrufen
 *       I18n.t(key, vars)                                    Text holen, {name} wird aus vars ersetzt
 *       I18n.set(lang)   I18n.lang()   I18n.dir()            umschalten / abfragen
 *       I18n.onChange(fn)                                    fn(lang) nach jedem Wechsel (dynamische Texte neu setzen)
 *       I18n.apply(root)                                     data-i18n-Attribute unterhalb von root neu anwenden
 */
(function (global) {
  'use strict';

  var LANGS = ['de', 'en', 'ar'];
  var LABELS = { de: 'DE', en: 'EN', ar: 'AR' };
  var NAMES = { de: 'Deutsch', en: 'English', ar: 'العربية' };
  var KEY = 'mathdemos.lang';
  var dict = { de: {}, en: {}, ar: {} };
  var listeners = [];
  var lang = 'de';
  var doc = global.document;

  function valid(l) { return LANGS.indexOf(l) >= 0; }

  function initial() {
    var m = /[?&]lang=([a-z]{2})(?:&|#|$)/.exec(global.location ? global.location.search : '');
    if (m && valid(m[1])) return m[1];
    try { var s = global.localStorage.getItem(KEY); if (valid(s)) return s; } catch (e) { /* privates Fenster */ }
    return 'de';
  }

  function register(d) {
    LANGS.forEach(function (l) {
      var src = d && d[l];
      if (!src) return;
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) dict[l][k] = src[k];
    });
  }

  function t(key, vars) {
    var s = dict[lang][key];
    if (s == null) s = dict.de[key];
    if (s == null) return key;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, function (all, k) { return vars[k] != null ? vars[k] : all; });
    return s;
  }

  function has(key) { return dict[lang][key] != null || dict.de[key] != null; }

  function apply(root) {
    root = root || doc;
    var i, list, el, parts, j, p;
    list = root.querySelectorAll('[data-i18n]');
    for (i = 0; i < list.length; i++) list[i].textContent = t(list[i].getAttribute('data-i18n'));
    list = root.querySelectorAll('[data-i18n-html]');
    for (i = 0; i < list.length; i++) list[i].innerHTML = t(list[i].getAttribute('data-i18n-html'));
    list = root.querySelectorAll('[data-i18n-attr]');
    for (i = 0; i < list.length; i++) {
      el = list[i];
      parts = el.getAttribute('data-i18n-attr').split(';');
      for (j = 0; j < parts.length; j++) {
        p = parts[j].split(':');
        if (p.length === 2 && p[0].trim() && p[1].trim()) el.setAttribute(p[0].trim(), t(p[1].trim()));
      }
    }
  }

  function syncSwitches() {
    var btns = doc.querySelectorAll('[data-lang-btn]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-lang-btn') === lang;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      btns[i].classList.toggle('is-active', on);
    }
  }

  function mountSwitch(container) {
    if (!container || container.getAttribute('data-lang-ready')) return;
    container.setAttribute('data-lang-ready', '1');
    container.classList.add('lang-switch');
    container.setAttribute('role', 'group');
    container.setAttribute('aria-label', 'Sprache / Language / اللغة');
    container.setAttribute('dir', 'ltr');
    LANGS.forEach(function (l) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'lang-switch__btn';
      b.textContent = LABELS[l];
      b.title = NAMES[l];
      b.setAttribute('lang', l);
      b.setAttribute('data-lang-btn', l);
      b.addEventListener('click', function () { set(l); });
      container.appendChild(b);
    });
  }

  function writeUrl() {
    try {
      var loc = global.location;
      var q = loc.search.replace(/([?&])lang=[a-z]{2}(&|$)/, function (all, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
      q += (q ? '&' : '?') + 'lang=' + lang;
      global.history.replaceState(global.history.state, '', loc.pathname + q + loc.hash);
    } catch (e) { /* file:// in manchen Browsern */ }
  }

  function set(l, silent) {
    if (!valid(l)) return;
    lang = l;
    var root = doc.documentElement;
    root.lang = l;
    root.dir = l === 'ar' ? 'rtl' : 'ltr';
    try { global.localStorage.setItem(KEY, l); } catch (e) { /* ignorieren */ }
    if (has('doc.title')) doc.title = t('doc.title');
    var md = doc.querySelector('meta[name="description"]');
    if (md && has('doc.description')) md.setAttribute('content', t('doc.description'));
    apply(doc);
    syncSwitches();
    if (!silent) writeUrl();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](lang); } catch (e) { if (global.console) global.console.error(e); }
    }
  }

  function init() {
    var boxes = doc.querySelectorAll('[data-lang-switch]');
    for (var i = 0; i < boxes.length; i++) mountSwitch(boxes[i]);
    var start = initial();
    /* Die Adresse nur anfassen, wenn schon ein lang-Parameter da ist oder nicht Deutsch gewählt wurde */
    set(start, start === 'de' && !/[?&]lang=/.test(global.location.search));
  }

  global.I18n = {
    LANGS: LANGS,
    register: register,
    init: init,
    t: t,
    has: has,
    set: function (l) { set(l, false); },
    lang: function () { return lang; },
    dir: function () { return lang === 'ar' ? 'rtl' : 'ltr'; },
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    apply: apply,
    mountSwitch: mountSwitch
  };
}(typeof window !== 'undefined' ? window : globalThis));
