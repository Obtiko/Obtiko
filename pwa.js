/* Obtiko — pwa.js : حفظ الصفحة المفتوحة، رسائل «بدون اتصال»، وحفظ ملفات PDF عبر زر «حفظ» */
(function () {
'use strict';
if (window.__bacPwa || /\/admin/.test(location.pathname)) return;
window.__bacPwa = true;
var PDFS = 'obtiko-pdfs';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(function (reg) {
    var send = function () {
      if (navigator.onLine && reg.active) reg.active.postMessage({
        type: 'page', url: location.href, lite: !!(navigator.connection && navigator.connection.saveData)
      });
    };
    if (window.requestIdleCallback) requestIdleCallback(send, { timeout: 5000 }); else setTimeout(send, 2000);
  });
  /* البحث عن تحديث كلما عاد المستخدم إلى التطبيق */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && navigator.onLine) navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update().catch(function () {}); });
  });
}

var box, timer;
function say(text) {
  if (!box) {
    box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;bottom:24px;left:14px;right:14px;max-width:420px;margin:auto;z-index:11200;padding:12px 18px;' +
      'border-radius:14px;border:2px solid var(--accent);background:var(--card-bg);color:var(--text);font-weight:bold;font-size:13.5px;line-height:1.7;text-align:center;direction:rtl';
    document.body.appendChild(box);
  }
  box.textContent = text;
  box.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(function () { box.hidden = true; }, 3800);
}

/* الصفحات التي تحتاج الإنترنت: رسالة ثابتة تظهر فقط عند انقطاعه */
var NEEDS = [
  [/\/chat(\.html)?$/, '.wrap', 'المنتدى يحتاج إلى الإنترنت. اتصل بالشبكة لقراءة المنشورات والرد.'],
  [/\/add-files(\.html)?$/, '.af-wrap', 'رفع الملفات يحتاج إلى الإنترنت. اتصل بالشبكة ثم أرسل ملفك.'],
  [/\/submit-summary(\.html)?$/, '.ss-wrap', 'رفع الملخص يحتاج إلى الإنترنت. اتصل بالشبكة ثم أرسل ملفك.'],
  [/\/study-later(\.html)?$/, '.sl-wrap', 'قائمتك المحفوظة تحتاج إلى الإنترنت لتحديثها.']
];
var note;
function status() {
  var off = !navigator.onLine;
  NEEDS.forEach(function (n) {
    var wrap = n[0].test(location.pathname) && document.querySelector(n[1]);
    if (!wrap) return;
    if (off && !note) {
      note = document.createElement('div');
      note.className = 'forum-error';
      note.textContent = n[2];
      wrap.insertBefore(note, wrap.firstChild);
      var loading = document.getElementById('forumLoading');
      if (loading) loading.style.display = 'none';
    } else if (!off && note) {
      note.textContent = 'عاد الاتصال. أعد تحميل الصفحة للمتابعة.';
    }
  });
}
window.addEventListener('offline', function () { status(); say('أنت غير متصل. الصفحات المحفوظة تعمل كالمعتاد.'); });
window.addEventListener('online', function () { status(); say('عاد الاتصال بالإنترنت.'); });
status();

document.addEventListener('click', function (e) {
  if (navigator.onLine || !e.target.closest) return;
  var t = e.target.closest('#postSubmit,[data-reply-submit],[data-report],[data-del],#afSubmitBtn,#ssSubmitBtn,#bacTlFab');
  if (!t) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  say(t.id === 'bacTlFab' ? 'المترجم يحتاج إلى الإنترنت.' : 'هذا الإجراء يحتاج إلى الإنترنت.');
}, true);

/* ───── ملفات PDF ───── */
if (!window.caches) return;
/* يستعملها زر «حفظ» في الموقع (study-later.js) */
window.BacPdf = {
  save: function (url) {
    if (!/\.pdf($|\?)/i.test(url)) return;
    if (!navigator.onLine) return say('اتصل بالإنترنت ليُحفظ الملف على جهازك.');
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    caches.open(PDFS).then(function (c) {
      return fetch(url).then(function (r) {
        if (r.status !== 200) throw new Error('http');
        return c.put(url, r);
      });
    }).then(function () { say('الموضوع جاهز للقراءة بدون إنترنت.'); })
      .catch(function () { say('لم يُحفظ الملف على الجهاز. تحقّق من الاتصال والمساحة.'); });
  },
  remove: function (url) { caches.open(PDFS).then(function (c) { return c.delete(url, { ignoreVary: true }); }); }
};
var open = window.bacOpenReader;
if (open) window.bacOpenReader = function (o) {
  if (!navigator.onLine && o && o.type !== 'images' && o.src) {
    caches.open(PDFS).then(function (c) { return c.match(new URL(o.src, location.href).href, { ignoreVary: true }); })
      .then(function (hit) { if (!hit) say('هذا الملف غير محفوظ على جهازك، وفتحه يحتاج إلى الإنترنت.'); });
  }
  return open(o);
};
})();
