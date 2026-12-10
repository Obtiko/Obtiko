/* ============================================================
   Obtiko — firebase-shared.js
   المكان الوحيد في الموقع الذي يحتوي على:
     1) إعدادات Firebase (نفس مشروع bacorbit-c5d67).
     2) تحميل مكتبات Firebase الناقصة فقط (تحميل كسول).
     3) هوية المستخدم (Anonymous Auth + وثيقة users/{uid} + توليد الاسم العشوائي).
        نفس الهوية في المنتدى ورفع الملخصات وإضافة الملفات والدراسة لاحقًا
        (نفس المتصفح ⇐ نفس UID).
     4) مستمع Firestore مشترك (subscribe): بدل أن تفتح الإشعارات والدراسة لاحقًا
        وصفحة «الدراسة لاحقًا» كلٌّ مستمعًا منفصلًا لنفس المجموعة، يُفتح مستمع واحد
        فقط ويتقاسمه الجميع (ويُغلق تلقائيًا عند انتهاء آخر مشترك).

   الاستعمال:
     BacFirebase.ready()                  → Promise<{firebase, auth, db, me}>
     BacFirebase.ready({storage:true})    → نفس ما سبق + ctx.storage
     BacFirebase.subscribe(name, ctx, onNext, onError) → دالة لإلغاء الاشتراك
         name: 'savedLessons' أو 'notifications' (مستندات المستخدم الحالي فقط)

   لا يُحمَّل أي شيء فعليًا إلا عند أول استدعاء لـ ready().
   صفحات المنتدى/رفع الملخص/إضافة ملفات/الدراسة لاحقًا تحمّل مكتبات Firebase
   بوسوم <script> خاصة بها؛ هذا الملف يكتشف ذلك ولا يحمّل شيئًا مرتين.
   ============================================================ */
