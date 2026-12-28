/* ============================================================
   Obtiko — reader.js  (تصميم جديد: شريط علوي واحد)
   قارئ موحّد لملفات PDF والصور التعليمية. يُحمَّل عند الحاجة فقط عبر
   window.bacOpenReader(...) المعرّفة في script.js، ويُنشئ واجهته بنفسه
   (CSS مضمّن، يعتمد على متغيرات style.css فيتبع الوضع الداكن/الفاتح).

   الشريط العلوي الواحد (من اليمين لليسار):
   [إغلاق] [العنوان] … [▲ رقم الصفحة ▼] [− تكبير/ملاءمة +] [أصوات طبيعية] [مؤقت] [حفظ] [ملء الشاشة] [تنزيل]
   + خط تقدّم القراءة أسفل الشريط.

   الاستعمال:
     BacReader.open({ type:'pdf',    src:'path.pdf', title:'…', fileName:'…pdf' })
     BacReader.open({ type:'images', sources:[{src:'a.jpg'},…], start:0, title:'…', fileName:'…pdf' })

   لم يتغيّر أي منطق: الترجمة والآلة الحاسبة (زرّان عائمان مستقلان يستمعان
   لحدث bac-reader-change) وبقية خصائص القارئ تعمل كما كانت.
   ============================================================ */
