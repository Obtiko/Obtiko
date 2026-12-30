/* Obtiko — service-worker.js : العمل بدون إنترنت.
   رقم الإصدار يأتي من BAC_VER في script.js (المكان الوحيد الذي يُغيَّر). */
var V = new URL(self.location.href).searchParams.get('v') || '0';
var RUN = 'obtiko-run-1';      /* الصفحات والملفات: يبقى بين الإصدارات ويتحدّث */
var PDFS = 'obtiko-pdfs';      /* ما حفظه المستخدم بنفسه: لا يُحذف أبدًا */

var PAGES = ['/', '/offline', '/chat', '/library', '/guidance', '/calculator', '/play', '/privacy', '/settings', '/add-files',
  '/study-later', '/submit-summary', '/Branches/1_math', '/Branches/1_science', '/Branches/1_technical', '/Branches/1_economy'];
var SHELL = ('style.css background.css script.js calculator.js library.js library-books.js add-files.js submit-summary.js ' +
  'favicon.png favicon.ico apple-touch-icon.png icon-192.png icon-512.png badge-v2.png manifest.json assets/logo.png assets/logo2.png assets/bismillah.png')
  .split(' ').map(function (f) { return '/' + f; });
/* ملفات يحمّلها script.js برقم الإصدار */
var LAZY = ('emoji-icons background icons reader firebase-shared notifications study-later nature-sounds sci-calc ' +
  'physics-banners translate feedback-poll pwa reminders offline settings').split(' ').map(function (f) { return '/' + f + '.js?v=' + V; });
var FB = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
var CDN = [FB + 'app-compat.js', FB + 'auth-compat.js', FB + 'firestore-compat.js', FB + 'storage-compat.js',
  PDFJS + 'pdf.min.js', PDFJS + 'pdf.worker.min.js'];
var CDN_HOSTS = ['www.gstatic.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

/* مفتاح موحّد: Cloudflare يحذف ‎.html، ونُبقي ‎?c= ونتجاهل وسائط التتبع */
function key(u) {
  var x = new URL(u, self.location.origin);
  x.hash = '';
  if (x.origin === self.location.origin && (/\.html$/i.test(x.pathname) || !/\.[a-z0-9]+$/i.test(x.pathname))) {
    x.pathname = x.pathname.replace(/\.html$/i, '').replace(/\/index$/, '/');
    ['v', 'bacResume', 'bacUnit', 'welcome', 'u'].forEach(function (p) { x.searchParams.delete(p); });
  }
  return x.href;
}
function get(url) {
  var same = new URL(url, self.location.origin).origin === self.location.origin;
  return fetch(url, same ? { cache: 'no-cache' } : { mode: 'cors', credentials: 'omit' });
}
function put(url, res) {
  if (!res || res.status !== 200) return Promise.resolve();
  var copy = res.clone();
  /* المتصفح يرفض تقديم استجابة مُعاد توجيهها لصفحة، فننظّفها */
  if (copy.redirected) copy = new Response(copy.body, { status: 200, headers: copy.headers });
  return caches.open(RUN).then(function (c) { return c.put(key(url), copy); }).catch(function () {});
}
function find(url, loose) {
  return caches.open(RUN).then(function (c) {
    return c.match(key(url), { ignoreVary: true }).then(function (hit) {
      return hit || (loose ? c.match(key(url), { ignoreVary: true, ignoreSearch: true }) : undefined);
    });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(Promise.all(PAGES.concat(SHELL, LAZY, CDN).map(function (u) {
    return get(u).then(function (r) { return put(u, r); }).catch(function () {});
  })).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('obtiko-shell-') === 0; })
      .map(function (k) { return caches.delete(k); }));
  }).then(refreshCode).then(function () { return self.clients.claim(); }));
});

/* عند إصدار جديد: جدّد كل الصفحات وملفات الكود المحفوظة (الصور و PDF تبقى) */
function refreshCode() {
  return caches.open(RUN).then(function (c) {
    return c.keys().then(function (reqs) {
      return Promise.all(reqs.map(function (q) {
        var u = new URL(q.url);
        if (u.origin !== self.location.origin) return;
        /* نسخ الإصدارات القديمة تُحذف */
        if (u.searchParams.has('v') && u.searchParams.get('v') !== V) return c.delete(q);
        if (/\.[a-z0-9]+$/i.test(u.pathname) && !/\.(js|css|json|html)$/i.test(u.pathname)) return;
        return get(q.url).then(function (r) { return put(q.url, r); }).catch(function () {});
      }));
    });
  }).catch(function () {});
}

