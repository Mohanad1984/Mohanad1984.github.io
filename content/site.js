/* content/site.js – Texte der Startseite (de/en/ar). Struktur siehe docs/inhalte-pflegen.md.
 * Wird per <script src="content/site.js"> vor js/site.js geladen und funktioniert damit auch beim
 * Öffnen per Doppelklick (file://). Bitte JSON-Stil beibehalten: doppelte Anführungszeichen, kein
 * abschließendes Komma – tools/check-links.js prüft den Inhalt als JSON. */
window.PORTFOLIO_SITE = {
  "_hinweis": "Texte der Startseite in drei Sprachen. Wird von js/site.js beim Laden eingesetzt; das HTML enthält denselben Text als Fallback (bei Änderungen bitte beides pflegen, siehe docs/inhalte-pflegen.md). Platzhalter 20xx in timeline bitte durch echte Jahre ersetzen. Die Datei ist bewusst JSON-formatiert (nur der Kopf window.PORTFOLIO_SITE = und das Semikolon am Ende sind JavaScript), damit sie per <script> auch von file:// lädt; npm test prüft sie als JSON.",
  "de": {
    "hero": {
      "role": "Fullstack-Entwickler · .NET & Angular · Mathematiker",
      "claim": "Ich baue skalierbare Webanwendungen mit .NET und Angular – strukturiert, testbar und wartbar. Mein mathematischer Hintergrund hilft mir, Probleme sauber zu modellieren, bevor ich sie löse."
    },
    "about": {
      "paragraphs": [
        "Ich habe Mathematik studiert und danach als Mathematiklehrer unterrichtet. Dort habe ich gelernt, komplizierte Dinge so zu zerlegen, dass sie verständlich werden – und gemerkt, dass mich das Bauen von Werkzeugen mindestens so sehr reizt wie das Erklären. Über die Ausbildung zum Fachinformatiker für Anwendungsentwicklung bin ich in die Softwareentwicklung gewechselt.",
        "Seit Januar 2022 arbeite ich in Festanstellung als Fullstack-Entwickler mit .NET, Angular, Azure und Docker in einem Scrum-Team. Die Mathematik ist dabei kein Schmuck im Lebenslauf, sondern Werkzeug: Sie gibt mir Struktur, hilft beim Modellieren fachlicher Anforderungen und beim Nachweis, dass eine Lösung nicht nur läuft, sondern stimmt – mit Tests, klaren Invarianten und Grenzfällen, die ich vorher durchdenke.",
        "Am liebsten baue ich saubere Architekturen und skalierbare Webanwendungen, die man auch in zwei Jahren noch gern anfasst. Nebenbei entstehen eigene Produkte wie der Stundenplan-Generator Jadaul und eine wachsende Sammlung von Mathe-Visualisierungen – Fraktale, Schwärme, Fluide –, die Mathematik sichtbar machen."
      ],
      "factsTitle": "Kurz gesagt",
      "facts": [
        "Mathematik B.Sc. – Denken in Strukturen, Modellen und Beweisen",
        "Ausbildung zum Fachinformatiker Anwendungsentwicklung",
        "Fullstack-Entwickler in Festanstellung seit Januar 2022",
        "Stack: .NET, C#, ASP.NET Core, Angular, Azure, Docker, SQL Server",
        "Eigene Produkte: Jadaul (Stundenpläne) und Mathe-Visualisierungen"
      ]
    },
    "timeline": [
      { "when": "20xx", "title": "Mathematiklehrer", "text": "Mathematik unterrichten heißt: strukturieren, erklären, Verständnis prüfen. Genau das, was später gute Software braucht.", "_todo": "Jahr eintragen (z. B. 2010–2015)" },
      { "when": "20xx–20xx", "title": "Ausbildung Fachinformatiker Anwendungsentwicklung", "text": "Der Wechsel in die Softwareentwicklung: Programmierung, Datenbanken, Softwaretechnik – mit Abschluss als Fachinformatiker.", "_todo": "Zeitraum eintragen" },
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
        "I studied mathematics and then taught it as a secondary-school maths teacher. That is where I learned to break complicated things down until they make sense – and where I noticed that building tools appeals to me at least as much as explaining. Through the German apprenticeship as a software developer (Fachinformatiker Anwendungsentwicklung) I moved into software engineering.",
        "Since January 2022 I have been working as a full-stack developer in a permanent position, using .NET, Angular, Azure and Docker in a Scrum team. Mathematics is not decoration on my CV but a tool: it gives me structure, helps me model business requirements and lets me show that a solution does not merely run but is actually right – with tests, clear invariants and edge cases I think through in advance.",
        "What I enjoy most is building clean architectures and scalable web applications that people still like to touch two years later. On the side I create products of my own, such as the timetable generator Jadaul, and a growing collection of maths visualisations – fractals, flocks, fluids – that make mathematics visible."
      ],
      "factsTitle": "In short",
      "facts": [
        "B.Sc. in Mathematics – thinking in structures, models and proofs",
        "Apprenticeship as software developer (Fachinformatiker Anwendungsentwicklung)",
        "Full-stack developer in a permanent position since January 2022",
        "Stack: .NET, C#, ASP.NET Core, Angular, Azure, Docker, SQL Server",
        "Own products: Jadaul (timetables) and maths visualisations"
      ]
    },
    "timeline": [
      { "when": "20xx", "title": "Mathematics teacher", "text": "Teaching maths means structuring, explaining and checking understanding – exactly what good software needs later on.", "_todo": "enter year" },
      { "when": "20xx–20xx", "title": "Apprenticeship as software developer (Fachinformatiker)", "text": "The move into software: programming, databases, software engineering – completed with the Fachinformatiker qualification.", "_todo": "enter period" },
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
        "درست الرياضيات ثم عملت مدرّساً لها. هناك تعلّمت كيف أفكّك الأمور المعقّدة حتى تصبح مفهومة، ولاحظت أن بناء الأدوات يجذبني بقدر ما يجذبني الشرح. ومن خلال التدريب المهني الألماني في تطوير التطبيقات (Fachinformatiker Anwendungsentwicklung) انتقلت إلى تطوير البرمجيات.",
        "منذ يناير 2022 أعمل بدوام كامل مطوّر Fullstack باستخدام .NET و Angular و Azure و Docker ضمن فريق Scrum. الرياضيات ليست زينة في سيرتي الذاتية بل أداة: تمنحني البنية، وتساعدني في نمذجة متطلبات العمل، وفي إثبات أن الحل لا يعمل فحسب بل صحيح أيضاً، عبر الاختبارات والثوابت الواضحة والحالات الحدّية التي أفكّر فيها مسبقاً.",
        "أكثر ما أستمتع به هو بناء بنى برمجية نظيفة وتطبيقات ويب قابلة للتوسع يُسرّ المرء بالعمل عليها حتى بعد سنتين. وإلى جانب ذلك أطوّر منتجاتي الخاصة مثل مولّد الجداول الدراسية Jadaul ومجموعة متنامية من التصورات الرياضية، كسوريات وأسراب وموائع، تجعل الرياضيات مرئية."
      ],
      "factsTitle": "باختصار",
      "facts": [
        "بكالوريوس رياضيات: التفكير بالبنى والنماذج والبراهين",
        "تدريب مهني في تطوير التطبيقات (Fachinformatiker Anwendungsentwicklung)",
        "مطوّر Fullstack بدوام كامل منذ يناير 2022",
        "التقنيات: .NET و C# و ASP.NET Core و Angular و Azure و Docker و SQL Server",
        "منتجات خاصة: Jadaul (جداول دراسية) وتصورات رياضية"
      ]
    },
    "timeline": [
      { "when": "20xx", "title": "مدرّس رياضيات", "text": "تدريس الرياضيات يعني التنظيم والشرح والتحقق من الفهم، وهو تماماً ما تحتاجه البرمجيات الجيدة لاحقاً.", "_todo": "أدخل السنة" },
      { "when": "20xx–20xx", "title": "تدريب مهني في تطوير التطبيقات (Fachinformatiker)", "text": "الانتقال إلى البرمجيات: برمجة وقواعد بيانات وهندسة برمجيات، مع شهادة Fachinformatiker.", "_todo": "أدخل الفترة" },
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
