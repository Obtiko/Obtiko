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

/* ───── التنزيل للقراءة دون إنترنت ───── */
if (!window.caches) return;
function abs(u) { return new URL(u, location.href).href.split('#')[0]; }
/* ملفات PDF في مخزن دائم، والصور في مخزن الموقع الذي يقرأ منه service-worker */
function store(u) { return caches.open(/\.pdf($|\?)/i.test(u) ? PDFS : 'obtiko-run-1'); }
window.BacOffline = {
  has: function (urls) {
    return Promise.all(urls.map(function (u) {
      u = abs(u);
      return store(u).then(function (c) { return c.match(u, { ignoreVary: true }); });
    })).then(function (hits) { return hits.every(Boolean); });
  },
  save: function (urls) {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    return urls.reduce(function (p, u) {
      u = abs(u);
      return p.then(function () { return store(u); }).then(function (c) {
        return c.match(u, { ignoreVary: true }).then(function (hit) {
          return hit || fetch(u).then(function (r) {
            if (r.status !== 200) throw new Error('http');
            /* ملف مفقود قد يرجع صفحة HTML برمز 200: لا نحفظها كأنها الملف */
            if (/text\/html/i.test(r.headers.get('content-type') || '')) throw new Error('missing');
            return c.put(u, r);
          });
        });
      });
    }, Promise.resolve());
  },
  remove: function (urls) {
    return Promise.all(urls.map(function (u) {
      u = abs(u);
      return store(u).then(function (c) { return c.delete(u, { ignoreVary: true }); });
    }));
  }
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

/* ───── التحديث الإجباري للتطبيق المثبّت ─────
   لنشر تحديث: غيّر BAC_VER في script.js ونفس الرقم في version.json */
(function () {
'use strict';
if (window.__bacUpdate || /\/admin/.test(location.pathname)) return;
window.__bacUpdate = true;
return; /* التحديث الإجباري معطّل: احذف هذا السطر لإعادة تفعيله */

var current = Number(new URL(document.currentScript.src).searchParams.get('v'));
var installed = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) {
  return window.matchMedia('(display-mode: ' + m + ')').matches;
});
if (!installed || !current || !('serviceWorker' in navigator) || !window.caches) return;

var WAIT = 5;                 /* ثوانٍ قبل بدء التحديث تلقائيًا */
var box, btn, later, note, countdown, latest, busy = false, skipped = false;

function check() {
  if (box || skipped || !navigator.onLine) return;
  fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (d && Number(d.version) > current && !box) { latest = Number(d.version); show(); }
    })
    .catch(function () {});
}

function show() {
  var st = document.createElement('style');
  st.textContent =
    '.bac-up{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;padding:16px;background:rgba(0,0,0,.8);direction:rtl}' +
    '.bac-up-card{width:100%;max-width:420px;margin-bottom:env(safe-area-inset-bottom,0px);padding:24px 20px;border-radius:22px;border:2px solid var(--accent,#1aff66);background:var(--card-bg,#161616);color:var(--text,#fff);text-align:center}' +
    '.bac-up h2{font-size:21px;margin-bottom:8px;color:var(--accent,#1aff66)}' +
    '.bac-up p{font-size:14.5px;line-height:1.9;margin-bottom:16px}' +
    '.bac-up button{display:block;width:100%;padding:14px;border-radius:13px;border:0;font-family:inherit;font-size:16px;font-weight:bold;cursor:pointer;background:var(--accent,#1aff66);color:#000}' +
    '.bac-up button:disabled{opacity:.6;cursor:wait}' +
    '.bac-up button.bac-up-later{margin-top:8px;background:transparent;color:var(--text,#fff)}' +
    '.bac-up [hidden]{display:none}';
  document.head.appendChild(st);

  box = document.createElement('div');
  box.className = 'bac-up';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'bacUpTitle');
  box.innerHTML =
    '<div class="bac-up-card"><h2 id="bacUpTitle">تحديث جديد متوفر</h2>' +
    '<p role="status"></p>' +
    '<button type="button">تحديث الآن</button>' +
    '<button type="button" class="bac-up-later" hidden>المتابعة بدون تحديث</button></div>';
  document.body.appendChild(box);
  document.body.style.overflow = 'hidden';
  note = box.querySelector('p');
  btn = box.querySelector('button');
  later = box.querySelector('.bac-up-later');
  btn.addEventListener('click', update);
  later.addEventListener('click', function () {
    skipped = true;
    box.remove(); box = null;
    document.body.style.overflow = '';
  });
  btn.focus();

  /* إن جُرّب هذا الإصدار تلقائيًا من قبل فلا نكرّر، تفاديًا لحلقة إعادة تحميل */
  var tried = false;
  try { tried = sessionStorage.getItem('obtiko_up_tried') === String(latest); } catch (e) {}
  if (tried) { note.textContent = 'اضغط الزر لإكمال التحديث.'; later.hidden = false; return; }

  var left = WAIT;
  function tick() {
    note.textContent = 'يجب تحديث التطبيق للمتابعة. يبدأ التحديث تلقائيًا بعد ' + left + ' ثوانٍ.';
    if (left-- <= 0) update();
  }
  countdown = setInterval(tick, 1000);
  tick();
}

function activate() {
  return navigator.serviceWorker.register('/service-worker.js?v=' + latest, { updateViaCache: 'none' }).then(function (reg) {
    var sw = reg.installing || reg.waiting || reg.active;
    if (sw.state === 'activated') return;
    return new Promise(function (resolve, reject) {
      sw.addEventListener('statechange', function () {
        if (sw.state === 'activated') resolve();
        if (sw.state === 'redundant') reject(new Error('sw'));
      });
    });
  });
}

/* نتأكد أن script.js الجديد وصل فعلًا ثم نحفظه */
function freshScript() {
  return fetch('/script.js?t=' + Date.now(), { cache: 'no-store' }).then(function (res) {
    if (!res.ok) throw new Error('http');
    return res.clone().text().then(function (code) {
      var m = /BAC_VER = '(\d+)'/.exec(code);
      if (!m || Number(m[1]) < latest) throw new Error('old');
      return res;
    });
  });
}

function update() {
  if (busy) return;
  busy = true;
  clearInterval(countdown);
  btn.disabled = true;
  later.hidden = true;
  note.textContent = 'جارٍ التحديث… لا تغلق التطبيق.';
  try { sessionStorage.setItem('obtiko_up_tried', String(latest)); } catch (e) {}

  var timeout = new Promise(function (_, reject) { setTimeout(function () { reject(new Error('timeout')); }, 60000); });
  var work = freshScript()
    .then(activate)
    .then(freshScript)
    .then(function (res) {
      return caches.open('obtiko-run-1').then(function (c) { return c.put(location.origin + '/script.js', res); });
    });

  Promise.race([work, timeout]).then(function () {
    location.reload();
  }).catch(function (err) {
    console.warn('[Obtiko] تعذّر التحديث', err);
    busy = false;
    btn.disabled = false;
    btn.textContent = 'إعادة المحاولة';
    later.hidden = false;
    note.textContent = 'لم يكتمل التحديث. تحقّق من الإنترنت ثم أعد المحاولة.';
  });
}

check();
document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
window.addEventListener('online', check);
setInterval(check, 15 * 60 * 1000);
})();
