/* ============================================================
   Obtiko — nature-sounds.js  (أصوات طبيعية) — نسخة مضغوطة
   قائمة عمودية صغيرة: كل بطاقة = رسمة بسيطة + عنوان + زر تشغيل.
   - صوت واحد في كل مرة، تكرار تلقائي، تدرّج ناعم.
   - إن فشل ملف يجرّب أسماء بديلة، وإن فشلت كلها يعرض الرابط المطلوب
     ورمز الخطأ لتسهيل معرفة السبب.
   ============================================================ */
(function () {
'use strict';
if (window.BacNatureSounds) return;

/* الأصوات في مستودع مستقل (obtiko-sounds) حتى لا تتأثر بحجم مستودع الكتب */
var BASE = 'https://obtiko.github.io/obtiko-sounds/';
var VOL_KEY = 'obtiko_nature_volume';

/* ---------- رسومات بسيطة (40×40) ---------- */
function wrap(id, c1, c2, inner) {
  return '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
    '<rect width="40" height="40" fill="url(#' + id + ')"/>' + inner + '</svg>';
}
function artSea() {
  return wrap('nsG1', '#38bdf8', '#0b4f8a',
    '<circle cx="29" cy="11" r="4.5" fill="#ffe08a"/>' +
    '<g class="ns-wv"><path d="M-10 23 Q-5 17 0 23 T10 23 T20 23 T30 23 T40 23 T50 23" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>' +
    '<g class="ns-wv ns-wv2"><path d="M-10 31 Q-5 25 0 31 T10 31 T20 31 T30 31 T40 31 T50 31" fill="none" stroke="#bfe6ff" stroke-width="2.4" stroke-linecap="round"/></g>');
}
function artRain() {
  return wrap('nsG2', '#3b4a63', '#18202f',
    '<g fill="#dbe6f3"><circle cx="14" cy="17" r="5.5"/><circle cx="22" cy="13" r="7"/><circle cx="29" cy="18" r="5"/><rect x="10" y="17" width="23" height="6" rx="3"/></g>' +
    '<g stroke="#7cc4ff" stroke-width="2" stroke-linecap="round">' +
    '<line class="ns-drop" x1="15" y1="27" x2="13.5" y2="31"/><line class="ns-drop ns-d2" x1="22" y1="27" x2="20.5" y2="31"/><line class="ns-drop ns-d3" x1="29" y1="27" x2="27.5" y2="31"/></g>');
}
function artWind() {
  return wrap('nsG3', '#34b6a0', '#0f5b66',
    '<g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">' +
    '<path class="ns-wl" d="M6 15 H24 a4 4 0 1 0 -4 -4" stroke-dasharray="24 40"/>' +
    '<path class="ns-wl ns-w2" d="M6 22 H31 a4.500 4.500 0 1 1 -4.500 4.500" stroke-dasharray="28 44"/>' +
    '<path class="ns-wl ns-w3" d="M6 29 H18" stroke-dasharray="12 30"/></g>');
}
function artWinter() {
  return wrap('nsG4', '#7aa6d6', '#26385a',
    '<g class="ns-flake" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none">' +
    '<path d="M20 7V33M8.700 13.500L31.300 26.500M8.700 26.500L31.300 13.500"/>' +
    '<path d="M16.500 10L20 13.500L23.500 10M16.500 30L20 26.500L23.500 30" stroke-width="1.500"/></g>');
}

/* files: أسماء بديلة تُجرَّب بالترتيب (الأول هو الأساسي) */
var SOUNDS = [
  { id: 'sea',    title: 'صوت البحر',   files: ['Sea.mp3', 'sea.mp3', 'صوت البحر.mp3'],             art: artSea },
  { id: 'rain',   title: 'عاصفة مطرية', files: ['Rainstorm.mp3', 'rainstorm.mp3', 'RainStorm.mp3'], art: artRain },
  { id: 'wind',   title: 'رياح قوية',   files: ['Strong_Wind_Cut.mp3'],                              art: artWind },
  { id: 'winter', title: 'عاصفة شتوية', files: ['Winter_Storm_Final.mp3'],                           art: artWinter }
];

/* ---------- الأنماط ---------- */
var CSS =
'.ns-panel{position:fixed;z-index:10660;width:min(250px,calc(100vw - 20px));max-height:calc(100vh - 96px);overflow-y:auto;direction:rtl;font-family:Arial,sans-serif;' +
  'background-color:var(--card-bg);color:var(--text);border:1.5px solid var(--border);border-radius:16px;padding:10px;' +
  'box-shadow:0 14px 38px rgba(0,0,0,.5),0 0 18px var(--accent-glow);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);' +
  'opacity:0;visibility:hidden;transform:translateY(-8px) scale(.97);transform-origin:top center;transition:opacity .22s ease,transform .3s cubic-bezier(.22,.61,.36,1),visibility 0s linear .3s}' +
'.ns-panel.open{opacity:1;visibility:visible;transform:none;transition:opacity .22s ease,transform .3s cubic-bezier(.22,.61,.36,1),visibility 0s}' +
'.ns-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px 8px}' +
'.ns-ttl{font-size:14px;font-weight:800;color:var(--accent)}' +
'.ns-x{width:28px;height:28px;border-radius:8px;border:1.5px solid var(--danger);background:transparent;color:var(--danger);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}' +
'.ns-x:hover{background:var(--danger-bg)}' +
'.ns-x svg,.ns-play svg,.ns-vol svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
'.ns-list{display:flex;flex-direction:column;gap:7px}' +
'.ns-card{display:flex;align-items:center;gap:10px;width:100%;padding:6px 8px;text-align:right;font-family:inherit;color:inherit;cursor:pointer;' +
  'background:var(--bg);border:1.5px solid var(--empty-border);border-radius:13px;transition:border-color .2s ease,transform .2s ease,background-color .2s ease,box-shadow .2s ease}' +
'.ns-card:hover{border-color:var(--accent)}.ns-card:active{transform:scale(.97)}' +
'.ns-card:focus-visible,.ns-x:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
'.ns-card.on{border-color:var(--accent);background:var(--featured-tint);box-shadow:0 0 12px var(--accent-glow)}' +
'.ns-art{flex-shrink:0;width:38px;height:38px;border-radius:11px;overflow:hidden}.ns-art svg{display:block;width:100%;height:100%}' +
'.ns-name{flex:1;min-width:0;font-size:14px;font-weight:800;line-height:1.4}' +
'.ns-play{flex-shrink:0;width:30px;height:30px;border-radius:50%;border:1.5px solid var(--accent);background:transparent;color:var(--accent);display:inline-flex;align-items:center;justify-content:center;transition:background-color .2s ease,color .2s ease}' +
'.ns-card:hover .ns-play,.ns-card.on .ns-play{background:var(--accent);color:#000}' +
'.ns-play .ic-pause{display:none}.ns-card.on .ns-play .ic-pause{display:block}.ns-card.on .ns-play .ic-play{display:none}' +
'.ns-card.load .ns-play{opacity:.6;animation:nsPulse 1s ease-in-out infinite}@keyframes nsPulse{50%{transform:scale(.88)}}' +
'.ns-foot{display:flex;align-items:center;gap:8px;margin-top:9px;padding:6px 8px;border:1px solid var(--empty-border);border-radius:11px;background:var(--bg)}' +
'.ns-vol{color:var(--accent);display:inline-flex;flex-shrink:0}' +
'.ns-range{flex:1;min-width:0;accent-color:var(--accent);cursor:pointer;direction:ltr}' +
'.ns-stop{flex-shrink:0;height:26px;padding:0 10px;border-radius:8px;border:1.5px solid var(--empty-border);background:transparent;color:var(--text-secondary);font-family:inherit;font-size:11.5px;font-weight:bold;cursor:pointer}' +
'.ns-stop:hover{border-color:var(--danger);color:var(--danger)}' +
'.ns-err{display:none;margin-top:8px;padding:7px 10px;border:1px solid var(--danger);border-radius:9px;background:var(--danger-bg);color:var(--danger);font-size:12px;line-height:1.7;text-align:center}' +
'.ns-err.show{display:block}.ns-err bdi{display:block;direction:ltr;font-size:10.5px;word-break:break-all;opacity:.9;margin-top:3px}' +
/* حركات خفيفة */
'.ns-wv{animation:nsWave 3s linear infinite}.ns-wv2{animation-duration:2.2s;animation-direction:reverse}@keyframes nsWave{to{transform:translateX(-10px)}}' +
'.ns-drop{animation:nsDrop .9s linear infinite}.ns-d2{animation-delay:-.3s}.ns-d3{animation-delay:-.6s}' +
'@keyframes nsDrop{0%{transform:translateY(-3px);opacity:0}25%{opacity:1}100%{transform:translateY(5px);opacity:0}}' +
'.ns-wl{animation:nsDash 2.4s linear infinite}.ns-w2{animation-duration:3s;animation-delay:-.8s}.ns-w3{animation-duration:2s;animation-delay:-1.2s}@keyframes nsDash{to{stroke-dashoffset:-68}}' +
'.ns-flake{transform-origin:20px 20px;animation:nsSpin 12s linear infinite}@keyframes nsSpin{to{transform:rotate(360deg)}}' +
'.ns-fab{position:fixed;left:16px;bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:4600;display:inline-flex;align-items:center;justify-content:center;width:54px;height:54px;padding:0;border:0;border-radius:50%;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--blue,#38bdf8),#1e7fd6);box-shadow:0 8px 24px rgba(56,189,248,.45),0 4px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.35);' +
  'opacity:0;visibility:hidden;pointer-events:none;transform:translateY(18px) scale(.5);' +
  'transition:transform .35s cubic-bezier(.4,0,.2,1),opacity .25s ease,visibility 0s linear .35s,box-shadow .25s ease}' +
'.ns-fab.show{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:transform .45s cubic-bezier(.34,1.56,.64,1),opacity .3s ease,visibility 0s,box-shadow .25s ease}' +
'.ns-fab:hover{transform:translateY(-3px) scale(1.06);box-shadow:0 12px 30px rgba(56,189,248,.55),0 4px 14px rgba(0,0,0,.35)}.ns-fab:active{transform:scale(.92)}.ns-fab:focus-visible{outline:2px solid #fff;outline-offset:3px}' +
'.ns-fab::before,.ns-fab::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid var(--blue,#38bdf8);opacity:0;pointer-events:none;animation:nsFabRing 3.6s ease-out infinite}' +
'.ns-fab::after{display:none}' +
'@keyframes nsFabRing{0%{transform:scale(1);opacity:.35}70%,100%{transform:scale(1.3);opacity:0}}' +
'.ns-fab svg{position:relative;width:26px;height:26px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}' +
'@media (max-width:480px){.ns-fab{left:12px;width:50px;height:50px}}' +
'@media (prefers-reduced-motion:reduce){.ns-art *,.ns-fab svg,.ns-fab::before,.ns-fab::after{animation:none!important}.ns-panel{transition:none}}';

/* ---------- الحالة ---------- */
var panel, listEl, errEl, rangeEl, cur = null, audios = {}, fadeT = {}, vol = 0.7, open = false;
try { var sv = parseFloat(localStorage.getItem(VOL_KEY)); if (sv >= 0 && sv <= 1) vol = sv; } catch (e) {}

var IC = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  play: '<svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor"><path d="M8 5l11 7-11 7z"/></svg>',
  pause: '<svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor"><path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.500z"/></svg>',
  vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4zM15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13"/></svg>'
};

function mainBtn() { return document.getElementById('bacNatureBtn'); }
function anchorBtn() { return document.querySelector('.bac-rd.open #bacRdNature') || mainBtn(); }
function fileUrl(name) { return BASE + 'sounds/' + encodeURIComponent(name); }
function byId(id) { return SOUNDS.filter(function (x) { return x.id === id; })[0]; }

function build() {
  if (panel) return;
  var st = document.createElement('style'); st.id = 'bacNsStyles'; st.textContent = CSS; document.head.appendChild(st);

  panel = document.createElement('div');
  panel.className = 'ns-panel'; panel.id = 'bacNsPanel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'أصوات طبيعية'); panel.setAttribute('aria-hidden', 'true');

  var cards = SOUNDS.map(function (s) {
    return '<button type="button" class="ns-card" data-id="' + s.id + '" aria-pressed="false">' +
      '<span class="ns-art">' + s.art() + '</span><span class="ns-name">' + s.title + '</span>' +
      '<span class="ns-play" aria-hidden="true">' + IC.play + IC.pause + '</span></button>';
  }).join('');

  panel.innerHTML =
    '<div class="ns-head"><div class="ns-ttl"> أصوات طبيعية للتركيز</div>' +
      '<button type="button" class="ns-x" data-a="close" aria-label="إغلاق" title="إغلاق (Esc)">' + IC.x + '</button></div>' +
    '<div class="ns-list">' + cards + '</div>' +
    '<div class="ns-foot"><span class="ns-vol">' + IC.vol + '</span>' +
      '<input type="range" class="ns-range" min="0" max="100" step="1" aria-label="مستوى الصوت">' +
      '<button type="button" class="ns-stop" data-a="stop">إيقاف</button></div>' +
    '<div class="ns-err" role="alert"></div>';
  document.body.appendChild(panel);

  listEl = panel.querySelector('.ns-list');
  errEl = panel.querySelector('.ns-err');
  rangeEl = panel.querySelector('.ns-range');
  rangeEl.value = Math.round(vol * 100);

  panel.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a]');
    if (a) { if (a.dataset.a === 'close') close(); else stopAll(); return; }
    var c = e.target.closest('.ns-card');
    if (c) toggleSound(c.dataset.id);
  });
  rangeEl.addEventListener('input', function () {
    vol = rangeEl.value / 100;
    try { localStorage.setItem(VOL_KEY, String(vol)); } catch (e) {}
    if (cur && audios[cur] && !fadeT[cur]) audios[cur].volume = vol;
  });
  document.addEventListener('click', function (e) {
    if (!open || panel.contains(e.target)) return;
    if (e.target.closest && e.target.closest('#bacNatureBtn,#bacRdNature')) return;
    close();
  });
  document.addEventListener('keydown', function (e) {
    if (open && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
  }, true);
  window.addEventListener('resize', function () { if (open) place(); });
  window.addEventListener('bac-reader-change', function () {
    if (!open) return;
    if (document.querySelector('.bac-rd.open')) place(); else close();
  });
}

