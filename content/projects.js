/* content/projects.js – alle Projekte der Galerie (projekte.html / projects-en.html / projects-ar.html).
 * Wird per <script src="content/projects.js"> vor js/projects.js geladen und funktioniert damit auch
 * beim Öffnen per Doppelklick (file://). Bitte JSON-Stil beibehalten: doppelte Anführungszeichen,
 * kein abschließendes Komma – tools/check-links.js prüft den Inhalt als JSON.
 *
 * Felder: id, category (produkt | werkzeug | fork | mathe-demo | lernprojekt), year (Text oder null),
 *         status (live | lokal | privat | in-arbeit | im-einsatz), title {de,en,ar}, summary {de,en,ar}, tags [],
 *         demo  = relativer Pfad zur gebündelten Demo ("demos/<slug>/index.html", siehe tools/demos.config.js),
 *         thumb = Vorschaubild ("thumbs/<slug>.png", erzeugt von tools/make-thumbs.js),
 *         links {demo?: externe URL, repo?: URL oder Liste}, highlight (true = zuerst anzeigen),
 *         explain {ar?: "algorithms-ar.html#anker", en?: "algorithms-en.html#anker"} = Knopf zur Erklärseite (nur in den genannten Sprachen).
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
    "tags": ["ASP.NET Core", "SQL Server", "Graphfärbung / Heuristik"],
    "thumb": "thumbs/jadaul.png",
    "links": { "demo": "https://jadaul.com" },
    "highlight": true
  },
  {
    "id": "kfz-service",
    "category": "produkt",
    "year": "2017–2026",
    "status": "im-einsatz",
    "title": { "de": "Kfz-Service – Faktura und Warenwirtschaft für Werkstätten", "en": "Kfz-Service – invoicing and inventory for repair shops", "ar": "Kfz-Service – فوترة وإدارة مخزون لورش السيارات" },
    "summary": {
      "de": "Faktura- und Warenwirtschaftsanwendung für Kfz-Werkstätten: Verkauf von Teilen und Dienstleistungen, Einkauf, Kunden, Rechnungen und ein Umsatzsteuer-Modul. Windows-Desktop-App mit automatischen Datenbank-Migrationen, Tages-Backup und getrenntem Testsystem – seit 2018 im Einsatz, heute täglich bei zwei Werkstätten.",
      "en": "Invoicing and inventory application for car repair shops: sales of parts and services, purchasing, customers, invoices and a VAT module. Windows desktop app with automatic database migrations, daily backups and a separate test system – in use since 2018, today daily at two workshops.",
      "ar": "تطبيق فوترة وإدارة مخزون لورش السيارات: بيع القطع والخدمات، المشتريات، العملاء، الفواتير ووحدة ضريبة القيمة المضافة. تطبيق سطح مكتب لويندوز مع ترحيلات تلقائية لقاعدة البيانات ونسخ احتياطي يومي ونظام اختبار منفصل – في الخدمة منذ 2018، ويُستخدم اليوم يومياً في ورشتين."
    },
    "tags": ["C#", "WinForms", ".NET Framework", "SQL Server", "MSI-Setup"],
    "thumb": "thumbs/kfz-service.png",
    "page": { "de": "kfz-service.html", "en": "kfz-service-en.html", "ar": "kfz-service-ar.html" },
    "links": {},
    "highlight": true
  },
  {
    "id": "khutwa",
    "category": "produkt",
    "year": "2026",
    "status": "live",
    "title": { "de": "Khutwa (خطوة) – Mathe-Lernplattform", "en": "Khutwa (خطوة) – maths learning platform", "ar": "خطوة – منصة تعلّم الرياضيات" },
    "summary": {
      "de": "Interaktive Lernplattform für Mathematik nach dem syrischen Lehrplan: Lehrkräfte bauen Lektionen aus Theorie-Karten, Schritt-Puzzles und Auswahlaufgaben, Schülerinnen und Schüler gehen den Lernweg Schritt für Schritt. Arabisch von rechts nach links, Formeln mit KaTeX. Online erreichbar, Anmeldung erforderlich.",
      "en": "Interactive maths learning platform following the Syrian curriculum: teachers assemble lessons from theory cards, step puzzles and multiple-choice tasks, students walk through the learning path step by step. Arabic right-to-left, formulas with KaTeX. Online, sign-in required.",
      "ar": "منصة تفاعلية لتعلّم الرياضيات وفق المنهاج السوري: يبني المعلّم الدرس من بطاقات شرح وألغاز خطوات وأسئلة اختيار، ويسير الطالب في مسار التعلّم خطوة بخطوة. واجهة عربية من اليمين إلى اليسار وصيغ رياضية بـ KaTeX. متاحة على الإنترنت وتتطلب تسجيل الدخول."
    },
    "tags": ["Angular 21", "ASP.NET Core 10", "SQL Server", "KaTeX"],
    "thumb": "thumbs/khutwa.png",
    "links": { "demo": "https://khutwa.m-groups.eu/login" },
    "highlight": false
  },
  {
    "id": "smartmathgen",
    "category": "produkt",
    "year": "2026",
    "status": "live",
    "title": { "de": "SmartMathGen – Arbeitsblatt-Generator für Mathematik", "en": "SmartMathGen – maths worksheet generator", "ar": "SmartMathGen – مولّد أوراق عمل الرياضيات" },
    "summary": {
      "de": "Aus Thema, Optionen und Startwert (Seed) entstehen Mathematikaufgaben, deren Lösung konstruktiv miterzeugt wird – als druckfertiges A4-Arbeitsblatt mit Antwortblatt und Lehrerexemplar. Themenkatalog nach dem syrischen Lehrplan, Arabisch zuerst, dazu Deutsch und Englisch. Desktop-App mit Formelsatz in KaTeX; Testversion und Lizenz auf math.m-groups.eu.",
      "en": "Topic, options and a seed go in, maths exercises come out – each with a solution that is constructed alongside it – as a print-ready A4 worksheet with answer sheet and teacher copy. Topic catalogue following the Syrian curriculum, Arabic first, plus German and English. Desktop app with KaTeX typesetting; trial version and licence at math.m-groups.eu.",
      "ar": "من الموضوع والخيارات وقيمة البذرة (Seed) تتولّد مسائل رياضيات يُبنى حلّها معها – على شكل ورقة عمل A4 جاهزة للطباعة مع ورقة الإجابات ونسخة المعلّم. فهرس المواضيع وفق المنهاج السوري، بالعربية أولاً ثم الألمانية والإنجليزية. تطبيق سطح مكتب مع تنضيد الصيغ بـ KaTeX؛ النسخة التجريبية والترخيص على math.m-groups.eu."
    },
    "tags": [".NET 10", "WPF", "Blazor Hybrid", "KaTeX"],
    "thumb": "thumbs/smartmathgen.png",
    "page": { "de": "smartmathgen.html", "en": "smartmathgen-en.html", "ar": "smartmathgen-ar.html" },
    "links": { "demo": "https://math.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "araberp",
    "category": "produkt",
    "year": "2026",
    "status": "in-arbeit",
    "title": { "de": "ArabERP – Buchhaltung, Lager und Verkauf für den arabischen Markt", "en": "ArabERP – accounting, inventory and sales for the Arab market", "ar": "ArabERP – محاسبة ومستودعات ونقاط بيع للسوق العربي" },
    "summary": {
      "de": "Windows-Desktop-ERP für Syrien, Jordanien und den Libanon: doppelte Buchführung, Lager, Verkaufsbildschirm (POS) und Berichte, mehrere Währungen mit Tageskurs, Oberfläche auf Arabisch und Englisch. Seitenlayout, PDF- und Excel-Ausgabe sind eigener Code; abgesichert durch über 1 300 automatische Tests.",
      "en": "Windows desktop ERP for Syria, Jordan and Lebanon: double-entry accounting, inventory, a point-of-sale screen and reports, several currencies with daily rates, user interface in Arabic and English. Page layout, PDF and Excel output are my own code; backed by more than 1,300 automated tests.",
      "ar": "برنامج ERP لسطح المكتب (ويندوز) لسوريا والأردن ولبنان: محاسبة بالقيد المزدوج، مستودعات، شاشة بيع (POS) وتقارير، عدة عملات بسعر صرف يومي، وواجهة بالعربية والإنجليزية. تخطيط الصفحات وإخراج PDF و Excel كود خاص، مع أكثر من 1300 اختبار آلي."
    },
    "tags": ["C#", ".NET 10", "WPF", "EF Core", "SQL Server"],
    "thumb": "thumbs/araberp.png",
    "page": { "de": "araberp.html", "en": "araberp-en.html", "ar": "araberp-ar.html" },
    "links": {},
    "highlight": false
  },
  {
    "id": "smartpos",
    "category": "produkt",
    "year": "2026",
    "status": "live",
    "title": { "de": "SmartPOS – Faktura und Warenwirtschaft als SaaS", "en": "SmartPOS – invoicing and inventory as SaaS", "ar": "SmartPOS – فوترة وإدارة مخزون سحابية" },
    "summary": {
      "de": "Mandantenfähige Faktura- und Warenwirtschaftssoftware als SaaS: Artikel, Rechnungen, Zahlungseingänge mit offenen Posten und Auswertungen – gebaut mit Blazor auf .NET 10 und SQL Server. Online erreichbar, Anmeldung erforderlich.",
      "en": "Multi-tenant invoicing and inventory software as SaaS: items, invoices, incoming payments with open items and reports – built with Blazor on .NET 10 and SQL Server. Online, sign-in required.",
      "ar": "برنامج فوترة وإدارة مخزون سحابي (SaaS) متعدد المستأجرين: الأصناف والفواتير والمقبوضات مع الذمم المفتوحة والتقارير – مبني بـ Blazor على .NET 10 مع SQL Server. متاح على الإنترنت ويتطلب تسجيل الدخول."
    },
    "tags": ["Blazor", ".NET 10", "SQL Server", "SaaS"],
    "thumb": "thumbs/smartpos.png",
    "page": { "de": "smartpos.html", "en": "smartpos-en.html", "ar": "smartpos-ar.html" },
    "links": { "demo": "https://pos.m-groups.eu/login" },
    "highlight": false
  },
  {
    "id": "noteh",
    "category": "produkt",
    "year": "2026",
    "status": "live",
    "title": { "de": "Noteh (نوطة) – Arbeitsblätter für Lehrkräfte", "en": "Noteh (نوطة) – worksheets for teachers", "ar": "نوطة – أوراق عمل للمعلّمين" },
    "summary": {
      "de": "Web-Editor, mit dem Lehrkräfte druckfertige A4-Arbeitsblätter und Unterrichtsnotizen erstellen: Bausteine, Vorlagen, Schulkopf und Formeln, Arabisch von rechts nach links, Ausgabe als PDF. Gemeinschaftsprojekt im Dreierteam; die Demo ist online und ohne Anmeldung nutzbar.",
      "en": "Web editor for teachers to create print-ready A4 worksheets and lesson notes: building blocks, templates, school header and formulas, Arabic right-to-left, PDF output. A joint project by a team of three; the demo is online and usable without signing in.",
      "ar": "محرّر ويب يُعدّ به المعلّمون أوراق عمل ونوطات A4 جاهزة للطباعة: قوالب وعناصر جاهزة وترويسة المدرسة وصيغ رياضية، بالعربية من اليمين إلى اليسار، مع إخراج PDF. مشروع مشترك لفريق من ثلاثة؛ النسخة التجريبية متاحة على الإنترنت دون تسجيل دخول."
    },
    "tags": ["Angular 21", "ASP.NET Core 10", "PostgreSQL", "KaTeX"],
    "thumb": "thumbs/noteh.png",
    "page": { "de": "noteh.html", "en": "noteh-en.html", "ar": "noteh-ar.html" },
    "links": { "demo": "https://noteh.m-groups.eu/ar/editor/01a1b639-0cc8-7e6b-829e-1e3f1bf3d86a" },
    "highlight": false
  },
  {
    "id": "minhaj",
    "category": "produkt",
    "year": "2026",
    "status": "privat",
    "title": { "de": "Minhaj (منهاج) – Kundenprojekt: Verwaltung für Koran-Institute", "en": "Minhaj (منهاج) – client project: management for Quran institutes", "ar": "منهاج – مشروع لعميل: نظام إدارة معاهد تحفيظ القرآن الكريم" },
    "summary": {
      "de": "Kundenprojekt aus Jordanien. Offline-fähige Web-Anwendung in einer einzigen Datei: Schüler und Lerngruppen, Rezitationsprotokolle, Prüfungen und Zertifikate, Gebühren, doppelte Buchführung und Elternportal. Ich habe Version 32 entwickelt und gehärtet, aufbauend auf der Arbeit des ursprünglichen Autors Bassel Al-Hajj Ali: Passwort-Hashing mit automatischer Migration, XSS-Prüfung, automatische Backups, achtfach schnellere Seiten bei 2 000 Schülern und ein arabisches Handbuch.",
      "en": "A client project from Jordan. An offline-first web application in a single file: students and study circles, recitation logs, exams and certificates, fees, double-entry accounting and a parent portal. I developed and hardened release 32, building on the original work by Bassel Al-Hajj Ali: password hashing with automatic migration, an XSS review, automatic backups, pages eight times faster at 2,000 students, and an Arabic user guide.",
      "ar": "مشروع لعميل في الأردن. تطبيق ويب يعمل دون إنترنت في ملف واحد: الطلاب والحلقات، سجلات التسميع، الاختبارات والشهادات، الرسوم، محاسبة بالقيد المزدوج وبوابة لولي الأمر. توليتُ تطوير الإصدار 32 وتحصينه انطلاقاً من عمل المؤلف الأصلي باسل الحاج علي: تشفير كلمات المرور مع ترقية آلية، مراجعة XSS، نسخ احتياطي آلي، تسريع ثمانية أضعاف عند 2000 طالب، ودليل استخدام عربي."
    },
    "tags": ["JavaScript", "IndexedDB", "WebCrypto", "Node"],
    "thumb": "thumbs/minhaj.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "schulverwaltung",
    "category": "produkt",
    "year": "2024–2026",
    "status": "live",
    "title": { "de": "SMS-Portal – Schulverwaltung", "en": "SMS Portal – school management", "ar": "SMS Portal – نظام إدارة المدرسة" },
    "summary": {
      "de": "Schulverwaltung für syrische Schulen: Register für Anwesenheit, Noten, Zeugnisse, Personal und Schriftverkehr, ein Portal für Eltern und Schüler und Drucke nach den amtlichen Vorlagen. Rollen und Rechte über eine Matrix, schulische Regeln im Schulprofil statt im Code. Online als Demo erreichbar – Anmeldung als Direktor: Benutzername Hussein, Kennwort Hussein.",
      "en": "School management for Syrian schools: registers for attendance, grades, report cards, staff and correspondence, a portal for parents and students, and printouts that follow the official forms. Roles and permissions via a matrix, school rules kept in the school profile rather than in code. Online as a demo – sign in as the principal: user name Hussein, password Hussein.",
      "ar": "نظام إدارة مدرسية للمدارس السورية: سجلات الدوام والدرجات والجلاءات والعاملين والديوان، بوابة لأولياء الأمور والتلاميذ، ومطبوعات مطابقة للنماذج الرسمية. الأدوار والصلاحيات عبر مصفوفة، وقواعد المدرسة في ملف المدرسة لا في الكود. متاح على الإنترنت للتجربة – الدخول بصفة المدير: اسم المستخدم Hussein وكلمة المرور Hussein."
    },
    "tags": ["ASP.NET Core MVC", ".NET 10", "Dapper", "SQL Server"],
    "thumb": "thumbs/schulverwaltung.png",
    "page": { "de": "sms-portal.html", "en": "sms-portal-en.html", "ar": "sms-portal-ar.html" },
    "links": { "demo": "https://sms.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "quiz-plattform",
    "category": "produkt",
    "year": "2026",
    "status": "live",
    "title": { "de": "Quiz-Plattform", "en": "Quiz platform", "ar": "منصة اختبارات" },
    "summary": {
      "de": "Plattform für Prüfungen und Quizze: Fragenpools, verschiedene Testarten, automatische Bewertung von Auswahlfragen und manuelle Korrektur durch Prüfende. Online erreichbar, Anmeldung erforderlich.",
      "en": "Platform for exams and quizzes: question pools, several test types, automatic grading of multiple-choice questions and manual grading by examiners. Online, sign-in required.",
      "ar": "منصة للاختبارات والمسابقات: بنوك أسئلة، أنواع اختبارات متعددة، تصحيح تلقائي لأسئلة الاختيار وتصحيح يدوي من قبل المصحّح. متاحة على الإنترنت وتتطلب تسجيل الدخول."
    },
    "tags": ["ASP.NET Core", "Angular", "SQL Server"],
    "thumb": "thumbs/quiz-plattform.png",
    "page": { "de": "quiz-plattform.html", "en": "quiz-plattform-en.html", "ar": "quiz-plattform-ar.html" },
    "links": { "demo": "https://quiz.m-groups.eu/login" },
    "highlight": false
  },
  {
    "id": "smartshop",
    "category": "fork",
    "year": "2026",
    "status": "live",
    "title": { "de": "SmartShop – Onlineshop mit Verwaltungsbereich", "en": "SmartShop – online shop with back office", "ar": "SmartShop – متجر إلكتروني مع لوحة إدارة" },
    "summary": {
      "de": "Shopsystem auf Vorlagenbasis, von mir geprüft, abgesichert und umgebaut: Anmeldung per Einmalcode mit Versuchs- und Ratenbegrenzung, serverseitig geprüfter Bestell- und Zahlungsablauf, eigenes zweisprachiges Design ohne das ursprüngliche Theme, arabische Texte durchgängig in Unicode. Online als Demo-Shop: Anmeldung mit einem Klick über das Demokonto.",
      "en": "A template-based shop system that I audited, hardened and rebuilt: one-time-code sign-in with attempt and rate limits, server-side validated order and payment flow, my own bilingual design without the original theme, Arabic text in Unicode throughout. Online as a demo shop: sign in with one click using the demo account.",
      "ar": "نظام متجر مبني على قالب، دققتُه وحصّنتُه وأعدتُ بناءه: تسجيل دخول برمز لمرة واحدة مع حدود للمحاولات، مسار طلب ودفع يُتحقَّق منه على الخادم، تصميم خاص ثنائي اللغة بدلاً من القالب الأصلي، ونصوص عربية بترميز Unicode. متاح على الإنترنت كمتجر تجريبي: الدخول بنقرة واحدة عبر الحساب التجريبي."
    },
    "tags": ["ASP.NET MVC 5", ".NET Framework 4.8", "SQL Server"],
    "thumb": "thumbs/smartshop.png",
    "links": { "demo": "https://shop.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "advancedpos",
    "category": "fork",
    "year": "2026",
    "status": "live",
    "title": { "de": "Dukkan – Verkaufssystem für den Einzelhandel", "en": "Dukkan – retail point of sale", "ar": "دكّان Dukkan – نظام نقاط بيع للتجزئة" },
    "summary": {
      "de": "Vorlage eines mandantenfähigen Verkaufssystems, von mir modernisiert: Umstieg von .NET 7 auf .NET 10, Geldbeträge von double auf decimal, abgesichertes Job-Dashboard, Bereinigung der Vorlagenreste und über 300 eigene Unit-Tests für Rechnungs-, Retouren- und Bestandslogik. Unter dem Namen Dukkan mit eigenem Design und eigenen Symbolen online, Oberfläche Englisch und Arabisch; Demo mit einem Klick als Filialleiter oder Kassierer, die Daten werden jede Nacht zurückgesetzt.",
      "en": "A template of a multi-tenant point-of-sale system that I modernised: move from .NET 7 to .NET 10, money amounts from double to decimal, a protected job dashboard, clean-up of template leftovers and more than 300 unit tests of my own for invoice, return and stock logic. Online under the name Dukkan with its own design and icons, interface in English and Arabic; one-click demo as store manager or cashier, data reset every night.",
      "ar": "قالب لنظام نقاط بيع متعدد المستأجرين، حدّثتُه: الانتقال من .NET 7 إلى .NET 10، تحويل المبالغ المالية من double إلى decimal، حماية لوحة المهام، إزالة بقايا القالب، وأكثر من 300 اختبار وحدة كتبتُها لمنطق الفواتير والمرتجعات والمخزون. متاح على الإنترنت باسم «دكّان» بتصميم وأيقونات خاصة وواجهة إنكليزية وعربية؛ تجربة بنقرة واحدة بصفة مدير المتجر أو أمين الصندوق، وتُعاد البيانات كل ليلة."
    },
    "tags": ["ASP.NET Core", ".NET 10", "EF Core", "SQL Server"],
    "thumb": "thumbs/dukkan.png",
    "links": { "demo": "https://dukkan.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "werkstattmanager",
    "category": "fork",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "WerkstattManager (Fork) – Verwaltung für Kfz-Werkstätten", "en": "WerkstattManager (fork) – management for car repair shops", "ar": "WerkstattManager (نسخة مطوَّرة) – إدارة ورش السيارات" },
    "summary": {
      "de": "Aus einer Lagerverwaltungs-Vorlage wurde eine Werkstatt-Anwendung auf .NET 10: vollständiges Code-Review, danach Pakete zu Sicherheit, Bibliotheken, Frontend und Fachlogik, eigenes Erscheinungsbild und Entfernen aller Demo-Sperren und Herstellerreste.",
      "en": "An inventory-management template turned into a workshop application on .NET 10: a full code review, followed by work packages on security, libraries, front end and business logic, my own visual identity and removal of all demo locks and vendor leftovers.",
      "ar": "قالب لإدارة المخزون حوّلتُه إلى تطبيق لورش السيارات على .NET 10: مراجعة كاملة للكود، ثم حزم عمل للأمان والمكتبات والواجهة ومنطق العمل، مع هوية بصرية خاصة وإزالة كل قيود النسخة التجريبية وبقايا البائع."
    },
    "tags": ["Fork", "ASP.NET Core MVC", ".NET 10", "SQL Server"],
    "links": {},
    "highlight": false
  },
  {
    "id": "academix",
    "category": "fork",
    "year": "2026",
    "status": "live",
    "title": { "de": "Darsak – E-Learning-Plattform", "en": "Darsak – e-learning platform", "ar": "درسك Darsak – منصة تعليم إلكتروني" },
    "summary": {
      "de": "Lernplattform-Vorlage mit Blazor-WebAssembly-Oberfläche und ASP.NET-Core-API, von mir auf .NET 10 gehoben und in mehreren Runden gehärtet: Paket- und Sicherheitsaktualisierungen, ein eigenes Prüfprogramm mit 236 Szenario-Prüfungen und die Korrektur der dabei gefundenen Fehler. Unter dem Namen Darsak online erreichbar.",
      "en": "A learning-platform template with a Blazor WebAssembly front end and an ASP.NET Core API that I moved to .NET 10 and hardened in several rounds: package and security updates, my own test program with 236 scenario checks, and fixes for the defects it uncovered. Online under the name Darsak.",
      "ar": "قالب منصة تعليم بواجهة Blazor WebAssembly وواجهة برمجية ASP.NET Core، رفعتُها إلى .NET 10 وحصّنتُها على عدة جولات: تحديثات للحزم والأمان، برنامج فحص خاص من 236 اختبار سيناريو، وتصحيح الأخطاء التي كشفها. متاحة على الإنترنت باسم «درسك»."
    },
    "tags": [".NET 10", "Blazor WebAssembly", "ASP.NET Core", "EF Core", "JWT"],
    "thumb": "thumbs/darsak.png",
    "links": { "demo": "https://darsak.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "smartonlineschool",
    "category": "fork",
    "year": "2026",
    "status": "live",
    "title": { "de": "Sabboura – modulare Schulverwaltung mit Online-Unterricht", "en": "Sabboura – modular school management with online lessons", "ar": "سبّورة Sabboura – إدارة مدرسية بوحدات مع تعليم عن بُعد" },
    "summary": {
      "de": "Modulares Schulverwaltungssystem auf Vorlagenbasis (Razor Pages, Clean Architecture, rund 50 Projekte), von mir von .NET 7 auf .NET 10 gebracht: Startzeit von etwa 15 auf 1,5 Sekunden gesenkt, vollständiger Technik- und Logiktest mit 98 Befunden und anschließende Sicherheitspakete, unter anderem Eigentumsprüfung bei jedem Schreibzugriff. Portfolio-Fassung unter dem Namen Sabboura als syrische Schule: amtliche Stundentafel, Anwesenheit, Noten und Zeugnis, Website Arabisch und Englisch mit eigenen Illustrationen. Online mit Demo-Anmeldung je Rolle ohne Kennwort (Direktor, Lehrkraft, Schüler, Eltern, Buchhaltung, Empfang, Bibliothek), die Daten werden täglich zurückgesetzt.",
      "en": "A template-based modular school management system (Razor Pages, Clean Architecture, about 50 projects) that I took from .NET 7 to .NET 10: start-up time cut from roughly 15 to 1.5 seconds, a full technical and logic test with 98 findings, followed by security packages including ownership checks on every write. Portfolio edition under the name Sabboura as a Syrian school: official timetable, attendance, grades and report card, a website in Arabic and English with its own illustrations. Online with a password-free demo sign-in for each role (principal, teacher, student, parent, accountant, reception, library), data reset daily.",
      "ar": "نظام إدارة مدرسية جاهز مبني على وحدات (Razor Pages، Clean Architecture، نحو 50 مشروعاً)، نقلتُه من .NET 7 إلى .NET 10: زمن الإقلاع انخفض من نحو 15 ثانية إلى 1.5 ثانية، اختبار تقني ومنطقي كامل خرج بـ 98 ملاحظة، ثم حزم أمان منها التحقق من الملكية عند كل عملية كتابة. نسخة العرض باسم «سبّورة» مدرسةً سورية: الخطة الدرسية الرسمية والدوام والعلامات والجلاء، وموقع عربي وإنكليزي برسوم خاصة. متاحة على الإنترنت بدخول تجريبي لكل دور دون كلمة مرور (المدير، المعلم، الطالب، ولي الأمر، المحاسب، الاستقبال، المكتبة)، وتُعاد البيانات يومياً."
    },
    "tags": ["Razor Pages", ".NET 10", "Clean Architecture", "Hangfire"],
    "thumb": "thumbs/sabboura.png",
    "links": { "demo": "https://sabboura.m-groups.eu/" },
    "highlight": false
  },
  {
    "id": "qari",
    "category": "werkzeug",
    "year": "2026",
    "status": "in-arbeit",
    "title": { "de": "Qari (قارئ) – eigene OCR-Engine", "en": "Qari (قارئ) – my own OCR engine", "ar": "قارئ – محرّك OCR خاص" },
    "summary": {
      "de": "Selbst entwickelte Texterkennung für gedruckten Text in Arabisch, Deutsch und Englisch – auch für Zeilen, in denen sich Text und Mathematik mischen, wie in Schulbüchern. Modell, Trainingsdaten und Pipeline sind eigener Code, zur Laufzeit ohne fremde OCR-Engine und ohne fremden Dienst; trainiert mit PyTorch.",
      "en": "A self-built text recognition engine for printed Arabic, German and English – including lines that mix text and mathematics, as found in school books. Model, training data and pipeline are my own code, with no third-party OCR engine or service at run time; trained with PyTorch.",
      "ar": "محرّك خاص للتعرّف على النصوص المطبوعة بالعربية والألمانية والإنجليزية – حتى في الأسطر التي يختلط فيها النص بالرياضيات كما في الكتب المدرسية. النموذج وبيانات التدريب وخط المعالجة كود خاص، دون أي محرّك OCR أو خدمة خارجية وقت التشغيل؛ التدريب بـ PyTorch."
    },
    "tags": ["Python", "PyTorch", "CRNN + CTC", "OpenCV"],
    "thumb": "thumbs/qari.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "mathbook",
    "category": "werkzeug",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "mathbook – vom Schulbuch-Scan zum Word-Dokument", "en": "mathbook – from scanned textbook to Word document", "ar": "mathbook – من مسح الكتاب المدرسي إلى مستند Word" },
    "summary": {
      "de": "Werkzeug, das ein gescanntes Mathematik-Schulbuch über eine abgetippte Markdown-Fassung in ein Word-Dokument mit echten Formeln (OMML) und Abbildungen verwandelt und es prüft. Lokale Browser-Oberfläche mit Scan neben Text, Befundliste und Abbildungs-Ausschnitten; erprobt an vierzehn arabischen Schulbüchern der Klassen 4–12.",
      "en": "A tool that turns a scanned maths textbook, via a typed Markdown version, into a Word document with real formulas (OMML) and figures, and checks the result. Local browser UI with scan next to text, a findings list and figure crops; proven on fourteen Arabic textbooks for grades 4–12.",
      "ar": "أداة تحوّل كتاب رياضيات ممسوحاً ضوئياً، عبر نسخة Markdown مكتوبة، إلى مستند Word بصيغ حقيقية (OMML) وأشكال، ثم تدقّقه. واجهة محلية في المتصفح تعرض المسح بجانب النص وقائمة الملاحظات ومقتطعات الأشكال؛ جُرّبت على أربعة عشر كتاباً مدرسياً عربياً للصفوف 4–12."
    },
    "tags": ["Python", "Word / OMML", "Markdown", "OCR"],
    "thumb": "thumbs/mathbook.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "pdfformular",
    "category": "werkzeug",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "PdfFormular – PDF-Bibliothek mit Arabisch-Unterstützung", "en": "PdfFormular – PDF library with Arabic support", "ar": "PdfFormular – مكتبة PDF تدعم العربية" },
    "summary": {
      "de": "PDF-Dokumente und ausfüllbare PDF-Formulare mit voller Arabisch-Unterstützung – ohne ein einziges Fremdpaket. PDF-Schreiber, TrueType-Leser, OpenType-Formung (GSUB/GPOS), Unicode-Bidi-Algorithmus (UAX #9), Layout und AcroForm sind eigene Umsetzung; als Bibliothek, Kommandozeilenprogramm und Windows-Oberfläche.",
      "en": "PDF documents and fillable PDF forms with full Arabic support – without a single third-party package. PDF writer, TrueType reader, OpenType shaping (GSUB/GPOS), the Unicode bidi algorithm (UAX #9), layout and AcroForm are all my own implementation; available as a library, a command-line tool and a Windows UI.",
      "ar": "مستندات PDF ونماذج PDF قابلة للتعبئة بدعم كامل للعربية – دون أي حزمة خارجية. كاتب PDF وقارئ TrueType وتشكيل OpenType (GSUB/GPOS) وخوارزمية Bidi من يونيكود (UAX #9) والتخطيط و AcroForm كلها تنفيذ خاص؛ كمكتبة وبرنامج سطر أوامر وواجهة ويندوز."
    },
    "tags": ["C#", ".NET 10", "PDF / AcroForm", "OpenType", "Unicode Bidi"],
    "thumb": "thumbs/pdfformular.png",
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
    "explain": { "ar": "algorithms-ar.html#wfc", "en": "algorithms-en.html#wfc" },
    "highlight": false
  },
  {
    "id": "fraktal-explorer",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Fraktal-Explorer – Mandelbrot & Julia", "en": "Fractal explorer – Mandelbrot & Julia", "ar": "مستكشف الكسوريات – ماندلبروت وجوليا" },
    "summary": {
      "de": "Mandelbrot- und Julia-Mengen zum Hineinzoomen: Die Iteration z ↦ z² + c läuft parallel in Web Workern, mit stufenlosem Zoom und wählbaren Farbpaletten.",
      "en": "Zoomable Mandelbrot and Julia sets: the iteration z ↦ z² + c runs in parallel Web Workers, with smooth zoom and selectable colour palettes.",
      "ar": "مجموعتا ماندلبروت وجوليا مع تكبير: التكرار z ↦ z² + c يعمل بالتوازي في Web Workers، مع تكبير سلس ولوحات ألوان قابلة للاختيار."
    },
    "tags": ["JavaScript", "Canvas", "Web Worker"],
    "demo": "demos/fractal-explorer/index.html",
    "thumb": "thumbs/fractal-explorer.png",
    "links": {},
    "explain": { "ar": "algorithms-ar.html#fractal", "en": "algorithms-en.html#fractal" },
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
    "explain": { "ar": "algorithms-ar.html#gray-scott", "en": "algorithms-en.html#gray-scott" },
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
    "explain": { "ar": "algorithms-ar.html#fluid", "en": "algorithms-en.html#fluid" },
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
    "explain": { "ar": "algorithms-ar.html#boids", "en": "algorithms-en.html#boids" },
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
    "explain": { "ar": "algorithms-ar.html#pendulum", "en": "algorithms-en.html#pendulum" },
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
    "explain": { "ar": "algorithms-ar.html#voronoi", "en": "algorithms-en.html#voronoi" },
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
    "explain": { "ar": "algorithms-ar.html#metaballs", "en": "algorithms-en.html#metaballs" },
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
    "explain": { "ar": "algorithms-ar.html#chaos", "en": "algorithms-en.html#chaos" },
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
    "explain": { "ar": "algorithms-ar.html#automata", "en": "algorithms-en.html#automata" },
    "highlight": false
  },
  {
    "id": "particle-network",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title": { "de": "Particle Network – Mathematik sichtbar", "en": "Particle Network – mathematics made visible", "ar": "Particle Network – الرياضيات مرئية" },
    "summary": {
      "de": "Partikelnetz mit erklärter Mathematik: Linien mit α = 1 − d/dmax, Mauskraft, Reibung und Federkräfte zu Zielkurven – jede Formel wird live neben der Animation angezeigt.",
      "en": "Particle network with the maths explained: links with α = 1 − d/dmax, mouse force, friction and spring forces towards target curves – every formula is shown live next to the animation.",
      "ar": "شبكة جسيمات مع شرح رياضياتها: خطوط بوضوح α = 1 − d/dmax، قوة الفأرة، الاحتكاك وقوى نابضية نحو منحنيات هدف، وكل معادلة تُعرض مباشرة بجانب الحركة."
    },
    "tags": ["JavaScript", "Canvas", "Quadtree"],
    "demo": "demos/particle-network/index.html",
    "thumb": "thumbs/particle-network.png",
    "links": {},
    "explain": { "ar": "algorithms-ar.html#particles", "en": "algorithms-en.html#particles" },
    "highlight": false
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
    "explain": { "ar": "algorithms-ar.html#life", "en": "algorithms-en.html#life" },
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
  },
  {
    "id": "quiz-exam-management-system",
    "category": "lernprojekt",
    "year": "2021–2022",
    "status": "lokal",
    "title": { "de": "Quiz Exam Management System", "en": "Quiz Exam Management System", "ar": "Quiz Exam Management System – نظام اختبارات" },
    "summary": {
      "de": "Lernprojekt auf Grundlage eines Kursprojekts: Kandidaten legen Multiple-Choice-Prüfungen je Fach ab, ein Admin pflegt Fächer, Fragen und Kandidaten. 2026 noch einmal aufgegriffen: Verbindung konfigurierbar, SQL parametrisiert, Anmeldung und Prüfungsablauf korrigiert.",
      "en": "A learning project based on a course project: candidates take multiple-choice exams per subject, an admin maintains subjects, questions and candidates. Revisited in 2026: configurable connection, parameterised SQL, corrected sign-in and exam flow.",
      "ar": "مشروع تعلّم مبني على مشروع تعليمي: يؤدي المرشّحون اختبارات اختيار من متعدد لكل مادة، ويدير المشرف المواد والأسئلة والمرشّحين. عدتُ إليه عام 2026: إعداد الاتصال من ملف الإعدادات، استعلامات SQL بمعاملات، وتصحيح تسجيل الدخول وسير الاختبار."
    },
    "tags": ["C#", "WinForms", ".NET Framework 4.8", "SQL Server"],
    "thumb": "thumbs/quiz-exam-management-system.png",
    "links": { "repo": "https://github.com/Mohanad1984/Quiz_Exam_Management_System" },
    "highlight": false
  },
  {
    "id": "garagetuto",
    "category": "lernprojekt",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "GarageTuto – Werkstattverwaltung", "en": "GarageTuto – garage management", "ar": "GarageTuto – إدارة ورشة سيارات" },
    "summary": {
      "de": "Tutorial-Projekt (WinForms) mit Fahrzeugen, Lager, Mitarbeitern, Abrechnung und Dashboard, von mir lauffähig gemacht und überarbeitet: Passwörter als PBKDF2-Hash, parametrisierte Abfragen, Abrechnung mit Lagerabzug in einer Transaktion und eine Startmigration der Datenbank.",
      "en": "A tutorial project (WinForms) with cars, stock, employees, billing and a dashboard that I got running and reworked: passwords as PBKDF2 hashes, parameterised queries, billing with stock deduction in one transaction, and a start-up migration of the database.",
      "ar": "مشروع تعليمي (WinForms) فيه السيارات والمخزون والموظفون والفوترة ولوحة معلومات، شغّلتُه وأعدتُ العمل عليه: كلمات المرور بتجزئة PBKDF2، استعلامات بمعاملات، فوترة مع خصم المخزون ضمن معاملة واحدة، وترحيل لقاعدة البيانات عند الإقلاع."
    },
    "tags": ["C#", "WinForms", ".NET Framework 4.8", "LocalDB"],
    "thumb": "thumbs/garagetuto.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "onlinecarrental",
    "category": "lernprojekt",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "OnlineCarRental – Autovermietung", "en": "OnlineCarRental – car rental", "ar": "OnlineCarRental – تأجير سيارات" },
    "summary": {
      "de": "Tutorial-Projekt (ASP.NET Web Forms) mit Adminbereich für Autos, Kunden, Vermietungen und Rückgaben und einem Kundenbereich zum Buchen. Überarbeitet: parametrisierte Abfragen, verschlüsseltes Anmelde-Cookie, Sperre nach fünf Fehlversuchen, Buchung und Rückgabe je in einer Transaktion, Verzugsgebühr aus dem Fälligkeitsdatum.",
      "en": "A tutorial project (ASP.NET Web Forms) with an admin area for cars, customers, rentals and returns and a customer area for booking. Reworked: parameterised queries, an encrypted sign-in cookie, lock-out after five failed attempts, booking and return each in one transaction, late fee computed from the due date.",
      "ar": "مشروع تعليمي (ASP.NET Web Forms) فيه قسم إدارة للسيارات والعملاء والإيجارات والإرجاع وقسم للعملاء للحجز. أعدتُ العمل عليه: استعلامات بمعاملات، ملف ارتباط مشفّر لتسجيل الدخول، قفل بعد خمس محاولات فاشلة، الحجز والإرجاع كلٌّ في معاملة واحدة، وغرامة التأخير تُحسب من تاريخ الاستحقاق."
    },
    "tags": ["C#", "ASP.NET Web Forms", ".NET Framework", "LocalDB"],
    "thumb": "thumbs/onlinecarrental.png",
    "links": {},
    "highlight": false
  },
  {
    "id": "onlinegrocery",
    "category": "lernprojekt",
    "year": "2026",
    "status": "lokal",
    "title": { "de": "OnlineGrocery – Web Forms und Neubau auf .NET 10", "en": "OnlineGrocery – Web Forms and a rebuild on .NET 10", "ar": "OnlineGrocery – من Web Forms إلى إعادة بناء على .NET 10" },
    "summary": {
      "de": "Tutorial-Projekt eines kleinen Verkaufs- und Verwaltungssystems mit den Rollen Admin und Verkäufer. Erst das Web-Forms-Original überarbeitet (parametrisiertes SQL, PBKDF2-Passwörter, Transaktion beim Rechnungsabschluss), dann als Übung komplett neu gebaut: Razor Pages auf .NET 10 mit Dapper, Cookie-Anmeldung mit Rollen und eigener Belegseite.",
      "en": "A tutorial project of a small sales and management system with the roles admin and seller. First I reworked the Web Forms original (parameterised SQL, PBKDF2 passwords, a transaction when closing a bill), then rebuilt it from scratch as an exercise: Razor Pages on .NET 10 with Dapper, cookie sign-in with roles and a dedicated receipt page.",
      "ar": "مشروع تعليمي لنظام بيع وإدارة صغير بدورَي المشرف والبائع. أعدتُ أولاً العمل على نسخة Web Forms الأصلية (استعلامات بمعاملات، كلمات مرور PBKDF2، معاملة عند إغلاق الفاتورة)، ثم أعدتُ بناءه كاملاً كتمرين: Razor Pages على .NET 10 مع Dapper وتسجيل دخول بملف ارتباط وأدوار وصفحة خاصة للإيصال."
    },
    "tags": ["C#", "ASP.NET Web Forms", "Razor Pages", ".NET 10", "Dapper"],
    "thumb": "thumbs/onlinegrocery.png",
    "links": {},
    "highlight": false
  }
];