/* الصفحات: الشبكة أولًا (مع مهلة إن وُجدت نسخة)، ثم المحفوظ، ثم صفحة «بدون اتصال» */
function page(e) {
  var url = e.request.url;
  var net = fetch(e.request).then(function (res) {
    e.waitUntil(put(url, res));
    return res;
  });
  e.waitUntil(net.catch(function () {}));
  return find(url).then(function (hit) {
    if (!hit) return net;
    var slow = new Promise(function (r) { setTimeout(function () { r(hit); }, 4000); });
    return Promise.race([net.then(function (r) { return r.status >= 500 ? hit : r; }), slow]);
  }).catch(function () {
    return find(url, true).then(function (hit) {
      return hit || Response.redirect('/offline?u=' + encodeURIComponent(url), 302);
    });
  });
}

/* الملفات: من المحفوظ فورًا ثم تحديث في الخلفية. fixed = رابط بإصدار ثابت (CDN) */
function asset(e, fixed) {
  var url = e.request.url;
  return find(url).then(function (hit) {
    if (hit && fixed) return hit;
    var net = get(url).then(function (res) {
      e.waitUntil(put(url, res));   /* التخزين لا يؤخّر الاستجابة */
      return res;
    });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net.catch(function () {
      return find(url, true).then(function (old) { return old || fetch(e.request); });
    });
  });
}

/* PDF: لا يُخزَّن تلقائيًا. المحفوظ يُقدَّم مع دعم HEAD و Range */
function pdf(req) {
  return caches.open(PDFS).then(function (c) { return c.match(req.url, { ignoreVary: true }); }).then(function (hit) {
    if (!hit) return fetch(req);
    return hit.blob().then(function (b) {
      var h = { 'Content-Type': 'application/pdf', 'Accept-Ranges': 'bytes', 'Content-Length': String(b.size) };
      if (req.method === 'HEAD') return new Response(null, { headers: h });
      var m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
      if (!m || (!m[1] && !m[2])) return new Response(b, { headers: h });
      var start = m[1] ? +m[1] : Math.max(0, b.size - +m[2]);
      var end = m[1] && m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
      if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + b.size } });
      h['Content-Length'] = String(end - start + 1);
      h['Content-Range'] = 'bytes ' + start + '-' + end + '/' + b.size;
      return new Response(b.slice(start, end + 1), { status: 206, headers: h });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' && req.method !== 'HEAD') return;
  /* طلبات التحقق من التحديث تذهب إلى الشبكة مباشرة */
  if (req.cache === 'no-store' || url.pathname === '/version.json') return;
  if (/\.pdf$/i.test(url.pathname)) { e.respondWith(pdf(req)); return; }
  if (req.method !== 'GET' || req.headers.has('range')) return;
  var same = url.origin === self.location.origin;
  if (same && /^\/admin/.test(url.pathname)) return;
  if (same && req.mode === 'navigate') e.respondWith(page(e));
  else if (same) e.respondWith(asset(e));
  else if (CDN_HOSTS.indexOf(url.hostname) !== -1) e.respondWith(asset(e, true));
  else if (url.hostname === 'obtiko.github.io' && req.destination === 'image') e.respondWith(asset(e));
});

/* بعد فتح أي صفحة: احفظها مع سكربتاتها وكل صورها (حتى التي لم تُعرض بعد) */
function savePage(url, lite) {
  if (/\/(admin|offline)/.test(new URL(url).pathname)) return Promise.resolve();
  return find(url).then(function (hit) {
    return hit || get(url).then(function (r) { return put(url, r).then(function () { return find(url); }); });
  }).then(function (res) { return res && res.text(); }).then(function (html) {
    if (!html) return;
    var re = /<(?:img|script)\b[^>]*?\ssrc=["']([^"']+)["']|<link\b[^>]*?\shref=["']([^"']+\.(?:css|png|ico|json)(?:\?[^"']*)?)["']/gi;
    var list = [], m;
    while ((m = re.exec(html))) {
      var u;
      try { u = new URL(m[1] || m[2], key(url)); } catch (err) { continue; }
      if (lite && /\.(png|jpe?g|webp|gif|svg)$/i.test(u.pathname)) continue;
      if (u.origin === self.location.origin || CDN_HOSTS.indexOf(u.hostname) !== -1) list.push(u.href);
    }
    return list.reduce(function (p, a) {
      return p.then(function () { return find(a); }).then(function (have) {
        if (!have) return get(a).then(function (r) { return put(a, r); });
      }).catch(function () {});
    }, Promise.resolve());
  }).catch(function () {});
}
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'page') e.waitUntil(savePage(d.url, d.lite));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  if (event.action === 'later') return;
  var url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) return list[i].focus().then(function (c) { if (c && 'navigate' in c) return c.navigate(url); });
    }
    return self.clients.openWindow(url);
  }));
});