function place() {
  var b = anchorBtn(), w = Math.min(250, window.innerWidth - 20), left, top = 76;
  if (b) {
    var r = b.getBoundingClientRect();
    if (b.classList.contains('ns-fab')) {
      left = r.left;
      top = Math.max(10, r.top - panel.offsetHeight - 10);
    } else {
      left = r.left + r.width / 2 - w / 2;
      top = Math.max(r.bottom + 10, 70);
      if (r.bottom < 0 || r.top > window.innerHeight) top = 76;
    }
  } else left = (window.innerWidth - w) / 2;
  left = Math.max(10, Math.min(left, window.innerWidth - w - 10));
  panel.style.left = left + 'px';
  panel.style.top = top + 'px';
}

function showErr(html) { errEl.innerHTML = html || ''; errEl.classList.toggle('show', !!html); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ---------- التشغيل والتدرّج ---------- */
function fade(id, to, ms, done) {
  var a = audios[id]; if (!a) return;
  clearInterval(fadeT[id]);
  var from = a.volume, steps = Math.max(1, Math.round(ms / 40)), i = 0;
  fadeT[id] = setInterval(function () {
    i++;
    a.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps)));
    if (i >= steps) { clearInterval(fadeT[id]); fadeT[id] = 0; if (done) done(); }
  }, 40);
}

