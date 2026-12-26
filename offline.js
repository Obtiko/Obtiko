/* Obtiko — offline.js : وضع الأوفلاين
   عند انقطاع الإنترنت: شارة «أوفلاين» بجانب زر الوضع، ولا يظهر إلا ما هو محفوظ على الجهاز. */
(function () {
'use strict';
if (window.__obtOffline || !window.caches || /\/admin/.test(location.pathname)) return;
window.__obtOffline = true;

/* التنزيل يحفظ نسخة داخل الموقع أيضًا، حتى تُقرأ بدون إنترنت */
var download = window.downloadTopic;
if (download) window.downloadTopic = function (e, path) {
  download.apply(this, arguments);
  if (navigator.onLine && window.BacPdf) window.BacPdf.save(path);
};

/* أزرار الوحدات في صفحات I_ و P_ : مفتاح الزر ← بداية أسماء ملفاته */
var UNITS = {
  exp: 'اسية', log: 'لوغارتمية', seq: 'متتاليات', num: 'z', prob: 'احتمالات', cplx: 'مركبة',
  kinetics: 'المتابعة الزمنية', mech: 'ميكانيك', elec: 'كهرباء', ph: 'ph', nuclear: 'النووي', ester: 'استرة', columns: 'اعمدة',
  protein_struct: 'تركيب البروتين', protein_func: 'العلاقة بين بنية و وظيفة البروتين', enzyme: 'النشاط الانزيمي',
  immunity: 'المناعة', nerves: 'الاعصاب', photosynthesis: 'التركيب الضوئي', respiration: 'التنفس', tectonics: 'التكتونية',
  meerath: 'ميراث', riba: 'الربا', muamalat: 'معاملات',
  ethics: 'ethics in busniss', safety: 'safety first', astronomy: 'astronomy'
};
var UNIT_SEL = '.im-unit-card,.ip-unit-card,.is-unit-card,.ii-unit-card,.pe-unit-card';
var ONLINE_ONLY = /^(chat|library|add-files|submit-summary|study-later)$/i;

var files = [], memo = {}, timer, watcher, run = 0;

function clean(u) { try { return decodeURIComponent(u.pathname).toLowerCase(); } catch (e) { return u.pathname.toLowerCase(); } }
function pageName(u) { return clean(u).split('/').pop().replace(/\.html$/, '') || 'index'; }

/* كل ملفات الدروس والمواضيع المحفوظة فعلًا على الجهاز */
function readFiles() {
  return caches.keys().then(function (names) {
    return Promise.all(names.map(function (n) {
      return caches.open(n).then(function (c) { return c.keys(); });
    }));
  }).then(function (lists) {
    files = [];
    lists.forEach(function (keys) {
      keys.forEach(function (req) {
        var p = clean(new URL(req.url));
        if (p.indexOf('/branches/') > -1 && /\.(pdf|jpe?g|png)$/.test(p)) files.push(p);
      });
    });
  });
}

function hasIn(part) { return files.some(function (f) { return f.indexOf(part) > -1; }); }

function savedPage(u) {
  var base = u.origin + u.pathname.replace(/\.html$/, '');
  var tries = [base, base + '.html'];
  if (/\/index$/.test(base)) tries.push(base.replace(/index$/, ''));
  return Promise.all(tries.map(function (t) { return caches.match(t, { ignoreSearch: true, ignoreVary: true }); }))
    .then(function (r) { return r.filter(Boolean)[0]; });
}

function topicsDir(name, branch) {
  if (name === 't_physic' && (branch === 'math' || branch === 'tech')) return 'math x tech';
  return branch;
}

/* هل هذا الرابط فيه شيء يعمل بدون إنترنت؟ */
function available(href, base) {
  var u = new URL(href, base || location.href);
  if (u.origin !== location.origin) return Promise.resolve(false);
  var key = u.pathname + u.search;
  if (memo[key]) return memo[key];
  var name = pageName(u);
  return (memo[key] = savedPage(u).then(function (page) {
    if (!page || ONLINE_ONLY.test(name)) return false;
    if (/^1_/.test(name)) {
      return page.clone().text().then(function (html) {
        var links = [], re = /location\.href='([^']+)'/g, m;
        while ((m = re.exec(html))) links.push(available(m[1], u.href));
        return Promise.all(links).then(function (r) { return r.indexOf(true) > -1; });
      });
    }
    if (/^t_/.test(name)) {
      var dir = '/' + topicsDir(name, u.searchParams.get('b')) + '/';
      var c = u.searchParams.get('c');
      return [1, 2, 3].some(function (n) {
        return (!c || c === String(n)) && hasIn('/branches/' + name + '/s' + n + dir);
      });
    }
    if (/^[lsip]_/.test(name)) return hasIn('/branches/' + name + '/');
    return true;
  }));
}

function show(el, yes) { el.classList.toggle('obt-gone', !yes); }
function each(sel, fn) { return Array.prototype.map.call(document.querySelectorAll(sel), fn); }
function visibleIn(el, sel) { return !!el.querySelector(sel + ':not(.obt-gone)'); }