(function () {
'use strict';
if (window.BacReader) return;

var PDFJS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
var MIN_Z = 0.4, MAX_Z = 4, MAX_BASE = 1000;

var histPushed = false;
var root = null, el = {}, S = null, seq = 0, pdfLoading = null, prevOverflow = '', extTimer = 0;

/* ---------------------------------------------------------
   الأيقونات
   --------------------------------------------------------- */
function ico(d) {
  return '<svg class="bac-rd-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d + '</svg>';
}
var IC = {
  x: ico('<path d="M18 6L6 18M6 6l12 12"/>'),
  up: ico('<path d="M18 15l-6-6-6 6"/>'),
  down: ico('<path d="M6 9l6 6 6-6"/>'),
  plus: ico('<path d="M12 5v14M5 12h14"/>'),
  minus: ico('<path d="M5 12h14"/>'),
  nature: ico('<path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z"/>'),
  timer: ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/>'),
  save: ico('<path d="M6 3h12v18l-6-4.5L6 21z"/>'),
  fs: ico('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  print: ico('<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/>'),
  dl: ico('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>')
};

/* ---------------------------------------------------------
   الأنماط
   --------------------------------------------------------- */
var CSS =
'.bac-rd{position:fixed;inset:0;z-index:10500;display:none;flex-direction:column;background:var(--bg);color:var(--text);font-family:Arial,sans-serif;direction:rtl}' +
'.bac-rd.open{display:flex;animation:bacRdIn .28s cubic-bezier(.22,.61,.36,1) both}' +
'@keyframes bacRdIn{from{opacity:0}to{opacity:1}}' +
'.bac-rd *{box-sizing:border-box}' +

/* الشريط الواحد */
'.bac-rd-bar{position:relative;z-index:5;flex-shrink:0;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:12px;padding:9px 14px;padding-top:max(9px,env(safe-area-inset-top));' +
  'background:var(--bac-glass,none),var(--header-bg);background-color:var(--header-bg);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);' +
  'border-bottom:1px solid var(--border);box-shadow:0 10px 30px rgba(0,0,0,.3)}' +
'.bac-rd-bar::after{content:"";position:absolute;left:6%;right:6%;bottom:-1px;height:1px;pointer-events:none;opacity:.8;' +
  'background:linear-gradient(90deg,transparent,var(--blue,var(--accent)),var(--accent),var(--orange,var(--accent)),transparent)}' +
'.bac-rd-prog{position:absolute;right:0;bottom:-1px;height:2px;width:0;z-index:2;background:var(--accent);box-shadow:0 0 10px var(--accent-glow);transition:width .12s linear;pointer-events:none}' +
'.bac-rd-id{display:flex;align-items:center;gap:12px;min-width:0}' +
'.bac-rd-title{flex:1;min-width:0;font-size:15px;font-weight:800;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:.2px}' +
'.bac-rd.focus .bac-rd-title{visibility:hidden}' +
'.bac-rd-mid{display:flex;align-items:center;justify-content:center;gap:10px}' +
'.bac-rd-end{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0}' +
'.bac-rd-grp{display:flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--empty-border);border-radius:14px;background:var(--bg)}' +

/* الأزرار */
'.bac-rd-ic{width:18px;height:18px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
'.bac-rd-btn{position:relative;min-width:38px;height:38px;padding:0 10px;border-radius:11px;border:1.5px solid var(--accent);background:var(--bg);color:var(--accent);font-family:inherit;font-size:13.5px;font-weight:bold;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;' +
  'transition:background-color .2s ease,color .2s ease,border-color .2s ease,transform .25s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease}' +
'.bac-rd-btn:hover{background:var(--accent-glow)}' +
'.bac-rd-btn:active{transform:scale(.92);transition-duration:.1s}' +
'.bac-rd-btn:focus-visible,.bac-rd-in:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
'.bac-rd-btn:disabled{opacity:.5;cursor:default}' +
'.bac-rd-grp .bac-rd-btn{border-color:transparent;background:transparent;color:var(--text)}' +
'.bac-rd-grp .bac-rd-btn:hover{background:var(--accent-glow);color:var(--accent)}' +
'.bac-rd-grp .bac-rd-btn.on{background:var(--accent);color:#000;box-shadow:0 0 14px var(--accent-glow)}' +
'.bac-rd-x{border-color:var(--danger);color:var(--danger);flex-shrink:0}' +
'.bac-rd-x:hover{background:var(--danger-bg)}' +
'.bac-rd-menu{position:absolute;z-index:8;top:50%;left:50%;transform:translate(-50%,-50%);width:min(440px,calc(100% - 24px));max-height:calc(100% - 24px);overflow-y:auto;padding:24px;border:1px solid var(--empty-border);border-radius:20px;background:var(--card-bg);color:var(--text);box-shadow:0 0 0 100vmax rgba(0,0,0,.6)}' +
'.bac-rd-menu[hidden]{display:none}' +
'.bac-rd .bac-rd-menu .bac-rd-btn{border:1px solid var(--empty-border);background:transparent;color:var(--text);box-shadow:none;min-width:48px;height:48px;font-size:16px;border-radius:13px}' +
'.bac-rd .bac-rd-menu .bac-rd-btn:hover{border-color:var(--text-secondary)}' +
'.bac-rd .bac-rd-menu .bac-rd-go{background:var(--text);border-color:var(--text);color:var(--bg)}' +
'.bac-rd-mh{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}' +
'.bac-rd-mh h3{font-size:21px}' +
'.bac-rd-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:72px;border-bottom:1px solid var(--empty-border);font-size:16px}' +
'.bac-rd-row b{font-size:18px}' +
'.bac-rd-step{display:flex;align-items:center;gap:8px;direction:ltr}' +
'.bac-rd-step input{width:72px;height:48px;border-radius:13px;border:1px solid var(--empty-border);background:var(--bg);color:var(--text);text-align:center;font:bold 18px Arial,sans-serif;-moz-appearance:textfield}' +
'.bac-rd-step input::-webkit-inner-spin-button{display:none}' +
'.bac-rd-hint{margin-top:8px;font-size:13px;color:var(--text-secondary)}' +
'.bac-rd-acts{display:flex;flex-direction:column;gap:10px;margin-top:20px}' +
'.bac-rd-lb{display:none}' +
'.bac-rd-zv{min-width:58px;direction:ltr;font-variant-numeric:tabular-nums;font-size:13px}' +
'.bac-rd-bdg{direction:ltr;font-size:11.5px;font-variant-numeric:tabular-nums}' +
'.bac-rd-bdg:empty{display:none}' +
'.bac-rd-in{width:48px;height:34px;border-radius:9px;border:1.5px solid var(--empty-border);background:var(--card-bg);color:var(--text);text-align:center;font-family:inherit;font-size:14px;font-weight:bold;direction:ltr;transition:border-color .2s ease}' +
'.bac-rd-in:focus{border-color:var(--accent);outline:none}' +
'.bac-rd-of{color:var(--text-secondary);font-size:13px;direction:ltr;white-space:nowrap;padding:0 4px 0 2px;font-variant-numeric:tabular-nums}' +

/* المحتوى */
'.bac-rd-body{position:relative;flex:1;min-height:0}' +
'.bac-rd-scroll{position:absolute;inset:0;overflow:auto;direction:ltr;background:var(--track-bg);padding:18px 12px 52px;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch;outline:none;scroll-behavior:auto}' +
'.bac-rd-pages{position:relative;display:flex;flex-direction:column;align-items:center;gap:14px;width:max-content;min-width:100%}' +
'.bac-rd-page{position:relative;flex-shrink:0;background:#fff;border-radius:4px;box-shadow:0 6px 22px rgba(0,0,0,.38);overflow:hidden}' +
'.bac-rd-page.ld{background:var(--card-bg)}' +
'.bac-rd-page.er{display:flex;align-items:center;justify-content:center;color:var(--danger);background:var(--danger-bg);font-size:13px;direction:rtl}' +
'.bac-rd-page canvas,.bac-rd-page img{display:block;width:100%;height:100%}' +
'.bac-rd-page img{object-fit:contain}' +
'.bac-rd-msg{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;padding:24px;text-align:center;color:var(--text-secondary);font-size:15px;line-height:1.9;pointer-events:none}' +
'.bac-rd-msg.show{display:flex}' +
'.bac-rd-msg a,.bac-rd-msg button{pointer-events:auto}' +
'.bac-rd-msg.err{color:var(--danger)}' +
'.bac-rd-spin{width:34px;height:34px;border-radius:50%;border:3px solid var(--empty-border);border-top-color:var(--accent);animation:bacRdSpin .8s linear infinite}' +
'@keyframes bacRdSpin{to{transform:rotate(360deg)}}' +
'.bac-rd-toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);max-width:92%;padding:10px 20px;border-radius:14px;background:var(--card-bg);border:2px solid var(--accent);color:var(--accent);font-size:13px;font-weight:bold;display:none;text-align:center;z-index:3;box-shadow:0 10px 30px rgba(0,0,0,.4)}' +
'.bac-rd-toast.show{display:block}' +
'.bac-rd-toast.err{border-color:var(--danger);color:var(--danger)}' +

/* عناصر خارجية يجب أن تظهر فوق القارئ (المؤقت، التنبيهات، لافتات الأسئلة) */
'.bac-timer-widget{z-index:10650!important}' +
'#bacToastHost{z-index:10700!important}' +
'.bac-phq{z-index:10700!important}' +

/* سهم يشير إلى زر التنزيل */
'.bac-rd-hintdl{position:absolute;z-index:6;opacity:0;scale:.4;transform-origin:var(--x) -9px;transition:opacity .35s ease,scale .35s cubic-bezier(.4,0,1,1);animation:bacRdPoint 1.4s ease-in-out infinite;filter:drop-shadow(0 4px 14px rgba(56,189,248,.55))}' +
'.bac-rd-hintdl.show{opacity:1;scale:1;transition:opacity .35s ease,scale .55s cubic-bezier(.34,1.56,.64,1)}' +
'html[data-theme="light"] .bac-rd-hintdl{filter:drop-shadow(0 4px 12px var(--accent-glow))}' +
'.bac-rd-hintdl::before{content:"";position:absolute;top:-9px;left:var(--x);margin-left:-9px;border:9px solid transparent;border-top:0;border-bottom-color:var(--blue,#38bdf8)}' +
'html[data-theme="light"] .bac-rd-hintdl::before{border-bottom-color:var(--accent)}' +
'.bac-rd-hintdl button{position:relative;display:block;overflow:hidden;border:0;border-radius:14px;padding:14px 22px;cursor:pointer;font:800 15.5px Arial,sans-serif;white-space:nowrap;color:#03182a;background:var(--blue,#38bdf8)}' +
'html[data-theme="light"] .bac-rd-hintdl button{color:#2b1500;background:var(--accent)}' +
'.bac-rd-hintdl button::after{content:"";position:absolute;top:0;bottom:0;left:-45%;width:35%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.4),transparent);animation:bacRdShine 3s ease-in-out 1s 2}' +
'@keyframes bacRdPoint{50%{transform:translateY(6px)}}' +
'@keyframes bacRdShine{55%,100%{left:120%}}' +
'@media (prefers-reduced-motion:reduce){.bac-rd-hintdl,.bac-rd-hintdl.show,.bac-rd-hintdl button::after{animation:none;transition:none}}' +

/* الشاشات الكبيرة: إظهار نصوص الأزرار */
'@media (min-width:1180px){.bac-rd-lb{display:inline}}' +

/* الشاشات المتوسطة: صف للعنوان والأدوات، وصف ثانٍ للتنقل والتكبير */
'@media (max-width:1040px){' +
  '.bac-rd-bar{grid-template-columns:minmax(0,1fr) auto;row-gap:8px}' +
  '.bac-rd-mid{grid-column:1/-1;grid-row:2}' +
'}' +
/* الهاتف: ثلاثة صفوف داخل الشريط نفسه */
'@media (max-width:760px){' +
  '.bac-rd-bar{grid-template-columns:minmax(0,1fr);gap:7px;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top))}' +
  '.bac-rd-mid{grid-column:auto;grid-row:auto;justify-content:space-between;gap:6px}' +
  '.bac-rd-end{justify-content:space-between;gap:6px}' +
  '.bac-rd-title{font-size:14px}' +
  '.bac-rd-btn{min-width:36px;height:36px;padding:0 7px}' +
  '.bac-rd-in{width:40px;height:32px}' +
  '.bac-rd-zv{min-width:48px;font-size:12px}' +
  '.bac-rd-scroll{padding:10px 6px 44px}' +
'}' +
'@media (max-width:400px){.bac-rd-grp .bac-rd-btn{min-width:32px;padding:0 5px}.bac-rd-zv{min-width:42px}}' +
'@media (prefers-reduced-motion:reduce){.bac-rd.open{animation:none}.bac-rd-spin{animation-duration:2s}.bac-rd-btn,.bac-rd-prog{transition:none}}';

function injectCss() {
  var old = document.getElementById('bacRdStyles');
  if (old) { old.textContent = CSS; return; }
  var st = document.createElement('style');
  st.id = 'bacRdStyles';
  st.textContent = CSS;
  document.head.appendChild(st);
}

/* ---------------------------------------------------------
   أدوات
   --------------------------------------------------------- */
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
function norm(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
}
function safeName(s, ext) {
  var n = String(s || 'Obtiko').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Obtiko';
  return /\.pdf$/i.test(n) ? n : n + ext;
}
function saveBlob(blob, name) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
}

var toastTimer;
function toast(msg, opt) {
  opt = opt || {};
  el.Toast.textContent = msg;
  el.Toast.className = 'bac-rd-toast show' + (opt.err ? ' err' : '');
  clearTimeout(toastTimer);
  if (!opt.sticky) toastTimer = setTimeout(function () { el.Toast.classList.remove('show'); }, 2800);
}
function showMsg(html, kind) {
  el.Msg.innerHTML = html;
  el.Msg.className = 'bac-rd-msg show' + (kind === 'err' ? ' err' : '');
}
function hideMsg() { el.Msg.className = 'bac-rd-msg'; el.Msg.innerHTML = ''; }

function loadPdfJs() {
  function wk() {
    var o = window.pdfjsLib.GlobalWorkerOptions;
    if (o && !o.workerSrc) o.workerSrc = PDFJS_WORKER;
    return window.pdfjsLib;
  }
  if (window.pdfjsLib) return Promise.resolve(wk());
  if (pdfLoading) return pdfLoading;
  pdfLoading = new Promise(function (res, rej) {
    var s = document.createElement('script');
    s.src = PDFJS_SRC;
    s.onload = function () { window.pdfjsLib ? res(wk()) : rej(new Error('pdfjs')); };
    s.onerror = function () { pdfLoading = null; rej(new Error('تعذّر تحميل مكتبة عرض PDF (تحقق من الاتصال بالإنترنت)')); };
    document.head.appendChild(s);
  });
  return pdfLoading;
}

/* ---------------------------------------------------------
   بناء الواجهة (مرة واحدة)
   --------------------------------------------------------- */
function build() {
  if (root) return;
  injectCss();
  root = document.createElement('div');
  root.className = 'bac-rd';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML =
    '<div class="bac-rd-bar" id="bacRdBar">' +
      '<div class="bac-rd-id">' +
        '<button type="button" class="bac-rd-btn bac-rd-x" data-a="close" aria-label="إغلاق القارئ" title="إغلاق (Esc)">' + IC.x + '</button>' +
        '<div class="bac-rd-title" id="bacRdTitle"></div>' +
      '</div>' +
      '<div class="bac-rd-mid">' +
        '<div class="bac-rd-grp" role="group" aria-label="التنقل بين الصفحات">' +
          '<button type="button" class="bac-rd-btn" data-a="prev" aria-label="الصفحة السابقة" title="الصفحة السابقة">' + IC.up + '</button>' +
          '<input type="text" inputmode="numeric" class="bac-rd-in" id="bacRdPage" aria-label="رقم الصفحة" value="1">' +
          '<span class="bac-rd-of">/ <span id="bacRdTotal">–</span></span>' +
          '<button type="button" class="bac-rd-btn" data-a="next" aria-label="الصفحة التالية" title="الصفحة التالية">' + IC.down + '</button>' +
        '</div>' +
        '<div class="bac-rd-grp" role="group" aria-label="التكبير والتصغير">' +
          '<button type="button" class="bac-rd-btn" data-a="zout" aria-label="تصغير" title="تصغير (-)">' + IC.minus + '</button>' +
          '<button type="button" class="bac-rd-btn bac-rd-zv" data-a="zcycle" id="bacRdZoom" title="اضغط للتبديل: ملاءمة العرض ← ملاءمة الصفحة ← 100%">100%</button>' +
          '<button type="button" class="bac-rd-btn" data-a="zin" aria-label="تكبير" title="تكبير (+)">' + IC.plus + '</button>' +
        '</div>' +
        '</div>' +
      '<div class="bac-rd-end">' +
        '<div class="bac-rd-grp" role="group" aria-label="أدوات الدراسة">' +
          '<button type="button" class="bac-rd-btn"data-a="nature" id="bacRdNature" aria-label="أصوات طبيعية للتركيز" title="أصوات طبيعية للتركيز">' + IC.nature + '</button>' +
          '<button type="button" class="bac-rd-btn" data-a="timer" id="bacRdTimer" aria-label="مؤقت الدراسة" title="مؤقت الدراسة">' + IC.timer + '<span class="bac-rd-bdg" id="bacRdTimerBdg"></span></button>' +
          '<button type="button" class="bac-rd-btn" data-a="save" id="bacRdSave" title="حفظ للدراسة لاحقًا" aria-label="حفظ للدراسة لاحقًا" style="display:none">' + IC.save + '<span class="bac-rd-lb" id="bacRdSaveTxt" style="display:none">حفظ</span></button>' +
            '<button type="button" class="bac-rd-btn" data-a="off" id="bacRdDl" aria-label="تنزيل للقراءة دون إنترنت" title="تنزيل للقراءة دون إنترنت">' + IC.dl + '</button>' +
          '<button type="button" class="bac-rd-btn" data-a="pmenu" id="bacRdPrint" aria-label="طباعة أو تحميل على الجهاز" title="طباعة أو تحميل على الجهاز">' + IC.print + '</button>' +
          '<button type="button" class="bac-rd-btn" data-a="fs" id="bacRdFs" aria-label="ملء الشاشة" title="ملء الشاشة">' + IC.fs + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="bac-rd-menu" id="bacRdMenu" role="dialog" aria-label="طباعة" hidden></div>' +
      '<span class="bac-rd-prog" id="bacRdProg"></span>' +
    '</div>' +
    '<div class="bac-rd-body">' +
      '<div class="bac-rd-scroll" id="bacRdScroll" tabindex="0" aria-label="محتوى الملف"><div class="bac-rd-pages" id="bacRdPages"></div></div>' +
      '<div class="bac-rd-msg" id="bacRdMsg" role="status"></div>' +
      '<div class="bac-rd-toast" id="bacRdToast" role="status"></div>' +
    '</div>';
  document.body.appendChild(root);

  ['Title', 'Scroll', 'Pages', 'Page', 'Total', 'Zoom', 'Msg', 'Toast', 'Dl', 'Print', 'Menu', 'Fs', 'Save', 'SaveTxt', 'Prog', 'Nature', 'Timer', 'TimerBdg']
    .forEach(function (k) { el[k] = $('bacRd' + k); });
  root.appendChild(el.Menu); /* خارج الشريط حتى تتوسّط الشاشة */
  el.Menu.addEventListener('change', function () { setCount(0); });

  root.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-a]') : null;
    var a = b && b.getAttribute('data-a');
    if (a === 'off') hideHint();
    if (a !== 'pmenu' && (!el.Menu.contains(e.target) || /^(print|dl|pclose)$/.test(a))) el.Menu.hidden = true;
    if (b && S) act(a);
  });

  var raf = 0;
  el.Scroll.addEventListener('scroll', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; updateCur(); });
  }, { passive: true });

  el.Page.addEventListener('focus', function () { el.Page.select(); });
  el.Page.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var n = parseInt(el.Page.value, 10); if (n >= 1 && S) goTo(clamp(n, 1, S.n) - 1); el.Scroll.focus(); }
  });
  el.Page.addEventListener('blur', function () { if (S) el.Page.value = S.cur + 1; });

  /* Ctrl + عجلة الماوس للتكبير */
  el.Scroll.addEventListener('wheel', function (e) {
    if (!S || !e.ctrlKey) return;
    e.preventDefault();
    var r = el.Scroll.getBoundingClientRect();
    setZoom(S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientY - r.top, e.clientX - r.left);
  }, { passive: false });

  /* قرص الإصبعين للتكبير على الهاتف */
  var pin = null;
  function dist(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
  el.Scroll.addEventListener('touchstart', function (e) {
    if (!S || e.touches.length !== 2) return;
    var a = e.touches[0], b = e.touches[1], r = el.Scroll.getBoundingClientRect();
    pin = { d: dist(a, b), s: 1, x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
    el.Pages.style.transformOrigin = (el.Scroll.scrollLeft + pin.x) + 'px ' + (el.Scroll.scrollTop + pin.y - el.Pages.offsetTop) + 'px';
  }, { passive: true });
  el.Scroll.addEventListener('touchmove', function (e) {
    if (!pin || e.touches.length !== 2) return;
    var s = dist(e.touches[0], e.touches[1]) / pin.d;
    pin.s = clamp(S.zoom * s, MIN_Z, MAX_Z) / S.zoom;
    el.Pages.style.transform = 'scale(' + pin.s + ')';
  }, { passive: true });
  function pinEnd(e) {
    if (!pin || (e.touches && e.touches.length >= 2)) return;
    var p = pin; pin = null;
    el.Pages.style.transform = '';
    el.Pages.style.transformOrigin = '';
    if (S && Math.abs(p.s - 1) > 0.02) { S.fit = null; setZoom(S.zoom * p.s, p.y, p.x); }
  }
  el.Scroll.addEventListener('touchend', pinEnd, { passive: true });
  el.Scroll.addEventListener('touchcancel', pinEnd, { passive: true });

  document.addEventListener('keydown', onKey);
  window.addEventListener('popstate', function () {
    if (root.classList.contains('open')) close(true);
  });
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (S && S.pages.length) { var f = S.fit; layout(); if (f === 'width') fitWidth(); else if (f === 'page') fitPage(); } }, 150);
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (el.Fs) el.Fs.classList.toggle('on', !!fsElement()); });
  });
}

