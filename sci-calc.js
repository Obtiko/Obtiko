/* Obtiko — sci-calc.js : آلة حاسبة علمية تُفتح داخل القارئ (reader.js) في صفحات الرياضيات فقط */
(function () {
'use strict';
const CSS = `
§{position:absolute;right:12px;bottom:12px;z-index:6;width:min(400px,calc(100% - 24px));max-height:calc(100% - 24px);overflow-y:auto;border-radius:22px;background:linear-gradient(160deg,#252a2e,#111416);border:2px solid var(--border);box-shadow:0 18px 50px rgba(0,0,0,.55),0 0 22px var(--accent-glow);direction:ltr;font-family:Arial,sans-serif;user-select:none;-webkit-user-select:none;display:none}
§.open{display:block}
§.left{right:auto;left:12px}
§ *{box-sizing:border-box}
§ .bsc-bar{display:flex;align-items:center;gap:6px;padding:9px 12px 4px;color:#9aa5ab;font:700 12px Arial,sans-serif;letter-spacing:1px}
§ .bsc-bar span{flex:1}
§ .bsc-bar button{width:28px;height:26px;border-radius:7px;border:1px solid #4a5258;background:#2f353a;color:#cfd6da;font:700 13px Arial,sans-serif;cursor:pointer;padding:0}
§ .bsc-bar button:hover{border-color:var(--accent);color:var(--accent)}
§ .sc-device{padding:6px 12px 14px}
§ .sc-lcd{background:linear-gradient(180deg,#d2dcc9,#c0cbb7);border-radius:12px;border:3px solid #0a0c0d;box-shadow:inset 0 2px 8px rgba(0,0,0,.35);color:#10150f;padding:5px 10px 8px;margin-bottom:12px}
§ .sc-status{display:flex;gap:10px;font:700 10px Arial,sans-serif;height:14px;align-items:center}
§ .sc-status span{opacity:.14}
§ .sc-status span.on{opacity:1}
§ .sc-expr{font-size:25px;min-height:66px;overflow-x:auto;padding:6px 2px;white-space:nowrap;cursor:text;scrollbar-width:none;display:flex;align-items:center}
§ .sc-expr::-webkit-scrollbar{display:none}
§ .sc-res{font-size:28px;font-weight:bold;min-height:42px;overflow-x:auto;display:flex;justify-content:flex-end;align-items:center;white-space:nowrap;scrollbar-width:none;border-top:1px solid rgba(16,21,15,.18);padding-top:3px}
§ .sc-res .er{font-size:19px}
§ .l{display:inline-flex;align-items:center;white-space:nowrap}
§ .c{display:inline-block;line-height:1.25}
§ .c.op{margin:0 .16em}
§ .c.cm{font-style:italic;margin:0 .06em}
§ .cur{display:inline-block;width:0;height:1.2em;border-left:2px solid #10150f;margin:0 1px 0 -1px;animation:bscBlink 1s step-end infinite}
@keyframes bscBlink{50%{opacity:0}}
§ .ph{display:inline-block;width:.5em;height:.8em;border:1.5px dashed rgba(16,21,15,.5);border-radius:2px;margin:0 1px}
§ .fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 .12em;font-size:.85em}
§ .fr>span:first-child{border-bottom:2px solid currentColor;padding:0 .2em .06em;display:inline-flex;justify-content:center;align-items:center;align-self:stretch}
§ .fr>span:last-child{padding:.06em .2em 0;display:inline-flex;justify-content:center;align-items:center}
§ .sup{font-size:.62em;align-self:flex-start;margin:-.1em 0 0 .08em}
§ .ab{display:inline-flex;align-items:center;border-left:2px solid currentColor;border-right:2px solid currentColor;padding:0 .14em;margin:0 .08em}
§ .rt{display:inline-flex;align-items:stretch;margin:0 .1em}
§ .rs{position:relative;flex:0 0 .7em}
§ .rs svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
§ .rr{border-top:2px solid currentColor;padding:.12em .12em 0 .05em}
§ .l.ri{font-size:.5em;align-self:flex-start;min-width:1.1em;min-height:1.1em;padding:1px 3px;margin-right:-.15em;border:1px dashed transparent;justify-content:center}
§ .l.ri.e{border-color:rgba(16,21,15,.45)}
§ .l.ri.act{border:1px solid #10150f;background:rgba(255,255,255,.45)}
§ .sc-fk,§ .sc-nk,§ .sc-xk{display:grid;gap:6px}
§ .sc-xk{grid-template-columns:repeat(2,1fr);margin-bottom:10px}
§ .sc-fk{grid-template-columns:repeat(6,1fr);margin-bottom:10px}
§ .sc-nk{grid-template-columns:repeat(5,1fr)}
§ .k{position:relative;height:40px;padding:11px 0 0;border:0;border-radius:9px;font:700 14px Arial,sans-serif;cursor:pointer;color:#f2f4f5;background:linear-gradient(#4a5258,#363c41);box-shadow:0 3px 0 #15181a,0 4px 6px rgba(0,0,0,.4);transition:transform .08s ease,box-shadow .08s ease,filter .2s;touch-action:manipulation}
§ .k:hover{filter:brightness(1.15)}
§ .k:active{transform:translateY(2px);box-shadow:0 1px 0 #15181a}
§ .k small{position:absolute;top:2px;left:0;right:0;font-size:9px;font-weight:700;color:#ffc94d;line-height:1.2;pointer-events:none}
§ .k-nk{height:46px;padding-top:0;font-size:18px}
§ .k-num{background:linear-gradient(#f3f4f5,#d5d9dc);color:#111}
§ .k-op{background:linear-gradient(#62696f,#474d52);font-size:19px}
§ .k-del{background:linear-gradient(#ff9a3c,#e8741a);color:#1a0d00}
§ .k-eq{background:linear-gradient(var(--accent),var(--accent));color:#000}
§ .k-sh{background:linear-gradient(#ffd24d,#d9a91c);color:#2b2000}
§ .k-nv{font-size:15px}
§ .shift-on .k small{text-shadow:0 0 6px #ffc94d}
§ .shift-on .k-sh{box-shadow:0 0 14px #ffd24d}
§ .sc-hint{color:#ff8a8a;font-size:12px;min-height:16px;padding:0 14px 8px;direction:rtl}
§ .bsc-tips{direction:rtl;padding:2px 16px 14px;color:#b9c3c8;font-size:12.5px;line-height:1.9}
§ .bsc-tips b{color:#fff}
§ .bsc-tips[hidden]{display:none}
@media (max-width:560px){§{left:8px;right:8px;bottom:8px;width:auto}§.left{left:8px}}
@media (max-height:720px){§ .k{height:33px;padding-top:9px}§ .k-nk{height:38px}§ .sc-expr{min-height:52px;font-size:22px}§ .sc-res{min-height:34px;font-size:24px}}
@media (prefers-reduced-motion:reduce){§ .cur{animation:none}}
`;
const PANEL = `<div class="bsc-bar"><span>🧮 الآلة الحاسبة العلمية</span><button type="button" id="bscSide" title="نقل إلى الجهة الأخرى">⇄</button><button type="button" id="bscTip" title="طريقة الاستخدام">؟</button><button type="button" id="bscX" title="إغلاق (Esc)">✕</button></div>
<div class="sc-device" id="scDevice" dir="ltr">
<div class="sc-lcd"><div class="sc-status"><span id="stSh">SHIFT</span><span id="stDeg">DEG</span><span id="stRad">RAD</span><span id="stM">M</span><span id="stSd">S⇔D</span></div><div class="sc-expr" id="scExpr"></div><div class="sc-res" id="scRes"></div></div>
<div class="sc-fk" id="scFk"></div><div class="sc-nk" id="scNk"></div></div>
<div class="sc-hint" id="scHint"></div>
<div class="bsc-tips" id="bscTips" hidden><b>الجذر:</b> اضغط √ ثم اكتب ما تحته، ولتغيير رتبته اضغط المربع الصغير فوق الجذر (أو ◄ عند بداية ما تحته) واكتب الرتبة، أو SHIFT ثم √. <br><b>الأس:</b> xʸ ثم الأس ثم ► للخروج. <b>الكسر:</b> اكتب البسط ثم a/b ثم المقام ثم ►. <br><b>SHIFT</b> لتفعيل الوظائف الذهبية. <b>S⇔D</b> للتبديل بين الكسر/√/π والعشري. <b>DRG</b> درجات/راديان. <br>لوحة المفاتيح تعمل أيضاً، و Esc للإغلاق.</div>`;
/*ENGINE_START*/
const DIGITS = '0123456789';
const FNDISP = { sin:'sin', cos:'cos', tan:'tan', asin:'sin⁻¹', acos:'cos⁻¹', atan:'tan⁻¹', log:'log', ln:'ln' };
const SVGR = '<svg viewBox="0 0 12 20" preserveAspectRatio="none"><path d="M0.5 11.5L2.8 9.8 6 18.5 11.2 1.4 12 1.4" fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>';

function CalcError(kind) { this.kind = kind; }
const bad = k => new CalcError(k);
const isInt = Number.isInteger;
const isDig = v => v.length === 1 && DIGITS.indexOf(v) >= 0;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- نموذج التعبير (شجرة) ---------- */
function mkList(owner) { const l = []; l.owner = owner || null; return l; }
function mkNode(t, v) { return { t: t, v: v, parent: null }; }
function mkComp(t, n, entry) {
  const c = { t: t, v: null, parent: null, entry: entry || 0, slots: [] };
  for (let i = 0; i < n; i++) c.slots.push(mkList(c));
  return c;
}
function cloneList(src, owner) {
  const out = mkList(owner);
  src.forEach(n => {
    const c = { t: n.t, v: n.v, parent: out, entry: n.entry };
    if (n.slots) c.slots = n.slots.map(s => cloneList(s, c));
    out.push(c);
  });
  return out;
}

/* ---------- الحساب ---------- */
function sinCos(x, deg, wantCos) {
  if (deg) {
    let r = x % 360; if (r < 0) r += 360;
    if (wantCos) r = (r + 90) % 360;
    if (r === 0 || r === 180) return 0;
    if (r === 90) return 1;
    if (r === 270) return -1;
    return Math.sin(r * Math.PI / 180);
  }
  const v = wantCos ? Math.cos(x) : Math.sin(x);
  return Math.abs(v) < 1e-15 ? 0 : v;
}
function tanF(x, deg) {
  if (deg) {
    let r = x % 360; if (r < 0) r += 360;
    if (r % 180 === 90) throw bad('math');
  } else if (Math.abs(Math.cos(x)) < 1e-14) throw bad('math');
  return sinCos(x, deg, false) / sinCos(x, deg, true);
}
function ratio(b) {
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, x = Math.abs(b);
  for (let i = 0; i < 20; i++) {
    const a = Math.floor(x), h2 = a * h1 + h0, k2 = a * k1 + k0;
    if (k2 > 99) return null;
    h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (Math.abs(Math.abs(b) - h1 / k1) < 1e-12) return [h1, k1];
    const f = x - a; if (f < 1e-13) return null; x = 1 / f;
  }
  return null;
}
function pw(a, b) {
  if (a === 0 && b <= 0) throw bad('math');
  if (a < 0 && !isInt(b)) {
    const r = ratio(b);
    if (r && r[1] % 2 === 1) { const v = Math.pow(-a, b); return r[0] % 2 === 0 ? v : -v; }
    throw bad('math');
  }
  const v = Math.pow(a, b);
  if (!isFinite(v)) throw bad('math');
  return v;
}
function rootOf(r, n) {
  if (n === 0) throw bad('math');
  if (r < 0) { if (isInt(n) && Math.abs(n) % 2 === 1) return -rootOf(-r, n); throw bad('math'); }
  if (r === 0) { if (n > 0) return 0; throw bad('math'); }
  if (n === 2) return Math.sqrt(r);
  if (n === 3) return Math.cbrt(r);
  return Math.pow(r, 1 / n);
}
function fact(x) {
  if (!isInt(x) || x < 0 || x > 170) throw bad('math');
  let r = 1; for (let i = 2; i <= x; i++) r *= i; return r;
}
function ncr(n, r) {
  if (!isInt(n) || !isInt(r) || n < 0 || r < 0 || r > n) throw bad('math');
  r = Math.min(r, n - r); let v = 1;
  for (let i = 1; i <= r; i++) v = v * (n - r + i) / i;
  return Math.round(v);
}
function npr(n, r) {
  if (!isInt(n) || !isInt(r) || n < 0 || r < 0 || r > n) throw bad('math');
  let v = 1; for (let i = 0; i < r; i++) v *= (n - i); return v;
}
function applyFn(name, x, ctx) {
  const deg = ctx.angle === 'deg';
  switch (name) {
    case 'sin': return sinCos(x, deg, false);
    case 'cos': return sinCos(x, deg, true);
    case 'tan': return tanF(x, deg);
    case 'asin': case 'acos': {
      if (Math.abs(x) > 1 + 1e-12) throw bad('math');
      const c = Math.max(-1, Math.min(1, x));
      const v = name === 'asin' ? Math.asin(c) : Math.acos(c);
      return deg ? v * 180 / Math.PI : v;
    }
    case 'atan': { const v = Math.atan(x); return deg ? v * 180 / Math.PI : v; }
    case 'log': {
      if (x <= 0) throw bad('math');
      const v = Math.log10(x), r = Math.round(v);
      return (Math.abs(v - r) < 1e-13 && Math.pow(10, r) === x) ? r : v;
    }
    case 'ln': if (x <= 0) throw bad('math'); return Math.log(x);
  }
  throw bad('syntax');
}

function tokenize(list, ctx) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (n.t === 'c') {
      const v = n.v;
      if (isDig(v) || v === '.') {
        let s = v;
        while (i + 1 < list.length && list[i + 1].t === 'c' && (list[i + 1].v === '.' || isDig(list[i + 1].v))) s += list[++i].v;
        if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) throw bad('syntax');
        out.push({ k: 'num', v: parseFloat(s) });
      }
      else if (v === '+' || v === '−' || v === '×' || v === '÷') out.push({ k: 'op', v: v });
      else if (v === '(') out.push({ k: 'lp' });
      else if (v === ')') out.push({ k: 'rp' });
      else if (v === '%') out.push({ k: 'pct' });
      else if (v === '!') out.push({ k: 'fact' });
      else if (v === 'C' || v === 'P') out.push({ k: 'comb', v: v });
      else if (v === 'π') out.push({ k: 'num', v: Math.PI });
      else if (v === 'e') out.push({ k: 'num', v: Math.E });
      else if (v === 'Ans') out.push({ k: 'num', v: ctx.ans });
      else if (v === 'M') out.push({ k: 'num', v: ctx.mem });
      else throw bad('syntax');
    }
    else if (n.t === 'fn') out.push({ k: 'fn', v: n.v });
    else if (n.t === 'frac') {
      const a = evalList(n.slots[0], ctx), b = evalList(n.slots[1], ctx);
      if (b === 0) throw bad('math');
      out.push({ k: 'val', v: a / b });
    }
    else if (n.t === 'root') {
      const idx = n.slots[0].length ? evalList(n.slots[0], ctx) : 2;
      out.push({ k: 'val', v: rootOf(evalList(n.slots[1], ctx), idx) });
    }
    else if (n.t === 'abs') out.push({ k: 'val', v: Math.abs(evalList(n.slots[0], ctx)) });
    else if (n.t === 'sup') out.push({ k: 'sup', v: evalList(n.slots[0], ctx) });
  }
  return out;
}
function parseTokens(tk, ctx) {
  let p = 0;
  const peek = () => tk[p];
  const startsAtom = t => !!t && (t.k === 'num' || t.k === 'lp' || t.k === 'fn' || t.k === 'val');
  function expr_() {
    let v = term();
    for (;;) {
      const t = peek();
      if (t && t.k === 'op' && (t.v === '+' || t.v === '−')) { p++; const r = term(); v = t.v === '+' ? v + r : v - r; }
      else break;
    }
    return v;
  }
  function term() {
    let v = unary();
    for (;;) {
      const t = peek(); if (!t) break;
      if (t.k === 'op' && (t.v === '×' || t.v === '÷')) {
        p++; const r = unary();
        if (t.v === '×') v *= r; else { if (r === 0) throw bad('math'); v /= r; }
      }
      else if (startsAtom(t)) v *= comb();
      else break;
    }
    return v;
  }
  function unary() {
    const t = peek();
    if (t && t.k === 'op' && (t.v === '−' || t.v === '+')) { p++; const v = unary(); return t.v === '−' ? -v : v; }
    return comb();
  }
  function comb() {
    let v = postfix();
    for (;;) {
      const t = peek();
      if (t && t.k === 'comb') { p++; const r = postfix(); v = t.v === 'C' ? ncr(v, r) : npr(v, r); }
      else break;
    }
    return v;
  }
  function postfix() {
    let v = atom();
    for (;;) {
      const t = peek(); if (!t) break;
      if (t.k === 'sup') { p++; v = pw(v, t.v); }
      else if (t.k === 'pct') { p++; v = v / 100; }
      else if (t.k === 'fact') { p++; v = fact(v); }
      else break;
    }
    return v;
  }
  function atom() {
    const t = tk[p++];
    if (!t) throw bad('syntax');
    switch (t.k) {
      case 'num': case 'val': return t.v;
      case 'lp': { const v = expr_(); if (peek() && peek().k === 'rp') p++; return v; }
      case 'fn': { const v = expr_(); if (peek() && peek().k === 'rp') p++; return applyFn(t.v, v, ctx); }
    }
    throw bad('syntax');
  }
  const v = expr_();
  if (p < tk.length) throw bad('syntax');
  return v;
}
function evalList(list, ctx) {
  if (!list.length) throw bad('syntax');
  const v = parseTokens(tokenize(list, ctx), ctx);
  if (!isFinite(v)) throw bad('math');
  return v;
}

