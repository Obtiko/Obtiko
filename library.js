/* ============================================================
   Obtiko — library.js
   منطق مكتبة الكتب: بناء البطاقات من LIBRARY_BOOKS (library-books.js)،
   البحث الفوري، التصفية، الترتيب، وعارض القراءة.

   ترتيب تحميل الغلاف (من الأسرع إلى الأبطأ):
     1) book.coverImage          ← صورة جاهزة تُعرض فورًا بلا pdf.js
     2) LIBRARY_COVERS[ملف الـPDF] ← صورة جاهزة ولّدها سكربت Python (library-covers.js)
     3) كاش localStorage          ← غلاف سبق رسمه في هذا المتصفح
     4) pdf.js                    ← الحل الأخير: طابور بأولوية للظاهر على الشاشة،
                                    مع مهلة 12 ثانية ثم أيقونة بديلة وإعادة محاولة بالضغط.

   يجب تحميل library-books.js (وبعده library-covers.js إن وُجد) قبل هذا الملف.
   ============================================================ */

(function () {
'use strict';

/* ---------------------------------------------------------
   1. المواد المتاحة للتصفية
   --------------------------------------------------------- */
var LIBRARY_SUBJECTS = [
    "الرياضيات",
    "الفيزياء",
    "علوم الطبيعة والحياة",
    "اللغة العربية",
    "الإنجليزية",
    "الفرنسية",
    "التاريخ والجغرافيا",
    "الفلسفة",
    "العلوم الإسلامية",
    "الإعلام الآلي",
    "مواد أخرى"
];

var books = (typeof LIBRARY_BOOKS !== "undefined" && Array.isArray(LIBRARY_BOOKS)) ? LIBRARY_BOOKS : [];

/* خريطة الأغلفة الجاهزة: اسم ملف PDF ← مسار الصورة (يولّدها make_covers.py) */
var COVER_MAP = (typeof LIBRARY_COVERS !== "undefined" && LIBRARY_COVERS) ? LIBRARY_COVERS : {};

function baseName(path) {
    var parts = String(path).split("/");
    try { return decodeURIComponent(parts[parts.length - 1]); } catch (e) { return parts[parts.length - 1]; }
}

function coverSlug(pdf) {
    var s = baseName(pdf).replace(/\.[^.]+$/, "")
        .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
    return s || "cover";
}

/* ---- مسارات الأغلفة: الصورة بنفس اسم ملف الـPDF داخل covers/ ----
   يُجرَّب أولًا المسار الذي نجح سابقًا (محفوظ في المتصفح) فيظهر الغلاف من أول طلب،
   ثم الامتدادات المحتملة بالترتيب: jpg ثم png ثم webp ثم jpeg. */
var COVER_EXTS = ["jpg", "png", "webp", "jpeg"];
if (typeof COVER_EXT !== "undefined" && COVER_EXT) {
    var mainExt = String(COVER_EXT).toLowerCase();
    COVER_EXTS = [mainExt].concat(COVER_EXTS.filter(function (e) { return e !== mainExt; }));
}
var COVER_URL_KEY = "obtiko_cover_url_v2";
var coverUrlMemo = {};
try { coverUrlMemo = JSON.parse(localStorage.getItem(COVER_URL_KEY)) || {}; } catch (e) { coverUrlMemo = {}; }

function rememberCoverUrl(book, url) {
    if (coverUrlMemo[book.pdf] === url) return;
    coverUrlMemo[book.pdf] = url;
    try { localStorage.setItem(COVER_URL_KEY, JSON.stringify(coverUrlMemo)); } catch (e) {}
}

function buildCoverCandidates(b) {
    var base = (typeof FILES_BASE !== "undefined" ? FILES_BASE : "") + "covers/";
    var stem = baseName(b.pdf).replace(/\.[^.]+$/, "");
    var list = [];
    function add(u) { if (u && list.indexOf(u) === -1) list.push(u); }
    add(coverUrlMemo[b.pdf]);
    add(b.coverImage);
    add(COVER_MAP[baseName(b.pdf)]);
    COVER_EXTS.forEach(function (ext) { add(base + encodeURIComponent(stem) + "." + ext); });
    add(base + coverSlug(b.pdf) + "." + COVER_EXTS[0]);
    return list;
}

books.forEach(function (b, i) {
    b._id = "book-" + i;
    if (LIBRARY_SUBJECTS.indexOf(b.subject) === -1) b.subject = "مواد أخرى";
    if (!b.coverPage || b.coverPage < 1) b.coverPage = 1;
    /* ربط الغلاف الجاهز تلقائيًا دون تعديل كل كتاب يدويًا (coverImage الصريح له الأولوية) */
    b._covers = buildCoverCandidates(b);
    b.coverImage = b._covers[0];
});

var state = { query: "", subject: "الكل", sort: "newest" };

/* ---------------------------------------------------------
   2. أدوات مساعدة
   --------------------------------------------------------- */
function on(el, evt, fn, opts) { if (el) el.addEventListener(evt, fn, opts); }
function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function isFileProtocol() {
    return typeof location !== "undefined" && location.protocol === "file:";
}
var FILE_PROTOCOL_HINT =
    "⚠️ يبدو أنّ الصفحة مفتوحة مباشرة من جهازك (file://) وليس عبر خادم محلي. " +
    "المتصفح يمنع تحميل ملفات PDF بهذه الطريقة. افتح المشروع عبر خادم محلي " +
    "(مثل امتداد Live Server في VS Code، أو أي استضافة حقيقية مثل GitHub Pages) ثم أعد المحاولة.";

/* ---------------------------------------------------------
   3. أزرار تصفية المواد
   --------------------------------------------------------- */
function renderChips() {
    var wrap = document.getElementById("libraryChips");
    if (!wrap) return;
    wrap.innerHTML = "";

    var counts = {};
    books.forEach(function (b) { counts[b.subject] = (counts[b.subject] || 0) + 1; });

    wrap.appendChild(makeChip("الكل", books.length, state.subject === "الكل"));

    LIBRARY_SUBJECTS.forEach(function (subj) {
        var count = counts[subj] || 0;
        if (count === 0) return;
        wrap.appendChild(makeChip(subj, count, state.subject === subj));
    });
}

function makeChip(label, count, active) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lib-chip" + (active ? " active" : "");
    btn.innerHTML = esc(label) + ' <span class="lib-chip-count">' + count + "</span>";
    btn.addEventListener("click", function () {
        state.subject = label;
        renderChips();
        renderGrid();
    });
    return btn;
}

/* ---------------------------------------------------------
   4. الفرز والفلترة والبحث
   --------------------------------------------------------- */
function getVisibleBooks() {
    var q = state.query.trim().toLowerCase();

    var list = books.filter(function (b) {
        if (state.subject !== "الكل" && b.subject !== state.subject) return false;
        if (!q) return true;
        var hay = (b.title + " " + b.subject + " " + (b.level || "")).toLowerCase();
        return hay.indexOf(q) !== -1;
    });

    if (state.sort === "name") {
        list = list.slice().sort(function (a, b) { return a.title.localeCompare(b.title, "ar"); });
    } else if (state.sort === "subject") {
        list = list.slice().sort(function (a, b) { return a.subject.localeCompare(b.subject, "ar"); });
    } else {
        list = list.slice().reverse();
    }

    return list;
}

/* ---------------------------------------------------------
   5. بناء بطاقة كتاب واحدة
   --------------------------------------------------------- */
var SKELETON_HTML = '<div class="book-cover-skeleton"></div><span class="book-cover-icon">📕</span>';

function buildCard(book, eager) {
    var card = document.createElement("div");
    card.className = "book-card";
    card.dataset.id = book._id;

    var coverWrap = document.createElement("div");
    coverWrap.className = "book-cover-wrap";
    coverWrap.innerHTML = SKELETON_HTML;

    /* إعادة المحاولة عند الضغط على الغلاف بعد فشله أو انتهاء مهلته */
    coverWrap.addEventListener("click", function () {
        if (coverWrap.dataset.failed !== "1") return;
        coverWrap.dataset.failed = "0";
        coverWrap.dataset.loaded = "0";
        coverWrap.dataset.tries = "0";
        coverWrap.style.cursor = "";
        coverWrap.removeAttribute("title");
        coverWrap.innerHTML = SKELETON_HTML;
        loadCover(card, true); /* true = تجاوز الصورة الجاهزة والمحاولة عبر pdf.js */
    });

    var info = document.createElement("div");
    info.className = "book-info";
    info.innerHTML =
        '<h3 class="book-title" title="' + esc(book.title) + '">' + esc(book.title) + "</h3>" +
        '<div class="book-meta">' +
            '<span class="book-subject-badge">' + esc(book.subject) + "</span>" +
            (book.level ? '<span class="book-level">' + esc(book.level) + "</span>" : "") +
        "</div>";

    var actions = document.createElement("div");
    actions.className = "book-actions";

    var readBtn = document.createElement("button");
    readBtn.type = "button";
    readBtn.className = "book-btn book-btn-read";
    readBtn.innerHTML = "📖 <span>قراءة</span>";
    readBtn.addEventListener("click", function () { openReader(book); });

    var dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "book-btn book-btn-download";
    dlBtn.innerHTML = "⬇️ <span>تنزيل</span>";
    dlBtn.addEventListener("click", function (e) {
        if (typeof window.downloadTopic === "function") {
            window.downloadTopic(e, book.pdf, baseName(book.pdf));
        } else {
            window.open(book.pdf, "_blank");
        }
    });

    actions.appendChild(readBtn);
    actions.appendChild(dlBtn);

    card.appendChild(coverWrap);
    card.appendChild(info);
    card.appendChild(actions);

    /* غلاف جاهز: يُعرض فورًا في الحال دون انتظار IntersectionObserver ولا pdf.js.
       التحميل الكسول يتولاه المتصفح نفسه عبر loading="lazy". */
    if (book.coverImage) {
        attachReadyCover(card, coverWrap, book, 0, eager);
    }

    return card;
}

/* ---------------------------------------------------------
   6. الأغلفة الجاهزة (بلا pdf.js)
   --------------------------------------------------------- */
function makeCoverImg(src, title, eager) {
    var im = new Image();
    im.alt = title;
    im.width = 360;            /* أبعاد ثابتة تمنع قفزات التخطيط (النسبة 3/4) */
    im.height = 480;
    im.loading = eager ? "eager" : "lazy";   /* الأولى فورًا، والباقي عند الاقتراب منها */
    im.decoding = "async";
    if (eager && "fetchPriority" in im) im.fetchPriority = "high";
    im.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .2s ease";
    im.src = src;
    return im;
}

function attachReadyCover(card, coverWrap, book, idx, eager) {
    var list = book._covers && book._covers.length ? book._covers : [book.coverImage];
    var i = idx || 0;
    coverWrap.dataset.loaded = "1";
    var im = makeCoverImg(list[i], book.title, eager);
    im.onload = function () {
        var sk = coverWrap.querySelector(".book-cover-skeleton");
        var ic = coverWrap.querySelector(".book-cover-icon");
        if (sk) sk.remove();
        if (ic) ic.remove();
        im.style.opacity = "1";
        rememberCoverUrl(book, list[i]);
    };
    im.onerror = function () {
        if (im.parentNode) im.parentNode.removeChild(im);
        /* جرّب المسار التالي (امتداد آخر) قبل اللجوء إلى pdf.js */
        if (i + 1 < list.length) { attachReadyCover(card, coverWrap, book, i + 1, eager); return; }
        console.error('[Obtiko][مكتبة] لم يُعثر على غلاف للكتاب: ' + book.title);
        coverWrap.dataset.loaded = "0";
        book._coverImageFailed = true;
        if (previewObserver) previewObserver.observe(card);
        else loadCover(card);
    };
    coverWrap.appendChild(im);
}

/* ---------------------------------------------------------
   7. رسم الشبكة + مراقبة الظهور (للكتب بلا صورة جاهزة فقط)
   --------------------------------------------------------- */
var previewObserver = null;

function renderGrid() {
    var grid = document.getElementById("libraryGrid");
    var emptyState = document.getElementById("libraryEmpty");
    if (!grid) return;

    if (previewObserver) { previewObserver.disconnect(); }

    var list = getVisibleBooks();
    grid.innerHTML = "";

    if (!list.length) {
        grid.style.display = "none";
        if (emptyState) emptyState.style.display = "block";
        return;
    }
    grid.style.display = "grid";
    if (emptyState) emptyState.style.display = "none";

    var frag = document.createDocumentFragment();
    list.forEach(function (book, i) { frag.appendChild(buildCard(book, i < 8)); });
    grid.appendChild(frag);

    initPreviewObserver();
}

function initPreviewObserver() {
    /* نراقب فقط البطاقات التي ليس لها غلاف جاهز (الباقي يتولاه المتصفح) */
    var cards = Array.prototype.filter.call(document.querySelectorAll(".book-card"), function (card) {
        var wrap = card.querySelector(".book-cover-wrap");
        return wrap && wrap.dataset.loaded !== "1";
    });

    if (!("IntersectionObserver" in window)) {
        cards.forEach(function (card) { loadCover(card); });
        return;
    }
    previewObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                loadCover(entry.target);
                observer.unobserve(entry.target);
            }
        });
    }, { root: null, rootMargin: "120px 0px", threshold: 0.01 }); /* هامش أصغر: لا نحمّل ما هو بعيد */

    cards.forEach(function (card) { previewObserver.observe(card); });
}