function mark() {
  SOUNDS.forEach(function (s) {
    var c = listEl.querySelector('[data-id="' + s.id + '"]');
    if (!c) return;
    c.classList.toggle('on', cur === s.id);
    c.setAttribute('aria-pressed', cur === s.id ? 'true' : 'false');
  });
  var b = ensureTopBtn();
  if (b) {
    b.classList.toggle('playing', !!cur);
    if (cur) { void b.offsetWidth; b.classList.add('show'); }
    else b.classList.remove('show');
  }
}

/* زر السماعات العائم (أسفل اليسار): يظهر فقط أثناء تشغيل صوت طبيعي، ويعمل مثل زر القارئ تمامًا
   (يفتح/يغلق لوحة الأصوات). مفيد بعد الخروج من القارئ حيث تبقى الأصوات تعمل. */
function ensureTopBtn() {
  var b = mainBtn();
  if (b) return b;
  if (!document.body) return null;
  b = document.createElement('button');
  b.type = 'button'; b.id = 'bacNatureBtn'; b.className = 'ns-fab';
  b.setAttribute('aria-label', 'أصوات طبيعية للتركيز'); b.title = 'أصوات طبيعية للتركيز';
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z"/></svg>';
  b.addEventListener('click', toggle);
  document.body.appendChild(b);
  return b;
}

