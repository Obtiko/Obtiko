/* ============================================================
   Obtiko — translate.js  (المترجم المستقل — الفرنسية / الإنجليزية)
   زر عائم في صفحات مادتي الفرنسية والإنجليزية يفتح نافذة مترجم:
   مربع إدخال + مربع ترجمة، اكتشاف تلقائي للغة، تبديل اللغتين، نسخ، نطق،
   ومعاني بديلة للكلمة المفردة. يعمل بمحرّك Google Translate (نقطة gtx العامة).
   مستقل تمامًا عن القارئ والدروس والمواضيع: لا يقرأ ولا يغيّر أي محتوى.
   يُحمَّل من script.js (initLangTranslator) الذي يحدد لغة الصفحة عبر
   window.BAC_TRANSLATOR_LANG = 'fr' | 'en'.
   ============================================================ */
(function () {
'use strict';
if (window.BacTranslator) return;

var PAGE_LANG = window.BAC_TRANSLATOR_LANG === 'fr' ? 'fr' : 'en';
var NAMES = { fr: 'الفرنسية', en: 'الإنجليزية', ar: 'العربية', es: 'الإسبانية', de: 'الألمانية', it: 'الإيطالية', tr: 'التركية', pt: 'البرتغالية', ru: 'الروسية', zh: 'الصينية' };
var SPEECH = { fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' };
var MAX = 5000, CHUNK = 1000, DEBOUNCE = 550;

var st = { src: PAGE_LANG, tgt: 'ar', detected: null, out: '', req: 0, timer: 0, open: false, prevOverflow: '' };
var cache = {};
var ov, els = {};

/* ---------- تقسيم النص (يحفظ الأسطر والفقرات) ---------- */
function pieces(line, max) {
  var sents = line.match(/[^.!?…؟۔]+[.!?…؟۔]*\s*/g) || [line], out = [], cur = '';
  sents.forEach(function (s) {
    while (s.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(s.slice(0, max)); s = s.slice(max); }
    if (cur && (cur + s).length > max) { out.push(cur); cur = ''; }
    cur += s;
  });
  if (cur) out.push(cur);
  return out;
}
function split(text, max) {
  var chunks = [], buf = [], len = 0;
  function flush() { if (buf.length) { chunks.push({ t: buf.join('\n'), sep: '\n' }); buf = []; len = 0; } }
  text.split('\n').forEach(function (line) {
    if (line.length > max) {
      flush();
      var ps = pieces(line, max);
      ps.forEach(function (p, k) { chunks.push({ t: p, sep: k === ps.length - 1 ? '\n' : ' ' }); });
      return;
    }
    if (buf.length && len + 1 + line.length > max) flush();
    buf.push(line); len += line.length + 1;
  });
  flush();
  return chunks;
}

/* ---------- الاتصال بـ Google Translate ---------- */
function fetchJson(url) {
  var ctl = typeof AbortController === 'function' ? new AbortController() : null;
  var t = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
  return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
    clearTimeout(t); if (!r.ok) throw new Error('http ' + r.status); return r.json();
  }, function (e) { clearTimeout(t); throw e; });
}
function gChunk(text, sl, tl, withDict) {
  var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t' + (withDict ? '&dt=bd' : '') +
    '&sl=' + sl + '&tl=' + tl + '&q=' + encodeURIComponent(text);
  function once() {
    return fetchJson(url).then(function (d) {
      if (!d || !d[0]) throw new Error('bad reply');
      var alts = [];
      if (withDict && d[1]) d[1].forEach(function (g) { if (g && g[0] && g[1]) alts.push({ pos: g[0], words: g[1].slice(0, 5) }); });
      return { text: d[0].map(function (x) { return x && x[0] ? x[0] : ''; }).join(''), detected: typeof d[2] === 'string' ? d[2] : null, alts: alts };
    });
  }
  return once().catch(function () { return once(); });
}
function myMemory(text, sl, tl) {
  if (sl === 'auto' || text.length > 450) return Promise.reject(new Error('no fallback'));
  return fetchJson('https://api.mymemory.translated.net/get?langpair=' + sl + '|' + tl + '&q=' + encodeURIComponent(text)).then(function (d) {
    var r = d && d.responseData && d.responseData.translatedText;
    if (!r || /MYMEMORY WARNING|QUERY LENGTH/i.test(r)) throw new Error('mymemory');
    return { text: r, detected: null, alts: [] };
  });
}
function translate(text, sl, tl) {
  var key = sl + '|' + tl + '|' + text;
  if (cache[key]) return Promise.resolve(cache[key]);
  var single = text.indexOf(' ') === -1 && text.indexOf('\n') === -1 && text.length <= 40;
  var chunks = split(text, CHUNK), res = new Array(chunks.length), detected = null, alts = [];
  return chunks.reduce(function (p, c, i) {
    return p.then(function () {
      if (!c.t.trim()) { res[i] = c.t; return; }
      return gChunk(c.t, sl, tl, single && i === 0).then(function (r) {
        res[i] = r.text; if (!detected) detected = r.detected; if (i === 0) alts = r.alts;
      });
    });
  }, Promise.resolve()).then(function () {
    return { text: chunks.map(function (c, i) { return res[i] + (i < chunks.length - 1 ? c.sep : ''); }).join('').trim(), detected: detected, alts: alts };
  }).catch(function (e) {
    return myMemory(text, sl, tl).catch(function () { throw e; });
  }).then(function (r) { cache[key] = r; return r; });
}

/* ---------- الواجهة ---------- */
var CSS =
'.bac-tl-fab{position:fixed;left:16px;bottom:20px;z-index:10560;display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 18px;border:0;border-radius:999px;cursor:pointer;font-family:inherit;font-size:14px;font-weight:800;color:#000;background:var(--accent);box-shadow:0 8px 24px var(--accent-glow),0 4px 14px rgba(0,0,0,.35);transition:transform .25s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease}' +
'.bac-tl-fab:hover{transform:translateY(-3px) scale(1.04)}.bac-tl-fab:active{transform:scale(.94)}' +
'.bac-tl-fab:focus-visible,.bac-tl-card button:focus-visible,.bac-tl-card select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
'.bac-tl-ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}' +
'@media(max-width:480px){.bac-tl-fab{width:48px;padding:0;justify-content:center;left:12px;bottom:16px}.bac-tl-fab span{display:none}}' +
'.bac-tl-ov{position:fixed;inset:0;z-index:10600;display:none;pointer-events:none}' +
'.bac-tl-ov.open{display:block}' +
'.bac-tl-card{position:fixed;left:16px;bottom:80px;width:min(400px,calc(100vw - 24px));max-height:80vh;pointer-events:auto;overflow-y:auto;display:flex;flex-direction:column;gap:10px;direction:rtl;padding:12px;border:2px solid var(--border);border-radius:16px;background:var(--card-bg);color:var(--text);box-shadow:0 18px 44px rgba(0,0,0,.5);animation:bacTlIn .3s cubic-bezier(.22,.61,.36,1) both}' +
'@keyframes bacTlIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}' +
'.bac-tl-head{display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:grab;touch-action:none;user-select:none}' +
'.bac-tl-ttl{display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px;color:var(--accent)}' +
'.bac-tl-ttl small{font-weight:normal;font-size:11.5px;color:var(--text-secondary)}' +
'.bac-tl-card button{font-family:inherit}' +
'.bac-tl-x{width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;border-radius:10px;border:1.5px solid var(--danger);background:transparent;color:var(--danger);cursor:pointer}' +
'.bac-tl-x:hover{background:var(--danger-bg)}' +
'.bac-tl-langs{display:flex;align-items:center;gap:8px}' +
'.bac-tl-langs select{flex:1;min-width:0;height:42px;padding:0 12px;border-radius:12px;border:2px solid var(--empty-border);background:var(--bg);color:var(--text);font-family:inherit;font-size:14px;font-weight:bold;cursor:pointer}' +
'.bac-tl-langs select:focus{border-color:var(--accent)}' +
'.bac-tl-swap{flex-shrink:0;width:42px;height:42px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;border:1.5px solid var(--accent);background:var(--bg);color:var(--accent);cursor:pointer;transition:background-color .2s,transform .3s}' +
'.bac-tl-swap:hover:not(:disabled){background:var(--accent-glow);transform:rotate(180deg)}.bac-tl-swap:disabled{opacity:.4;cursor:not-allowed}' +
'.bac-tl-boxes{display:grid;grid-template-columns:1fr;gap:10px}' +
'.bac-tl-box{display:flex;flex-direction:column;border:2px solid var(--empty-border);border-radius:14px;background:var(--bg);overflow:hidden;transition:border-color .2s}' +
'.bac-tl-box:focus-within{border-color:var(--accent)}.bac-tl-box.out{background:var(--featured-tint)}' +
'.bac-tl-box textarea,.bac-tl-res{flex:1;min-height:80px;max-height:22vh;margin:0;padding:12px 14px;border:0;outline:0;resize:none;background:transparent;color:var(--text);font-family:inherit;font-size:15px;line-height:1.8;overflow-y:auto}' +
'@media(max-width:640px){.bac-tl-box textarea,.bac-tl-res{min-height:120px;max-height:26vh}}' +
'.bac-tl-res{white-space:pre-wrap;word-break:break-word;unicode-bidi:plaintext}.bac-tl-res .ph{color:var(--text-secondary);opacity:.7}' +
'.bac-tl-res.err{color:var(--danger);font-size:14px}' +
'.bac-tl-bar{display:flex;align-items:center;gap:6px;min-height:40px;padding:4px 8px;border-top:1px dashed var(--empty-border);font-size:12px;color:var(--text-secondary)}' +
'.bac-tl-bar .sp{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
'.bac-tl-bar button{height:30px;min-width:30px;padding:0 9px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border-radius:8px;border:1.5px solid var(--empty-border);background:transparent;color:var(--text);font-size:12px;font-weight:bold;cursor:pointer;transition:border-color .2s,background-color .2s}' +
'.bac-tl-bar button:hover{border-color:var(--accent);background:var(--accent-glow)}' +
'.bac-tl-bar .bac-tl-ic{width:16px;height:16px}' +
'.bac-tl-alts{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--empty-border);border-radius:12px;background:var(--bg);font-size:13.5px}' +
'.bac-tl-alts[hidden]{display:none}.bac-tl-alts b{color:var(--accent);margin-inline-end:8px}' +
'.bac-tl-chip{display:inline-block;margin:2px 3px;padding:3px 10px;border-radius:999px;border:1px solid var(--empty-border);cursor:pointer;background:transparent;color:var(--text);font-size:13px}' +
'.bac-tl-chip:hover{border-color:var(--accent);color:var(--accent)}' +
'.bac-tl-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:11.5px;color:var(--footer-text)}' +
'.bac-tl-gt{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:10px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-size:12.5px;font-weight:bold;cursor:pointer}' +
'.bac-tl-gt:hover{background:var(--accent);color:#000}' +
'@media(prefers-reduced-motion:reduce){.bac-tl-card{animation:none}.bac-tl-swap{transition:none}}';

var I = {
  tr: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/></svg>',
  x: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  swap: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
  spk: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  cp: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  ext: '<svg class="bac-tl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3l-9 9M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/></svg>'
};
function opt(v, t, sel) { return '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + t + '</option>'; }

function build() {
  if (document.getElementById('bacTlStyles')) return;
  var s = document.createElement('style'); s.id = 'bacTlStyles'; s.textContent = CSS; document.head.appendChild(s);

  var fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'bac-tl-fab'; fab.id = 'bacTlFab';
  fab.setAttribute('aria-label', 'فتح المترجم'); fab.title = 'مترجم ' + NAMES[PAGE_LANG] + ' ← العربية';
  fab.innerHTML = I.tr + '<span>ترجمة</span>';
  fab.addEventListener('click', open);
  document.body.appendChild(fab); fab.style.display = 'none';
window.addEventListener('bac-reader-change', function () {
  var on = !!document.querySelector('.bac-rd.open');
  fab.style.display = on ? '' : 'none';
  if (!on && st.open) close();
});

  ov = document.createElement('div');
  ov.className = 'bac-tl-ov'; ov.id = 'bacTlOv';
  ov.innerHTML =
    '<div class="bac-tl-card" role="dialog" aria-modal="true" aria-label="المترجم">' +
      '<div class="bac-tl-head"><div class="bac-tl-ttl">' + I.tr + '<span>مترجم Obtiko</span><small>بمحرّك Google Translate</small></div>' +
        '<button type="button" class="bac-tl-x" data-a="close" aria-label="إغلاق المترجم" title="إغلاق (Esc)">' + I.x + '</button></div>' +
      '<div class="bac-tl-langs">' +
        '<select id="bacTlSrc" aria-label="لغة النص">' + opt('auto', 'اكتشاف تلقائي') + opt('fr', 'الفرنسية', PAGE_LANG === 'fr') + opt('en', 'الإنجليزية', PAGE_LANG === 'en') + opt('ar', 'العربية') + '</select>' +
        '<button type="button" class="bac-tl-swap" data-a="swap" id="bacTlSwap" aria-label="تبديل اللغتين" title="تبديل اللغتين">' + I.swap + '</button>' +
        '<select id="bacTlTgt" aria-label="لغة الترجمة">' + opt('ar', 'العربية', true) + opt('fr', 'الفرنسية') + opt('en', 'الإنجليزية') + '</select>' +
      '</div>' +
      '<div class="bac-tl-boxes">' +
        '<div class="bac-tl-box"><textarea id="bacTlIn" dir="auto" maxlength="' + MAX + '" spellcheck="false" placeholder="اكتب كلمة أو جملة أو فقرة كاملة…" aria-label="النص المراد ترجمته"></textarea>' +
          '<div class="bac-tl-bar"><span class="sp" id="bacTlDet"></span><span id="bacTlCnt">0 / ' + MAX + '</span>' +
          '<button type="button" data-a="say-in" title="نطق النص" aria-label="نطق النص">' + I.spk + '</button>' +
          '<button type="button" data-a="clear" title="مسح">مسح</button></div></div>' +
        '<div class="bac-tl-box out"><div class="bac-tl-res" id="bacTlOut" aria-live="polite"><span class="ph">ستظهر الترجمة هنا</span></div>' +
          '<div class="bac-tl-bar"><span class="sp" id="bacTlSt"></span>' +
          '<button type="button" data-a="say-out" title="نطق الترجمة" aria-label="نطق الترجمة">' + I.spk + '</button>' +
          '<button type="button" data-a="copy" title="نسخ الترجمة">' + I.cp + '<span id="bacTlCpTxt">نسخ</span></button></div></div>' +
      '</div>' +
      '<div class="bac-tl-alts" id="bacTlAlts" hidden></div>' +
    
    '</div>';
  document.body.appendChild(ov);
    var head = ov.querySelector('.bac-tl-head'), card = ov.querySelector('.bac-tl-card');
head.addEventListener('pointerdown', function (e) {
  if (e.target.closest('button')) return;
  var r = card.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  card.style.left = r.left + 'px'; card.style.top = r.top + 'px'; card.style.bottom = 'auto';
  head.setPointerCapture(e.pointerId);
  function mv(ev) {
    card.style.left = Math.max(0, Math.min(ev.clientX - dx, innerWidth - card.offsetWidth)) + 'px';
    card.style.top = Math.max(0, Math.min(ev.clientY - dy, innerHeight - card.offsetHeight)) + 'px';
  }
  function up() { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); }
  head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
  });
  ['Src', 'Tgt', 'In', 'Out', 'Det', 'Cnt', 'St', 'Alts', 'Swap', 'CpTxt'].forEach(function (k) { els[k] = document.getElementById('bacTl' + k); });
  if (!('speechSynthesis' in window)) ov.querySelectorAll('[data-a^="say"]').forEach(function (b) { b.style.display = 'none'; });

  ov.addEventListener('click', function (e) {
    if (e.target === ov) return close();
    var b = e.target.closest ? e.target.closest('[data-a]') : null; if (b) act(b.getAttribute('data-a'));
    var chip = e.target.closest ? e.target.closest('.bac-tl-chip') : null;
    if (chip) { els.In.value = chip.textContent; onInput(true); }
  });
  els.In.addEventListener('input', function () { onInput(false); });
  els.In.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
  els.Src.addEventListener('change', function () { langChange('src'); });
  els.Tgt.addEventListener('change', function () { langChange('tgt'); });
  /* Esc يغلق المترجم فقط ولا يصل للقارئ الذي يُغلق بـ Esc أيضًا */
  document.addEventListener('keydown', function (e) {
    if (st.open && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
  }, true);
}

function langName(c) { return NAMES[c] || (c ? c.toUpperCase() : ''); }
function setOut(html, cls) {
  els.Out.className = 'bac-tl-res' + (cls ? ' ' + cls : '');
  if (html === null) { els.Out.innerHTML = '<span class="ph">ستظهر الترجمة هنا</span>'; return; }
  els.Out.textContent = html;
}
function updateSwap() {
  var cand = st.src === 'auto' ? st.detected : st.src;
  els.Swap.disabled = !(cand && NAMES[cand] && /^(ar|fr|en)$/.test(cand));
}
function langChange(which) {
  var prevSrc = st.src, prevTgt = st.tgt;
  st.src = els.Src.value; st.tgt = els.Tgt.value;
  if (st.src !== 'auto' && st.src === st.tgt) {      /* نفس اللغتين: نبدّل الأخرى كما يفعل Google */
    if (which === 'src') { st.tgt = prevSrc === 'auto' ? (st.src === 'ar' ? PAGE_LANG : 'ar') : prevSrc; els.Tgt.value = st.tgt; }
    else { st.src = prevTgt; els.Src.value = st.src; }
  }
  st.detected = null; updateSwap();
  if (els.In.value.trim()) run(); 
}
function onInput(immediate) {
  var n = els.In.value.length; els.Cnt.textContent = n + ' / ' + MAX;
  clearTimeout(st.timer);
  if (!els.In.value.trim()) { st.req++; st.out = ''; st.detected = null; els.Det.textContent = ''; els.St.textContent = ''; els.Alts.hidden = true; setOut(null); updateSwap(); return; }
  if (immediate) run(); else st.timer = setTimeout(run, DEBOUNCE);
}
function run() {
  clearTimeout(st.timer);
  var text = els.In.value.trim(); if (!text) return;
  var req = ++st.req, sl = st.src, tl = st.tgt;
  els.Out.setAttribute('dir', tl === 'ar' ? 'rtl' : 'ltr');
  els.St.textContent = 'جارٍ الترجمة…';
  translate(text, sl, tl).then(function (r) {
    if (req !== st.req) return;
    st.out = r.text; st.detected = r.detected;
    setOut(r.text);
    els.Det.textContent = sl === 'auto' && r.detected ? 'تم اكتشاف: ' + langName(r.detected) : '';
    els.St.textContent = sl === 'auto' && r.detected === tl ? 'النص بنفس لغة الهدف — غيّر لغة الترجمة' : '';
    updateSwap(); renderAlts(r.alts, tl);
  }).catch(function (e) {
    if (req !== st.req) return;
    console.error('[Obtiko][المترجم]', e);
    st.out = ''; els.St.textContent = ''; els.Alts.hidden = true;
    setOut('تعذّرت الترجمة. تحقق من اتصال الإنترنت وأعد المحاولة، أو استعمل زر «فتح في Google Translate».', 'err');
  });
}
function renderAlts(alts, tl) {
  els.Alts.innerHTML = '';
  if (!alts || !alts.length) { els.Alts.hidden = true; return; }
  alts.forEach(function (g) {
    var row = document.createElement('div'), b = document.createElement('b'); b.textContent = g.pos; row.appendChild(b);
    g.words.forEach(function (w) { var c = document.createElement('button'); c.type = 'button'; c.className = 'bac-tl-chip'; c.textContent = w; c.title = 'ترجمة هذه الكلمة'; row.appendChild(c); });
    els.Alts.appendChild(row);
  });
  els.Alts.setAttribute('dir', tl === 'ar' ? 'rtl' : 'ltr'); els.Alts.hidden = false;
}

function speak(text, lang) {
  if (!text || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = SPEECH[lang] || lang || 'en-US'; speechSynthesis.speak(u); } catch (e) {}
}
function copyText(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
  return new Promise(function (res, rej) {
    var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } ta.remove();
  });
}
function act(a) {
  if (a === 'close') return close();
  if (a === 'clear') { els.In.value = ''; onInput(true); els.In.focus(); return; }
  if (a === 'swap') {
    var ns = st.src === 'auto' ? st.detected : st.src;
    if (!ns || !/^(ar|fr|en)$/.test(ns)) return;
    var oldOut = st.out, oldTgt = st.tgt;
    st.src = oldTgt; st.tgt = ns; st.detected = null;
    els.Src.value = st.src; els.Tgt.value = st.tgt;
    if (oldOut) { els.In.value = oldOut; onInput(true); } else updateSwap();
    return;
  }
  if (a === 'say-in') return speak(els.In.value, st.src === 'auto' ? (st.detected || PAGE_LANG) : st.src);
  if (a === 'say-out') return speak(st.out, st.tgt);
  if (a === 'copy') {
    if (!st.out) return;
    return copyText(st.out).then(function () { els.CpTxt.textContent = 'تم النسخ'; setTimeout(function () { els.CpTxt.textContent = 'نسخ'; }, 1400); }, function () {});
  }

}
function open() {
  build(); if (st.open) return;
  st.open = true; st.prevOverflow = document.body.style.overflow;
  ov.classList.add('open'); updateSwap();
  setTimeout(function () { els.In.focus(); }, 60);
}
function close() {
  if (!st.open) return;
  st.open = false; ov.classList.remove('open');
  try { speechSynthesis.cancel(); } catch (e) {}
}

window.BacTranslator = { open: open, close: close, _t: { split: split, pieces: pieces } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
