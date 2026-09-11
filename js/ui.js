/* ui.js – Kopfleiste: Hell/Dunkel-Umschalter (localStorage), Hamburger-Menü unter 800 px,
 * aktive Abschnitts-Markierung, sanftes Einblenden. Wird auf allen Seiten geladen. */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'portfolio.theme';
  root.classList.add('js');

  /* ---------------------------------------------------------------- Theme */
  var labels = { de: ['Helles Design', 'Dunkles Design'], en: ['Light theme', 'Dark theme'], ar: ['المظهر الفاتح', 'المظهر الداكن'] };
  var lang = (root.lang || 'de').slice(0, 2);
  var toggle = document.querySelector('.theme-toggle');
  var meta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, persist) {
    if (theme === 'light') root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
    if (toggle) {
      var light = theme === 'light';
      toggle.textContent = light ? '☽' : '☀';            // ☽ bzw. ☀ = was ein Klick bewirkt
      toggle.setAttribute('aria-label', (labels[lang] || labels.de)[light ? 1 : 0]);
      toggle.setAttribute('title', (labels[lang] || labels.de)[light ? 1 : 0]);
      toggle.setAttribute('aria-pressed', light ? 'true' : 'false');
    }
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f6fb' : '#0b1020');
    if (persist) { try { localStorage.setItem(KEY, theme); } catch (e) { /* privater Modus */ } }
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { stored = null; }
  applyTheme(stored === 'light' ? 'light' : 'dark', false);

  if (toggle) {
    toggle.addEventListener('click', function () {
      applyTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
    });
  }

  /* ------------------------------------------------------------ Hamburger */
  var navToggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (navToggle && nav) {
    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    navToggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !e.target.closest('.topbar')) setOpen(false);
    });
  }

  /* ---------------------------------------------------- Aktiver Abschnitt */
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav__links a[href^="#"]'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        var a = byId[en.target.id];
        if (a) a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) obs.observe(el); });
  }

  /* ------------------------------------------------------------ Einblenden */
  var reveals = document.querySelectorAll('.reveal');
  if (reveals.length && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); ro.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { ro.observe(el); });
  } else {
    Array.prototype.forEach.call(reveals, function (el) { el.classList.add('is-visible'); });
  }
}());