/* ---------------------------------------------------------
   8. توليد الغلاف عبر pdf.js (الحل الأخير) — طابور بأولوية ومهلة
   --------------------------------------------------------- */
var COVER_W = 320;
var COVER_CACHE = "obtiko_cover_v1:";
var COVER_TIMEOUT = 12000;       /* مهلة كل غلاف بالمللي ثانية */
var MAX_COVERS = 4;              /* عدد الأغلفة المتزامنة */
var coverQueue = [], activeCovers = 0, coversPaused = false;

/* هل البطاقة ظاهرة الآن (أو قريبة جدًا) على الشاشة؟ */
function isOnScreen(el) {
    if (!el || !document.body.contains(el)) return false;
    var r = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    return r.bottom > 0 && r.top < vh;
}

/* يختار المهمة التالية: الظاهرة على الشاشة أولًا، ثم الأقرب لأعلى الصفحة */
function takeNextJob() {
    /* نحذف مهام البطاقات التي أُزيلت من الصفحة (بحث/تصفية) */
    coverQueue = coverQueue.filter(function (j) { return document.body.contains(j.card); });
    if (!coverQueue.length) return null;
    var best = -1, bestTop = Infinity;
    coverQueue.forEach(function (j, i) {
        if (!isOnScreen(j.card)) return;
        var top = j.card.getBoundingClientRect().top;
        if (top < bestTop) { bestTop = top; best = i; }
    });
    return coverQueue.splice(best >= 0 ? best : 0, 1)[0];
}

