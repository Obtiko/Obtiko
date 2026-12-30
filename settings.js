/* Obtiko — settings.js : اللغة، اللون الأساسي، تقليل الحركة، الإشعارات (التطبيق)، الدعم */
(function () {
'use strict';
if (window.ObtSettings) return;
var SUPPORT = 'https://www.facebook.com/profile.php?id=61593220613025';
var root = document.documentElement, KEY = 'obtiko_settings', s;
try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
var en = s.lang === 'en', calm = !!s.calm;
function css(t) { var e = document.createElement('style'); e.textContent = t; document.head.appendChild(e); return e; }

/* ───── اللون ───── */
var HUES = [['الأساسي', null], ['فيروزي', 170], ['سماوي', 188], ['أزرق', 215], ['نيلي', 240], ['بنفسجي', 268], ['وردي', 330], ['أحمر', 355], ['برتقالي', 29], ['ذهبي', 46]];
function hsl(h, l, a) { return 'hsla(' + h + ',95%,' + l + '%,' + (a == null ? 1 : a) + ')'; }
/* أقرب شعبة لونها يشبه اللون المختار: تأخذ الأخضر بدلًا منه */
function family(h) {
  if (h == null) return '';
  var best = '', min = 33;
  [['blue', 205], ['orange', 32], ['purple', 266]].forEach(function (x) {
    var d = Math.abs(h - x[1]); d = Math.min(d, 360 - d);
    if (d < min) { min = d; best = x[0]; }
  });
  return best;
}
var colorStyle = css('');
function paint() {
  var h = s.hue;
  if (h == null) { colorStyle.textContent = ''; return; }
  var c = hsl(h, 62), f = family(h), green = '#1aff66';
  var t = 'html,html[data-theme]{--accent:' + c + ';--accent-glow:' + hsl(h, 55, .3) + ';--accent-soft:' + hsl(h, 55, .42) +
    ';--border:' + hsl(h, 55, .45) + ';--featured-tint:' + hsl(h, 10) + ';--bg-grid:' + hsl(h, 55, .04) + (f === 'blue' || f === 'orange' ? ';--' + f + ':' + green : '') + '}' +
    'html[data-theme="light"]{--featured-tint:' + hsl(h, 92) + '}' +
    'html:not([data-theme="light"]){--border:rgba(255,255,255,.34)}' +
    'html .ic-green,html .bac-ico.c-green{color:' + c + ';--ic:' + c + '}' +
    /* اسم Obtiko يبقى بلونه الأصلي */
    'html .bac-brand b{color:#1aff66}html[data-theme="light"] .bac-brand b{color:#ff8a1f}';
  if (f) t += 'html .ic-' + f + ',html .bac-ico.c-' + f + '{color:' + green + ';--ic:' + green + '}';
  var cards = { math: [140, ''], science: [205, 'blue'], technical: [32, 'orange'], economy: [266, 'purple'] };
  Object.keys(cards).forEach(function (k) {
    var to = k === 'math' ? h : (f && cards[k][1] === f ? 140 : null);
    if (to == null) return;
    var sel = 'html .branches .card[data-branch-key="' + k + '"]';
    t += sel + '{border-color:' + hsl(to, 55) + '}' + sel + '::before{filter:hue-rotate(' + (to - cards[k][0]) + 'deg)}';
  });
  colorStyle.textContent = t;
}
/* ألوان الخلفية المرسومة مكتوبة داخل background.js فنبدّلها بعد رسمها */
function paintBg() {
  var bg = document.getElementById('bacBg');
  if (!bg) return false;
  if (s.hue != null) {
    var f = family(s.hue);
    bg.innerHTML = bg.innerHTML.replace(/#(0a4a30|12b062|1fbf73|0d6b45|0c5a3a|0b8fe0|1e90ff|e8801a|f08a24)/gi, function (m, x) {
      var g = /^(0a4a30|12b062|1fbf73|0d6b45|0c5a3a)$/i.test(x);
      if (g) return hsl(s.hue, /12b062|1fbf73/i.test(x) ? 42 : 24);
      var fam = /^(0b8fe0|1e90ff)$/i.test(x) ? 'blue' : 'orange';
      return fam === f ? '#12b062' : m;
    });
  }
  if (calm) { var v = bg.querySelector('svg.icons'); if (v && v.pauseAnimations) v.pauseAnimations(); }
  return true;
}

/* ───── تقليل الحركة ───── */
if (calm) {
  root.classList.add('obt-calm');
  css('html.obt-calm *,html.obt-calm *::before,html.obt-calm *::after{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0s!important;scroll-behavior:auto!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}');
}

/* ───── الإنجليزية (واجهة الموقع) ───── */
var EN = {};
('الصفحة الرئيسية=Home|المنتدى=Forum|المكتبة=Library|مكتبة الكتب=Book library|نصائح و توجيهات=Tips and guidance|نصائح وتوجيهات=Tips and guidance|المكتسبات القبلية=Prior knowledge|إضافة ملفات=Add files|حساب المعدل=Average calculator|السياسة والخصوصية=Privacy policy|الإعدادات=Settings|' +
'اختر شعبتك الدراسية=Choose your stream|ابدأ رحلتك نحو البكالوريا=Start your journey to the Baccalaureate|رياضيات=Mathematics|علوم تجريبية=Experimental sciences|تقني رياضي=Technical mathematics|تسيير واقتصاد=Management and economics|' +
'آخر النشاطات=Recent activity|النشاطات=Activity|المؤقت=Timer|تنزيل=Install|حفظ=Save|محفوظ=Saved|العد التنازلي لبكالوريا 2027=Countdown to BAC 2027|أيام=Days|ساعات=Hours|دقائق=Minutes|ثوانٍ=Seconds|تغيير الشعبة=Change stream|حفظ الشعبة=Save stream|العودة إلى المواد=Back to subjects|العودة للرئيسية=Back to home|' +
'الرياضيات=Mathematics|الفيزياء=Physics|العلوم الطبيعية=Natural sciences|اللغة العربية=Arabic|اللغة الفرنسية=French|اللغة الإنجليزية=English|الفلسفة=Philosophy|العلوم الإسلامية=Islamic studies|التاريخ والجغرافيا=History and geography|' +
'اللغة=Language|اللون الأساسي=Main color|تقليل الحركة=Reduce motion|ينصح به للأجهزة الضعيفة=Recommended for low-end devices|الإشعارات=Notifications|تشغيل الإشعارات=Turn on notifications|التواصل مع الدعم=Contact support|إغلاق=Close')
  .split('|').forEach(function (p) { p = p.split('='); EN[p[0]] = p[1]; });
function tr(node) {
  if (node.nodeType === 3) {
    var m = /^([^\u0600-\u06FF]*)([\s\S]*?)(\s*)$/.exec(node.nodeValue);
    if (EN[m[2]]) node.nodeValue = m[1] + EN[m[2]] + m[3];
  } else if (node.nodeType === 1 && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(node.tagName)) {
    for (var c = node.firstChild; c; c = c.nextSibling) tr(c);
  }
}
if (en) {
  root.lang = 'en'; root.dir = 'ltr';
  css('html[dir=ltr] .top-bar{padding-left:22px;padding-right:96px}html[dir=ltr] .top-bar .theme-switch{left:auto;right:22px}html[dir=ltr] .top-bar .nav-menu-panel{left:12px;right:auto;transform-origin:top left}html[dir=ltr] .nav-menu-item{text-align:left}@media(max-width:560px){html[dir=ltr] .top-bar{padding-left:8px;padding-right:62px}html[dir=ltr] .top-bar .theme-switch{right:8px}}');
}

/* ───── صفحة الإعدادات ───── */
('المظهر=Appearance|اختر لونًا يناسبك، ويبقى اسم Obtiko بلونه الأصلي=Pick a color you like. The Obtiko name keeps its own|الأساسي=Default|فيروزي=Teal|سماوي=Cyan|أزرق=Blue|نيلي=Indigo|بنفسجي=Purple|وردي=Pink|أحمر=Red|برتقالي=Orange|ذهبي=Gold|' +
'تقليل الأداء=Lite mode|تقليل الأداء يجعل الموقع أسرع وأخف=Lite mode makes the site faster and lighter|ينصح به للأجهزة الضعيفة=Recommended for low-end devices|مفعّل=On|غير مفعّل=Off|إدارة التذكيرات=Manage reminders|تذكير يومي يساعدك على المواظبة=A daily reminder to keep you consistent|التذكيرات متاحة في التطبيق فقط. ثبّته على جهازك لتفعيلها=Reminders work in the app only. Install it to turn them on|تنزيل التطبيق=Install the app|ينصح به=Recommended|' +
'ملاحظة أو شكوى=Note or complaint|تصل رسالتك مباشرة إلى إدارة الموقع=Your message goes straight to the site admins|ملاحظة=Note|شكوى=Complaint|اقتراح=Suggestion|إرسال إلى الإدارة=Send to admins|الدعم=Support|تحتاج إلى ردّ سريع؟ راسلنا على صفحتنا=Need a quick reply? Message our page')
  .split('|').forEach(function (p) { p = p.split('='); EN[p[0]] = p[1]; });
function isApp() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function card(title, desc, body, badge, side) {
  var text = '<div class="obs-text"><div class="obs-head"><h2>' + title + '</h2>' + (badge ? '<span class="obs-badge">' + badge + '</span>' : '') + '</div><p>' + desc + '</p></div>';
  return '<section class="obs-card' + (side ? ' obs-side' : '') + '">' + text + (side ? '<div class="obs-ctl">' + body + '</div>' : body) + '</section>';
}
function toggle(a, on) { return '<button type="button" data-a="' + a + '" aria-pressed="' + !!on + '">' + (on ? 'مفعّل' : 'غير مفعّل') + '</button>'; }
function remindOn() {
  try { return !!JSON.parse(localStorage.getItem('obtiko_remind')).on && Notification.permission === 'granted'; } catch (e) { return false; }
}
function btn(a, v, label, on) { return '<button type="button" data-a="' + a + '" data-v="' + v + '" aria-pressed="' + !!on + '">' + label + '</button>'; }
function render(host) {
  css('.obs-wrap{max-width:760px;margin:0 auto;padding:100px 16px 20px;display:grid;gap:18px}.obs-wrap>h1{font-size:32px;text-align:center}' +
    '.obs-card{padding:22px;border-radius:22px;border:1.5px solid var(--border);background:var(--bac-glass),var(--card-bg);box-shadow:var(--bac-shadow)}' +
    '.obs-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.obs-card h2{font-size:20px}.obs-card p{color:var(--text-secondary);line-height:1.8;margin:6px 0 16px}' +
    '.obs-side{display:flex;align-items:center;justify-content:space-between;gap:14px}.obs-text{min-width:0}.obs-side p{margin-bottom:0}.obs-ctl{display:flex;gap:8px;flex-shrink:0}' +
    '@media(max-width:420px){.obs-ctl{flex-direction:column}}' +
    '.obs-badge{padding:5px 12px;border-radius:99px;background:var(--accent);color:#000;font-size:12.5px;font-weight:bold}' +
    '.obs-line{display:flex;flex-wrap:wrap;gap:10px}.obs-wrap button,.obs-wrap a.obs-go,.obs-wrap input,.obs-wrap textarea{font:700 14.5px Arial,sans-serif;padding:12px 18px;border-radius:13px;border:1.5px solid var(--empty-border);background:var(--bg);color:var(--text);text-decoration:none}' +
    '.obs-wrap button{cursor:pointer}.obs-wrap button:disabled{opacity:.6}.obs-wrap [aria-pressed=true]{border-color:var(--accent);background:var(--featured-tint)}' +
    '.obs-colors{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}.obs-wrap .obs-colors button{display:flex;align-items:center;gap:8px;padding:10px}' +
    '.obs-colors i{width:22px;height:22px;border-radius:50%;flex-shrink:0}.obs-wrap textarea,.obs-wrap input{display:block;width:100%;margin-top:12px;font-weight:400}.obs-wrap textarea{min-height:130px;resize:vertical}' +
    '.obs-wrap .obs-main{background:var(--accent);border-color:var(--accent);color:#000;display:inline-block}.obs-send{width:100%;margin-top:12px}.obs-msg{margin:10px 0 0!important;text-align:center}');
  var colors = HUES.map(function (c) {
    var on = (s.hue == null ? null : s.hue) === c[1];
    return btn('hue', c[1] == null ? '' : c[1], '<i style="background:' + (c[1] == null ? '#1aff66' : hsl(c[1], 60)) + '"></i><span>' + c[0] + '</span>', on);
  }).join('');
  host.className = 'obs-wrap';
  host.innerHTML = '<h1>الإعدادات</h1>' +
    (isApp()
      ? card('الإشعارات', 'تذكير يومي يساعدك على المواظبة', toggle('notif', remindOn()), '', true)
      : card('الإشعارات', 'التذكيرات متاحة في التطبيق فقط. ثبّته على جهازك لتفعيلها', '<button type="button" class="obs-main" data-a="install">تنزيل التطبيق</button>', 'ينصح به', true)) +
    card('تقليل الأداء', 'تقليل الأداء يجعل الموقع أسرع وأخف', toggle('calm', calm), 'ينصح به للأجهزة الضعيفة', true) +
    card('المظهر', 'اختر لونًا يناسبك، ويبقى اسم Obtiko بلونه الأصلي', '<div class="obs-colors">' + colors + '</div>') +
    card('اللغة', 'Language', btn('lang', 'ar', 'العربية', !en) + btn('lang', 'en', 'English', en), '', true) +
    card('ملاحظة أو شكوى', 'تصل رسالتك مباشرة إلى إدارة الموقع',
      '<form><div class="obs-line">' + btn('type', 'ملاحظة', 'ملاحظة', true) + btn('type', 'شكوى', 'شكوى') + btn('type', 'اقتراح', 'اقتراح') + '</div>' +
      '<textarea name="message" maxlength="1000" required aria-label="' + (en ? 'Your message' : 'نص الرسالة') + '" placeholder="' + (en ? 'Write your message here' : 'اكتب رسالتك هنا') + '"></textarea>' +
      '<input name="contact" maxlength="100" placeholder="' + (en ? 'Email or phone for a reply (optional)' : 'بريدك أو هاتفك للرد عليك (اختياري)') + '">' +
      '<button class="obs-main obs-send">إرسال إلى الإدارة</button><p class="obs-msg" role="status"></p></form>') +
    card('الدعم', 'تحتاج إلى ردّ سريع؟ راسلنا على صفحتنا', '<a class="obs-go" href="' + SUPPORT + '" target="_blank" rel="noopener noreferrer">التواصل مع الدعم</a>', '', true);

  var sw = host.querySelector('[data-a=notif]');
  if (sw) new MutationObserver(function () { var on = remindOn(); sw.setAttribute('aria-pressed', on); sw.textContent = on ? (en ? 'On' : 'مفعّل') : (en ? 'Off' : 'غير مفعّل'); }).observe(document.body, { childList: true });

  var type = 'ملاحظة', form = host.querySelector('form'), msg = host.querySelector('.obs-msg'), send = host.querySelector('.obs-send');
  function say(ar, eng) { msg.textContent = en ? eng : ar; }
  host.onclick = function (e) {
    var b = e.target.closest('[data-a]');
    if (!b) return;
    var a = b.dataset.a, v = b.dataset.v;
    if (a === 'type') {
      type = v;
      [].forEach.call(form.querySelectorAll('[data-a=type]'), function (x) { x.setAttribute('aria-pressed', x === b); });
      return;
    }
    if (a === 'notif') { if (window.ObtReminders) window.ObtReminders.open(); else b.closest('section').querySelector('p').textContent = en ? 'Not supported on this device' : 'غير مدعوم على هذا الجهاز'; return; }
    if (a === 'install') { var i = document.getElementById('pwaInstallBtn'); if (i) i.click(); return; }
    if (a === 'lang') s.lang = v;
    if (a === 'hue') s.hue = v === '' ? null : +v;
    if (a === 'calm') s.calm = !calm;
    save(); location.reload();
  };
  form.onsubmit = function (e) {
    e.preventDefault();
    var text = form.message.value.trim();
    if (!text) return say('اكتب رسالتك أولًا.', 'Write your message first.');
    if (!navigator.onLine) return say('لا يوجد اتصال بالإنترنت.', 'You are offline.');
    function fail(err) { console.warn('[Obtiko] complaint', err); send.disabled = false; say('تعذّر الإرسال، حاول مجددًا.', 'Could not send. Try again.'); }
    if (!window.BacFirebase) return say('لحظة من فضلك، ثم اضغط مجددًا.', 'One moment, then press again.');
    send.disabled = true;
    say('جارٍ الإرسال…', 'Sending…');
    window.BacFirebase.ready().then(function (c) {
      return c.db.collection('complaints').add({
        uid: c.me.uid, name: c.me.name || '', type: type, message: text, contact: form.contact.value.trim(),
        createdAt: c.firebase.firestore.FieldValue.serverTimestamp()
      });
    }).then(function () {
      form.reset(); send.disabled = false;
      say('وصلت رسالتك إلى الإدارة. شكرًا لك.', 'Your message reached the admins. Thank you.');
    }).catch(fail);
  };
}

function boot() {
  var host = document.getElementById('obsPage');
  if (host) render(host);
  paint();
  if (!paintBg()) {
    var w = new MutationObserver(function () { if (paintBg()) w.disconnect(); });
    w.observe(document.body, { childList: true });
  }
  if (en) {
    tr(document.body);
    new MutationObserver(function (l) {
      l.forEach(function (m) { if (m.type === 'characterData') tr(m.target); else [].forEach.call(m.addedNodes, tr); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