var SL_BASE = (document.currentScript && document.currentScript.src) || '';
var slPromise = null;
function loadSibling(name) {
  var src = SL_BASE ? SL_BASE.replace('reader.js', name) : name;
  return new Promise(function (resolve, reject) {
    var t = document.querySelector('script[data-bac-src="' + src + '"]');
    if (t && t.dataset.bacLoaded === '1') { resolve(); return; }
    if (!t) { t = document.createElement('script'); t.src = src; t.dataset.bacSrc = src; document.head.appendChild(t); }
    t.addEventListener('load', function () { t.dataset.bacLoaded = '1'; resolve(); });
    t.addEventListener('error', reject);
  });
}
/* يجهّز ميزة الحفظ في أي صفحة (حتى التي لا تحمّلها مسبقًا) */
function ensureSL() {
  if (slPromise) return slPromise;
  slPromise = (window.BacFirebase ? Promise.resolve() : loadSibling('firebase-shared.js'))
    .then(function () { return window.BacStudyLater ? null : loadSibling('study-later.js'); })
    .then(function () { return window.BacFirebase.ready(); })
    .then(function (ctx) { window.BacStudyLater.init(ctx); return window.BacStudyLater.whenLoaded; })
    .then(syncSave);
  slPromise.catch(function () { slPromise = null; });
  return slPromise;
}
function inLibrary() { return /\/library(?:\.html)?\/?$/.test(location.pathname); }
function saveToggle() {
  var SL = window.BacStudyLater;
  if (SL && SL.ready) { SL.toggleForReader(S.o); return; }
  var o = S.o;
  toast('جارٍ الحفظ…');
  ensureSL().then(function () { window.BacStudyLater.toggleForReader(o); syncSave(); })
    .catch(function () { toast('تعذّر الحفظ، تحقّق من الإنترنت', { err: true }); });
}
function syncSave() {
  if (!root || !el.Save) return;
  var SL = window.BacStudyLater;
  el.Save.style.display = /\/I_[^\/]*(?:\.html)?\/?$/.test(location.pathname) ? 'none' : '';
  var on = !!(S && SL && SL.ready && SL.isSavedForReader(S.o));
  el.Save.classList.toggle('on', on);
  el.SaveTxt.textContent = on ? 'محفوظ' : 'حفظ';
}
window.addEventListener('bac-sl-change', syncSave);

