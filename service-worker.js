/* ============================================================
   Obtiko — service-worker.js
   Service Worker بسيط يهدف بشكل أساسي لتمكين خاصية "تثبيت الموقع"
   (PWA Install)، مع تخزين مؤقت خفيف لأصول الواجهة الأساسية فقط
   (لا يخزن أي صفحات دروس أو ملفات PDF لتفادي استهلاك المساحة).
   ============================================================ */

/* رقم الإصدار يأتي من رابط التسجيل (service-worker.js?v=رقم) الذي يبنيه script.js
   من المتغير BAC_VER — هو المكان الوحيد الذي يُغيَّر فيه الرقم. */
var APP_VER = (new URLSearchParams(self.location.search)).get('v') || '0';
var CACHE_NAME = 'obtiko-shell-v' + APP_VER;
var CORE_ASSETS = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './manifest.json'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(CORE_ASSETS).catch(function () {
                /* في حال تعذر تخزين أحد الأصول لا نمنع التثبيت */
            });
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.filter(function (key) { return key !== CACHE_NAME; })
                    .map(function (key) { return caches.delete(key); })
            );
        })
    );
    self.clients.claim();
});

/* استراتيجية Network First مع رجوع للـ Cache فقط لأصول الواجهة الأساسية،
   وترك أي طلب آخر (صفحات الدروس، الصور، ملفات PDF...) يمر مباشرة للشبكة
   دون أي تعديل، حتى لا يؤثر على سلوك الموقع الحالي. */
self.addEventListener('fetch', function (event) {
    if (event.request.method !== 'GET') return;

    var url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    var isCoreAsset = CORE_ASSETS.some(function (asset) {
        return url.pathname.endsWith(asset.replace('./', '/')) || url.pathname === '/' ;
    });

    /* ملفات التصميم والسكربتات والخطوط وصور assets/: تُعرض فورًا من الكاش وتُحدَّث في الخلفية */
    var dest = event.request.destination;
    var isStatic = dest === 'style' || dest === 'script' || dest === 'font' ||
        (dest === 'image' && url.pathname.indexOf('/assets/') !== -1);
    if (!isCoreAsset && isStatic) {
        event.respondWith(
            caches.open(CACHE_NAME).then(function (cache) {
                return cache.match(event.request).then(function (hit) {
                    var net = fetch(event.request).then(function (res) {
                        if (res && res.status === 200) cache.put(event.request, res.clone());
                        return res;
                    }).catch(function () { return hit; });
                    return hit || net;
                });
            })
        );
        return;
    }

    if (!isCoreAsset) return;

    event.respondWith(
        fetch(event.request).then(function (response) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
            return response;
        }).catch(function () {
            return caches.match(event.request);
        })
    );
});

/* فتح الرابط المطلوب عند الضغط على تنبيه الجهاز (ردود المنتدى / تذكيرات الدراسة) */
self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    var url = (event.notification.data && event.notification.data.url) || './index.html';
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            for (var i = 0; i < list.length; i++) {
                if ('focus' in list[i]) {
                    return list[i].focus().then(function (c) { if (c && 'navigate' in c) return c.navigate(url); });
                }
            }
            return self.clients.openWindow(url);
        })
    );
});