function pumpCovers() {
    while (!coversPaused && activeCovers < MAX_COVERS) {
        var job = takeNextJob();
        if (!job) return;
        activeCovers++;
        job.run(function () { activeCovers--; pumpCovers(); });
    }
}
function setCoversPaused(v) { coversPaused = v; if (!v) pumpCovers(); }

/* أثناء فتح القارئ نوقف تحميل الأغلفة الجديدة كي لا تزاحم الكتاب المفتوح */
window.addEventListener("bac-reader-change", function () {
    setCoversPaused(!!document.querySelector(".bac-rd.open"));
});

/* عند التمرير نعيد ترتيب الأولوية للمهام المنتظرة (يحدث عند اكتمال أي مهمة تلقائيًا) */
on(window, "scroll", function () { if (coverQueue.length) pumpCovers(); }, { passive: true });

function coverKey(b) { return COVER_CACHE + b.pdf + "|" + b.coverPage; }
function getCachedCover(b) { try { return localStorage.getItem(coverKey(b)); } catch (e) { return null; } }
function setCachedCover(b, url) { try { localStorage.setItem(coverKey(b), url); } catch (e) {} }

function showCoverImage(coverWrap, src, title, onFail) {
    var im = new Image();
    im.alt = title;
    im.width = 360;
    im.height = 480;
    im.decoding = "async";
    im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
    im.onload = function () { coverWrap.innerHTML = ""; coverWrap.appendChild(im); };
    im.onerror = onFail || function () {};
    im.src = src;
}