/* مزامنة زرّي المؤقت وأصوات الطبيعة مع أزرار الشريط الرئيسي للموقع
   (نفس المنطق والحالة؛ القارئ يضغطهما ويعكس حالتهما فقط). */
function syncExt() {
  if (!root || !el.Timer) return;
  var tb = document.getElementById('bacTimerBtn');
  el.Timer.style.display = tb ? '' : 'none';
  if (tb) {
    var wOpen = !!document.querySelector('.bac-timer-widget.open');
    var bd = document.getElementById('bacTimerBadge');
    el.Timer.classList.toggle('on', wOpen || tb.classList.contains('active'));
    el.TimerBdg.textContent = tb.classList.contains('active') && bd ? bd.textContent : '';
  }
    el.Nature.style.display = '';
    el.Nature.classList.toggle('on', !!(window.BacNatureSounds && window.BacNatureSounds.isPlaying && window.BacNatureSounds.isPlaying()));
}

function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

function onKey(e) {
  if (!S || !root.classList.contains('open')) return;
  var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!el.Menu.hidden) { el.Menu.hidden = true; return; }
    close();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '+' || e.key === '=') { e.preventDefault(); act('zin'); }
  else if (e.key === '-' || e.key === '_') { e.preventDefault(); act('zout'); }
  else if (e.key === '0') { e.preventDefault(); act('zreset'); }
  else if (e.key === 'ArrowRight' || e.key === 'p') { goTo(S.cur - 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'n') { goTo(S.cur + 1); }
}

