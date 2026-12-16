/* ============================================================
   Obtiko — notifications.js
   أيقونة النشاطات: تُضاف ديناميكيًا داخل .nav-menu-wrap مباشرة
   بجانب زر القائمة ☰ (وليس كعنصر شقيق منفصل لـ #topBar)، حتى تظهر
   في نفس المكان تمامًا في كل صفحات الموقع بغض النظر عن اختلاف بنية
   الشريط العلوي (وجود .top-bar-right-group من عدمه، أو اختلاف معرّف
   زر الثيم بين الصفحات: themeToggle مقابل themeSwitch في chat.html).
   تستمع لحظيًا (onSnapshot) لمجموعة Firestore "notifications" الخاصة
   بالمستخدم الحالي فقط (بحسب Security Rules)، وتعرض عددًا للإشعارات
   غير المقروءة، وتسمح بفتح كل إشعار (يُصبح مقروءًا) والانتقال مباشرة
   إلى رابطه إن وُجد.

   يُستدعى عبر window.BacNotifications.init({db, me, firebase}).
   يعمل مع أي اتصال Firebase جاهز (سواء من firebase-shared.js أو من
   اتصال الصفحة الخاص بها كما في chat.html).

   ⚠️ تعديل (هذه النسخة فقط): إضافة «لافتة تذكير» تلقائية تظهر لمدة
   ثانيتين فقط عند وجود تذكير «دراسة لاحقًا» (type === 'study_reminder')
   لم يُقرأ بعد، دون إنشاء أي نظام إشعارات موازٍ — اللافتة تُبنى فوق
   نفس مجموعة Firestore "notifications" الموجودة أصلًا وتُقرأ من نفس
   الاستماع اللحظي (onSnapshot) هنا فقط. لكل تذكير عدّاد مستقل لعدد
   مرات ظهور اللافتة (محفوظ في localStorage تحت المفتاح
   obtiko_study_banner_shown، بمعرّف الإشعار نفسه — وهو معرّف ثابت
   بالفعل بحسب study-later.js: sl_<docId>_<count> — فلا يوجد أي تكرار
   حتى لو حفظ المستخدم عشرات الصفحات). اللافتة تظهر بحد أقصى 3 مرات
   لكل تذكير، ثم تختفي نهائيًا مع بقاء التذكير في سجل 🔔، وتظهر مرة
   واحدة فقط لكل تحميل صفحة (تحسبًا لتكرار onSnapshot)، ولا تظهر إطلاقًا
   لإشعارات الردود على المنتدى (type === 'forum_reply') التي تكتفي
   بالنقطة/العداد على الجرس كما كانت.
   ============================================================ */