/* أيقونة بديلة بعد الفشل/المهلة، مع إمكانية إعادة المحاولة بالضغط */
function showCoverFailed(coverWrap) {
    coverWrap.dataset.loaded = "0";
    coverWrap.dataset.failed = "1";
    coverWrap.style.cursor = "pointer";
    coverWrap.title = "تعذّر تحميل الغلاف — اضغط لإعادة المحاولة";
    coverWrap.innerHTML = '<span class="book-cover-icon book-cover-fallback">📕</span>';
}

function ensurePdfWorker() {
    /* كان تعيين workerSrc في سكربت مضمّن بـ library.html؛ نضمنه هنا لأن pdf.js صار defer */
    var lib = window.pdfjsLib;
    if (lib && lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) {
        lib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    return lib;
}

/* skipReady = true عند إعادة المحاولة اليدوية أو فشل الصورة الجاهزة */
function loadCover(cardEl, skipReady) {
    var book = books.find(function (b) { return b._id === cardEl.dataset.id; });
    if (!book) return;

    var coverWrap = cardEl.querySelector(".book-cover-wrap");
    if (!coverWrap || coverWrap.dataset.loaded === "1") return;

    /* 1) غلاف جاهز (يُستخدم هنا فقط إن لم تُنشأ صورته في buildCard) */
    if (book.coverImage && !skipReady && !book._coverImageFailed) {
        attachReadyCover(cardEl, coverWrap, book);
        return;
    }

    /* 2) غلاف محفوظ سابقًا في المتصفح: يظهر فورًا بلا أي طلب شبكة */
    var cached = getCachedCover(book);
    if (cached) {
        coverWrap.dataset.loaded = "1";
        showCoverImage(coverWrap, cached, book.title, function () {
            try { localStorage.removeItem(coverKey(book)); } catch (e) {}
            coverWrap.dataset.loaded = "0";
            loadCover(cardEl, true);
        });
        return;
    }

    /* 3) pdf.js: ننتظر تحميل المكتبة (defer) بحد أقصى ~20 ثانية */
    var lib = ensurePdfWorker();
    if (!lib) {
        var tries = parseInt(coverWrap.dataset.tries || "0", 10) + 1;
        coverWrap.dataset.tries = String(tries);
        if (tries > 50) { showCoverFailed(coverWrap); return; }
        setTimeout(function () { loadCover(cardEl, skipReady); }, 400);
        return;
    }

    coverWrap.dataset.loaded = "1";

    coverQueue.push({ card: cardEl, run: function (done) {
        /* البطاقة حُذفت من الصفحة أثناء الانتظار */
        if (!document.body.contains(coverWrap)) { coverWrap.dataset.loaded = "0"; done(); return; }

        var finished = false, task = null, timer = null;

        function end(reason, err) {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            try { if (task) task.destroy(); } catch (e) {}
            if (reason) {
                console.error('[Obtiko][مكتبة] تعذّر توليد غلاف "' + book.title + '" (' + reason + ') من: ' + book.pdf +
                    (isFileProtocol() ? ' — ' + FILE_PROTOCOL_HINT : ''), err || "");
                showCoverFailed(coverWrap);
            }
            done();
        }

        /* مهلة: بعد 12 ثانية نتوقف ونعرض الأيقونة البديلة بدل الانتظار الأبدي */
        timer = setTimeout(function () { end("timeout"); }, COVER_TIMEOUT);

        var opts = { rangeChunkSize: 65536, disableAutoFetch: true, disableStream: true };
        var openP = typeof window.bacOpenPdf === "function"
            ? window.bacOpenPdf(book.pdf, opts)
            : Promise.resolve(window.pdfjsLib.getDocument(Object.assign({ url: book.pdf }, opts)));

        openP.then(function (t) {
            task = t;
            if (finished) { try { t.destroy(); } catch (e) {} return null; }
            return t.promise;
        }).then(function (pdf) {
            if (!pdf || finished) return null;
            return pdf.getPage(Math.min(book.coverPage || 1, pdf.numPages));
        }).then(function (page) {
            if (!page || finished) return null;
            var base = page.getViewport({ scale: 1 });
            var vp = page.getViewport({ scale: COVER_W / base.width });
            var canvas = document.createElement("canvas");
            canvas.width = Math.ceil(vp.width);
            canvas.height = Math.ceil(vp.height);
            var ctx = canvas.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                if (finished) return;
                coverWrap.innerHTML = "";
                coverWrap.appendChild(canvas);
                try { setCachedCover(book, canvas.toDataURL("image/jpeg", 0.72)); } catch (e) {}
                end();
            });
        }).catch(function (err) {
            end("error", err);
        });
    }});
    pumpCovers();
}