function act(a) {
  switch (a) {
    case 'close': close(); break;
    case 'prev': goTo(S.cur - 1); break;
    case 'next': goTo(S.cur + 1); break;
    case 'zin': S.fit = null; setZoom(S.zoom * 1.2); break;
    case 'zout': S.fit = null; setZoom(S.zoom / 1.2); break;
    case 'zreset': S.fit = null; setZoom(1); break;
    case 'zcycle':
      if (S.fit === 'width') fitPage();
      else if (S.fit === 'page') { S.fit = null; setZoom(1); }
      else fitWidth();
      break;
    case 'fitw': fitWidth(); break;
    case 'fitp': fitPage(); break;
    case 'dl': download(); break;
    case 'off': offline(); break;
    case 'print': printDoc(); break;
    case 'pdec': setCount(-1); break;
    case 'pinc': setCount(1); break;
    case 'pmenu': if (el.Menu.hidden) printInfo(); else el.Menu.hidden = true; break;
    case 'fs': toggleFs(); break;
    case 'save': saveToggle(); break;
    case 'nature': if (window.bacToggleNature) window.bacToggleNature(); setTimeout(syncExt, 60); break;
    case 'timer': var tb = document.getElementById('bacTimerBtn'); if (tb) tb.click(); setTimeout(syncExt, 60); break;
  }
}

/* ---------------------------------------------------------
   سهم «التنزيل» (مرة واحدة في كل زيارة)
   --------------------------------------------------------- */
var hintBox = null, hintWait = 0, hintEnd = 0;
function hideHint() {
  clearTimeout(hintWait); clearTimeout(hintEnd);
  window.removeEventListener('resize', placeHint);
  var box = hintBox;
  if (!box) return;
  hintBox = null;
  box.classList.remove('show');
  box.style.pointerEvents = 'none';
  setTimeout(function () { box.remove(); }, 400);
}
function placeHint() {
  if (!hintBox) return;
  var b = el.Dl.getBoundingClientRect(), r = root.getBoundingClientRect();
  var mid = b.left + b.width / 2 - r.left, w = hintBox.offsetWidth;
  var left = clamp(mid - w / 2, 8, Math.max(8, r.width - w - 8));
  hintBox.style.left = left + 'px';
  hintBox.style.top = (b.bottom - r.top + 14) + 'px';
  hintBox.style.setProperty('--x', (mid - left) + 'px');
}
function showHint() {
  var KEY = 'obtiko_rd_dl_hint';
  if (!S || !window.BacOffline || !navigator.onLine || el.Dl.classList.contains('on')) return;
  try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch (e) {}
  hintBox = document.createElement('div');
  hintBox.className = 'bac-rd-hintdl';
  hintBox.innerHTML = '<button type="button">للدراسة أثناء فقدان الإنترنت</button>';
  hintBox.firstChild.addEventListener('click', function () { hideHint(); el.Dl.click(); });
  root.appendChild(hintBox);
  placeHint();
  void hintBox.offsetWidth;
  hintBox.classList.add('show');
  window.addEventListener('resize', placeHint);
  hintEnd = setTimeout(hideHint, 10000);
}

/* ---------------------------------------------------------
   فتح / إغلاق
   --------------------------------------------------------- */
function open(o) {
  build();
  cleanup();
  o = o || {};
  S = {
    o: o, type: o.type === 'images' ? 'images' : 'pdf', token: ++seq,
    pages: [], n: 0, cur: 0, zoom: 1, fit: null, aspect: 1.414, base: 600,
    /* موضع تمرير الصفحة الأصلية: يُستعاد عند الإغلاق لنعود لنفس المكان */
    scroll: { x: window.pageXOffset || 0, y: window.pageYOffset || 0 }
  };
  el.Title.textContent = o.title || '';
  el.Title.title = o.title || '';
  el.Pages.innerHTML = '';
  el.Total.textContent = '–';
  el.Page.value = '1';
  el.Zoom.textContent = '100%';
  el.Prog.style.width = '0';
  el.Dl.classList.remove('on');
  el.Print.disabled = false;
  el.Menu.hidden = true;
  syncOff();
  el.Toast.className = 'bac-rd-toast';

  prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  root.classList.add('open');window.dispatchEvent(new Event('bac-reader-change'));
  root.classList.remove('focus');
  root.setAttribute('aria-hidden', 'false');
  /* o.history === false: فتح تلقائي عند دخول الصفحة (لا نضيف سجلًا، فيعود زر الرجوع مباشرة للصفحة السابقة) */
  if (!histPushed && o.history !== false) { try { history.pushState({ bacReader: 1 }, ''); histPushed = true; } catch (e) {} }

  try { syncSave(); syncExt(); if (!inLibrary()) ensureSL().catch(function () {}); } catch (e) { console.warn('[Obtiko][القارئ] sync', e); }
  clearInterval(extTimer);
  extTimer = setInterval(syncExt, 700);
  if (S.type === 'images') initImages(); else initPdf();
  hintWait = setTimeout(showHint, 1500);
  return true;
}

function cleanup() {
  hideHint();
  clearPrint();
  if (!S) return;
  S.token = 0;
  if (S.io) S.io.disconnect();
  S.pages.forEach(function (p) { if (p.task) try { p.task.cancel(); } catch (e) {} });
  try { if (S.loadTask) S.loadTask.destroy(); } catch (e) {}
  try { if (S.doc) S.doc.destroy(); } catch (e) {}
  clearTimeout(S.rr);
  S = null;
  if (el.Pages) { el.Pages.innerHTML = ''; el.Pages.style.transform = ''; }
}