function filter() {
  var me = ++run, jobs = [], here = new URL(location.href), name = pageName(here);
  function check(el, href) {
    jobs.push(available(href).then(function (ok) { if (me === run) show(el, ok); }));
  }

  each('.mini-card[onclick]', function (el) {
    var m = /href='([^']+)'/.exec(el.getAttribute('onclick'));
    if (m) check(el, m[1]);
  });
  each('.card[data-branch-url]', function (el) { check(el, el.getAttribute('data-branch-url')); });
  each('#tmGrid > .card:not(.topic-card)', function (el, i) {
    if (!here.searchParams.get('c')) check(el, location.pathname + '?b=' + here.searchParams.get('b') + '&c=' + (i + 1));
  });
  each('a.nav-menu-item, a.bac-chip, a.resource-card, a.teacher-card', function (el) { check(el, el.href); });

  each('.topic-card', function (el) {
    var m = /window\.open\('([^']+)'/.exec(el.getAttribute('onclick') || '');
    show(el, !!m && files.indexOf(clean(new URL(m[1], location.href))) > -1);
  });
  each(UNIT_SEL, function (el) {
    var p = UNITS[el.dataset.key];
    show(el, !!p && hasIn('/branches/' + name + '/' + p));
  });
  each('.card-empty', function (el) { show(el, false); });
  each('.tm-group', function (el) { show(el, visibleIn(el, '.topic-card')); });

  each('.tm-other-wrap', function (el) {
    var mine = topicsDir(name, here.searchParams.get('b'));
    var chapter = '/branches/' + name + '/s' + here.searchParams.get('c') + '/';
    show(el, files.some(function (f) { return f.indexOf(chapter) > -1 && f.indexOf(chapter + mine + '/') < 0; }));
  });

  Promise.all(jobs).then(function () {
    if (me !== run) return;
    each('.subjects .card', function (el) {
      if (el.querySelector('.subject-content')) show(el, visibleIn(el, '.mini-card'));
    });
    emptyNote();
  });
}

function emptyNote() {
  var grid = document.querySelector('.subjects, .branches, .im-units, .ip-units, .is-units, .ii-units, .pe-units');
  var note = document.getElementById('obtEmpty');
  var empty = grid && !grid.querySelector('.card:not(.obt-gone), button[data-key]:not(.obt-gone)');
  if (empty && !note) {
    note = document.createElement('p');
    note.id = 'obtEmpty';
    note.textContent = 'لا يوجد هنا محتوى محفوظ. اتصل بالإنترنت ثم اضغط «تنزيل الموضوع» ليظهر بدون اتصال.';
    grid.parentNode.insertBefore(note, grid);
  } else if (!empty && note) note.remove();
}

function badge() {
  var bar = document.getElementById('topBar');
  if (!bar || document.getElementById('obtOffBadge')) return;
  var b = document.createElement('span');
  b.id = 'obtOffBadge';
  b.setAttribute('role', 'status');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M12 20h.01"/></svg>أوفلاين';
  bar.appendChild(b);
}

var style = document.createElement('style');
style.textContent =
  '.obt-gone{display:none!important}' +
  '#obtOffBadge{display:none;position:absolute;left:94px;top:0;bottom:0;margin:auto 0;height:32px;align-items:center;gap:6px;padding:0 10px;border-radius:999px;font-size:12.5px;font-weight:bold;white-space:nowrap;color:#ffb02e;border:1.5px solid currentColor;background:rgba(255,176,46,.12)}' +
  '#obtOffBadge svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}' +
  'html[data-theme="light"] #obtOffBadge{color:#c62828;background:rgba(198,40,40,.08)}' +
  'body.obt-offline #obtOffBadge{display:inline-flex}' +
  'html body.obt-offline .top-bar{padding-left:196px}' +
  '@media(max-width:560px){#obtOffBadge{left:62px;height:28px;padding:0 7px;gap:4px;font-size:11px}#obtOffBadge svg{width:14px;height:14px}html body.obt-offline .top-bar{padding-left:146px}}' +
  'body.obt-offline :is(#bacNotifBtn,#bacSlBtn,#pwaInstallBtn,#bacTlFab,.bac-nature-btn,.bac-ih,.topic-download-btn,.download-all-section){display:none!important}' +
  'body.obt-offline .guidance-section:has(.resource-grid,.teacher-grid){display:none}' +
  '#obtEmpty{max-width:520px;margin:20px auto;padding:0 20px;text-align:center;line-height:1.9;color:var(--text-secondary)}';
document.head.appendChild(style);

function apply() {
  badge();
  document.body.classList.add('obt-offline');
  memo = {};
  readFiles().then(function () {
    if (navigator.onLine) return;
    filter();
    /* بعض البطاقات تُرسم لاحقًا بالجافاسكربت */
    if (!watcher) watcher = new MutationObserver(function (list) {
      if (list.every(function (m) { return m.target.id === 'obtEmpty' || [].some.call(m.addedNodes, function (n) { return n.id === 'obtEmpty'; }); })) return;
      clearTimeout(timer);
      timer = setTimeout(filter, 150);
    });
    watcher.observe(document.body, { childList: true, subtree: true });
  });
}

function restore() {
  run++;
  clearTimeout(timer);
  if (watcher) watcher.disconnect();
  document.body.classList.remove('obt-offline');
  each('.obt-gone', function (el) { el.classList.remove('obt-gone'); });
  var note = document.getElementById('obtEmpty');
  if (note) note.remove();
}

window.addEventListener('offline', apply);
window.addEventListener('online', restore);
window.addEventListener('pageshow', function () { if (!navigator.onLine) apply(); else restore(); });
if (!navigator.onLine) apply();
})();