(function () {
'use strict';

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function ts(c) { return (c && c.toMillis) ? c.toMillis() : (typeof c === 'number' ? c : Date.now()); }
function fmtDate(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleString('ar', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ═══════════ عدّاد ظهور لافتة التذكير (مستقل لكل تذكير، أقصاه 3) ═══════════ */
var BANNER_SHOWN_KEY = 'obtiko_study_banner_shown';
function loadBannerCounts() {
  try {
    var raw = localStorage.getItem(BANNER_SHOWN_KEY);
    var parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) { return {}; }
}
function saveBannerCounts(map) {
  try { localStorage.setItem(BANNER_SHOWN_KEY, JSON.stringify(map)); } catch (e) {}
}
/* مجموعة داخل الذاكرة فقط (لا تُحفظ) تمنع ظهور أكثر من لافتة واحدة في
   نفس تحميل الصفحة الواحد، حتى لو أطلق onSnapshot أكثر من مرة. */
var bannerHandledThisLoad = {};

/* الروابط النسبية القديمة (مثل chat.html#post-x) كانت تنكسر عند فتحها من صفحات داخل Branches/ —
   نحوّلها هنا إلى مسار صحيح. الروابط المطلقة تبقى كما هي. */
function resolveLink(link) {
  if (!link || /^[a-z][a-z0-9+.-]*:/i.test(link) || link.charAt(0) === '/') return link;
  return (location.pathname.indexOf('/Branches/') !== -1 ? '../' : '') + link;
}

/* ═══════════ صياغة نص تذكير الحفظ: رقم الموضوع / سنة الباك ← الفصل ← المادة ═══════════ */
var SUBJECTS = [
  [/math/i, /الرياضيات/, 'الرياضيات'],
  [/physic/i, /الفيزياء|العلوم الفيزيائية/, 'الفيزياء'],
  [/science/i, /العلوم الطبيعية|علوم الطبيعة/, 'العلوم الطبيعية'],
  [/arabic/i, /اللغة العربية|الأدب العربي/, 'اللغة العربية'],
  [/french|francais/i, /اللغة الفرنسية|الفرنسية/, 'اللغة الفرنسية'],
  [/english|anglais/i, /اللغة (?:الإنجليزية|الانجليزية)|الإنجليزية|الانجليزية/, 'اللغة الإنجليزية'],
  [/islam/i, /العلوم الإسلامية|التربية الإسلامية/, 'العلوم الإسلامية'],
  [/philo/i, /الفلسفة/, 'الفلسفة'],
  [/histo|geo/i, /التاريخ والجغرافيا|الاجتماعيات/, 'التاريخ والجغرافيا'],
  [/economy|economie/i, /الاقتصاد والمناجمنت/, 'الاقتصاد والمناجمنت'],
  [/law|droit/i, /القانون/, 'القانون'],
  [/account/i, /التسيير المحاسبي(?: والمالي)?/, 'التسيير المحاسبي والمالي'],
  [/civil/i, /الهندسة المدنية/, 'الهندسة المدنية'],
  [/mechanic/i, /الهندسة الميكانيكية/, 'الهندسة الميكانيكية'],
  [/electric/i, /الهندسة الكهربائية/, 'الهندسة الكهربائية']
];
var CHAPTERS = { '1': 'الفصل الأول', '2': 'الفصل الثاني', '3': 'الفصل الثالث' };

function decode(u) { try { return decodeURIComponent(u || ''); } catch (e) { return u || ''; } }
function fileName(u) { return decode(u).split(/[?#]/)[0].split('/').pop(); }
function isPdf(u) { return /\.pdf($|[?#])/i.test(u || ''); }

function describeSaved(d) {
  var title = String(d.title || d.lessonTitle || '').trim();
  var page = d.pageUrl || d.lessonUrl || d.pagePath || '';
  var file = fileName(d.targetUrl);
  var subject = null;
  [[fileName(page), 0], [title, 1], [file, 0]].some(function (src) {
    subject = SUBJECTS.filter(function (s) { return s[src[1]].test(src[0]); })[0] || null;
    return !!subject;
  });

  var num = title.match(/(?:ال)?موضوع\s*(?:رقم\s*)?(الأول|الاول|الثاني|الثالث|الرابع|\d{1,3}(?!\d))/);
  var year = title.match(/20[0-2]\d/) || file.match(/20[0-2]\d/);
  var chapter = title.match(/الفصل\s*(?:الأول|الاول|الثاني|الثالث|\d)/);
  var c = decode(page).match(/[?&]c=([123])/);

  var parts = [];
  if (num) parts.push('الموضوع ' + num[1]);
  if (year) parts.push('بكالوريا ' + year[0]);
  if (!parts.length) {
    /* لا رقم ولا سنة (درس مثلًا): نستعمل العنوان بعد حذف الفصل والمادة منه */
    var rest = title;
    if (chapter) rest = rest.replace(chapter[0], '');
    if (subject) rest = rest.replace(subject[1], '');
    rest = rest.replace(/\s*[—–|•-]\s*(?=[—–|•-]|$)/g, '').replace(/^[\s—–|•:-]+|[\s—–|•:-]+$/g, '');
    if (rest) parts.push(rest);
  }
  if (chapter) parts.push(chapter[0]);
  else if (c) parts.push(CHAPTERS[c[1]]);
  if (subject) parts.push(subject[2]);
  return (parts.join(' - ') || title || 'محتوى محفوظ').replace(/\s*[—–]\s*/g, ' - ');
}

/* تحويل رابط ملف PDF إلى رابط كامل صحيح من أي صفحة في الموقع */
function absoluteUrl(link, pageUrl) {
  try {
    var root = new URL(location.pathname.indexOf('/Branches/') !== -1 ? '../' : './', location.href);
    var base = pageUrl ? new URL(pageUrl, root) : root;
    if (!pageUrl && link.indexOf('../') === 0) base = new URL('Branches/', root);
    return new URL(link, base).href;
  } catch (e) { return link; }
}

function ensureStyles() {
  if (document.getElementById('bacNotifStyles')) return;
  var style = document.createElement('style');
  style.id = 'bacNotifStyles';
  style.textContent =
    '.bac-notif-btn{position:relative;width:44px;height:44px;display:inline-flex;align-items:center;' +
    'justify-content:center;background:var(--track-bg,#0a0a0a);border:1px solid var(--border,#1aff66);' +
    'border-radius:12px;cursor:pointer;padding:0;margin-inline-end:8px;flex-shrink:0;font-size:19px;' +
    'line-height:1;transition:box-shadow .25s ease,transform .15s ease;font-family:inherit}' +
    '.bac-notif-btn:hover{box-shadow:0 0 14px var(--accent-glow,rgba(26,255,102,.4))}' +
    '.bac-notif-btn:active{transform:scale(.94)}' +
    '.bac-notif-badge{position:absolute;top:-6px;left:-6px;min-width:18px;height:18px;padding:0 4px;' +
    'border-radius:999px;background:var(--danger,#ff4d4d);color:#fff;font-size:10.5px;font-weight:bold;' +
    'display:none;align-items:center;justify-content:center;direction:ltr}' +
    '.bac-notif-badge.show{display:flex}' +
    '.bac-notif-panel{position:fixed;top:64px;left:14px;right:14px;max-width:380px;margin-inline-start:auto;' +
    'background:var(--card-bg,#161616);border:1.5px solid var(--border,#1aff66);border-radius:16px;' +
    'box-shadow:0 16px 40px rgba(0,0,0,.35);z-index:4200;max-height:70vh;overflow-y:auto;display:none;' +
    'opacity:0;transform:translateY(-8px);transition:opacity .2s ease,transform .2s ease}' +
    '.bac-notif-panel.open{display:block;opacity:1;transform:translateY(0)}' +
    '.bac-notif-head{padding:12px 16px;font-weight:bold;color:var(--accent,#1aff66);font-size:13.5px;' +
    'border-bottom:1px solid var(--empty-border,#333)}' +
    '.bac-notif-item{display:block;padding:13px 16px;border-bottom:1px dashed var(--empty-border,#333);' +
    'color:var(--text,#fff);text-decoration:none;font-size:13px;line-height:1.8;cursor:pointer;' +
    'transition:background-color .2s ease}' +
    '.bac-notif-item:last-child{border-bottom:none}' +
    '.bac-notif-item:hover{background:var(--accent-glow,rgba(26,255,102,.15))}' +
    '.bac-notif-item.unread{background:var(--featured-tint,#0f2b1a)}' +
    '.bac-notif-item strong{display:block;color:var(--accent,#1aff66);margin-bottom:3px;font-size:12.5px}' +
    '.bac-notif-item small{display:block;color:var(--footer-text,#888);margin-top:5px;font-size:11px}' +
    '.bac-notif-empty{padding:26px 16px;text-align:center;color:var(--footer-text,#888);font-size:13px}' +
    /* ── لافتة تذكير الدراسة لاحقًا (تظهر ثانيتين فقط) ── */
    '.bac-study-banner-host{position:fixed;top:64px;left:0;right:0;display:flex;justify-content:center;' +
    'z-index:4300;pointer-events:none;padding:0 14px}' +
    '.bac-study-banner{pointer-events:auto;cursor:pointer;max-width:420px;width:100%;display:flex;' +
    'align-items:center;gap:10px;background:var(--card-bg,#161616);border:1.5px solid var(--accent,#1aff66);' +
    'color:var(--text,#fff);border-radius:14px;padding:12px 14px;box-shadow:0 14px 34px rgba(0,0,0,.35);' +
    'opacity:0;transform:translateY(-10px);transition:opacity .25s ease,transform .25s ease;font-size:13px;' +
    'line-height:1.7}' +
    '.bac-study-banner.show{opacity:1;transform:translateY(0)}' +
    '.bac-study-banner .bac-study-banner-icon{font-size:19px;flex-shrink:0}' +
    '.bac-study-banner strong{display:block;color:var(--accent,#1aff66);font-size:12.5px;margin-bottom:2px}';
  document.head.appendChild(style);
}

/* ═══════════ لافتة تذكير الدراسة لاحقًا ═══════════ */
var bannerTimer = null;
function showStudyBanner(n, onOpen) {
  var host = document.getElementById('bacStudyBannerHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'bacStudyBannerHost';
    host.className = 'bac-study-banner-host';
    document.body.appendChild(host);
  }
  host.innerHTML = '';
  var box = document.createElement('div');
  box.className = 'bac-study-banner';
  box.innerHTML =
    '<span class="bac-study-banner-icon">📚</span>' +
    '<span><strong>تذكير بالدراسة</strong>' + esc(n.body || n.title || 'لديك صفحة أردت متابعتها لاحقًا') + '</span>';
  box.addEventListener('click', function () { onOpen(); hideStudyBanner(); });
  host.appendChild(box);
  /* دورة إطار لضمان تطبيق الانتقال (transition) قبل إضافة show */
  requestAnimationFrame(function () { box.classList.add('show'); });
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(hideStudyBanner, 2000);
}
function hideStudyBanner() {
  var host = document.getElementById('bacStudyBannerHost');
  if (!host) return;
  var box = host.querySelector('.bac-study-banner');
  if (box) box.classList.remove('show');
}

function init(ctx) {
  if (!ctx || !ctx.db || !ctx.me) return;
  var topBar = document.getElementById('topBar');
  if (!topBar) return;

  ensureStyles();

  /* الزر يُنشأ مبكرًا من script.js (لثبات ترتيب الشريط)؛ نُنشئه هنا فقط إن لم يوجد */
  var btn = document.getElementById('bacNotifBtn');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'bacNotifBtn';
    btn.className = 'bac-notif-btn';
    btn.setAttribute('aria-label', 'النشاطات');
    btn.title = 'النشاطات';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a2 2 0 0 0 3.4 0"/></svg><span class="bac-btn-label">النشاطات</span><span class="bac-notif-badge" id="bacNotifBadge">0</span>';
    topBar.appendChild(btn);
  }

  var panel = document.createElement('div');
  panel.className = 'bac-notif-panel';
  panel.id = 'bacNotifPanel';
  panel.innerHTML = '<div class="bac-notif-head">النشاطات</div><div class="bac-notif-empty">لا توجد إشعارات بعد</div>';
  document.body.appendChild(panel);

  var open = false;
  function closePanel() { open = false; panel.classList.remove('open'); }
  function togglePanel() { open = !open; panel.classList.toggle('open', open); }

  btn.addEventListener('click', function (e) { e.stopPropagation(); togglePanel(); });
  document.addEventListener('click', function (e) {
    if (!open) return;
    if (panel.contains(e.target) || btn.contains(e.target)) return;
    closePanel();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });

  var badge = document.getElementById('bacNotifBadge');

  /* فتح إشعار: يُصبح مقروءًا، ثم الانتقال إلى رابطه إن وُجد — نفس
     السلوك المستخدم سواء فُتح من اللوحة أو من اللافتة، بلا ازدواجية. */
  function openNotification(n) {
    if (!n.read && !n.virtual) {
      ctx.db.collection('notifications').doc(n.id).update({ read: true }).catch(function () {});
    }
    closePanel();
    if (!n.link) return;
    /* ملفات PDF تُفتح داخل قارئ الموقع بدل رابط الملف المستقل */
    if (isPdf(n.link) && window.bacOpenReader) {
      var name = n.readerTitle || 'موضوع محفوظ';
      window.bacOpenReader({ type: 'pdf', src: absoluteUrl(n.link, n.pageUrl), title: name, fileName: name + '.pdf', fromNotif: true });
      return;
    }
    var target = resolveLink(n.link);
    if (n.newTab) { window.open(target, '_blank'); return; }
    /* رابط داخل الصفحة الحالية (مثل #post-xxx داخل المنتدى): لا إعادة تحميل، فقط تحريك الـ hash */
    try {
      var u = new URL(target, location.href);
      if (u.origin === location.origin && u.pathname === location.pathname && u.hash) {
        if (location.hash === u.hash) window.dispatchEvent(new Event('hashchange'));
        else location.hash = u.hash;
        return;
      }
    } catch (e) { /* ننتقل بالطريقة العادية */ }
    window.location.href = target;
  }

  /* ═══════════ الإشعارات المؤجلة: تظهر بعد مدة من خروج المستخدم من الصفحة المحفوظة ═══════════ */
  var PENDING_KEY = 'obtiko_sl_pending';
  var DELAY_MS = 30 * 60 * 1000; /* ← غيّر الرقم 30 (دقائق) لتغيير المدة */
  function loadPending() {
    try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function savePending(m) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function curPath() { return location.pathname.replace(/\/+$/, '') || '/'; }

  function checkPending() {
    var m = loadPending(), changed = false, now = Date.now();
    Object.keys(m).forEach(function (nid) {
      var e = m[nid];
      if (e.leftAt == null && e.path !== curPath()) { e.leftAt = now; changed = true; }
      if (e.leftAt != null && now - e.leftAt >= DELAY_MS) {
        delete m[nid]; changed = true;
        ctx.db.collection('notifications').doc(nid).update({ read: false }).then(function () {
          var n = formatReminder({ id: nid, type: 'study_reminder', read: false, body: e.body, link: e.link, newTab: e.newTab });
          showStudyBanner(n, function () { openNotification(n); });
        }).catch(function () {});
      }
    });
    if (changed) savePending(m);
  }
  window.addEventListener('pagehide', function () {
    var m = loadPending(), c = false;
    Object.keys(m).forEach(function (k) {
      if (m[k].leftAt == null && m[k].path === curPath()) { m[k].leftAt = Date.now(); c = true; }
    });
    if (c) savePending(m);
  });
  checkPending();
  setInterval(checkPending, 20000);

  /* مصدران للسجل: مجموعة notifications (الحقيقية) + مجموعة savedLessons
     (عناصر الدراسة لاحقًا). السبب: كتابة إشعار الحفظ في notifications قد تُرفض
     من Security Rules فتُبتلع بصمت، بينما الحفظ نفسه في savedLessons ينجح؛
     لذلك يُعرض كل عنصر محفوظ في السجل دائمًا حتى لو تعذّر إنشاء إشعاره. */
  var realItems = [];
  var savedItems = [];

  /* معرّف العنصر المحفوظ: من savedId أو من معرّف الإشعار sl_<docId>_<count> */
  function savedIdOf(n) {
    var m = /^sl_(.+)_\d+$/.exec(n.id || '');
    return n.savedId || (m ? m[1] : null);
  }

  /* يعيد كتابة تذكير الحفظ (حتى الإشعارات القديمة المخزنة في Firestore) */
  function formatReminder(n) {
    var id = savedIdOf(n);
    var d = savedItems.filter(function (x) { return x.id === id; })[0];
    if (!d) {
      if (n.type !== 'study_reminder' || !n.body) return n;
      return Object.assign({}, n, { body: n.body.replace(/^\s*(?:ما\s*تنساش|لا\s*تنس|لم\s*تنس)[^:：]*[:：]?/, 'لقد قمت بحفظ:').replace(/\s*[—–]\s*/g, ' - ') });
    }
    var text = describeSaved(d);
    return Object.assign({}, n, {
      body: 'لقد قمت بحفظ: ' + text,
      readerTitle: text,
      pageUrl: d.pageUrl || d.lessonUrl || '',
      link: (d.kind === 'topic' ? d.targetUrl : (d.pageUrl || d.lessonUrl)) || n.link
    });
  }

  function renderPanel() {
    var seen = {};
    realItems.forEach(function (n) { var id = savedIdOf(n); if (id) seen[id] = true; });

    var virtual = savedItems.filter(function (d) { return !seen[d.id]; }).map(function (d) {
      var isTopic = d.kind === 'topic';
      return {
        id: 'saved_' + d.id,
        virtual: true,
        read: true,
        type: 'study_reminder',
        title: '📚 تذكير بالدراسة',
        savedId: d.id,
        link: isTopic ? (d.targetUrl || '') : (d.pageUrl || d.lessonUrl || ''),
        newTab: isTopic,
        createdAt: d.createdAt
      };
    });

    var items = realItems.concat(virtual)
      .map(formatReminder)
      .sort(function (a, b) { return ts(b.createdAt) - ts(a.createdAt); })
      .slice(0, 30);

    var unread = realItems.filter(function (n) { return !n.read; }).length;
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.classList.toggle('show', unread > 0);

    var head = '<div class="bac-notif-head">النشاطات</div>';
    if (!items.length) {
      panel.innerHTML = head + '<div class="bac-notif-empty">لا توجد إشعارات بعد</div>';
    } else {
      panel.innerHTML = head;
      items.forEach(function (n) {
        var el = document.createElement('div');
        el.className = 'bac-notif-item' + (n.read ? '' : ' unread');
        el.innerHTML =
          '<strong>' + esc(n.title || 'إشعار') + '</strong>' +
          (n.body ? esc(n.body) : '') +
          '<small>' + fmtDate(ts(n.createdAt)) + '</small>';
        el.addEventListener('click', function () { openNotification(n); });
        panel.appendChild(el);
      });
    }
    return items;
  }

  /* مستمع مشترك (firebase-shared.js): يتقاسمه study-later.js وصفحة «الدراسة لاحقًا»
     بدل فتح اتصال منفصل لكل واحد. الرجوع إلى onSnapshot المباشر احتياطي فقط. */
  function listen(name, next, error) {
    if (window.BacFirebase && window.BacFirebase.subscribe) {
      return window.BacFirebase.subscribe(name, ctx, next, error);
    }
    var q = ctx.db.collection(name).where('uid', '==', ctx.me.uid);
    if (name === 'notifications') q = q.limit(100);
    return q.onSnapshot(next, error);
  }

  listen('notifications', function (qs) {
      /* الترتيب على العميل: الجمع بين where(uid) وorderBy(createdAt) كان يتطلب
         فهرسًا مركّبًا في Firestore، وبدونه يفشل الاستماع بصمت فلا يظهر أي إشعار. */
      realItems = qs.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      var items = renderPanel();

      /* لافتة تذكير «الدراسة لاحقًا» (ثانيتان فقط، أقصاه 3 مرات لكل
         تذكير) — لا تشمل إشعارات ردود المنتدى (forum_reply) إطلاقًا. */
      var reminder = items.find(function (n) {
        /* لافتة واحدة فقط: study-later.js يعرض لافتته بعدّاده الخاص، فلا نكررها هنا */
        return !n.virtual && n.type === 'study_reminder' && !n.read && !bannerHandledThisLoad[n.id] && !window.BacStudyLater;
      });
      if (reminder) {
        var counts = loadBannerCounts();
        var shown = counts[reminder.id] || 0;
        bannerHandledThisLoad[reminder.id] = true; /* مرة واحدة فقط لكل تحميل صفحة */
        if (shown < 3) {
          counts[reminder.id] = shown + 1;
          saveBannerCounts(counts);
          showStudyBanner(reminder, function () { openNotification(reminder); });
        }
      }
    }, function (err) {
      console.error('[Obtiko][الإشعارات] تعذّر تحميل الإشعارات (على الأغلب Security Rules)', err);
    });

  listen('savedLessons', function (qs) {
      savedItems = qs.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      renderPanel();
    }, function (err) {
      console.error('[Obtiko][الإشعارات] تعذّر قراءة العناصر المحفوظة', err);
    });
}

window.BacNotifications = { init: init, describe: describeSaved };
})();