function pauseSound(id) {
  var a = audios[id]; if (!a) return;
  fade(id, 0, 400, function () { a.pause(); });
}

function cardOf(id) { return listEl.querySelector('[data-id="' + id + '"]'); }

function makeAudio(s) {
  var a = new Audio();
  a._i = 0;
  a.loop = true; a.preload = 'auto';
  a.addEventListener('ended', function () { a.currentTime = 0; a.play().catch(function () {}); });
  a.src = fileUrl(s.files[0]);
  a.addEventListener('playing', function () { var c = cardOf(s.id); if (c) c.classList.remove('load'); });
  a.addEventListener('error', function () {
    /* جرّب الاسم البديل التالي قبل الاستسلام */
    if (a._i + 1 < s.files.length) {
      a._i++;
      a.src = fileUrl(s.files[a._i]);
      a.load();
      if (cur === s.id) {
        var p = a.play();
        if (p && p.then) p.then(function () { if (cur === s.id) fade(s.id, vol, 700); }).catch(function () {});
      }
      return;
    }
    var code = a.error ? a.error.code : '?';
    var tried = s.files.map(function (f) { return fileUrl(f); });
    var c = cardOf(s.id); if (c) c.classList.remove('load');
    if (cur === s.id) { cur = null; mark(); }
    delete audios[s.id];
    showErr('تعذّر تحميل «' + esc(s.title) + '» (رمز ' + code + ')<bdi>' + esc(decodeURIComponent(tried[0])) + '</bdi>');
  });
  return a;
}