function close(fromPop) {
  if (!root) return;
  var onClose = S && S.o && typeof S.o.onClose === 'function' ? S.o.onClose : null;
  var sc = S ? S.scroll : null;
  clearInterval(extTimer);
  if (fsElement()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
  cleanup();
  root.classList.remove('open'); window.dispatchEvent(new Event('bac-reader-change'));
  root.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = prevOverflow;
  hideMsg();
  if (histPushed) {
    histPushed = false;
    if (fromPop !== true) { try { history.back(); } catch (e) {} }
  }
  /* العودة لنفس موضع التمرير في الواجهة التي فُتح منها المحتوى */
  if (sc) {
    /* استعادة فورية (بدون تمرير ناعم) حتى لا يظهر انزلاق من أعلى الصفحة عند الإغلاق */
    var restore = function () {
      try { window.scrollTo({ left: sc.x, top: sc.y, behavior: 'instant' }); }
      catch (e) { window.scrollTo(sc.x, sc.y); }
    };
    restore();
    requestAnimationFrame(restore);
  }
  if (onClose) { try { onClose(); } catch (e) { console.warn('[Obtiko][القارئ] onClose', e); } }
}

/* ---------------------------------------------------------
   تحميل المحتوى
   --------------------------------------------------------- */
function initImages() {
  var src = S.o.sources || [];
  if (!src.length) { showMsg('لا توجد صور لعرضها.', 'err'); return; }
  S.n = src.length;
  S.aspect = 1.33;
  hideMsg();
  createPages(clamp(S.o.start || 0, 0, S.n - 1));
}

function initPdf() {
  var tok = S.token;
  showMsg('<div class="bac-rd-spin"></div>جارٍ تحميل الملف…');
  loadPdfJs().then(function (lib) {
    var openP = typeof window.bacOpenPdf === 'function'
      ? window.bacOpenPdf(abs(S.o.src), { rangeChunkSize: 262144 })
      : Promise.resolve(lib.getDocument({ url: abs(S.o.src), rangeChunkSize: 262144 }));
    return openP.then(function (t) {
      if (!S || S.token !== tok) { try { t.destroy(); } catch (e) {} return null; }
      S.loadTask = t;
      return t.promise;
    });
  }).then(function (doc) {
    if (!doc) return;
    if (!S || S.token !== tok) { try { doc.destroy(); } catch (e) {} return; }
    S.doc = doc;
    return doc.getPage(1).then(function (pg) {
      var v = pg.getViewport({ scale: 1 });
      S.aspect = v.height / v.width;
      if (!S || S.token !== tok) return;
      S.n = doc.numPages;
      hideMsg();
      createPages(0);
    });
  }).catch(function (err) {
    if (!S || S.token !== tok) return;
    console.error('[Obtiko][القارئ] تعذّر فتح الملف:', S.o.src, err);
    var hint = location.protocol === 'file:' ? '<br>الصفحة مفتوحة من القرص (file://) — شغّل الموقع عبر خادم أو GitHub Pages.' : '';
    showMsg('تعذّر عرض هذا الملف داخل الموقع.' + hint +
      '<a class="bac-rd-btn" target="_blank" rel="noopener" href="' + abs(S.o.src) + '">فتح الملف في نافذة جديدة ↗</a>', 'err');
  });
}

function createPages(start) {
  el.Total.textContent = S.n;
  var frag = document.createDocumentFragment();
  for (var i = 0; i < S.n; i++) {
    var w = document.createElement('div');
    w.className = 'bac-rd-page ld';
    w.dataset.i = i;
    var p = { i: i, wrap: w, aspect: S.aspect, vis: false, w: 0, renderedW: 0 };
    if (S.type === 'images') {
      var im = document.createElement('img');
      im.alt = (S.o.sources[i].alt) || ('صفحة ' + (i + 1));
      im.decoding = 'async';
      w.appendChild(im);
      p.img = im;
      p.load = loadImg; p.unload = null;
    } else {
      p.load = renderPdf; p.unload = unloadPdf;
    }
    S.pages.push(p);
    frag.appendChild(w);
  }
  el.Pages.appendChild(frag);
  layout();

  if ('IntersectionObserver' in window) {
    S.io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var p = S && S.pages[+en.target.dataset.i];
        if (!p) return;
        p.vis = en.isIntersecting;
        if (p.vis) p.load(p); else if (p.unload) p.unload(p);
      });
    }, { root: el.Scroll, rootMargin: (window.innerWidth <= 760 ? '80%' : '150%') + ' 0px' });
    S.pages.forEach(function (p) { S.io.observe(p.wrap); });
  } else {
    S.pages.forEach(function (p) { p.vis = true; p.load(p); });
  }
  goTo(start);
  el.Scroll.focus({ preventScroll: true });
}

/* ---------------------------------------------------------
   التخطيط والتكبير
   --------------------------------------------------------- */
function availW() { return Math.max(200, el.Scroll.clientWidth - (window.innerWidth <= 760 ? 12 : 24)); }

function layout() {
  var avail = availW();
  S.avail = avail;
  S.base = Math.min(avail, MAX_BASE);
  var w = Math.round(S.base * S.zoom);
  S.pages.forEach(function (p) { p.w = w; sizePage(p, true); });
  el.Zoom.textContent = Math.round(S.zoom * 100) + '%';
}

function sizePage(p, noShift) {
  var oldH = p.wrap.offsetHeight, h = Math.round(p.w * p.aspect);
  p.wrap.style.width = p.w + 'px';
  p.wrap.style.height = h + 'px';
  /* تغيّر ارتفاع صفحة فوق موضع القراءة لا يجب أن يزحزح المحتوى */
  if (!noShift && oldH && h !== oldH && p.wrap.offsetTop + oldH <= el.Scroll.scrollTop - el.Pages.offsetTop) {
    el.Scroll.scrollTop += h - oldH;
  }
}

function pageAt(y) {
  var lo = 0, hi = S.pages.length - 1;
  while (lo < hi) {
    var mid = (lo + hi + 1) >> 1;
    if (S.pages[mid].wrap.offsetTop <= y) lo = mid; else hi = mid - 1;
  }
  return lo;
}

function setZoom(z, yv, xv, force) {
  if (!S || !S.pages.length) return;
  z = clamp(z, MIN_Z, MAX_Z);
  if (!force && Math.abs(z - S.zoom) < 0.001) { updateCur(); return; }
  var sc = el.Scroll;
  if (yv == null) yv = sc.clientHeight / 2;
  if (xv == null) xv = sc.clientWidth / 2;
  var y = sc.scrollTop + yv - el.Pages.offsetTop, i = pageAt(y), wr = S.pages[i].wrap;
  var f = (y - wr.offsetTop) / Math.max(1, wr.offsetHeight), oldW = S.pages[0].w || 1;
  S.zoom = z;
  layout();
  var np = S.pages[i].wrap;
  sc.scrollTop = el.Pages.offsetTop + np.offsetTop + f * np.offsetHeight - yv;
  sc.scrollLeft = (sc.scrollLeft + xv) * (S.pages[0].w / oldW) - xv;
  clearTimeout(S.rr);
  S.rr = setTimeout(function () { if (S) S.pages.forEach(function (p) { if (p.vis) p.load(p); }); }, 140);
  updateCur();
}

function fitWidth() {
  if (!S) return;
  setZoom(S.avail / S.base, null, null, true);
  S.fit = 'width';
}
function fitPage() {
  if (!S) return;
  var p = S.pages[S.cur] || S.pages[0], cur = S.cur;
  var w = Math.min(S.avail, (el.Scroll.clientHeight - 28) / p.aspect);
  setZoom(w / S.base, null, null, true);
  S.fit = 'page';
  goTo(cur);
}

function updateProg() {
  var sc = el.Scroll, m = sc.scrollHeight - sc.clientHeight;
  el.Prog.style.width = (m > 0 ? Math.min(100, Math.max(0, sc.scrollTop / m * 100)) : 0) + '%';
}

