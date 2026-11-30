/* lang.js – Brücke zwischen der Blazor-Demo und dem Dokument für die Sprachumschaltung (Deutsch, Englisch, Arabisch).
 *
 * Verhalten wie js/i18n.js der Vanilla-JS-Schwesterdemos:
 *   Sprache beim Laden:  ?lang=de|en|ar  >  localStorage "mathdemos.lang"  >  "de".
 *   Bei jedem Wechsel: <html lang>, <html dir> (ar = rtl), Meta-Beschreibung, localStorage, Adresse (?lang=…).
 *
 * Die Wörterbücher der Oberfläche stehen in C# (I18n/Texts.cs). Hier stehen nur die Texte, die schon VOR dem
 * Start von .NET oder nach einem Absturz gebraucht werden: Ladehinweis und Fehlerleiste in index.html.
 *
 * API für Blazor:  wfcLang.initial()                               -> "de" | "en" | "ar"
 *                  wfcLang.apply(lang, description, userAction)    Dokument auf die Sprache einstellen
 */
(function (global) {
  'use strict';

  var LANGS = ['de', 'en', 'ar'];
  var KEY = 'mathdemos.lang';
  var doc = global.document;

  var BOOT = {
    de: { loading: 'Wird geladen …', error: 'Ein unerwarteter Fehler ist aufgetreten.', reload: 'Neu laden', dismiss: 'Schließen' },
    en: { loading: 'Loading …', error: 'An unexpected error has occurred.', reload: 'Reload', dismiss: 'Close' },
    ar: { loading: 'جارٍ التحميل …', error: 'حدث خطأ غير متوقع.', reload: 'إعادة التحميل', dismiss: 'إغلاق' }
  };

  function valid(l) { return LANGS.indexOf(l) >= 0; }

  function hasParam() { return /[?&]lang=/.test(global.location.search); }

  function initial() {
    var m = /[?&]lang=([a-z]{2})(?:&|#|$)/.exec(global.location.search);
    if (m && valid(m[1])) return m[1];
    try { var s = global.localStorage.getItem(KEY); if (valid(s)) return s; } catch (e) { /* privates Fenster */ }
    return 'de';
  }

  /* <html lang/dir> und die festen Texte aus index.html (data-boot, data-boot-attr="title:key;aria-label:key") */
  function applyDocument(lang) {
    var root = doc.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    var t = BOOT[lang], i, j, list, parts, p;
    list = doc.querySelectorAll('[data-boot]');
    for (i = 0; i < list.length; i++) {
      if (t[list[i].getAttribute('data-boot')]) list[i].textContent = t[list[i].getAttribute('data-boot')];
    }
    list = doc.querySelectorAll('[data-boot-attr]');
    for (i = 0; i < list.length; i++) {
      parts = list[i].getAttribute('data-boot-attr').split(';');
      for (j = 0; j < parts.length; j++) {
        p = parts[j].split(':');
        if (p.length === 2 && t[p[1].trim()]) list[i].setAttribute(p[0].trim(), t[p[1].trim()]);
      }
    }
  }

  function writeUrl(lang) {
    try {
      var loc = global.location;
      var q = loc.search.replace(/([?&])lang=[a-z]{2}(&|$)/, function (all, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
      q += (q ? '&' : '?') + 'lang=' + lang;
      global.history.replaceState(global.history.state, '', loc.pathname + q + loc.hash);
    } catch (e) { /* Adresse bleibt, wie sie ist */ }
  }

  function apply(lang, description, userAction) {
    if (!valid(lang)) return;
    applyDocument(lang);
    try { global.localStorage.setItem(KEY, lang); } catch (e) { /* ignorieren */ }
    var md = doc.querySelector('meta[name="description"]');
    if (md && description) md.setAttribute('content', description);
    /* Beim Start die Adresse nur anfassen, wenn schon ein lang-Parameter da ist oder nicht Deutsch gewählt wurde */
    if (userAction || lang !== 'de' || hasParam()) writeUrl(lang);
  }

  global.wfcLang = { initial: initial, apply: apply };

  /* Sofort beim Laden: Ladehinweis und Richtung stimmen schon, bevor .NET gestartet ist */
  applyDocument(initial());
}(window));
