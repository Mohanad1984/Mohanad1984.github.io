/* algo.js – gemeinsames Gerüst der Algorithmen-Demos: Kopfleiste, Bühne (Canvas), Bedienung, Erklärung.
 * Jede Demo ruft einmal Algo.start({...}) auf:
 *   texts     { de, en, ar } mit title, lead, hint, how[], why, code-Beschriftungen und eigenen Schlüsseln
 *   code      kurzer C#-Kern als Text
 *   aspect    Höhe/Breite der Bühne (Funktion der Breite erlaubt)
 *   speed     { min, max, value } in Schritten je Sekunde (logarithmischer Regler)
 *   controls  [{ id, type: 'select', options: [[wert, textschlüssel oder Zahl]], value } |
 *              { id, type: 'range', min, max, value } | { id, type: 'button', click }]
 *   reset()   Ausgangslage herstellen;  step() ein Schritt, false = fertig
 *   draw(g, w, h, colours, now);  status() -> [[textschlüssel, wert]];  pointer(art, x, y, w, h)
 * Rückgabe-Objekt api: play(), pause(), reset(), value(id), t(key), playing(), speed() */
(function (global) {
  'use strict';
  var doc = global.document, root = doc.documentElement;
  var COMMON = {
    de: { back: '← Zur Galerie', play: '▶ Start', pause: '❚❚ Pause', again: '↻ Nochmal', step: 'Ein Schritt', reset: 'Neu', speed: 'Tempo', how: 'So funktioniert es', code: 'Der Kern in C#', theme: 'Helles / dunkles Design' },
    en: { back: '← Back to gallery', play: '▶ Start', pause: '❚❚ Pause', again: '↻ Again', step: 'One step', reset: 'Reset', speed: 'Speed', how: 'How it works', code: 'The core in C#', theme: 'Light / dark theme' },
    ar: { back: '→ العودة إلى المعرض', play: '▶ ابدأ', pause: '❚❚ إيقاف', again: '↻ من جديد', step: 'خطوة واحدة', reset: 'إعادة', speed: 'السرعة', how: 'كيف تعمل؟', code: 'جوهر الخوارزمية بلغة C#', theme: 'المظهر الفاتح / الداكن' }
  };
  var GALLERY = { de: 'projekte.html', en: 'projects-en.html', ar: 'projects-ar.html' };

  function el(tag, cls, parent) { var e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }

  function start(o) {
    var t = I18n.t, running = false, finished = false, last = 0, debt = 0, W = 0, H = 0, colours = {}, inputs = {}, relabel = [];
    I18n.register(COMMON);
    ['de', 'en', 'ar'].forEach(function (l) {
      var d = {}; Object.keys(o.texts[l]).forEach(function (k) { d['x.' + k] = o.texts[l][k]; });
      d['doc.title'] = o.texts[l].title; d['doc.description'] = o.texts[l].lead;
      var r = {}; r[l] = d; I18n.register(r);
    });
    function text(node, key) { relabel.push(function () { node.textContent = t(key); }); return node; }

    /* Kopfleiste */
    var bar = el('div', 'wrap', el('header', 'top', doc.body));
    var back = text(el('a', 'top__back', bar), 'back');
    relabel.push(function () { back.href = '../../' + GALLERY[I18n.lang()] + '?filter=' + (o.category || 'algorithmus'); });
    el('div', '', bar).setAttribute('data-lang-switch', '');
    var theme = el('button', 'btn', bar); theme.type = 'button'; theme.textContent = '☀';
    relabel.push(function () { theme.setAttribute('aria-label', t('theme')); theme.title = t('theme'); });

    /* Inhalt */
    var main = el('main', 'wrap', doc.body);
    text(el('h1', '', main), 'x.title');
    text(el('p', 'lead', main), 'x.lead');
    var stage = el('div', 'stage', main), canvas = el('canvas', o.pointer ? '' : 'is-scroll', stage), g = canvas.getContext('2d');
    canvas.setAttribute('role', 'img');
    relabel.push(function () { canvas.setAttribute('aria-label', t('x.title')); });
    /* Großer Startknopf auf der Bühne, solange noch nichts gelaufen ist (z. B. bei „Bewegung reduzieren“) */
    var big = text(el('button', 'btn btn--main big', stage), 'play'); big.type = 'button';
    big.addEventListener('click', function () { api.play(); });
    var chips = el('div', 'chips', stage);
    if (o.texts.de.hint) text(el('p', 'hint', main), 'x.hint');
    var controls = el('div', 'controls', main);
    var bPlay = el('button', 'btn btn--main', controls); bPlay.type = 'button';
    var bStep = null;
    if (!o.noStep) { bStep = text(el('button', 'btn', controls), 'step'); bStep.type = 'button'; }
    var bReset = text(el('button', 'btn', controls), 'reset'); bReset.type = 'button';
    (o.controls || []).forEach(function (c) {
      if (c.type === 'button') {
        var b = text(el('button', 'btn', controls), 'x.' + c.id); b.type = 'button';
        b.addEventListener('click', function () { c.click(api); });
        return;
      }
      var f = el('label', 'field', controls);
      text(el('span', '', f), 'x.' + c.id);
      var i = inputs[c.id] = el(c.type === 'select' ? 'select' : 'input', '', f);
      if (c.type === 'select') c.options.forEach(function (op) {
        var n = el('option', '', i); n.value = op[0];
        if (typeof op[1] === 'number') n.textContent = op[1]; else text(n, 'x.' + op[1]);
      });
      else { i.type = 'range'; i.min = c.min; i.max = c.max; i.step = 1; }
      i.value = c.value;
      i.addEventListener(c.type === 'select' ? 'change' : 'input', function () {
        if (c.live) return;
        api.reset(); api.play();
      });
    });
    var sf = el('label', 'field', controls); text(el('span', '', sf), 'speed');
    var speed = el('input', '', sf); speed.type = 'range'; speed.min = 0; speed.max = 100;
    var ratio = Math.log(o.speed.max / o.speed.min);
    speed.value = Math.round(100 * Math.log(o.speed.value / o.speed.min) / ratio);
    function perSecond() { return o.speed.min * Math.exp(ratio * speed.value / 100); }

    /* Erklärung */
    var info = el('div', 'info', main), how = el('section', 'card', info), code = el('section', 'card', info);
    text(el('h2', '', how), 'how');
    var ol = el('ol', '', how), why = el('p', '', how);
    relabel.push(function () {
      ol.textContent = '';
      o.texts[I18n.lang()].how.forEach(function (s) { el('li', '', ol).textContent = s; });
      why.textContent = t('x.why');
    });
    text(el('h2', '', code), 'code');
    el('pre', '', code).textContent = o.code.trim();

    function label() {
      bPlay.textContent = t(running ? 'pause' : finished ? 'again' : 'play');
      if (bStep) bStep.disabled = running;
      if (running) big.hidden = true;
    }
    var chipKey = '';
    function showStatus() {
      var s = o.status ? o.status() : [], key = I18n.lang() + JSON.stringify(s);
      if (key === chipKey) return;
      chipKey = key; chips.textContent = '';
      s.forEach(function (p) {
        var c = el('span', 'chip', chips);
        c.appendChild(doc.createTextNode(p[1] == null ? '' : t('x.' + p[0]) + ' '));
        el('b', '', c).textContent = p[1] == null ? t('x.' + p[0]) : p[1];
      });
    }
    function readColours() {
      var cs = global.getComputedStyle(root);
      ['bg', 'panel', 'stage', 'text', 'muted', 'line', 'accent', 'accent-2', 'good', 'bad', 'violet', 'soft', 'on-accent'].forEach(function (n) {
        colours[n.replace('-2', '2').replace('on-accent', 'onAccent')] = cs.getPropertyValue('--' + n).trim();
      });
    }
    function size() {
      var a = typeof o.aspect === 'function' ? o.aspect(main.clientWidth) : o.aspect, cap = Math.max(300, global.innerHeight * .62);
      if (o.fixed) stage.style.maxWidth = Math.round(cap / a) + 'px';
      var w = stage.clientWidth, d = Math.min(global.devicePixelRatio || 1, 2);
      W = w; H = Math.round(o.fixed ? w * a : Math.min(w * a, cap));
      canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); canvas.style.height = H + 'px';
      g.setTransform(d, 0, 0, d, 0, 0);
    }
    function advance() {
      if (o.step() === false) { running = false; finished = true; label(); return false; }
      return true;
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000, .1); last = now;
      if (running) {
        debt += dt * perSecond();
        var guard = 0;
        while (debt >= 1 && running && guard++ < 5000) { debt -= 1; advance(); }
      }
      g.clearRect(0, 0, W, H); g.direction = 'ltr';
      o.draw(g, W, H, colours, now);
      showStatus();
      global.requestAnimationFrame(frame);
    }

    var api = {
      play: function () { if (finished) api.reset(); running = true; debt = 1; label(); },
      pause: function () { running = false; label(); },
      /* nach einem Zwischenhalt (z. B. Lösung gefunden) ohne Neuanfang weiterlaufen */
      resume: function () { finished = false; running = true; debt = 1; label(); },
      reset: function () { running = false; finished = false; debt = 0; o.reset(); label(); },
      playing: function () { return running; },
      speed: perSecond,
      value: function (id) { return inputs[id].type === 'range' ? Number(inputs[id].value) : inputs[id].value; },
      t: function (k) { return t('x.' + k); }
    };
    bPlay.addEventListener('click', function () { if (running) api.pause(); else api.play(); });
    if (bStep) bStep.addEventListener('click', function () { if (finished) api.reset(); big.hidden = true; advance(); label(); });
    bReset.addEventListener('click', function () { api.reset(); });
    theme.addEventListener('click', function () {
      var light = root.getAttribute('data-theme') !== 'light';
      if (light) root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
      try { localStorage.setItem('portfolio.theme', light ? 'light' : 'dark'); } catch (e) { /* privates Fenster */ }
      readColours();
    });
    if (o.pointer) {
      var send = function (kind) {
        return function (e) {
          var b = canvas.getBoundingClientRect();
          if (kind === 'down') { big.hidden = true; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } }
          o.pointer(kind, e.clientX - b.left, e.clientY - b.top, W, H, e.buttons > 0 || kind !== 'move');
        };
      };
      canvas.addEventListener('pointerdown', send('down'));
      canvas.addEventListener('pointermove', send('move'));
      canvas.addEventListener('pointerup', send('up'));
      canvas.addEventListener('pointercancel', send('up'));
    }
    global.addEventListener('resize', size);
    I18n.onChange(function () { relabel.forEach(function (f) { f(); }); label(); });

    var reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    readColours(); I18n.init(); size();
    o.init && o.init(api);
    api.reset(); if (!reduced) api.play();
    global.requestAnimationFrame(function (n) { last = n; frame(n); });
    return api;
  }
  /* Farbton-Helfer für Balken, Scheiben … */
  global.Algo = { start: start, hue: function (f) { return 'hsl(' + Math.round(200 + 150 * f) + ' 85% 62%)'; } };
}(window));