(function () {
'use strict';
if (window.BacFirebase) return;

var firebaseConfig = {
  apiKey: "AIzaSyBgh1JW8IepmDe78jko33mnvaAU2af3-fw",
  authDomain: "bacorbit-c5d67.firebaseapp.com",
  databaseURL: "https://bacorbit-c5d67-default-rtdb.firebaseio.com",
  projectId: "bacorbit-c5d67",
  storageBucket: "bacorbit-c5d67.firebasestorage.app",
  messagingSenderId: "1047289657770",
  appId: "1:1047289657770:web:2d814fcde45978b17493d3",
  measurementId: "G-4J629GND42"
};

var CDN = "https://www.gstatic.com/firebasejs/10.12.2/";
var readyPromise = null;
var storagePromise = null;

function loadScript(src) {
  return new Promise(function (resolve, reject) {
    var existing = document.querySelector('script[src="' + src + '"]');
    if (existing) {
      if (existing.dataset.loaded === '1') { resolve(); return; }
      existing.addEventListener('load', function () { resolve(); });
      existing.addEventListener('error', reject);
      return;
    }
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () { s.dataset.loaded = '1'; resolve(); };
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

/* يحمّل فقط الوحدات الناقصة (app / auth / firestore) */
function ensureSdk() {
  var p = Promise.resolve();
  if (typeof firebase === 'undefined') p = loadScript(CDN + 'firebase-app-compat.js');
  return p.then(function () {
    var jobs = [];
    if (typeof firebase.auth !== 'function') jobs.push(loadScript(CDN + 'firebase-auth-compat.js'));
    if (typeof firebase.firestore !== 'function') jobs.push(loadScript(CDN + 'firebase-firestore-compat.js'));
    return Promise.all(jobs);
  });
}

/* توليد الاسم العشوائي «التلميذ1234» (كان مكررًا في أربعة أماكن) */
function genName(db) {
  function attempt(i) {
    var n = 'التلميذ' + (1000 + Math.floor(Math.random() * 9000));
    return db.collection('users').where('name', '==', n).limit(1).get().then(function (q) {
      if (q.empty) return n;
      if (i > 6) return 'التلميذ' + String(Date.now()).slice(-6);
      return attempt(i + 1);
    });
  }
  return attempt(0);
}

function boot() {
  if (readyPromise) return readyPromise;
  readyPromise = ensureSdk()
    .then(function () {
      if (!firebase.apps || !firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      var auth = firebase.auth();
      var db = firebase.firestore();
      return new Promise(function (resolve, reject) {
        var unsub = auth.onAuthStateChanged(function (user) {
          unsub();
          (user ? Promise.resolve(user) : auth.signInAnonymously().then(function (cred) { return cred.user; }))
            .then(function (user) {
              var uRef = db.collection('users').doc(user.uid);
              return uRef.get().then(function (snap) {
                if (snap.exists) {
                  var d = snap.data();
                  return { uid: user.uid, name: d.name, banned: !!d.banned };
                }
                return genName(db).then(function (name) {
                  return uRef.set({
                    name: name, banned: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                  }).then(function () { return { uid: user.uid, name: name, banned: false }; });
                });
              });
            }).then(resolve).catch(reject);
        }, reject);
      }).then(function (me) {
        return { firebase: firebase, auth: auth, db: db, me: me };
      });
    })
    .catch(function (err) {
      console.error('[Obtiko][Firebase] تعذّر تهيئة الاتصال', err);
      readyPromise = null;
      throw err;
    });
  return readyPromise;
}

/* Storage يُحمَّل فقط للصفحات التي ترفع ملفات (المنتدى، رفع الملخص، إضافة ملفات) */
function ensureStorage() {
  if (storagePromise) return storagePromise;
  storagePromise = Promise.resolve()
    .then(function () {
      if (typeof firebase.storage === 'function') return;
      return loadScript(CDN + 'firebase-storage-compat.js');
    })
    .then(function () { return firebase.storage(); })
    .catch(function (err) { storagePromise = null; throw err; });
  return storagePromise;
}

function ready(opts) {
  return boot().then(function (ctx) {
    if (!(opts && opts.storage)) return ctx;
    return ensureStorage().then(function (st) { ctx.storage = st; return ctx; });
  });
}

/* ═══════════ المستمع المشترك ═══════════
   مستمع Firestore واحد لكل (مجموعة + مستخدم). كل مشترك جديد يستلم فورًا آخر لقطة
   وصلت (إن وُجدت) ثم كل تحديث لاحق. عند إلغاء آخر مشترك يُغلَق المستمع. */
var feeds = {};

function buildQuery(name, ctx) {
  var q = ctx.db.collection(name).where('uid', '==', ctx.me.uid);
  if (name === 'notifications') q = q.limit(100);
  return q;
}

function subscribe(name, ctx, onNext, onError) {
  if (!ctx || !ctx.db || !ctx.me) return function () {};
  var key = name + '|' + ctx.me.uid;
  var feed = feeds[key];

  if (!feed) {
    feed = feeds[key] = { subs: [], last: null, has: false, unsub: null };
    var f = feed;
    f.unsub = buildQuery(name, ctx).onSnapshot(function (snap) {
      f.last = snap; f.has = true;
      f.subs.slice().forEach(function (s) { s.next(snap); });
    }, function (err) {
      /* المستمع مات: نُبلغ الجميع ونحذفه ليتمكن أي اشتراك لاحق من البدء من جديد */
      if (feeds[key] === f) delete feeds[key];
      f.subs.slice().forEach(function (s) { if (s.error) s.error(err); });
    });
  }

  var sub = { next: onNext, error: onError };
  feed.subs.push(sub);
  if (feed.has) {
    var f2 = feed;
    Promise.resolve().then(function () { if (f2.subs.indexOf(sub) !== -1) onNext(f2.last); });
  }

  return function unsubscribe() {
    var f3 = feeds[key];
    if (!f3) return;
    var i = f3.subs.indexOf(sub);
    if (i !== -1) f3.subs.splice(i, 1);
    if (!f3.subs.length) {
      try { f3.unsub(); } catch (e) {}
      delete feeds[key];
    }
  };
}

window.BacFirebase = { config: firebaseConfig, ready: ready, subscribe: subscribe };
})();
