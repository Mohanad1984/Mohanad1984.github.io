/* content/projects.js – alle Projekte der Galerie (projekte.html / projects-en.html / projects-ar.html).
 * Wird per <script src="content/projects.js"> vor js/projects.js geladen und funktioniert damit auch
 * beim Öffnen per Doppelklick (file://). Bitte JSON-Stil beibehalten: doppelte Anführungszeichen,
 * kein abschließendes Komma – tools/check-links.js prüft den Inhalt als JSON.
 *
 * Felder: id, category (produkt | mathe-demo | lernprojekt), year (Text oder null),
 *         status (live | lokal | privat | in-arbeit), title {de,en,ar}, summary {de,en,ar}, tags [],
 *         demo  = relativer Pfad zur gebündelten Demo ("demos/<slug>/index.html", siehe tools/demos.config.js),
 *         thumb = Vorschaubild ("thumbs/<slug>.png", erzeugt von tools/make-thumbs.js),
 *         links {demo?: externe URL, repo?: URL oder Liste}, highlight (true = zuerst anzeigen).
 * Reihenfolge hier = Reihenfolge auf der Seite. Anleitung: docs/inhalte-pflegen.md. */
window.PORTFOLIO_PROJECTS = [
  {
    "id": "jadaul",
    "category": "produkt",
    "year": "2024–2026",
    "status": "live",
    "title": { "de": "Jadaul – Stundenplan-Generator für Schulen", "en": "Jadaul – timetable generator for schools", "ar": "Jadaul – مولّد الجدول الدراسي للمدارس" },
    "summary": {
      "de": "Aus Klassen, Lehrkräften und Stundentafel entsteht per Graphfärbung und Heuristiken ein kollisionsfreier Stundenplan – mit Gütebewertung, Ergänzen bestehender Pläne und PDF-Export. Mehrsprachige Web-App im Live-Betrieb.",
      "en": "Classes, teachers and the curriculum go in, a conflict-free timetable comes out – built on graph colouring and heuristics, with quality scoring, completion of existing plans and PDF export. Multilingual web app in production.",
      "ar": "من الصفوف والمعلمين والخطة الدراسية يُنتج جدولاً خالياً من التعارضات باستخدام تلوين المخططات والخوارزميات التقريبية، مع تقييم للجودة واستكمال الجداول القائمة وتصدير PDF. تطبيق ويب متعدد اللغات يعمل فعلياً."
    },
    "tags": ["ASP.NET Core", "SQL Server", "Kendo UI", "Graphfärbung / Heuristik"],
    "thumb": "thumbs/jadaul.png",
    "links": { "demo": "https://jadaul.com" },
    "highlight": true
  },
  {
    "id": "kfz-service",
    "category": "produkt",
    "year": "2022–2026",
    "status": "im-einsatz",
    "title": { "de": "Kfz-Service – Kasse und Verwaltung für Werkstätten", "en": "Kfz-Service – point of sale and management for repair shops", "ar": "Kfz-Service – نقاط بيع وإدارة لورش السيارات" },
    "summary": {
      "de": "Kassen- und Verwaltungsanwendung für Kfz-Werkstätten: Verkauf von Teilen und Dienstleistungen, Einkauf, Kunden, Rechnungen und ein Umsatzsteuer-Modul. Windows-Desktop-App mit automatischen Datenbank-Migrationen, Tages-Backup und getrenntem Testsystem – bei zwei Werkstätten im täglichen Einsatz.",
      "en": "Point-of-sale and management application for car repair shops: sales of parts and services, purchasing, customers, invoices and a VAT module. Windows desktop app with automatic database migrations, daily backups and a separate test system – in daily use at two workshops.",
      "ar": "تطبيق نقاط بيع وإدارة لورش السيارات: بيع القطع والخدمات، المشتريات، العملاء، الفواتير ووحدة ضريبة القيمة المضافة. تطبيق سطح مكتب لويندوز مع ترحيلات تلقائية لقاعدة البيانات ونسخ احتياطي يومي ونظام اختبار منفصل – مستخدم يومياً في ورشتين."
    },
    "tags": ["C#", "WinForms", ".NET Framework", "SQL Server", "MSI-Setup"],
    "links": {},
    "highlight": true
  },
  {
    "id": "smartpos",
    "category": "produkt",
    "year": "2026",
    "status": "in-arbeit",
    "title": { "de": "SmartPOS – SaaS-Kassensystem", "en": "SmartPOS – SaaS point-of-sale system", "ar": "SmartPOS – نظام نقاط بيع سحابي" },
    "summary": {
      "de": "Mandantenfähiges Kassensystem als SaaS: Artikel, Belege, Zahlungen und Auswertungen in einer modernen .NET-Anwendung mit SQL Server. Aktuell im Aufbau.",
      "en": "Multi-tenant point-of-sale system as SaaS: items, receipts, payments and reports in a modern .NET application on SQL Server. Currently under construction.",
      "ar": "نظام نقاط بيع سحابي (SaaS) متعدد المستأجرين: الأصناف والفواتير والمدفوعات والتقارير في تطبيق .NET حديث مع SQL Server. قيد التطوير حالياً."
    },
    "tags": [".NET", "SQL Server", "SaaS"],
    "links": {},
    "highlight": false
  },
  {
    "id": "schulverwaltung",
    "category": "produkt",
    "year": null,
    "status": "privat",
    "title": { "de": "Schulverwaltungssystem", "en": "School management system", "ar": "نظام إدارة المدرسة" },
    "summary": {
      "de": "Verwaltung von Schülern, Klassen und Noten mit einem Angular-Frontend und einer .NET-API. Nicht öffentlich erreichbar.",
      "en": "Administration of students, classes and grades with an Angular front end and a .NET API. Not publicly available.",
      "ar": "إدارة الطلاب والصفوف والدرجات بواجهة Angular وواجهة برمجية .NET. غير متاح للعموم."
    },
    "tags": [".NET", "Angular"],
    "links": {},
    "highlight": false
  },
  {
    "id": "quiz-plattform",
    "category": "produkt",
    "year": null,
    "status": "in-arbeit",
    "title": { "de": "Quiz-Plattform", "en": "Quiz platform", "ar": "منصة اختبارات" },
    "summary": {
      "de": "Plattform für Prüfungen und Quizze: Fragenpools, verschiedene Testarten, automatische Bewertung von Auswahlfragen und manuelle Korrektur durch Prüfende. In Arbeit.",
      "en": "Platform for exams and quizzes: question pools, several test types, automatic grading of multiple-choice questions and manual grading by examiners. Work in progress.",
      "ar": "منصة للاختبارات والمسابقات: بنوك أسئلة، أنواع اختبارات متعددة، تصحيح تلقائي لأسئلة الاختيار وتصحيح يدوي من قبل المصحّح. قيد العمل."
    },
    "tags": [".NET", "Angular"],
    "links": {},
    "highlight": false
  },
  {
    "id": "wave-function-collapse",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Wave Function Collapse", "en": "Wave Function Collapse", "ar": "Wave Function Collapse" },
    "summary": {
      "de": "Aus wenigen Kacheln und Nachbarschaftsregeln entstehen durch Constraint-Propagation immer neue, widerspruchsfreie Muster – Schritt für Schritt nachvollziehbar, umgesetzt in Blazor WebAssembly.",
      "en": "From a handful of tiles and adjacency rules, constraint propagation produces ever-new consistent patterns – visible step by step, implemented in Blazor WebAssembly.",
      "ar": "من بضع بلاطات وقواعد تجاور، ينتج نشر القيود أنماطاً متسقة جديدة في كل مرة، خطوة بخطوة، مبني بـ Blazor WebAssembly."
    },
    "tags": ["Blazor WebAssembly", ".NET 10", "Constraint-Propagation"],
    "demo": "demos/wave-function-collapse/index.html",
    "thumb": "thumbs/wave-function-collapse.png",
    "links": {},
    "highlight": true
  },
  {
    "id": "fraktal-explorer",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Fraktal-Explorer – Mandelbrot & Julia", "en": "Fractal explorer – Mandelbrot & Julia", "ar": "مستكشف الكسور – ماندلبروت وجوليا" },
    "summary": {
      "de": "Mandelbrot- und Julia-Mengen zum Hineinzoomen: Die Iteration z ↦ z² + c läuft parallel in Web Workern, mit stufenlosem Zoom und wählbaren Farbpaletten.",
      "en": "Zoomable Mandelbrot and Julia sets: the iteration z ↦ z² + c runs in parallel Web Workers, with smooth zoom and selectable colour palettes.",
      "ar": "مجموعتا ماندلبروت وجوليا مع تكبير: التكرار z ↦ z² + c يعمل بالتوازي في Web Workers، مع تكبير سلس ولوحات ألوان قابلة للاختيار."
    },
    "tags": ["JavaScript", "Canvas", "Web Worker"],
    "demo": "demos/fractal-explorer/index.html",
    "thumb": "thumbs/fractal-explorer.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "reaktions-diffusion",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Reaktions-Diffusion – Gray-Scott", "en": "Reaction-diffusion – Gray-Scott", "ar": "تفاعل وانتشار – Gray-Scott" },
    "summary": {
      "de": "Zwei Stoffe reagieren und diffundieren – aus einer einfachen Differentialgleichung wachsen Streifen, Flecken und Korallenmuster wie in der Natur.",
      "en": "Two substances react and diffuse – a simple differential equation grows stripes, spots and coral-like patterns as found in nature.",
      "ar": "مادتان تتفاعلان وتنتشران، ومن معادلة تفاضلية بسيطة تنشأ خطوط وبقع وأنماط مرجانية كما في الطبيعة."
    },
    "tags": ["JavaScript", "Canvas", "Gray-Scott"],
    "demo": "demos/reaction-diffusion/index.html",
    "thumb": "thumbs/reaction-diffusion.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "fluid-simulation",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Fluid-Simulation – Stable Fluids", "en": "Fluid simulation – Stable Fluids", "ar": "محاكاة الموائع – Stable Fluids" },
    "summary": {
      "de": "Stable Fluids nach Jos Stam: Navier-Stokes-Gleichungen auf einem Gitter mit Advektion, Diffusion und Projektion – Farbe und Wirbel folgen der Maus in Echtzeit.",
      "en": "Stable Fluids after Jos Stam: Navier-Stokes on a grid with advection, diffusion and projection – dye and vortices follow the mouse in real time.",
      "ar": "محاكاة Stable Fluids بحسب Jos Stam: معادلات نافييه–ستوكس على شبكة مع الحمل والانتشار والإسقاط، يتبع اللون والدوامات حركة الفأرة لحظياً."
    },
    "tags": ["JavaScript", "Canvas", "Navier-Stokes"],
    "demo": "demos/fluid-sim/index.html",
    "thumb": "thumbs/fluid-sim.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "boids",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Boids – Schwarmsimulation mit Quadtree", "en": "Boids – flocking simulation with quadtree", "ar": "Boids – محاكاة الأسراب مع Quadtree" },
    "summary": {
      "de": "Schwarmsimulation nach Reynolds: Trennung, Ausrichtung und Zusammenhalt erzeugen Vogelschwärme; ein Quadtree macht die Nachbarsuche schnell genug für tausende Boids.",
      "en": "Flocking after Reynolds: separation, alignment and cohesion produce bird-like swarms; a quadtree keeps neighbour search fast enough for thousands of boids.",
      "ar": "محاكاة الأسراب بحسب Reynolds: التباعد والمحاذاة والتماسك تولّد أسراباً كالطيور، وشجرة رباعية (Quadtree) تجعل البحث عن الجيران سريعاً لآلاف الكائنات."
    },
    "tags": ["JavaScript", "Canvas", "Quadtree"],
    "demo": "demos/boids/index.html",
    "thumb": "thumbs/boids.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "doppelpendel-n-koerper",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Doppelpendel & N-Körper", "en": "Double pendulum & N-body", "ar": "البندول المزدوج والأجسام المتعددة" },
    "summary": {
      "de": "Chaos und Himmelsmechanik mit numerischer Integration (Runge-Kutta): kleine Änderungen der Startwerte, völlig andere Bahnen.",
      "en": "Chaos and celestial mechanics with numerical integration (Runge-Kutta): tiny changes in the initial values, completely different paths.",
      "ar": "فوضى وميكانيكا سماوية بتكامل عددي (Runge-Kutta): تغييرات صغيرة في القيم الابتدائية تعطي مسارات مختلفة تماماً."
    },
    "tags": ["JavaScript", "Canvas", "Runge-Kutta"],
    "demo": "demos/pendulum-nbody/index.html",
    "thumb": "thumbs/pendulum-nbody.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "voronoi-delaunay",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Voronoi & Delaunay", "en": "Voronoi & Delaunay", "ar": "فورونوي وديلوني" },
    "summary": {
      "de": "Voronoi-Diagramm und Delaunay-Triangulation zum Anfassen: Punkte setzen, verschieben und zusehen, wie sich Zellen und Dreiecke neu ordnen.",
      "en": "Hands-on Voronoi diagram and Delaunay triangulation: place and drag points and watch cells and triangles rearrange.",
      "ar": "مخطط فورونوي وتثليث ديلوني بشكل تفاعلي: ضع النقاط وحرّكها وراقب كيف يُعاد ترتيب الخلايا والمثلثات."
    },
    "tags": ["JavaScript", "Canvas", "Geometrie"],
    "demo": "demos/voronoi-delaunay/index.html",
    "thumb": "thumbs/voronoi-delaunay.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "marching-squares-metaballs",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Marching Squares & Metaballs", "en": "Marching Squares & metaballs", "ar": "Marching Squares والكرات الفوقية" },
    "summary": {
      "de": "Marching Squares zeichnet Isolinien eines Skalarfelds – so verschmelzen Metaballs organisch, sobald sie sich nähern.",
      "en": "Marching Squares draws the isolines of a scalar field – that is how metaballs merge organically as they approach each other.",
      "ar": "خوارزمية Marching Squares ترسم خطوط التساوي لحقل عددي، وهكذا تندمج الكرات (Metaballs) بشكل عضوي عندما تقترب من بعضها."
    },
    "tags": ["JavaScript", "Canvas", "Marching Squares"],
    "demo": "demos/metaballs/index.html",
    "thumb": "thumbs/metaballs.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "chaos-spiel-l-systeme",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Chaos-Spiel & L-Systeme", "en": "Chaos game & L-systems", "ar": "لعبة الفوضى وأنظمة L" },
    "summary": {
      "de": "Zufall, der das Sierpinski-Dreieck zeichnet, und Ersetzungsregeln, die Pflanzen und Kurven wachsen lassen.",
      "en": "Randomness that draws the Sierpinski triangle, and rewriting rules that grow plants and curves.",
      "ar": "عشوائية ترسم مثلث سيربنسكي، وقواعد استبدال تُنمي نباتات ومنحنيات."
    },
    "tags": ["JavaScript", "Canvas", "Fraktale"],
    "demo": "demos/chaos-game/index.html",
    "thumb": "thumbs/chaos-game.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "zellulaere-automaten",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Zelluläre Automaten – Regel 30/110, Langtons Ameise, Wireworld", "en": "Cellular automata – Rule 30/110, Langton's ant, Wireworld", "ar": "الأوتوماتا الخلوية – القاعدة 30/110، نملة لانغتون، Wireworld" },
    "summary": {
      "de": "Regel 30 und 110, Langtons Ameise und Wireworld – wie aus winzigen Regeln komplexes Verhalten entsteht.",
      "en": "Rule 30 and 110, Langton's ant and Wireworld – how tiny rules give rise to complex behaviour.",
      "ar": "القاعدتان 30 و110، نملة لانغتون وWireworld: كيف ينشأ سلوك معقد من قواعد صغيرة جداً."
    },
    "tags": ["JavaScript", "Canvas", "Automaten"],
    "demo": "demos/cellular-automata/index.html",
    "thumb": "thumbs/cellular-automata.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "particle-network",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Particle Network – Mathematik sichtbar", "en": "Particle Network – mathematics made visible", "ar": "Particle Network – الرياضيات مرئية" },
    "summary": {
      "de": "Partikelnetz mit erklärter Mathematik: Linien mit α = 1 − d/dmax, Mauskraft, Reibung und Federkräfte zu Zielkurven – jede Formel wird live neben der Animation angezeigt. Eine schlanke Variante läuft als Hintergrund dieser Seite.",
      "en": "Particle network with the maths explained: links with α = 1 − d/dmax, mouse force, friction and spring forces towards target curves – every formula is shown live next to the animation. A slim variant runs as the background of this site.",
      "ar": "شبكة جسيمات مع شرح رياضياتها: خطوط بشفافية α = 1 − d/dmax، قوة الفأرة، الاحتكاك وقوى نابضية نحو منحنيات هدف، وكل معادلة تُعرض مباشرة بجانب الحركة. نسخة مبسطة تعمل كخلفية لهذا الموقع."
    },
    "tags": ["JavaScript", "Canvas", "Quadtree"],
    "demo": "demos/particle-network/index.html",
    "thumb": "thumbs/particle-network.png",
    "links": {},
    "highlight": true
  },
  {
    "id": "game-of-life",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Game of Life", "en": "Game of Life", "ar": "لعبة الحياة" },
    "summary": {
      "de": "Conways Game of Life mit Editor, Mustern und Generationszähler – der Klassiker unter den zellulären Automaten.",
      "en": "Conway's Game of Life with editor, patterns and generation counter – the classic among cellular automata.",
      "ar": "لعبة الحياة لكونواي مع محرر وأنماط وعدّاد أجيال، الكلاسيكية بين الأوتوماتا الخلوية."
    },
    "tags": ["JavaScript", "Canvas"],
    "demo": "demos/game-of-life/index.html",
    "thumb": "thumbs/game-of-life.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "particle-effects",
    "category": "lernprojekt",
    "year": "2024",
    "status": "live",
    "title": { "de": "Particle Effects (2024)", "en": "Particle Effects (2024)", "ar": "Particle Effects (2024)" },
    "summary": {
      "de": "Frühes Experiment mit Partikeln auf dem Canvas: Punkte, die sich bewegen und über Linien verbinden – die Vorstufe zum späteren Particle Network. Quellcode auf GitHub.",
      "en": "Early experiment with particles on the canvas: moving points connected by lines – the precursor to the later Particle Network. Source code on GitHub.",
      "ar": "تجربة مبكرة مع الجسيمات على الـ Canvas: نقاط تتحرك وتتصل بخطوط، وهي الخطوة الأولى نحو Particle Network اللاحق. الكود المصدري على GitHub."
    },
    "tags": ["JavaScript", "Canvas"],
    "demo": "demos/particle-effects/index.html",
    "thumb": "thumbs/particle-effects.png",
    "links": { "repo": "https://github.com/Mohanad1984/Particle-Effects" },
    "highlight": false
  },
  {
    "id": "particle-physics",
    "category": "lernprojekt",
    "year": "2024",
    "status": "live",
    "title": { "de": "Particle Physics (2024)", "en": "Particle Physics (2024)", "ar": "Particle Physics (2024)" },
    "summary": {
      "de": "Frühes Experiment mit einfacher Physik in JavaScript: Partikel, die bei gedrückter Maus abgestoßen werden, mit Reibung ausrollen und sich über Linien verbinden. Quellcode auf GitHub.",
      "en": "Early experiment with simple physics in JavaScript: particles pushed away while the mouse is pressed, slowed by friction and connected by lines. Source code on GitHub.",
      "ar": "تجربة مبكرة مع فيزياء بسيطة في JavaScript: جسيمات تُدفع بعيداً عند الضغط بالفأرة وتتباطأ بالاحتكاك وتتصل بخطوط. الكود المصدري على GitHub."
    },
    "tags": ["JavaScript", "Canvas"],
    "demo": "demos/particle-physics/index.html",
    "thumb": "thumbs/particle-physics.png",
    "links": { "repo": "https://github.com/Mohanad1984/Particle-Physics" },
    "highlight": false
  }
];
