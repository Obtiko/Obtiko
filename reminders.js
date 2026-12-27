/* Obtiko — reminders.js : تفعيل تذكيرات الدراسة (تظهر في التطبيق المثبّت فقط) */
(function () {
'use strict';
/* ↓↓ عدّل هذين السطرين قبل النشر ↓↓ */
var PUSH_URL = 'https://obtiko-push.raoufshadow2008.workers.dev';
var PUBLIC_KEY = 'BGY58ZoBObteMWuhuI2ilUj__hknPgpOEHL9gg_GT32pylhGMFBXSAV41YetMYx-BIoCRfyx2b30u07Isp08zFQ';

/* ما دام السطران لم يُعدَّلا، لا يظهر شيء للمستخدمين */
if (/YOUR-NAME/.test(PUSH_URL) || /PUT_PUBLIC/.test(PUBLIC_KEY)) return;
var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (window.__obtRemind || !standalone || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
window.__obtRemind = true;

var KEY = 'obtiko_remind', box;
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
function isOn() { return !!load().on && Notification.permission === 'granted'; }
function bytes(s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
function send(path, endpoint) {
  return fetch(PUSH_URL + path, { method: 'POST', body: JSON.stringify({ endpoint: endpoint }) })
    .then(function (r) { if (!r.ok) throw new Error('http'); });
}
function subscribe() {
  return navigator.serviceWorker.ready.then(function (reg) {
    return reg.pushManager.getSubscription().then(function (sub) {
      return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PUBLIC_KEY) });
    });
  }).then(function (sub) {
    var s = load();
    if (s.on && s.ep === sub.endpoint && Date.now() - s.sent < 7 * 864e5) return;
    return send('/subscribe', sub.endpoint).then(function () {
      save({ on: true, ep: sub.endpoint, sent: Date.now() });
    });
  });
}
function disable() {
  save({ on: false, later: Date.now() });
  return navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); })
    .then(function (sub) {
      if (!sub) return;
      return send('/unsubscribe', sub.endpoint).catch(function () {}).then(function () { return sub.unsubscribe(); });
    }).catch(function () {});
}
function test() {
  navigator.serviceWorker.ready.then(function (r) { r.active.postMessage({ type: 'remind-test' }); });
}
function close() { if (box) { box.remove(); box = null; } }

var st = document.createElement('style');
st.textContent =
  '.obr{position:fixed;inset:0;z-index:11300;display:flex;align-items:flex-end;justify-content:center;padding:14px;background:rgba(0,0,0,.68);direction:rtl}' +
  '.obr-card{width:100%;max-width:420px;max-height:100%;overflow-y:auto;padding:26px 20px 18px;margin-bottom:env(safe-area-inset-bottom,0px);border-radius:28px;text-align:center;color:var(--text);background:var(--card-bg);border:1.5px solid var(--border);box-shadow:0 20px 60px rgba(0,0,0,.5),0 0 34px var(--accent-glow);animation:obrUp .5s cubic-bezier(.34,1.56,.64,1)}' +
  '.obr-bell{width:66px;height:66px;margin:0 auto 14px;border-radius:22px;display:flex;align-items:center;justify-content:center;color:var(--accent);background:var(--featured-tint);border:1px solid var(--accent)}' +
  '.obr-bell svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transform-origin:50% 10%;animation:obrRing 1.2s ease-in-out .5s 2}' +
  '.obr h2{color:var(--accent);font-size:21px;margin-bottom:8px}.obr p{color:var(--text-secondary);font-size:14px;line-height:1.9}' +
  '.obr-demo{display:flex;align-items:center;gap:11px;margin:16px 0;padding:11px 13px;border-radius:16px;text-align:right;background:var(--bg);border:1px solid var(--empty-border)}' +
  '.obr-demo img{width:40px;height:40px;border-radius:11px}.obr-demo b{display:block;font-size:13px}.obr-demo span{font-size:13px;color:var(--text-secondary)}' +
  '.obr button{width:100%;padding:13px;border-radius:14px;font-family:inherit;font-size:15px;font-weight:bold;cursor:pointer;border:0}' +
  '.obr-go{background:var(--accent);color:#000;box-shadow:0 8px 24px var(--accent-glow)}.obr-no{margin-top:6px;background:none;color:var(--footer-text)}' +
  '@keyframes obrUp{from{transform:translateY(60px);opacity:0}}' +
  '@keyframes obrRing{20%{transform:rotate(16deg)}40%{transform:rotate(-13deg)}60%{transform:rotate(8deg)}80%{transform:rotate(-4deg)}}' +
  '@media(prefers-reduced-motion:reduce){.obr *{animation:none!important}}';
document.head.appendChild(st);

function open(msg) {
  close();
  var on = isOn(), denied = Notification.permission === 'denied';
  box = document.createElement('div');
  box.className = 'obr';
  box.innerHTML =
    '<div class="obr-card" role="dialog" aria-modal="true" aria-label="تذكيرات الدراسة">' +
    '<div class="obr-bell"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a2 2 0 0 0 3.4 0"/></svg></div>' +
    '<h2>' + (on ? 'التذكيرات مفعّلة' : 'نفكروك تقرا؟') + '</h2><p></p>' +
    '<div class="obr-demo"><img src="/icon-192.png" alt=""><div><b>Obtiko</b><span>غير نص ساعة، ما طلبناش بزاف.</span></div></div>' +
    (denied ? '' : '<button type="button" class="obr-go">' + (on ? 'جرّب تذكير' : 'فعّل التذكيرات') + '</button>') +
    '<button type="button" class="obr-no">' + (on ? 'أوقف التذكيرات' : 'من بعد') + '</button></div>';
  box.querySelector('p').textContent = msg || (denied
    ? 'الإشعارات محظورة. فعّلها من إعدادات الهاتف أو المتصفح ثم ارجع.'
    : 'تذكير واحد في اليوم، باش ما تنساش بلي عندك باك.');
  document.body.appendChild(box);

  var go = box.querySelector('.obr-go');
  if (go) go.onclick = function () {
    if (isOn()) { test(); close(); return; }
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { open(); return; }
      go.disabled = true;
      subscribe().then(function () { open(); test(); })
        .catch(function () { open('تعذّر التفعيل. تحقّق من الإنترنت وحاول مجددًا.'); });
    });
  };
  box.querySelector('.obr-no').onclick = function () {
    if (on) disable(); else save({ later: Date.now() });
    close();
  };
  box.onclick = function (e) { if (e.target === box) close(); };
}

var panel = document.querySelector('.nav-menu-panel');
if (panel) {
  var item = document.createElement('button');
  item.type = 'button'; item.className = 'nav-menu-item'; item.textContent = '🔔 تذكيرات الدراسة';
  item.onclick = function () { open(); };
  panel.appendChild(item);
}

if (isOn()) subscribe().catch(function () {});
else if (Notification.permission !== 'denied' && navigator.onLine && Date.now() - (load().later || 0) > 3 * 864e5) {
  setTimeout(function () {
    if (!document.querySelector('.bac-rd.open,.obt-welcome-overlay.show,.bac-up')) open();
  }, 7000);
}
})();