/* ---------------------------------------------------------
   9. عارض القراءة داخل الموقع (Modal يعرض كل صفحات الـPDF)
   --------------------------------------------------------- */
function ensureReader() {
    if (document.getElementById("pdfReaderOverlay")) return;

    var overlay = document.createElement("div");
    overlay.id = "pdfReaderOverlay";
    overlay.className = "pdf-reader-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML =
        '<div class="pdf-reader-inner">' +
            '<div class="pdf-reader-bar">' +
                '<span class="pdf-reader-title" id="pdfReaderTitle"></span>' +
                '<div class="pdf-reader-bar-actions">' +
                    '<button type="button" class="pdf-reader-btn" id="pdfReaderFullscreen" title="ملء الشاشة">⛶</button>' +
                    '<button type="button" class="pdf-reader-btn" id="pdfReaderDownload" title="تنزيل">⬇️</button>' +
                    '<button type="button" class="pdf-reader-btn pdf-reader-close" id="pdfReaderClose" title="إغلاق وعودة للمكتبة">✕</button>' +
                '</div>' +
            '</div>' +
            '<div id="pdfReaderFrame" class="pdf-reader-frame" role="document" aria-label="محتوى الكتاب" tabindex="0"></div>' +
        '</div>';
    document.body.appendChild(overlay);

    on(document.getElementById("pdfReaderClose"), "click", closeReader);
    on(overlay, "click", function (e) { if (e.target === overlay) closeReader(); });
    on(document, "keydown", function (e) { if (e.key === "Escape") closeReader(); });
    on(document.getElementById("pdfReaderFullscreen"), "click", function () {
        var inner = overlay.querySelector(".pdf-reader-inner");
        if (document.fullscreenElement) { document.exitFullscreen(); }
        else if (inner.requestFullscreen) { inner.requestFullscreen().catch(function () {}); }
    });
}