/* ---------- تنسيق النتيجة ---------- */
function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
function ratApprox(a, maxQ) {
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = a;
  const tol = 4e-15 * Math.max(1, a);
  for (let i = 0; i < 40; i++) {
    const ai = Math.floor(b), h2 = ai * h1 + h0, k2 = ai * k1 + k0;
    if (k2 > maxQ || !isFinite(h2)) break;
    h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (Math.abs(a - h1 / k1) <= tol) return [h1, k1];
    const f = b - ai; if (f < 1e-15) break; b = 1 / f;
  }
  return null;
}
function simplifyRadical(n) {
  let a = 1, b = n;
  for (let f = 2; f * f <= b; f++) while (b % (f * f) === 0) { b /= f * f; a *= f; }
  return [a, b];
}
function fracHTML(n, d) { return '<span class="fr"><span>' + n + '</span><span>' + d + '</span></span>'; }
function rootHTML(r) { return '<span class="rt"><span class="rs">' + SVGR + '</span><span class="rr">' + r + '</span></span>'; }
function fmtDec(x) {
  if (x === 0) return '0';
  const a = Math.abs(x);
  let s;
  if (a >= 1e10 || a < 1e-6) {
    const parts = x.toExponential(9).split('e');
    s = parts[0].replace(/\.?0+$/, '') + '×10<span class="sup">' + (+parts[1]) + '</span>';
  } else s = String(Number(x.toPrecision(10)));
  return s.replace('-', '−');
}
function exactForm(x) {
  const a = Math.abs(x);
  if (a === 0 || a >= 1e10 || !isFinite(x) || Math.abs(a - Math.round(a)) < 4e-15 * Math.max(1, a)) return null;
  const neg = x < 0 ? '−' : '';
  let r = ratApprox(a, 99999);
  if (r) return neg + fracHTML(String(r[0]), String(r[1]));
  r = ratApprox(a / Math.PI, 1000);
  if (r && r[0] <= 100000) {
    const num = (r[0] === 1 ? '' : String(r[0])) + 'π';
    return neg + (r[1] === 1 ? num : fracHTML(num, String(r[1])));
  }
  r = ratApprox(a * a, 10000);
  if (r && r[0] * r[1] <= 1e9) {
    const sr = simplifyRadical(r[0] * r[1]);
    if (sr[1] > 1) {
      const g = gcd(sr[0], r[1]), A = sr[0] / g, Q = r[1] / g;
      const rad = (A === 1 ? '' : String(A)) + rootHTML(String(sr[1]));
      return neg + (Q === 1 ? rad : fracHTML(rad, String(Q)));
    }
  }
  return null;
}
function formatResult(x) { return { dec: fmtDec(x), ex: exactForm(x) }; }