/* ───── تذكيرات الدراسة ───── */
var REMINDERS = [
  'واش راك؟ قريت اليوم ولا مزال؟ 👀',
  'اضرب طلة على الملخصات.',
  'ياك ما نسيتش بلي عندك باك؟😑',
  'نوض تقرا بلا ما نوصيك.',
  'واش من عذر عندك اليوم؟ 😒',
  'غير نص ساعة، ما طلبناش بزاف.',
  'وين راك غابر علينا؟🙄',
  'واش بيها القراية اليوم؟😑',
  'نتا ثاني كل يوم تقول غدوة؟',
  'ارواح تقرا، مابقاش بزاف.',
  'اليوم قراية ولا راحة كالعادة؟ 😒',
  'ياو غير ابدا، ومن بعد ساهلة.',
  'مازال ما فتحتش الكراس؟',
  'حط التيليفون ومد يدك للكراس.',
  'واش رايك تحل موضوع اليوم؟🤓',
  'ياك تفاهمنا تقرا اليوم؟ 😢',
  'رانا نفكروك برك، ما تزعفش.🥲',
  'الباك يقرب ونتا تزيد ترقد. 😑',
  'دير طلة على دروسك.',
  'ما تخليش كلش لليلة الامتحان.',
  'واش بيك؟ يخي كنت ناوي تقرا اليوم 🙄',
  'ربع ساعة قراية، تقدر عليها؟',
  'نوض قبل ما يروح النهار.',
  'كمل وين حبست البارح.',
  'رانا نستناو فيك. 👀',
  'ما تقوليش مزال ما بديتش!',
  'خلي التلفون يرتاح منك شوية.',
  'كون قريت قد ما تقلب في التيليفون مشي خير؟...',
  'أرواح نراجعو حاجة خفيفة.',
  'واش، نحلو تمرين؟ 😉',
  'ياك راك حاب تجيب الباك؟',
  'ماشي لازم تقرا كلش، المهم ابدا.',
  'بركاك من التخطيط وابدا تقرا.',
  'القهوة واجدة؟ يلا نقراو. ☕',
  'نهار آخر راح يفوت، رد بالك.',
  'راك حافظ الريلز كثر من الدروس.😑',
  'لازم اليوم....ماكانش غدوة.',
  'حل تمرين وروح كمل رقادك. 🫩',
  'قلت نفكرك قبل ما تنسى. 😑',
  'واش حوال الرياضيات معاك؟',
  'دير علينا طلة، طولت الغيبة.',
  'ما تستناش حتى تجيك الرغبة باش تقرا.',
  'واش راك تستنى؟ الأستاذ يجي للدار؟',
  'نوض تقرا، ربي يفتح عليك. 🥲',
  'غير بيناتنا، راك تقرا صح؟',
  'ما تخليش الدروس يتراكمو عليك.',
  'يخي قلت غير خمس دقايق في التيليفون؟',
  'اقرا شوية باش ترقد مرتاح.',
  'ما نسيناكش، بصح نتا نسيتنا. 🥲',
  'خلاص ما نزيدوش نقلقوك، بصح روح تقرا.'
];

/* كيس عشوائي: لا تتكرر رسالة حتى تظهر كلها */
function nextReminder() {
  return caches.open('obtiko-remind').then(function (c) {
    return c.match('/__remind').then(function (r) { return r ? r.json() : {}; }).then(function (s) {
      var bag = s.bag || [];
      if (!bag.length) {
        bag = REMINDERS.map(function (_, i) { return i; });
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t;
        }
        if (bag[bag.length - 1] === s.last) bag.reverse();
      }
      var n = bag.pop();
      return c.put('/__remind', new Response(JSON.stringify({ bag: bag, last: n })))
        .then(function () { return REMINDERS[n]; });
    });
  });
}
function showReminder() {
  return nextReminder().then(function (text) {
    return self.registration.showNotification('Obtiko', {
      body: text, badge: '/badge-v2.png', tag: 'obtiko-remind', renotify: true,
      dir: 'rtl', lang: 'ar', vibrate: [120, 60, 120], data: { url: './' },
      actions: [{ action: 'go', title: 'يلا نقرا 📚' }, { action: 'later', title: 'مشي ذرك' }]
    });
  });
}
self.addEventListener('push', function (e) { e.waitUntil(showReminder()); });
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'remind-test') e.waitUntil(showReminder());
});