function closeIfOutsideReader() {
  if (!document.querySelector('.bac-rd.open')) close();
}

function toggleSound(id) {
  showErr('');
  if (cur === id) { var old = cur; cur = null; pauseSound(old); mark(); closeIfOutsideReader(); return; }
  if (cur) pauseSound(cur);
  var s = byId(id); if (!s) return;
  var a = audios[id] || (audios[id] = makeAudio(s));
  clearInterval(fadeT[id]); fadeT[id] = 0;
  a.volume = 0;
  cur = id; mark();
  var card = cardOf(id); if (card) card.classList.add('load');
  var p = a.play();
  if (p && p.then) {
    p.then(function () { if (cur === id) fade(id, vol, 700); })
     .catch(function (err) {
       if (!audios[id]) return; /* سيتولاه معالج الخطأ */
       if (err && (err.name === 'AbortError' || err.name === 'NotSupportedError')) return;
       if (card) card.classList.remove('load');
       if (cur === id) { cur = null; mark(); }
       showErr('تعذّر تشغيل الصوت (' + esc(err && err.name || 'خطأ') + '). جرّب مرة أخرى.');
     });
  }
}

function stopAll() {
  showErr('');
  var old = cur; cur = null;
  if (old) pauseSound(old);
  mark();
  closeIfOutsideReader();
}

/* ---------- فتح / إغلاق ---------- */
function openPanel() { build(); place(); open = true; panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); mark(); }
function close() { if (!panel) return; open = false; panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
function toggle() { if (open) close(); else openPanel(); }

/* ---------- استمرار الصوت بين الصفحات ---------- */
var ST_KEY = 'obtiko_nature_state';
var waiting = false;

function saveState() {
  try {
    if (cur && audios[cur]) {
      sessionStorage.setItem(ST_KEY, JSON.stringify({ id: cur, t: audios[cur].currentTime || 0 }));
    } else if (!waiting) {
      sessionStorage.removeItem(ST_KEY);
    }
  } catch (e) {}
}

function resume() {
  var s = null;
  try { s = JSON.parse(sessionStorage.getItem(ST_KEY)); } catch (e) {}
  if (!s) return;
  var snd = byId(s.id);
  if (!snd) return;
  build();
  var a = audios[s.id] || (audios[s.id] = makeAudio(snd));
  var seek = function () { try { a.currentTime = a.duration ? (s.t % a.duration) : s.t; } catch (e) {} };
  if (a.readyState >= 1) seek(); else a.addEventListener('loadedmetadata', seek, { once: true });

  function arm() {
    waiting = true;
    var go = function () {
      document.removeEventListener('pointerdown', go, true);
      document.removeEventListener('keydown', go, true);
      start();
    };
    document.addEventListener('pointerdown', go, true);
    document.addEventListener('keydown', go, true);
  }
  function start() {
    a.volume = 0;
    var p = a.play();
    if (!p || !p.then) return;
    p.then(function () {
      waiting = false; cur = s.id; mark(); fade(s.id, vol, 900);
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      arm();
    });
  }
  start();
  }

 setInterval(saveState, 1000);
 window.addEventListener('pagehide', saveState);

 window.BacNatureSounds = { toggle: toggle, open: openPanel, close: close, stop: stopAll, resume: resume, isPlaying: function () { return !!cur; } };
})();