/* ---------- الحالة والمؤشر ---------- */
let expr = mkList(null), cur = { list: expr, idx: 0 };
let angle = 'deg', mem = 0, ans = 0, shiftOn = false, afterEval = false;
let res = null, err = null, showExact = true;
const hist = [];
const LS = 'obtiko_sci_calc_v1';
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(LS));
    if (s) { if (s.angle === 'rad') angle = 'rad'; if (typeof s.mem === 'number' && isFinite(s.mem)) mem = s.mem; }
  } catch (e) {}
}
function saveState() { try { localStorage.setItem(LS, JSON.stringify({ angle: angle, mem: mem })); } catch (e) {} }
const ctx = () => ({ ans: ans, mem: mem, angle: angle });

function insertNode(n) { cur.list.splice(cur.idx, 0, n); n.parent = cur.list; cur.idx++; }
function ch(v) { insertNode(mkNode('c', v)); }
function moveRight() {
  const L = cur.list;
  if (cur.idx < L.length) {
    const n = L[cur.idx];
    if (n.slots) { cur.list = n.slots[n.entry]; cur.idx = 0; } else cur.idx++;
    return;
  }
  const o = L.owner; if (!o) return;
  const k = o.slots.indexOf(L);
  if (k < o.slots.length - 1) { cur.list = o.slots[k + 1]; cur.idx = 0; }
  else { cur.list = o.parent; cur.idx = o.parent.indexOf(o) + 1; }
}
function moveLeft() {
  const L = cur.list;
  if (cur.idx > 0) {
    const n = L[cur.idx - 1];
    if (n.slots) { const s = n.slots[n.slots.length - 1]; cur.list = s; cur.idx = s.length; } else cur.idx--;
    return;
  }
  const o = L.owner; if (!o) return;
  const k = o.slots.indexOf(L);
  if (k > 0) { const s = o.slots[k - 1]; cur.list = s; cur.idx = s.length; }
  else { cur.list = o.parent; cur.idx = o.parent.indexOf(o); }
}
function delOne() {
  const L = cur.list;
  if (cur.idx > 0) {
    const n = L[cur.idx - 1];
    if (n.slots && !n.slots.every(s => s.length === 0)) { const s = n.slots[n.slots.length - 1]; cur.list = s; cur.idx = s.length; }
    else { L.splice(cur.idx - 1, 1); cur.idx--; }
    return;
  }
  const o = L.owner;
  if (o) {
    if (o.slots.every(s => s.length === 0)) { const P = o.parent, i = P.indexOf(o); P.splice(i, 1); cur.list = P; cur.idx = i; }
    else moveLeft();
  }
}
function putSup(chars, exit) {
  const s = mkComp('sup', 1, 0);
  chars.forEach(c => { const nd = mkNode('c', c); nd.parent = s.slots[0]; s.slots[0].push(nd); });
  insertNode(s);
  if (!exit) { cur.list = s.slots[0]; cur.idx = s.slots[0].length; }
}
function putFrac() {
  const f = mkComp('frac', 2, 0), L = cur.list;
  let j = cur.idx;
  while (j > 0 && L[j - 1].t === 'c' && /^[0-9.]$/.test(L[j - 1].v)) j--;
  const grabbed = L.splice(j, cur.idx - j);
  grabbed.forEach(g => { g.parent = f.slots[0]; f.slots[0].push(g); });
  cur.idx = j; insertNode(f);
  cur.list = grabbed.length ? f.slots[1] : f.slots[0]; cur.idx = 0;
}
function putRoot(toIndex) {
  const r = mkComp('root', 2, 1); insertNode(r);
  cur.list = r.slots[toIndex ? 0 : 1]; cur.idx = 0;
}
function putAbs() { const a = mkComp('abs', 1, 0); insertNode(a); cur.list = a.slots[0]; cur.idx = 0; }
function putFn(name) { insertNode(mkNode('fn', name)); }