function updateCur() {
  if (!S || !S.pages.length) return;
  var y = el.Scroll.scrollTop + el.Scroll.clientHeight / 3 - el.Pages.offsetTop;
  var i = pageAt(y);
  if (i !== S.cur) S.cur = i;
  if (document.activeElement !== el.Page) el.Page.value = S.cur + 1;
  updateProg();
}

function goTo(i) {
  if (!S || !S.pages.length) return;
  i = clamp(i, 0, S.n - 1);
  S.cur = i;
  el.Scroll.scrollTop = el.Pages.offsetTop + S.pages[i].wrap.offsetTop - 8;
  if (document.activeElement !== el.Page) el.Page.value = i + 1;
  updateProg();
}

/* ---------------------------------------------------------
   رسم الصفحات
   --------------------------------------------------------- */
function loadImg(p) {
  var im = p.img;
  if (!im || im.getAttribute('src') || p.wrap.classList.contains('er')) return;
  im.onload = function () {
    if (!S) return;
    if (im.naturalWidth) { p.aspect = im.naturalHeight / im.naturalWidth; sizePage(p); }
    p.wrap.classList.remove('ld');
  };
  im.onerror = function () { p.wrap.classList.add('er'); p.wrap.textContent = 'تعذّر تحميل الصورة'; };
  im.src = S.o.sources[p.i].src;
}

function renderPdf(p) {
  if (!S || !S.doc) return;
  if (p.busy) { p.again = true; return; }
  if (p.renderedW === p.w && p.canvas) return;
  p.busy = true;
  var tok = S.token;
  S.doc.getPage(p.i + 1).then(function (page) {
    if (!S || S.token !== tok || !p.vis) return;
    var v1 = page.getViewport({ scale: 1 });
    var asp = v1.height / v1.width;
    if (Math.abs(asp - p.aspect) > 0.001) { p.aspect = asp; sizePage(p); }
    var MOB = window.innerWidth <= 760;
    var dpr = Math.min(window.devicePixelRatio || 1, MOB ? 1.5 : 2);
    var scale = (p.w / v1.width) * dpr;
    var CAP = MOB ? 2048 : 4096;
    if (v1.width * scale > CAP) scale = CAP / v1.width;
    var vp = page.getViewport({ scale: scale });
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.floor(vp.width));
    c.height = Math.max(1, Math.floor(vp.height));
    var w = p.w;
    p.task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
    return p.task.promise.then(function () {
      if (!S || S.token !== tok) return;
      if (p.canvas && p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas);
      p.wrap.insertBefore(c, p.wrap.firstChild);
      p.canvas = c; p.renderedW = w;
      p.wrap.classList.remove('ld');
    });
  }).catch(function (e) {
    if (e && e.name === 'RenderingCancelledException') return;
    console.warn('[Obtiko][القارئ] تعذّر رسم الصفحة ' + (p.i + 1), e);
  }).then(function () {
    p.busy = false; p.task = null;
    if (p.again) { p.again = false; if (S && p.vis) renderPdf(p); }
  });
}

function unloadPdf(p) {
  if (p.task) try { p.task.cancel(); } catch (e) {}
  if (p.canvas) {
    if (p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas);
    p.canvas.width = p.canvas.height = 0;
    p.canvas = null;
  }
  p.renderedW = 0;
  p.wrap.classList.add('ld');
}

/* ---------------------------------------------------------
   التنزيل دون إنترنت والطباعة
   --------------------------------------------------------- */
function files() {
  return S.type === 'pdf' ? [abs(S.o.src)] : S.o.sources.map(function (x) { return abs(x.src); });
}
function syncOff() {
  if (!S || !window.BacOffline) return;
  var tok = S.token;
  window.BacOffline.has(files()).then(function (yes) {
    if (!S || S.token !== tok) return;
    el.Dl.classList.toggle('on', yes);
    el.Dl.title = yes ? 'منزَّل (متاح دون إنترنت)' : 'تنزيل للقراءة دون إنترنت';
  }).catch(function () {});
}
function offline() {
  var O = window.BacOffline;
  if (!O) { toast('التنزيل غير متاح في هذا المتصفح', { err: true }); return; }
  var list = files(), pdf = S.type === 'pdf';
  if (el.Dl.classList.contains('on')) {
    if (!pdf) { toast('متاح دون إنترنت ✅'); return; }
    if (confirm('هذا الملف منزَّل. هل تريد حذف النسخة المنزَّلة؟')) O.remove(list).then(syncOff);
    return;
  }
  toast('جارٍ التنزيل…', { sticky: true });
  O.save(list).then(function () { toast('تم التنزيل، يمكنك تصفحه دون إنترنت ✅'); syncOff(); })
    .catch(function () { toast('تعذّر التنزيل. تحقّق من الاتصال والمساحة', { err: true }); });
}

/* الطباعة: نحوّل الصفحات إلى صور داخل حاوية لا تظهر إلا على الورق (تعمل على الهاتف أيضًا) */
var PRINT_CSS = '#bacPrint{display:none}@media print{@page{size:A4;margin:8mm}html,html[data-theme],body{background:#fff!important;overflow:visible!important}' +
  'body>*:not(#bacPrint){display:none!important}#bacPrint{display:block!important}' +
  '#bacPrint img{display:block;width:100%;max-height:100vh;object-fit:contain;margin:0 auto;break-after:page;page-break-after:always}}';