var currentReaderBook = null;
var readerTask = null;
var readerRequestId = 0;

function setReaderStatus(container, html, isError) {
    container.innerHTML = '<div class="pdf-reader-status' + (isError ? " pdf-reader-error" : "") + '">' + html + "</div>";
}

function renderBookIntoReader(book, container, myRequestId) {
    var lib = ensurePdfWorker();
    if (!lib) {
        setReaderStatus(container, "تعذّر تحميل عارض PDF في متصفحك. جرّب تنزيل الكتاب بدلًا من ذلك.", true);
        return;
    }

    setReaderStatus(container, '<div class="pdf-status-spinner"></div>جارٍ تحميل الكتاب…');

    var openP2 = typeof window.bacOpenPdf === "function"
        ? window.bacOpenPdf(book.pdf, { rangeChunkSize: 262144 })
        : Promise.resolve(window.pdfjsLib.getDocument({ url: book.pdf, rangeChunkSize: 262144 }));

    openP2.then(function (loadingTask) {
        readerTask = loadingTask;
        if (myRequestId !== readerRequestId) { try { loadingTask.destroy(); } catch (e) {} return null; }
        return loadingTask.promise;
    }).then(function (pdf) {
        if (!pdf) return;
        if (myRequestId !== readerRequestId) return;

        container.innerHTML = "";
        var targetWidth = Math.min(container.clientWidth || 760, 900) - 4;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);

        function renderPage(pageNum) {
            if (myRequestId !== readerRequestId) return null;
            return pdf.getPage(pageNum).then(function (page) {
                if (myRequestId !== readerRequestId) return null;

                var baseViewport = page.getViewport({ scale: 1 });
                var scale = Math.max(0.2, targetWidth / baseViewport.width);
                var displayViewport = page.getViewport({ scale: scale });
                var renderViewport = page.getViewport({ scale: scale * dpr });

                var wrap = document.createElement("div");
                wrap.className = "pdf-page-wrap";

                var canvas = document.createElement("canvas");
                canvas.className = "pdf-page-canvas";
                canvas.width = Math.ceil(renderViewport.width);
                canvas.height = Math.ceil(renderViewport.height);
                canvas.style.width = Math.ceil(displayViewport.width) + "px";
                canvas.style.height = Math.ceil(displayViewport.height) + "px";

                var pageBadge = document.createElement("span");
                pageBadge.className = "pdf-page-num";
                pageBadge.textContent = pageNum + " / " + pdf.numPages;

                wrap.appendChild(canvas);
                wrap.appendChild(pageBadge);
                container.appendChild(wrap);

                var ctx = canvas.getContext("2d");
                return page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
            });
        }

        var chain = Promise.resolve();
        for (var i = 1; i <= pdf.numPages; i++) {
            (function (num) {
                chain = chain.then(function () { return renderPage(num); });
            })(i);
        }
        return chain;
    }).catch(function (err) {
        if (myRequestId !== readerRequestId) return;
        console.error('[Obtiko][مكتبة] تعذّر تحميل/عرض الكتاب "' + book.title + '" من الملف: ' + book.pdf, err);

        var msg = "تعذّر عرض محتوى هذا الكتاب داخل الموقع حاليًا. تأكد من رفع الملف بنفس المسار الصحيح، أو نزّله مباشرة عبر زر التنزيل أعلاه.";
        if (isFileProtocol()) {
            msg += "<br><br>" + FILE_PROTOCOL_HINT;
        } else {
            var reason = (err && err.message) ? String(err.message) : "";
            if (reason) {
                msg += '<br><br><small style="opacity:.75">تفاصيل تقنية (من Console): ' + esc(reason) + "</small>";
            }
            msg += '<br><small style="opacity:.75">تحقّق أيضًا من تبويب Network في أدوات المطوّر — رمز 404 يعني أنّ الملف "' + esc(book.pdf) + '" غير موجود فعليًا بهذا المسار.</small>';
        }
        setReaderStatus(container, msg, true);
    });
}