function resetExpr() { expr = mkList(null); cur = { list: expr, idx: 0 }; }
const BIN = { x10p3:1, x10m3:1, '+':1, '-':1, '*':1, '/':1, pow:1, sq:1, cube:1, inv:1, pct:1, fact:1, ncr:1, npr:1 };
function edit(a, fn) {
  if (afterEval) {
    resetExpr(); if (BIN[a]) ch('Ans');
    afterEval = false;
  }
  fn(); res = null; err = null; render();
}
function doEval() {
  if (!expr.length) return null;
  try { return evalList(expr, ctx()); }
  catch (e) { if (e instanceof CalcError) { err = e.kind; res = null; render(); return null; } throw e; }
}
function finalize(v) {
  ans = v; res = formatResult(v); err = null; showExact = true; afterEval = true;
  hist.unshift({ expr: cloneList(expr, null), res: res });
  if (hist.length > 10) hist.pop();
  renderHist(); render();
}
function act(a) {
  if (a !== 'shift') shiftOn = false;
  const simple = { '+':'+', '-':'−', '*':'×', '/':'÷', '(':'(', ')':')', pct:'%', fact:'!', ncr:'C', npr:'P', pi:'π', e:'e', ans:'Ans', mr:'M' };
  if (/^[0-9.]$/.test(a) || simple[a]) { edit(a, () => ch(/^[0-9.]$/.test(a) ? a : simple[a])); return; }
  switch (a) {
    case 'shift': shiftOn = !shiftOn; render(); return;
    case 'drg': angle = angle === 'deg' ? 'rad' : 'deg'; saveState(); render(); return;
    case 'sd': if (res && res.ex) showExact = !showExact; render(); return;
    case 'left': afterEval = false; moveLeft(); render(); return;
    case 'right': afterEval = false; moveRight(); render(); return;
    case 'del': afterEval = false; err = null; delOne(); res = null; render(); return;
    case 'ac': resetExpr(); res = null; err = null; afterEval = false; render(); return;
    case 'eq': { if (afterEval || !expr.length) { render(); return; } const v = doEval(); if (v !== null) finalize(v); return; }
    case 'mplus': case 'mminus': {
      let v = ans;
      if (expr.length && !afterEval) { v = doEval(); if (v === null) return; finalize(v); }
      mem += (a === 'mplus' ? 1 : -1) * v; saveState(); render(); return;
    }
    case 'mc': mem = 0; saveState(); render(); return;
    case 'x10p3': edit(a, () => { ch('×'); ch('1'); ch('0'); putSup(['3'], true); }); return;
    case 'x10m3': edit(a, () => { ch('×'); ch('1'); ch('0'); putSup(['−', '3'], true); }); return;
    case 'frac': edit(a, putFrac); return;
    case 'sqrt': edit(a, () => putRoot(false)); return;
    case 'sqrtn': edit(a, () => putRoot(true)); return;
    case 'abs': edit(a, putAbs); return;
    case 'sq': edit(a, () => putSup(['2'], true)); return;
    case 'cube': edit(a, () => putSup(['3'], true)); return;
    case 'inv': edit(a, () => putSup(['−', '1'], true)); return;
    case 'pow': edit(a, () => putSup([], false)); return;
    case 'exp10': edit(a, () => { ch('1'); ch('0'); putSup([], false); }); return;
    case 'expe': edit(a, () => { ch('e'); putSup([], false); }); return;
    case 'sin': case 'cos': case 'tan': case 'asin': case 'acos': case 'atan': case 'log': case 'ln':
      edit(a, () => putFn(a)); return;
  }
}
/*ENGINE_END*/