var MAX_PRINT = 60;
function clearPrint() { var n = $('bacPrint'); if (n) n.remove(); }
function setCount(d) {
  var f = $('bacRdCount');
  if (f) f.value = clamp((parseInt(f.value, 10) || 1) + d, 1, +f.max);
}
function printInfo() {
  if (!S.n || (S.type === 'pdf' && !S.doc)) { toast('انتظر حتى يكتمل تحميل الملف'); return; }
  var max = Math.min(S.n, MAX_PRINT);
  el.Menu.innerHTML =
    '<div class="bac-rd-mh"><h3>طباعة</h3><button type="button" class="bac-rd-btn" data-a="pclose" aria-label="إغلاق">' + IC.x + '</button></div>' +
    '<div class="bac-rd-row"><span>عدد الصفحات</span><div class="bac-rd-step">' +
      '<button type="button" class="bac-rd-btn" data-a="pdec" aria-label="إنقاص">' + IC.minus + '</button>' +
      '<input type="number" id="bacRdCount" inputmode="numeric" min="1" max="' + max + '" value="' + max + '" aria-label="عدد الصفحات">' +
      '<button type="button" class="bac-rd-btn" data-a="pinc" aria-label="زيادة">' + IC.plus + '</button>' +
    '</div></div>' +
    '<div class="bac-rd-row"><span>حجم الورق</span><b dir="ltr">A4</b></div>' +
    (S.n > MAX_PRINT ? '<div class="bac-rd-hint">الحد الأقصى ' + MAX_PRINT + ' صفحة من أصل ' + S.n + '.</div>' : '') +
    '<div class="bac-rd-acts">' +
      '<button type="button" class="bac-rd-btn bac-rd-go" data-a="print">' + IC.print + 'طباعة</button>' +
      '<button type="button" class="bac-rd-btn" data-a="dl">' + IC.dl + 'تحميل على الجهاز</button>' +
    '</div>';
  el.Menu.hidden = false;
}
function printDoc() {
  if (S.busyPrint) return;
  if (!S.n || (S.type === 'pdf' && !S.doc)) { toast('انتظر حتى يكتمل تحميل الملف'); return; }
  S.busyPrint = true;
  clearPrint();
  var tok = S.token, box = document.createElement('div'), i = 0, n = clamp(parseInt(($('bacRdCount') || {}).value, 10) || S.n, 1, Math.min(S.n, MAX_PRINT));
  box.id = 'bacPrint';
  box.innerHTML = '<style>' + PRINT_CSS + '</style>';
  function pageSrc(k) {
    if (S.type !== 'pdf') return Promise.resolve(files()[k]);
    return S.doc.getPage(k + 1).then(function (page) {
      var vp = page.getViewport({ scale: 1500 / page.getViewport({ scale: 1 }).width });
      var c = document.createElement('canvas');
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      return page.render({ canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise.then(function () {
        var url = c.toDataURL('image/jpeg', 0.9);
        c.width = c.height = 0;
        return url;
      });
    });
  }
  (function next() {
    if (!S || S.token !== tok) return;
    if (i >= n) {
      S.busyPrint = false;
      document.body.appendChild(box);
      Promise.all([].map.call(box.querySelectorAll('img'), function (im) {
        return im.decode ? im.decode().catch(function () {}) : null;
      })).then(function () { el.Toast.classList.remove('show'); if (S && S.token === tok) window.print(); });
      return;
    }
    toast('جارٍ تجهيز الطباعة… ' + (i + 1) + '/' + n, { sticky: true });
    pageSrc(i).then(function (src) {
      var im = new Image(); im.src = src; box.appendChild(im);
      i++; next();
    }).catch(function () { if (S) { S.busyPrint = false; toast('تعذّر تجهيز الطباعة', { err: true }); } });
  })();
}

/* ---------------------------------------------------------
   التنزيل وملء الشاشة
   --------------------------------------------------------- */
function download() {
  if (!S) return;
  if (S.type === 'pdf') {
    var url = abs(S.o.src), name = safeName(S.o.fileName || S.o.title, '.pdf');
    toast('جارٍ التنزيل…', { sticky: true });
    fetch(url).then(function (r) { if (!r.ok) throw new Error('http'); return r.blob(); })
      .then(function (b) { saveBlob(b, name); toast('تم التنزيل ✅'); })
      .catch(function () { toast('تعذّر التنزيل المباشر، سيُفتح الملف في نافذة جديدة', { err: true }); window.open(url, '_blank'); });
  } else {
    imagesToPdf();
  }
}

function toggleFs() {
  if (fsElement()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  var fn = root.requestFullscreen || root.webkitRequestFullscreen;
  if (fn) {
    var r = fn.call(root);
    if (r && r.catch) r.catch(function () { root.classList.toggle('focus'); });
  } else {
    /* متصفحات بلا Fullscreen API (مثل iPhone): نخفي العنوان فقط */
    root.classList.toggle('focus');
    el.Fs.classList.toggle('on', root.classList.contains('focus'));
    setTimeout(function () { if (S) layout(); }, 50);
  }
}

/* ---------------------------------------------------------
   تجميع الصور في ملف PDF (بدون مكتبات)
   --------------------------------------------------------- */
function imgToJpeg(src) {
  return new Promise(function (res, rej) {
    var im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 2400 / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      var c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      var x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
      x.drawImage(im, 0, 0, cw, ch);
      c.toBlob(function (b) {
        if (!b) return rej(new Error('blob'));
        var fr = new FileReader();
        fr.onload = function () { res({ w: cw, h: ch, data: new Uint8Array(fr.result) }); };
        fr.onerror = rej;
        fr.readAsArrayBuffer(b);
      }, 'image/jpeg', 0.88);
    };
    im.onerror = function () { rej(new Error('img')); };
    im.src = src;
  });
}

function buildPdf(imgs) {
  var enc = new TextEncoder(), parts = [], len = 0, offs = [];
  function push(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
  function obj(id, body) { offs[id] = len; push(id + ' 0 obj\n' + body + '\nendobj\n'); }
  var n = imgs.length, kids = [], PW = 595.28;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  for (var k = 0; k < n; k++) kids.push((3 + 3 * k) + ' 0 R');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
  imgs.forEach(function (im, k) {
    var pg = 3 + 3 * k, ct = pg + 1, ix = pg + 2, ph = PW * im.h / im.w;
    var pwS = PW.toFixed(2), phS = ph.toFixed(2);
    obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pwS + ' ' + phS + '] /Resources << /XObject << /Im0 ' + ix + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
    var cs = 'q ' + pwS + ' 0 0 ' + phS + ' 0 0 cm /Im0 Do Q';
    obj(ct, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
    offs[ix] = len;
    push(ix + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.data.length + ' >>\nstream\n');
    push(im.data);
    push('\nendstream\nendobj\n');
  });
  var total = 3 + 3 * n, xref = len, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (var id = 1; id < total; id++) x += ('0000000000' + offs[id]).slice(-10) + ' 00000 n \n';
  push(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}

function imagesToPdf() {
  if (S.busyPdf) return;
  S.busyPdf = true;
  el.Print.disabled = true;
  var tok = S.token, srcs = S.o.sources, out = [], i = 0, failed = 0, name = safeName(S.o.fileName || S.o.title, '.pdf');
  toast('جارٍ تجهيز ملف PDF… 0/' + srcs.length, { sticky: true });
  (function next() {
    if (!S || S.token !== tok) return;
    if (i >= srcs.length) {
      S.busyPdf = false; el.Print.disabled = false;
      if (!out.length) { toast('تعذّر تجهيز الملف', { err: true }); return; }
      try {
        saveBlob(buildPdf(out), name);
        toast(failed ? 'تم التنزيل (تعذّر تضمين ' + failed + ' صورة)' : 'تم تنزيل ملف PDF ✅', { err: !!failed });
      } catch (e) { console.error(e); toast('تعذّر إنشاء الملف', { err: true }); }
      return;
    }
    imgToJpeg(srcs[i].src).then(function (r) { out.push(r); }, function () { failed++; }).then(function () {
      i++;
      if (S && S.token === tok) toast('جارٍ تجهيز ملف PDF… ' + i + '/' + srcs.length, { sticky: true });
      setTimeout(next, 0);
    });
  })();
}

window.BacReader = { open: open, close: close, _buildPdf: buildPdf };
})();
