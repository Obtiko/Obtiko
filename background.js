/* Obtiko — Background.js : خلفية تقنية تعليمية مرسومة بالكود (SVG + CSS) ومتحركة بنعومة.
   (كان اسمه bg-v7.js) ملف مستقل: يحقن طبقة #bacBg خلف المحتوى، ويُخفي الخلفيات القديمة.
   يعمل مع Background.css (الذي يضبط لون الصفحة الاحتياطي ويُخفي body::before/::after مسبقًا).
   الأخضر أساسي، الأزرق ثانوي، البرتقالي لمسات رفيعة فقط. كل خط بلون مستقل بلا خلط ألوان.

   - fitBasmala(): تتعرف على شكل صورة البسملة (شفافة مقصوصة أو مربّعة بخلفية سوداء)
     وتضيف الفئة is-boxed عند الحاجة. في هذه النسخة تُعاد المعايرة عند load وعند
     ظهور الصورة متأخرة (يُراقَب DOM)، ولا تُترك الفئة عالقة إن تغيّر مصدر الصورة. */
(function () {
'use strict';
if (window.__bacBackground) return;
window.__bacBackground = true;

/* ---------- الأنماط ---------- */
var CSS =
'html{background:#00110F!important}html[data-theme="light"]{background:#f6fbf8!important}' +
'body{background:transparent!important}' +
'body::before,body::after,html::before,#bacBgCanvas{display:none!important}' +
'#bacBg{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;' +
  '--ic:#2b4a4c;--ic-o:.55;--dot:#0d5a43;--bar-o:1;' +
  'background:radial-gradient(ellipse 70% 60% at 50% 50%,#00110F 0%,#000d0b 100%)}' +
'html[data-theme="light"] #bacBg{--ic:#6f8f93;--ic-o:.5;--dot:#7fb69c;--bar-o:.55;' +
  'background:radial-gradient(ellipse 70% 60% at 50% 50%,#fbfffd 0%,#eef7f2 100%)}' +
'#bacBg svg{position:absolute;display:block}' +
'#bacBg .corner{width:min(66vw,920px);height:auto;opacity:var(--bar-o)}' +
'#bacBg .tl{left:0;top:0}' +
'#bacBg .br{right:0;bottom:0;transform:rotate(180deg)}' +
'#bacBg .icons{inset:0;width:100%;height:100%}' +
'#bacBg .ic{fill:none;stroke:var(--ic);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:var(--ic-o)}' +
'#bacBg .dot{fill:var(--dot);animation:bgPulse 5s ease-in-out infinite}' +
'@keyframes bgPulse{0%,100%{opacity:.25}50%{opacity:.85}}' +
'@keyframes bgDrift{0%{transform:translateX(0)}100%{transform:translateX(34px)}}' +
'@keyframes bgDriftR{0%{transform:translateX(0)}100%{transform:translateX(-26px)}}' +
'@keyframes bgDash{to{stroke-dashoffset:-120}}' +
'@keyframes bgSpin{to{transform:rotate(360deg)}}' +
'@keyframes bgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}' +
'@keyframes bgNuc{0%,100%{opacity:.5}50%{opacity:1}}' +
'@keyframes bgFlip{0%,55%{transform:scaleX(1);opacity:1}75%{transform:scaleX(-1);opacity:1}' +
  '85%{transform:scaleX(-1);opacity:0}86%{transform:scaleX(1);opacity:0}100%{transform:scaleX(1);opacity:1}}' +
'#bacBg .d1{animation:bgDrift 16s ease-in-out infinite alternate}' +
'#bacBg .d2{animation:bgDrift 21s ease-in-out -6s infinite alternate}' +
'#bacBg .d3{animation:bgDriftR 18s ease-in-out -3s infinite alternate}' +
'#bacBg .dash{stroke-dasharray:4 12;animation:bgDash 9s linear infinite}' +
'#bacBg .atom-spin{animation:bgSpin 70s linear infinite}' +
'#bacBg .nuc{animation:bgNuc 3.6s ease-in-out infinite}' +
'#bacBg .plus{animation:bgFloat 9s ease-in-out infinite}' +
'#bacBg .plus.b{animation-duration:12s;animation-delay:-4s}' +
'#bacBg .flip{transform-origin:0 0;animation:bgFlip 9s ease-in-out infinite}' +
'@media (max-width:700px){#bacBg .corner{width:92vw}#bacBg .hide-m{display:none}}' +
'@media (prefers-reduced-motion:reduce){#bacBg *{animation:none!important}}';

/* ---------- ركن الخطوط المائلة (نظام إحداثيات مُدار -40°) ----------
   u: الطول على امتداد الخط، v: البعد العمودي عن الزاوية. */
function bar(u1, u2, v, w, fill, cls, rx) {
  return '<rect class="' + (cls || '') + '" x="' + u1 + '" y="' + v + '" width="' + (u2 - u1) +
    '" height="' + w + '" rx="' + (rx == null ? w / 2 : rx) + '" fill="' + fill + '"/>';
}
function grad(id, color, o1, o2) {
  return '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity="' + o1 + '"/>' +
    '<stop offset=".6" stop-color="' + color + '" stop-opacity="' + (o1 * .85) + '"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="' + o2 + '"/></linearGradient>';
}
function corner(cls, id, accent) {
  var accentBar = accent === 'blue'
    ? bar(-150, 120, 250, 52, '#0b8fe0', 'd3')
    : bar(-150, 120, 250, 46, '#e8801a', 'd3');
  return '<svg class="corner ' + cls + '" viewBox="0 0 900 640" preserveAspectRatio="xMinYMin meet" aria-hidden="true">' +
    '<defs>' + grad(id + 'a', '#0a4a30', .95, 0) + grad(id + 'b', '#12b062', .9, 0) +
    grad(id + 'c', '#f08a24', .9, 0) + grad(id + 'd', '#1fbf73', .8, 0) + grad(id + 'e', '#0d6b45', .6, 0) + '</defs>' +
    '<g transform="rotate(-40)">' +
      bar(-500, 700, 18, 64, 'url(#' + id + 'a)', 'd1', 6) +
      bar(-500, 760, 96, 92, 'url(#' + id + 'b)', 'd2', 6) +
      bar(-100, 620, 206, 2.5, 'url(#' + id + 'c)', 'd1', 1) +
      bar(120, 640, 228, 2, 'url(#' + id + 'd)', 'd2', 1) +
      bar(-300, 560, 336, 2, 'url(#' + id + 'e)', 'd3', 1) +
      accentBar +
    '</g>' +
    '<path class="dash" d="M0 470 C150 380 250 270 360 170 S540 50 650 0" fill="none" stroke="#1e90ff" stroke-opacity=".55" stroke-width="2"/>' +
    '<path d="M0 520 C170 420 280 310 400 205 S580 70 700 0" fill="none" stroke="#1e90ff" stroke-opacity=".28" stroke-width="1.5"/>' +
  '</svg>';
}

/* ---------- الأيقونات التعليمية (شفافة جدًا) ---------- */
var ORBIT = 'M-62 0a62 22 0 1 0 124 0a62 22 0 1 0 -124 0';
function electron(rot, dur, delay) {
  return '<g transform="rotate(' + rot + ')"><path class="ic" d="' + ORBIT + '"/>' +
    '<circle r="3.4" fill="var(--ic)" opacity=".9"><animateMotion dur="' + dur + 's" begin="-' + delay + 's" repeatCount="indefinite" path="' + ORBIT + '"/></circle></g>';
}
var ATOM = '<g transform="translate(300 580)"><g class="atom-spin">' +
  electron(0, 7, 0) + electron(60, 9, 3) + electron(120, 11, 6) + '</g>' +
  '<circle class="nuc" r="6" fill="var(--ic)"/></g>';

var BOOK = '<g transform="translate(1080 440) rotate(-8)">' +
  '<path class="ic" d="M0 -8 C-30 -26 -62 -22 -84 -12 L-80 70 C-60 62 -30 64 0 80 Z"/>' +
  '<path class="ic" d="M0 -8 C30 -26 62 -22 84 -12 L80 70 C60 62 30 64 0 80 Z"/>' +
  '<path class="ic" d="M-70 6 C-52 2 -34 4 -14 14M-70 24 C-52 20 -34 22 -14 32M-70 42 C-52 38 -34 40 -14 50" opacity=".8"/>' +
  '<g class="flip"><path class="ic" d="M0 -8 C30 -26 62 -22 84 -12 L80 70 C60 62 30 64 0 80 Z" style="fill:var(--ic);fill-opacity:.12"/>' +
  '<path class="ic" d="M14 14 C32 4 52 4 70 8M14 32 C32 22 52 22 70 26M14 50 C32 40 52 40 70 44" opacity=".8"/></g></g>';

function plus(x, y, s, cls) {
  return '<g transform="translate(' + x + ' ' + y + ')"><g class="plus ' + (cls || '') + '"><path class="ic" d="M-' + s + ' 0H' + s + 'M0 -' + s + 'V' + s + '"/></g></g>';
}
function dots(x, y) {
  var out = '<g transform="translate(' + x + ' ' + y + ')" class="hide-m">';
  for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
    out += '<circle class="dot" cx="' + (c * 26) + '" cy="' + (r * 26) + '" r="3.2" style="animation-delay:' + (-(r + c) * .7) + 's"/>';
  return out + '</g>';
}

var ICONS = '<svg class="icons" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
  '<defs>' + grad('gp', '#0c5a3a', .35, 0) + '</defs>' +
  '<g class="hide-m">' + ATOM + BOOK + plus(1450, 275, 14) + plus(830, 835, 13, 'b') + dots(150, 690) + '</g>' +
  '<g transform="translate(1010 770) rotate(-40)"><rect class="d2" x="0" y="0" width="230" height="46" rx="23" fill="url(#gp)"/></g>' +
  '</svg>';

/* ---------- البسملة في اللوحة الذكية (الصفحة الرئيسية) ----------
   الصورة المربّعة (نسبة العرض/الارتفاع أقل من 2.6) تحتاج قصّ الفراغ حول الخط؛
   الصورة الشفافة المقصوصة تُعرض كما هي. الحكم يتم من أبعاد الصورة الفعلية. */
function applyBasmala(im) {
  if (!im) return;
  var w = im.naturalWidth, h = im.naturalHeight;
  if (!w || !h) { im.classList.remove('is-boxed'); return; }
  im.classList.toggle('is-boxed', w / h < 2.6);
}
function fitBasmala() {
  var im = document.querySelector('.bac-basmala-img');
  if (!im || im.getAttribute('data-bac-fit') === '1') return;
  im.setAttribute('data-bac-fit', '1');
  if (im.complete) applyBasmala(im);
  im.addEventListener('load', function () { applyBasmala(im); });
}

function watchBasmala() {
  fitBasmala();
  /* الصورة قد تُضاف أو تُستبدل بعد التحميل الأول */
  if (typeof MutationObserver !== 'function') return;
  var t;
  new MutationObserver(function () {
    clearTimeout(t);
    t = setTimeout(fitBasmala, 80);
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
}

/* ---------- الحقن ---------- */
function inject() {
  if (document.getElementById('bacBg')) return;
  var st = document.createElement('style');
  st.id = 'bacBgStyles';
  st.textContent = CSS;
  document.head.appendChild(st);

  var wrap = document.createElement('div');
  wrap.id = 'bacBg';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = corner('tl', 'gA', 'blue') + corner('br', 'gB', 'orange') + ICONS;
  document.body.insertBefore(wrap, document.body.firstChild);
  freezeOnPhone(wrap);
}

/* الهاتف فقط: تجميد حركة SMIL (animateMotion) التي لا يوقفها CSS؛ الحاسوب بلا أي تغيير */
function freezeOnPhone(wrap) {
  if (typeof window.matchMedia !== 'function') return;
  var mq = window.matchMedia('(max-width: 820px)');
  var sv = wrap.querySelector('svg.icons');
  if (!sv || typeof sv.pauseAnimations !== 'function') return;
  function apply(initial) {
    if (mq.matches) sv.pauseAnimations();
    else if (!initial) sv.unpauseAnimations();
  }
  apply(true);
  if (mq.addEventListener) mq.addEventListener('change', function () { apply(false); });
  else if (mq.addListener) mq.addListener(function () { apply(false); });
}

function boot() {
  inject();
  watchBasmala();
}

if (document.body) boot();
else document.addEventListener('DOMContentLoaded', boot);
})();