/* ---------- الواجهة ---------- */
let panel = null, isOpen = false, exprEl, resEl, hintEl, lists = [], pos = [];
function renderHist() {}
function R(list, o, cls, noPh) {
  let h = '<span class="l' + (cls ? ' ' + cls : '') + '"' + (o.it ? ' data-l="' + (lists.push(list) - 1) + '"' : '') + '>';
  for (let i = 0; i <= list.length; i++) {
    if (o.it && cur.list === list && cur.idx === i) h += '<i class="cur"></i>';
    if (i < list.length) h += RN(list[i], list, i, o);
  }
  if (!list.length && !noPh && list.owner) h += '<i class="ph"></i>';
  return h + '</span>';
}
function RN(n, list, i, o) {
  const p = o.it ? ' data-p="' + (pos.push([list, i]) - 1) + '"' : '';
  switch (n.t) {
    case 'c': { let cls = 'c'; if (n.v.length === 1 && '+−×÷'.indexOf(n.v) >= 0) cls += ' op'; if (n.v === 'C' || n.v === 'P') cls += ' cm'; return '<span class="' + cls + '"' + p + '>' + esc(n.v) + '</span>'; }
    case 'fn': return '<span class="c"' + p + '>' + FNDISP[n.v] + '(</span>';
    case 'frac': return '<span class="fr"' + p + '>' + R(n.slots[0], o) + R(n.slots[1], o) + '</span>';
    case 'sup': return '<span class="sup"' + p + '>' + R(n.slots[0], o) + '</span>';
    case 'abs': return '<span class="ab"' + p + '>' + R(n.slots[0], o) + '</span>';
    case 'root': {
      const ix = n.slots[0]; let idx = '';
      if (o.it) { const active = cur.list === ix; idx = R(ix, o, 'ri' + (active ? ' act' : '') + (!ix.length && !active ? ' e' : ''), true); }
      else if (ix.length) idx = R(ix, o, 'ri', true);
      return '<span class="rt"' + p + '>' + idx + '<span class="rs">' + SVGR + '</span>' + R(n.slots[1], o, 'rr') + '</span>';
    }
  }
  return '';
}
function render() {
  if (!panel) return;
  lists = []; pos = [];
  exprEl.innerHTML = R(expr, { it: true }, 'top', true);
  resEl.innerHTML = err ? '<span class="er">' + (err === 'math' ? 'Math ERROR' : 'Syntax ERROR') + '</span>' : (res ? (showExact && res.ex ? res.ex : res.dec) : '');
  hintEl.textContent = err === 'math' ? 'خطأ في الحساب: قسمة على صفر أو قيمة خارج مجال التعريف.' : err === 'syntax' ? 'خطأ في كتابة التعبير: تحقق من الأقواس والعمليات والخانات الفارغة.' : '';
  const q = id => panel.querySelector('#' + id);
  q('stSh').classList.toggle('on', shiftOn); q('stDeg').classList.toggle('on', angle === 'deg');
  q('stRad').classList.toggle('on', angle === 'rad'); q('stM').classList.toggle('on', mem !== 0);
  q('stSd').classList.toggle('on', !!(res && res.ex)); q('scDevice').classList.toggle('shift-on', shiftOn);
  const c = exprEl.querySelector('.cur');
  if (c) {
    const cr = c.getBoundingClientRect(), er = exprEl.getBoundingClientRect();
    if (cr.right > er.right - 10) exprEl.scrollLeft += cr.right - er.right + 30;
    else if (cr.left < er.left + 10) exprEl.scrollLeft -= er.left - cr.left + 30;
  }
}
const FK = [
  [['SHIFT','shift','','','k-sh'],['DRG','drg','','',''],['S⇔D','sd','','',''],['◄','left','','','k-nv'],['►','right','','','k-nv'],['Ans','ans','','','']],
  [['a/b','frac','','',''],['√','sqrt','ⁿ√','sqrtn',''],['x²','sq','x³','cube',''],['xʸ','pow','','',''],['|x|','abs','','',''],['x⁻¹','inv','','','']],
  [['sin','sin','sin⁻¹','asin',''],['cos','cos','cos⁻¹','acos',''],['tan','tan','tan⁻¹','atan',''],['log','log','10ˣ','exp10',''],['ln','ln','eˣ','expe',''],['π','pi','','','']],
  [['(','(','','',''],[')',')','','',''],['%','pct','','',''],['n!','fact','','',''],['nCr','ncr','nPr','npr',''],['e','e','','','']]
];
const XK = [['×10³','x10p3','','','k-sh2'],['×10⁻³','x10m3','','','k-sh2']];
const NK = [
  [['7','7','num'],['8','8','num'],['9','9','num'],['DEL','del','del'],['AC','ac','del']],
  [['4','4','num'],['5','5','num'],['6','6','num'],['×','*','op'],['÷','/','op']],
  [['1','1','num'],['2','2','num'],['3','3','num'],['+','+','op'],['−','-','op']],
  [['0','0','num'],['.','.','num'],['M+','mplus','','M−','mminus'],['MR','mr','','MC','mc'],['=','eq','eq']]
];
function keyHTML(l, k, s, sk, c, big) {
  return '<button type="button" class="k ' + (c || '') + (big ? ' k-nk' : '') + '" data-k="' + k + '"' + (sk ? ' data-sk="' + sk + '"' : '') + '>' + (s ? '<small>' + s + '</small>' : '') + l + '</button>';
}
const KEYMAP = { '+':'+', '-':'-', '*':'*', '/':'/', '(':'(', ')':')', '^':'pow', '%':'pct', '!':'fact', '.':'.', ',':'.', Enter:'eq', '=':'eq', Backspace:'del', Delete:'ac', ArrowLeft:'left', ArrowRight:'right' };
function onKey(e) {
  if (!isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tag = t && t.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeCalc(); return; }
  let a = null;
  if (/^[0-9]$/.test(e.key)) a = e.key; else if (KEYMAP[e.key]) a = KEYMAP[e.key];
  if (a) { e.preventDefault(); e.stopPropagation(); act(a); }
}
function build(root, opts) {
  const st = document.createElement('style'); st.textContent = CSS.replace(/§/g, '#bscPanel'); document.head.appendChild(st);
  panel = document.createElement('div'); panel.id = 'bscPanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'الآلة الحاسبة العلمية');
  panel.innerHTML = PANEL; root.appendChild(panel);
  exprEl = panel.querySelector('#scExpr'); resEl = panel.querySelector('#scRes'); hintEl = panel.querySelector('#scHint');
  panel.querySelector('#scFk').innerHTML = FK.map(r => r.map(x => keyHTML(x[0], x[1], x[2], x[3], x[4], false)).join('')).join('');
  /* مفتاحا ×10³ و×10⁻³: يُضافان عند أول بناء للوحة فقط وفي صفحات الفيزياء فقط (opts.showPow10) */
  if (opts && opts.showPow10) {
    const xk = document.createElement('div');
    xk.className = 'sc-xk'; xk.id = 'scXk';
    xk.innerHTML = XK.map(x => keyHTML(x[0], x[1], x[2], x[3], x[4], false)).join('');
    panel.querySelector('#scNk').parentNode.insertBefore(xk, panel.querySelector('#scNk'));
  }
  panel.querySelector('#scNk').innerHTML = NK.map(r => r.map(x => x.length === 5 ? keyHTML(x[0], x[1], x[3], x[4], 'k-fn', true) : keyHTML(x[0], x[1], '', '', 'k-' + x[2], true)).join('')).join('');
  panel.addEventListener('click', e => {
    const b = e.target.closest('.k');
    if (b) { act(shiftOn && b.dataset.sk ? b.dataset.sk : b.dataset.k); return; }
    if (e.target.closest('#bscX')) closeCalc();
    else if (e.target.closest('#bscSide')) panel.classList.toggle('left');
    else if (e.target.closest('#bscTip')) { const tp = panel.querySelector('#bscTips'); tp.hidden = !tp.hidden; }
  });
  exprEl.addEventListener('click', e => {
    const t = e.target.closest('[data-p],[data-l]'); afterEval = false;
    if (!t) { cur.list = expr; cur.idx = expr.length; }
    else if (t.dataset.p !== undefined) { const pp = pos[+t.dataset.p], r = t.getBoundingClientRect(); cur.list = pp[0]; cur.idx = e.clientX > r.left + r.width / 2 ? pp[1] + 1 : pp[1]; }
    else { const l = lists[+t.dataset.l]; cur.list = l; cur.idx = l.length; }
    render();
  });
  document.addEventListener('keydown', onKey, true);
  loadState();
}
function openCalc(root, opts) { if (!panel) build(root, opts); else if (panel.parentNode !== root) root.appendChild(panel); panel.classList.add('open'); isOpen = true; render(); }
function closeCalc() { if (panel) panel.classList.remove('open'); isOpen = false; }
window.BacSciCalc = {
  toggle: function (root, opts) { if (isOpen) closeCalc(); else openCalc(root, opts); },
  close: closeCalc,
  isOpen: function () { return isOpen; }
};
})();