function destroyReaderTask() {
    if (readerTask) { try { readerTask.destroy(); } catch (e) {} readerTask = null; }
}

function openReader(book) {
    if (typeof window.bacOpenReader === "function") {
        window.bacOpenReader({ type: "pdf", src: book.pdf, title: book.title, fileName: baseName(book.pdf) });
        return;
    }
    ensureReader();
    setCoversPaused(true);
    currentReaderBook = book;
    destroyReaderTask();
    readerRequestId++;
    var myRequestId = readerRequestId;

    var overlay = document.getElementById("pdfReaderOverlay");
    var frame = document.getElementById("pdfReaderFrame");
    document.getElementById("pdfReaderTitle").textContent = book.title;
    document.getElementById("pdfReaderDownload").onclick = function (e) {
        if (typeof window.downloadTopic === "function") window.downloadTopic(e, book.pdf, baseName(book.pdf));
        else window.open(book.pdf, "_blank");
    };

    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    frame.scrollTop = 0;

    renderBookIntoReader(book, frame, myRequestId);
}

function closeReader() {
    var overlay = document.getElementById("pdfReaderOverlay");
    if (!overlay) return;
    if (document.fullscreenElement) document.exitFullscreen();
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    destroyReaderTask();
    readerRequestId++;
    var frame = document.getElementById("pdfReaderFrame");
    if (frame) frame.innerHTML = "";
    document.body.style.overflow = "";
    setCoversPaused(false);
    currentReaderBook = null;
}

/* ---------------------------------------------------------
   10. الإقلاع: ربط البحث والفرز والتصفية
   --------------------------------------------------------- */
function preloadFirstCovers() {
    getVisibleBooks().slice(0, 8).forEach(function (b) {
        var url = b._covers && b._covers[0];
        if (!url) return;
        var l = document.createElement("link");
        l.rel = "preload";
        l.as = "image";
        l.href = url;
        document.head.appendChild(l);
    });
}

function init() {
    if (isFileProtocol()) {
        console.warn('[Obtiko][مكتبة] ' + FILE_PROTOCOL_HINT);
    }

    preloadFirstCovers();
    renderChips();
    renderGrid();

    var searchInput = document.getElementById("librarySearch");
    var searchTimer;
    on(searchInput, "input", function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
            state.query = searchInput.value;
            renderGrid();
        }, 150);
    });

    var sortSelect = document.getElementById("librarySort");
    on(sortSelect, "change", function () {
        state.sort = sortSelect.value;
        renderGrid();
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}

})();
