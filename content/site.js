/* content/site.js – Texte der Startseite (de/en/ar). Struktur siehe docs/inhalte-pflegen.md.
 * Wird per <script src="content/site.js"> vor js/site.js geladen und funktioniert damit auch beim
 * Öffnen per Doppelklick (file://). Bitte JSON-Stil beibehalten: doppelte Anführungszeichen, kein
 * abschließendes Komma – tools/check-links.js prüft den Inhalt als JSON. */
window.PORTFOLIO_SITE = {
  "_hinweis": "Texte der Startseite in drei Sprachen. Wird von js/site.js beim Laden eingesetzt; das HTML enthält denselben Text als Fallback (bei Änderungen bitte beides pflegen, siehe docs/inhalte-pflegen.md). Ein leeres \"when\" in timeline blendet die Jahreszahl aus. Die Datei ist bewusst JSON-formatiert (nur der Kopf window.PORTFOLIO_SITE = und das Semikolon am Ende sind JavaScript), damit sie per <script> auch von file:// lädt; npm test prüft sie als JSON.",
  "de": {
    "hero": {
      "role": "Fullstack-Entwickler · .NET & Angular · Mathematiker",
      "claim": "Ich baue skalierbare Webanwendungen mit .NET und Angular – strukturiert, testbar und wartbar. Mein mathematischer Hintergrund hilft mir, Probleme sauber zu modellieren, bevor ich sie löse."
    },
    "about": {
      "paragraphs": [
        "Ich habe an der Universität Damaskus Mathematik mit Schwerpunkt Analysis studiert und schon während des Studiums als Mathematiklehrer gearbeitet, von 2006 bis 2014. Dort habe ich gelernt, komplizierte Dinge so zu zerlegen, dass sie verständlich werden – und gemerkt, dass mich das Bauen von Werkzeugen mindestens so sehr reizt wie das Erklären. Seit 2017 entwickle ich freiberuflich Software: Mein Werkstattprogramm Kfz-Service ist seit 2018 im Einsatz. Dazu kam die Ausbildung zum Fachinformatiker für Anwendungsentwicklung.",
        "Seit Januar 2022 arbeite ich in Festanstellung als Fullstack-Entwickler mit .NET, Angular, Azure und Docker in einem Scrum-Team. Die Mathematik ist dabei kein Schmuck im Lebenslauf, sondern Werkzeug: Sie gibt mir Struktur, hilft beim Modellieren fachlicher Anforderungen und beim Nachweis, dass eine Lösung nicht nur läuft, sondern stimmt – mit Tests, klaren Invarianten und Grenzfällen, die ich vorher durchdenke.",
        "Am liebsten baue ich saubere Architekturen und skalierbare Webanwendungen, die man auch in zwei Jahren noch gern anfasst. Nebenbei entstehen eigene Produkte wie der Stundenplan-Generator Jadaul und eine wachsende Sammlung von Mathe-Visualisierungen – Fraktale, Schwärme, Fluide –, die Mathematik sichtbar machen."
      ],
      "factsTitle": "Kurz gesagt",
      "facts": [
        "Mathematikstudium an der Universität Damaskus, Schwerpunkt Analysis",
        "Ausbildung zum Fachinformatiker Anwendungsentwicklung",
        "Fullstack-Entwickler in Festanstellung seit Januar 2022",
        "Freiberufliche Softwareprojekte seit 2017",
        "Stack: .NET, C#, ASP.NET Core, Angular, Azure, Docker, SQL Server",
        "Eigene Produkte: Jadaul (Stundenpläne) und Mathe-Visualisierungen"
      ]
    },
    "timeline": [
      { "when": "", "title": "Mathematikstudium, Universität Damaskus", "text": "Naturwissenschaftliche Fakultät, Fachbereich Mathematik, Schwerpunkt Mathematische Analysis – mit Abschluss." },
      { "when": "2006–2014", "title": "Mathematiklehrer in Damaskus", "text": "Unterricht an Mittel- und Oberschulen sowie an Bildungsinstituten, schon während des Studiums. Mathematik unterrichten heißt: strukturieren, erklären, Verständnis prüfen. Genau das, was später gute Software braucht." },
      { "when": "seit 2017", "title": "Freiberuflicher Softwareentwickler", "text": "Kfz-Service, die Faktura und Warenwirtschaft für Autowerkstätten: 2017 programmiert, seit 2018 ununterbrochen im Einsatz." },
      { "when": "9 Monate", "title": "Praktikum in Hamburg", "text": "Neun Monate Praxis in einem Hamburger Unternehmen." },
      { "when": "", "title": "Ausbildung Fachinformatiker Anwendungsentwicklung", "text": "Der Wechsel in die Softwareentwicklung: Programmierung, Datenbanken, Softwaretechnik – mit Abschluss als Fachinformatiker." },
      { "when": "seit 01/2022", "title": "Fullstack-Entwickler in Festanstellung", "text": ".NET, Angular, Azure und Docker in einem Scrum-Team: skalierbare, wartbare Systeme von der Datenbank bis zur Oberfläche." },
      { "when": "seit 2024", "title": "Eigene Produkte & Mathe-Visualisierungen", "text": "Jadaul, der Stundenplan-Generator für Schulen, und eine Sammlung interaktiver Mathe-Demos – Fraktale, Schwärme, Fluide, zelluläre Automaten." }
    ],
    "contact": [
      { "label": "altahhan@web.de", "href": "mailto:altahhan@web.de" },
      { "label": "GitHub", "href": "https://github.com/Mohanad1984" },
      { "label": "LinkedIn", "href": "https://www.linkedin.com/in/mohanad-altahhan-9832b5178" },
      { "label": "Xing", "href": "https://www.xing.com/profile/Mohanad_Altahhan" }
    ]
  },
  "en": {
    "hero": {
      "role": "Full-stack developer · .NET & Angular · Mathematician",
      "claim": "I build scalable web applications with .NET and Angular – structured, testable and maintainable. My background in mathematics helps me model a problem cleanly before I solve it."
    },
    "about": {
      "paragraphs": [
        "I studied mathematics at the University of Damascus, specialising in analysis, and worked as a maths teacher from 2006 to 2014, starting while I was still a student. That is where I learned to break complicated things down until they make sense – and where I noticed that building tools appeals to me at least as much as explaining. Since 2017 I have been developing software as a freelancer: my workshop application Kfz-Service has been in use since 2018. I also completed the German apprenticeship as a software developer (Fachinformatiker Anwendungsentwicklung).",
        "Since January 2022 I have been working as a full-stack developer in a permanent position, using .NET, Angular, Azure and Docker in a Scrum team. Mathematics is not decoration on my CV but a tool: it gives me structure, helps me model business requirements and lets me show that a solution does not merely run but is actually right – with tests, clear invariants and edge cases I think through in advance.",
        "What I enjoy most is building clean architectures and scalable web applications that people still like to touch two years later. On the side I create products of my own, such as the timetable generator Jadaul, and a growing collection of maths visualisations – fractals, flocks, fluids – that make mathematics visible."
      ],
      "factsTitle": "In short",
      "facts": [
        "Mathematics degree, University of Damascus, specialising in analysis",
        "Apprenticeship as software developer (Fachinformatiker Anwendungsentwicklung)",
        "Full-stack developer in a permanent position since January 2022",
        "Freelance software projects since 2017",
        "Stack: .NET, C#, ASP.NET Core, Angular, Azure, Docker, SQL Server",
        "Own products: Jadaul (timetables) and maths visualisations"
      ]
    },
    "timeline": [
      { "when": "", "title": "Mathematics degree, University of Damascus", "text": "Faculty of Science, Department of Mathematics, specialising in mathematical analysis." },
      { "when": "2006–2014", "title": "Mathematics teacher in Damascus", "text": "Teaching at middle and secondary schools and at educational institutes, starting as a student. Teaching maths means structuring, explaining and checking understanding – exactly what good software needs later on." },
      { "when": "since 2017", "title": "Freelance software developer", "text": "Kfz-Service, invoicing and inventory for car repair shops: written in 2017, in continuous use since 2018." },
      { "when": "9 months", "title": "Internship in Hamburg", "text": "Nine months of practical experience at a company in Hamburg." },
      { "when": "", "title": "Apprenticeship as software developer (Fachinformatiker)", "text": "The move into software: programming, databases, software engineering – completed with the Fachinformatiker qualification." },
      { "when": "since 01/2022", "title": "Full-stack developer, permanent position", "text": ".NET, Angular, Azure and Docker in a Scrum team: scalable, maintainable systems from the database to the UI." },
      { "when": "since 2024", "title": "Own products & maths visualisations", "text": "Jadaul, the timetable generator for schools, and a collection of interactive maths demos – fractals, flocks, fluids, cellular automata." }
    ],
    "contact": [
      { "label": "altahhan@web.de", "href": "mailto:altahhan@web.de" },
      { "label": "GitHub", "href": "https://github.com/Mohanad1984" },
      { "label": "LinkedIn", "href": "https://www.linkedin.com/in/mohanad-altahhan-9832b5178" },
      { "label": "Xing", "href": "https://www.xing.com/profile/Mohanad_Altahhan" }
    ]
  },
  "ar": {
    "hero": {
      "role": "مطوّر Fullstack · .NET و Angular · رياضيّ",
      "claim": "أبني تطبيقات ويب قابلة للتوسع باستخدام .NET و Angular، منظّمة وقابلة للاختبار والصيانة. خلفيتي في الرياضيات تساعدني على نمذجة المشكلة بوضوح قبل أن أحلّها."
    },
    "about": {
      "paragraphs": [
        "تخرّجت من قسم الرياضيات في جامعة دمشق، شعبة التحليل الرياضي، وعملت مدرّساً للرياضيات من 2006 إلى 2014، وبدأت التدريس وأنا طالب. هناك تعلّمت كيف أفكّك الأمور المعقّدة حتى تصبح مفهومة، ولاحظت أن بناء الأدوات يجذبني بقدر ما يجذبني الشرح. ومنذ 2017 أطوّر البرمجيات بشكل مستقل: برنامجي Kfz-Service لإدارة ورش السيارات في الخدمة منذ 2018. كما أتممت التدريب المهني الألماني في تطوير التطبيقات (Fachinformatiker Anwendungsentwicklung).",
        "منذ يناير 2022 أعمل بدوام كامل مطوّر Fullstack باستخدام .NET و Angular و Azure و Docker ضمن فريق Scrum. الرياضيات ليست زينة في سيرتي الذاتية بل أداة: تمنحني البنية، وتساعدني في نمذجة متطلبات العمل، وفي إثبات أن الحل لا يعمل فحسب بل صحيح أيضاً، عبر الاختبارات والثوابت الواضحة والحالات الحدّية التي أفكّر فيها مسبقاً.",
        "أكثر ما أستمتع به هو بناء بنى برمجية نظيفة وتطبيقات ويب قابلة للتوسع يُسرّ المرء بالعمل عليها حتى بعد سنتين. وإلى جانب ذلك أطوّر منتجاتي الخاصة مثل مولّد الجداول الدراسية Jadaul ومجموعة متنامية من التصورات الرياضية، كسوريات وأسراب وموائع، تجعل الرياضيات مرئية."
      ],
      "factsTitle": "باختصار",
      "facts": [
        "إجازة في الرياضيات من جامعة دمشق، شعبة التحليل الرياضي",
        "تدريب مهني في تطوير التطبيقات (Fachinformatiker Anwendungsentwicklung)",
        "مطوّر Fullstack بدوام كامل منذ يناير 2022",
        "مشاريع برمجية مستقلة منذ 2017",
        "التقنيات: .NET و C# و ASP.NET Core و Angular و Azure و Docker و SQL Server",
        "منتجات خاصة: Jadaul (جداول دراسية) وتصورات رياضية"
      ]
    },
    "timeline": [
      { "when": "", "title": "إجازة في الرياضيات، جامعة دمشق", "text": "كلية العلوم، قسم الرياضيات، شعبة التحليل الرياضي." },
      { "when": "2006–2014", "title": "مدرّس رياضيات في دمشق", "text": "تدريس في مدارس إعدادية وثانوية ومعاهد تعليمية، بدأته وأنا طالب. تدريس الرياضيات يعني التنظيم والشرح والتحقق من الفهم، وهو تماماً ما تحتاجه البرمجيات الجيدة لاحقاً." },
      { "when": "منذ 2017", "title": "مطوّر برمجيات مستقل", "text": "Kfz-Service، برنامج فوترة وإدارة مخزون لورش السيارات: برمجته عام 2017 وهو في الخدمة دون انقطاع منذ 2018." },
      { "when": "تسعة أشهر", "title": "تدريب عملي في هامبورغ", "text": "تسعة أشهر من الخبرة العملية في شركة بمدينة هامبورغ." },
      { "when": "", "title": "تدريب مهني في تطوير التطبيقات (Fachinformatiker)", "text": "الانتقال إلى البرمجيات: برمجة وقواعد بيانات وهندسة برمجيات، مع شهادة Fachinformatiker." },
      { "when": "منذ 01/2022", "title": "مطوّر Fullstack بدوام كامل", "text": ".NET و Angular و Azure و Docker ضمن فريق Scrum: أنظمة قابلة للتوسع والصيانة من قاعدة البيانات إلى الواجهة." },
      { "when": "منذ 2024", "title": "منتجات خاصة وتصورات رياضية", "text": "Jadaul، مولّد الجدول الدراسي للمدارس، ومجموعة من العروض الرياضية التفاعلية: كسوريات وأسراب وموائع وأوتوماتا خلوية." }
    ],
    "contact": [
      { "label": "altahhan@web.de", "href": "mailto:altahhan@web.de" },
      { "label": "GitHub", "href": "https://github.com/Mohanad1984" },
      { "label": "LinkedIn", "href": "https://www.linkedin.com/in/mohanad-altahhan-9832b5178" },
      { "label": "Xing", "href": "https://www.xing.com/profile/Mohanad_Altahhan" }
    ]
  }
};
