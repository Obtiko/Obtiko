/* ============================================================
   Obtiko — library-books.js
   بيانات الكتب فقط (مصفوفة LIBRARY_BOOKS).
   ملفات PDF موجودة في مستودع obtiko-files على GitHub Pages،
   ورابطها الأساسي في المتغير FILES_BASE أدناه.
   لإضافة كتاب جديد: ارفع ملفه إلى obtiko-files ثم أضف عنصرًا
   جديدًا هنا بنفس الشكل (title / subject / level / pdf).
   ============================================================ */

var FILES_BASE = "https://obtiko.github.io/obtiko-files/";

/* امتداد صور الأغلفة داخل covers/ (غيّره إلى png أو webp إن لزم) */
var COVER_EXT = "jpg";

var LIBRARY_BOOKS = [

    {
        title: "المراجعة النهائية في اللغة العربية - الأستاذ حيقون",
        subject: "اللغة العربية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "arabic-final-review-haygoun.pdf"
    },
    {
        title: "النوابغ في اللغة العربية للشعب العلمية",
        subject: "اللغة العربية",
        level: "شعبة علوم تجريبية",
        pdf: FILES_BASE + "arabic-nawabigh-science.pdf",
        coverPage: 3
    },
    {
        title: "ملخص اللغة الإنجليزية - الأستاذ منصوري",
        subject: "الإنجليزية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "english-summary-mansouri.pdf"
    },
    {
        title: "كتاب البنفسجي في التاريخ والجغرافيا - الأستاذ بورنان (v5)",
        subject: "التاريخ والجغرافيا",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "history-geo-purple-bournan-v5.pdf"
    },
    {
        title: "سلسلة البنفسجي في العلوم الإسلامية",
        subject: "العلوم الإسلامية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "islamic-purple-series.pdf",
        coverPage: 3
    },
    {
        title: "مراجعة العلوم الإسلامية - الأستاذ شمس الدين",
        subject: "العلوم الإسلامية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "islamic-review-chamseddine.pdf"
    },
    {
        title: "الفضي في الرياضيات - الأعداد المركبة",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "math-silver-complex-numbers.pdf"
    },
    {
        title: "التخصص الوظيفي للبروتينات- أستاذة كتفي",
        subject: "علوم الطبيعة والحياة",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "math-silver-exercises-v4.pdf",
        coverPage: 3
    },
    {
        title: "الفضي في الرياضيات - الاحتمالات (v4)",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "math-silver-probabilities-v4.pdf",
        coverPage: 2
    },
    {
        title: "الفضي في الرياضيات - المتتاليات - الأستاذ نورالدين",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "math-silver-sequences-nourddine.pdf"
    },
    {
        title: "ملخص اللغة الإنجليزية - الأستاذ ناصري (الجزء 2)",
        subject: "الإنجليزية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "nasri-anglais-2.pdf"
    },
    {
        title: "منهجية علوم الطبيعة والحياة - الأستاذة كتفي",
        subject: "علوم الطبيعة والحياة",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "science-methodology-ketfi.pdf"
    },

    /* ══ الكتب الجديدة ══ */

    {
        title: "الهدى في الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Al-Huda in Mathematics.pdf"
    },
    {
        title: "المغني في التاريخ والجغرافيا - السنة الثالثة ثانوي",
        subject: "التاريخ والجغرافيا",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Al-Mughni in History and Geography - 3rd Year.pdf"
    },
    {
        title: "الفصل الأول: العلاقات - رياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "chapitre1al3emlaq.pdf"
    },
    {
        title: "كليك ماث في الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Click_maths_3as.pdf"
    },
    {
        title: "الجديد في الرياضيات - الجزء الأول",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "El_djadid_math_3AS.pdf"
    },
    {
        title: "الجديد في الرياضيات - الجزء الثاني",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "El_djadid_math_Partie2_3AS.pdf"
    },
    {
        title: "الجديد في الرياضيات - الجزء الثالث",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "El_djadid_math_Partie3_3AS.pdf"
    },
    {
        title: "الحديث في الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "El_hadite_maths_3as.pdf"
    },
    {
        title: "الميسر في الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "El_meyasser_maths_3AS.pdf"
    },
    {
        title: "المراجعة النهائية للبكالوريا - اللغة العربية",
        subject: "اللغة العربية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Final BAC Revison Arabic.pdf"
    },
    {
        title: "المراجعة النهائية للبكالوريا - الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Final BAC Revison MATH.pdf"
    },
    {
        title: "المراجعة النهائية للبكالوريا - الفيزياء",
        subject: "الفيزياء",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Final BAC Revison Physique.pdf"
    },
    {
        title: "المراجعة النهائية للبكالوريا - علوم الطبيعة والحياة",
        subject: "علوم الطبيعة والحياة",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Final_BAC_Revison_Science.pdf"
    },
    {
        title: "باز في الرياضيات",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "math3as-baz.pdf"
    },
    {
        title: "المتميز في الرياضيات - الأعداد المركبة",
        subject: "الرياضيات",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Motameyez_maths_nom_com_3AS.pdf"
    },
    {
        title: "Success Key - مفتاح النجاح في اللغة الإنجليزية",
        subject: "الإنجليزية",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "success-key-3SE.pdf"
    },
    {
        title: "تأشيرة النجاح في العلوم الفيزيائية - الجزء الأول",
        subject: "الفيزياء",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Success Visa in Physical Sciences - Part 1.pdf"
    },
    {
        title: "تأشيرة النجاح في العلوم الفيزيائية - الجزء الثاني",
        subject: "الفيزياء",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Success Visa in Physical Sciences - Part 2.pdf"
    },
    {
        title: "تأشيرة النجاح في العلوم الفيزيائية - الجزء الثالث",
        subject: "الفيزياء",
        level: "الثالثة ثانوي",
        pdf: FILES_BASE + "Success Visa in Physical Sciences - Part 3.pdf",
        /* غلاف مخصص لهذا الكتاب فقط: صورة صغيرة محفوظة في مستودع الملفات
           (مجلد covers/ في مستودع obtiko-files، لا تحذفه). */
        coverImage: FILES_BASE + "covers/success-visa-part3-cover.png"
    }

];
