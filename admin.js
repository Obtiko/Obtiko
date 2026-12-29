/* ============================================================
   Obtiko — admin.js
   منطق لوحة الإدارة: تسجيل دخول الأدمن (بريد/كلمة مرور)، التحقق
   من صلاحية الأدمن عبر مجموعة Firestore "admins" (وليس فقط عبر
   إخفاء الرابط)، إدارة المنتدى (حذف منشورات وردود)، مراجعة
   الملخصات المرسلة من المستخدمين (قبول/رفض مع سبب)، وإحصائيات
   بسيطة. يعتمد على نفس مشروع Firebase المستخدم في chat.html
   (bacorbit-c5d67) ولا ينشئ أي مشروع جديد.

   ⚠️ ملاحظة أمنية مهمة: كل عملية حساسة هنا (حذف، قبول، رفض) تُنفَّذ
   عبر طلبات Firestore عادية، لكن الحماية الحقيقية تأتي من
   Firestore Security Rules (وليس من هذا الملف). أي شخص يفتح
   admin.html بدون أن يكون UID الخاص به مسجلاً داخل مجموعة
   "admins" في Firestore سيفشل في كل عملية كتابة/حذف حتى لو كان
   الكود هنا يحاول تنفيذها — هذا هو خط الدفاع الحقيقي.
   ============================================================ */

(function () {
'use strict';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
             .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

let db = null, auth = null, meUid = null;
let postsData = [];
let summariesData = [];
let usersCount = 0;
let installsCount = null; /* عدد من ثبّتوا التطبيق (مجموعة installs) */
let pollVotes = [];
let feedbackData = [];
let feedbackState = 'loading'; /* loading | ok | error */
let loginError = '';
const ADMIN_NAME = 'مسؤول Obtiko'; /* الاسم الذي يظهر به المسؤول في المنتدى */ /* تبقى رسالة الخطأ ظاهرة بعد تسجيل الخروج التلقائي */

/* ═══════════ أدوات عامة ═══════════ */
/* لا يُعرض رابط الملف للأدمن إلا إذا كان رابط Firebase Storage الحقيقي لمشروعنا.
   أي رابط آخر (موقع مزيف، javascript: ...) يُعتبر مشبوهًا ولا يُفتح من اللوحة. */
const SAFE_FILE_URL = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/bacorbit-c5d67\.(firebasestorage\.app|appspot\.com)\/o\//;
function isSafeFileUrl(u){ return typeof u === 'string' && SAFE_FILE_URL.test(u); }

function ts(c){ return (c && c.toMillis) ? c.toMillis() : (typeof c==='number' ? c : Date.now()); }
function fmtDate(ms){
  if(!ms) return '';
  return new Date(ms).toLocaleString('ar', { year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
}
let toastTimer;
function toast(msg, type){
  const el = $('#adminToast'); if(!el) return;
  $('#adminToastBox').textContent = msg;
  el.classList.toggle('err', type === 'err');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

/* ═══════════ تسجيل الدخول ═══════════ */
function showLogin(errMsg){
  $('#adminLoginScreen').style.display = 'block';
  $('#adminDashboard').style.display = 'none';
  const errBox = $('#adminLoginError');
  if(errMsg){
    errBox.textContent = errMsg;
    errBox.classList.add('show');
  } else {
    errBox.classList.remove('show');
  }
}

function showDashboard(email){
  $('#adminLoginScreen').style.display = 'none';
  $('#adminDashboard').style.display = 'block';
  $('#adminWhoamiEmail').textContent = email || '';
  initListeners();
}

async function handleLogin(){
  const email = $('#adminEmailInput').value.trim();
  const pass = $('#adminPasswordInput').value;
  if(!email || !pass){ toast('أدخل البريد وكلمة المرور', 'err'); return; }

  const btn = $('#adminLoginBtn');
  btn.disabled = true; const oldText = btn.textContent; btn.textContent = 'جارٍ الدخول…';

  try{
    loginError = '';
    await auth.signInWithEmailAndPassword(email, pass);
    /* لا شيء آخر هنا — onAuthStateChanged سيتولى التحقق من صلاحية الأدمن والتنقل */
  }catch(err){
    let msg = 'تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور.';
    if(err && err.code === 'auth/too-many-requests') msg = 'محاولات كثيرة جدًا، حاول لاحقًا.';
    showLogin(msg + ' (' + ((err && err.code) || (err && err.message) || 'unknown') + ')');
  }finally{
    btn.disabled = false; btn.textContent = oldText;
  }
}

async function checkIsAdminAndEnter(user){
  try{
    const adminDoc = await db.collection('admins').doc(user.uid).get();
    if(adminDoc.exists){
      meUid = user.uid;
      showDashboard(user.email);
    }else{
      loginError = 'البريد وكلمة المرور صحيحان، لكن لا توجد وثيقة لهذا الحساب في مجموعة admins. معرّف الحساب (UID): ' + user.uid;
      await auth.signOut();
      showLogin(loginError);
    }
  }catch(err){
    /* فشل قراءة مجموعة admins يعني غالبًا أن Security Rules ترفض القراءة لهذا
       المستخدم — وهذا هو السلوك الصحيح والمتوقع لأي حساب غير مُصرَّح له. */
    console.error(err);
    loginError = 'البريد وكلمة المرور صحيحان، لكن تعذّرت قراءة مجموعة admins (' + (err.code || err.message) + '). معرّف الحساب (UID): ' + user.uid;
    await auth.signOut();
    showLogin(loginError);
  }
}

/* ═══════════ التبويبات ═══════════ */
function initTabs(){
  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      $('#' + btn.dataset.panel).classList.add('active');
    });
  });
}

/* ═══════════ إدارة المنتدى ═══════════ */
function buildForumItem(p, isReply){
  const div = document.createElement('div');
  const mine = !!(meUid && p.uid === meUid);
  div.className = 'admin-item' + (isReply ? ' is-reply' : '') + (mine ? ' is-mine' : '');

  let badges = '';
  if(p.pinned) badges += '<span class="admin-item-badge">📌 مثبّت</span>';
  if(p.removed) badges += '<span class="admin-item-badge danger">⚠️ مخفي بانتظار مراجعتك</span>';
  if(p.deleted) badges += '<span class="admin-item-badge danger">🗑️ محذوف</span>';
  if(p.reportCount) badges += '<span class="admin-item-badge">🚩 ' + p.reportCount + ' بلاغ</span>';

  div.innerHTML =
    '<div class="admin-item-head">' +
      '<span class="admin-item-author">' + (mine ? esc(ADMIN_NAME) + '<span class="admin-mine-badge">مسؤول</span>' : esc(p.name || 'غير معروف')) + (isReply ? ' <small style="color:var(--footer-text)">(رد)</small>' : '') + '</span>' +
      '<span class="admin-item-date">' + fmtDate(ts(p.createdAt)) + '</span>' +
    '</div>' +
    (badges ? '<div style="margin-bottom:8px">' + badges + '</div>' : '') +
    '<div class="admin-item-text">' + (p.text ? esc(p.text) : '<span style="color:var(--footer-text)">(بدون نص، مرفق فقط)</span>') + '</div>' +
    pollResultsHTML(p) +
    '<div class="admin-item-actions">' +
      (!p.deleted ? '<button type="button" class="admin-btn" data-pin-post="' + p.id + '">' + (p.pinned ? '📌 إلغاء التثبيت' : '📌 تثبيت') + '</button>' : '') +
      (!p.deleted ? '<button type="button" class="admin-btn" data-reply-toggle="' + p.id + '">💬 رد باسم المسؤول</button>' : '') +
      (p.removed ? '<button type="button" class="admin-btn" data-restore-post="' + p.id + '">↩ استعادة (البلاغات كيدية)</button>' : '') +
      (!p.deleted ? '<button type="button" class="admin-btn danger" data-del-post="' + p.id + '">🗑 حذف نهائي</button>' : '') +
      (p.uid && !mine ? '<button type="button" class="admin-btn danger" data-ban-user="' + esc(p.uid) + '" data-ban-post="' + p.id + '">' +
        (isUserBanned(p.uid) ? '✅ رفع الحظر عن صاحبه' : '🚫 حظر صاحبه') + '</button>' : '') +
    '</div>' +
    (!p.deleted ? '<div class="admin-reject-box" data-reply-box="' + p.id + '">' +
      '<input type="text" class="admin-reject-input" data-reply-input="' + p.id + '" placeholder="' + (isReply ? 'اكتب ردك على هذا الرد…' : 'اكتب ردك…') + '">' +
      '<button type="button" class="admin-btn" data-reply-confirm="' + p.id + '">إرسال الرد</button></div>' : '');

  return div;
}

function renderForum(){
  const list = $('#adminForumList');
  const empty = $('#adminForumEmpty');
  list.innerHTML = '';

  const tops = postsData.filter(p => !p.parentId).sort((a,b) => ts(b.createdAt) - ts(a.createdAt));

  if(!tops.length){ empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  tops.forEach(p => {
    list.appendChild(buildForumItem(p, false));
    const replies = postsData.filter(r => r.parentId === p.id).sort((a,b) => ts(a.createdAt) - ts(b.createdAt));
    replies.forEach(r => list.appendChild(buildForumItem(r, true)));
  });
}

function isUserBanned(uid){
  const u = usersDocs.find(x => x.id === uid);
  return !!(u && u.banned === true);
}

async function publishAdminPost(targetId, text, btn){
  text = (text || '').trim();
  if(!text){ toast('اكتب نصًا أولًا', 'err'); return false; }
  /* targetId = الرسالة المردود عليها (منشور أو رد). الرد يُخزَّن دائمًا تحت المنشور الرئيسي */
  const target = targetId ? postsData.find(x => x.id === targetId) : null;
  const parentId = target ? (target.parentId || target.id) : null;
  /* الاستطلاع: للمنشور الجديد فقط (وليس للردود) */
  let poll = null;
  if(!targetId && $('#adminPollOn').checked){
    const opts = Array.from(document.querySelectorAll('.admin-poll-opt')).map(i => i.value.trim()).filter(Boolean);
    if(opts.length < 2){ toast('اكتب خيارين على الأقل', 'err'); return false; }
    poll = { options: opts.slice(0, 6) };
  }
  if(btn) btn.disabled = true;
  try{
    const ref = await db.collection('forumPosts').add({
      ...(poll ? { poll: poll } : {}),
      text: text, attachments: [], parentId: parentId,
      replyTo: targetId || null,
      isAdmin: true,
      uid: meUid, name: ADMIN_NAME,
      reports: {}, reportCount: 0, removed: false, deleted: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    /* إشعار صاحب الرسالة التي رددتَ عليها */
    if(target && target.uid && target.uid !== meUid){
      db.collection('notifications').doc('fr_' + ref.id).set({
        uid: target.uid, type: 'forum_reply',
        title: '🔔 ' + ADMIN_NAME + ' رد على ' + (target.parentId ? 'تعليقك' : 'موضوعك') + ' في المنتدى',
        body: text.slice(0, 300), postExcerpt: (target.text || '').slice(0, 80),
        link: new URL('chat.html#post-' + parentId, location.href).href,
        fromUid: meUid, fromName: ADMIN_NAME, postId: parentId, replyId: ref.id,
        read: false, createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(function(){});
    }
    if(poll) resetPollForm();
    toast('تم النشر ✅');
    return true;
  }catch(err){
    toast('تعذّر النشر: ' + (err.message || 'خطأ غير معروف'), 'err');
    return false;
  }finally{
    if(btn) btn.disabled = false;
  }
}

function resetPollForm(){
  $('#adminPollOn').checked = false;
  $('#adminPollBox').hidden = true;
  document.querySelectorAll('.admin-poll-opt').forEach((i, n) => { if(n > 1) i.remove(); else i.value = ''; });
  $('#adminPollAdd').disabled = false;
}

function initPollForm(){
  $('#adminPollOn').addEventListener('change', e => { $('#adminPollBox').hidden = !e.target.checked; });
  $('#adminPollAdd').addEventListener('click', () => {
    const n = document.querySelectorAll('.admin-poll-opt').length;
    if(n >= 6) return;
    const i = document.createElement('input');
    i.type = 'text'; i.className = 'admin-input admin-poll-opt'; i.maxLength = 80;
    i.placeholder = 'الخيار ' + (n + 1);
    $('#adminPollList').appendChild(i);
    $('#adminPollAdd').disabled = n + 1 >= 6;
  });
}

/* نتائج الاستطلاع تظهر للأدمن تحت المنشور */
function pollResultsHTML(p){
  if(!p.poll || !Array.isArray(p.poll.options)) return '';
  const votes = pollVotes.filter(v => v.postId === p.id);
  return '<div class="admin-item-text">📊 ' + p.poll.options.map((o, i) =>
    esc(o) + ': ' + votes.filter(v => v.choice === i).length).join('\n') + '</div>';
}

async function togglePin(id){
  const p = postsData.find(x => x.id === id);
  if(!p) return;
  const pin = !p.pinned;
  try{
    await db.collection('forumPosts').doc(id).update(pin
      ? { pinned: true, pinnedAt: firebase.firestore.FieldValue.serverTimestamp() }
      : { pinned: false });
    toast(pin ? 'تم التثبيت 📌' : 'تم إلغاء التثبيت');
  }catch(err){
    toast('تعذّرت العملية: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

async function restorePost(id){
  if(!confirm('استعادة هذا المحتوى وتصفير بلاغاته؟')) return;
  try{
    await db.collection('forumPosts').doc(id).update({ removed: false, reportCount: 0, reports: {} });
    toast('تمت استعادة المحتوى ↩');
  }catch(err){
    toast('تعذّرت الاستعادة: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

async function toggleBanUser(uid, postId){
  const banned = isUserBanned(uid);
  if(!confirm(banned ? 'رفع الحظر عن هذا الحساب؟' : 'حظر هذا الحساب من المنتدى؟')) return;
  try{
    await db.collection('users').doc(uid).update(banned
      ? { banned: false }
      : { banned: true, bannedAt: firebase.firestore.FieldValue.serverTimestamp(), bannedFor: postId || null });
    const u = usersDocs.find(x => x.id === uid);
    if(u) u.banned = !banned;
    renderForum();
    toast(banned ? 'تم رفع الحظر ✅' : 'تم حظر الحساب 🚫');
  }catch(err){
    toast('تعذّرت العملية: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

async function deleteForumPost(id){
  if(!confirm('حذف هذا المحتوى نهائيًا من قاعدة البيانات؟ لا يمكن التراجع.')) return;
  try{
    await db.collection('forumPosts').doc(id).delete();
    toast('تم الحذف نهائيًا 🗑️');
  }catch(err){
    toast('تعذّر الحذف: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

/* ═══════════ مراجعة الملخصات ═══════════ */
function buildSummaryItem(s){
  const div = document.createElement('div');
  div.className = 'admin-item';

  const statusLabel = s.status === 'approved' ? '✅ منشور'
    : s.status === 'rejected' ? '❌ مرفوض' : '⏳ بانتظار المراجعة';
  const statusClass = s.status === 'rejected' ? ' danger' : '';

  div.innerHTML =
    '<div class="admin-item-head">' +
      '<span class="admin-item-author">' + esc(s.title || 'بدون عنوان') + '</span>' +
      '<span class="admin-item-date">' + fmtDate(ts(s.createdAt)) + '</span>' +
    '</div>' +
    '<div class="admin-summary-meta">' +
      '<span class="admin-item-badge' + statusClass + '">' + statusLabel + '</span>' +
      (s.branchLabel ? '<span class="admin-item-badge">🏫 ' + esc(s.branchLabel) + '</span>' : '') +
      (s.subject ? '<span class="admin-item-badge">' + esc(s.subject) + '</span>' : '') +
      (s.category ? '<span class="admin-item-badge">' + esc(s.category) + '</span>' : '') +
      (s.level ? '<span class="admin-item-badge">' + esc(s.level) + '</span>' : '') +
    '</div>' +
    '<div class="admin-item-text">أُرسل بواسطة: ' + esc(s.submitterName || 'مستخدم') + '</div>' +
    (isSafeFileUrl(s.fileUrl)
      ? '<a class="admin-summary-link" href="' + esc(s.fileUrl) + '" target="_blank" rel="noopener noreferrer">📄 معاينة الملف ↗</a><br>'
      : '<div class="admin-item-text" style="color:var(--danger)">🚨 رابط الملف مشبوه (ليس من Firebase Storage) — لم يُعرض الرابط. الأفضل رفض هذا الطلب وحذفه.</div>') +
    (s.status === 'rejected' && s.rejectionReason ? '<div class="admin-item-text" style="color:var(--danger)">سبب الرفض: ' + esc(s.rejectionReason) + '</div>' : '') +
    '<div class="admin-item-actions">' +
      (s.status === 'pending'
        ? (isSafeFileUrl(s.fileUrl) ? '<button type="button" class="admin-btn" data-approve="' + s.id + '">✅ قبول ونشر</button>' : '') +
          '<button type="button" class="admin-btn danger" data-reject-toggle="' + s.id + '">❌ رفض</button>'
        : '') +
      '<button type="button" class="admin-btn danger" data-del-summary="' + s.id + '">🗑 حذف السجل</button>' +
    '</div>' +
    (s.status === 'pending'
      ? '<div class="admin-reject-box" data-reject-box="' + s.id + '">' +
          '<input type="text" class="admin-reject-input" data-reject-input="' + s.id + '" placeholder="سبب الرفض (سيظهر للمستخدم)…">' +
          '<button type="button" class="admin-btn danger" data-reject-confirm="' + s.id + '">تأكيد الرفض</button>' +
        '</div>'
      : '');

  return div;
}

function renderSummaries(){
  const pendingList = $('#adminSummariesPending');
  const pendingEmpty = $('#adminSummariesPendingEmpty');
  const allList = $('#adminSummariesAll');

  const pending = summariesData.filter(s => s.status === 'pending').sort((a,b) => ts(a.createdAt) - ts(b.createdAt));
  const others = summariesData.filter(s => s.status !== 'pending').sort((a,b) => ts(b.createdAt) - ts(a.createdAt));

  pendingList.innerHTML = '';
  if(!pending.length){ pendingEmpty.style.display = 'block'; }
  else { pendingEmpty.style.display = 'none'; pending.forEach(s => pendingList.appendChild(buildSummaryItem(s))); }

  allList.innerHTML = '';
  if(!others.length){
    allList.innerHTML = '<div class="admin-empty-note">لا توجد ملخصات تمت مراجعتها بعد.</div>';
  } else {
    others.forEach(s => allList.appendChild(buildSummaryItem(s)));
  }

  renderStats();
}

async function approveSummary(id){
  try{
    await db.collection('summaries').doc(id).update({
      status: 'approved',
      reviewedAt: firebase.firestore.FieldValue.serverTimestamp(),
      reviewedBy: meUid
    });
    toast('تم قبول الملخص ونشره ✅');
  }catch(err){
    toast('تعذّر القبول: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

async function rejectSummary(id, reason){
  try{
    await db.collection('summaries').doc(id).update({
      status: 'rejected',
      rejectionReason: reason || 'لم يُذكر سبب محدد.',
      reviewedAt: firebase.firestore.FieldValue.serverTimestamp(),
      reviewedBy: meUid
    });
    toast('تم رفض الملخص 🚫');
  }catch(err){
    toast('تعذّر الرفض: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

async function deleteSummary(id){
  if(!confirm('حذف سجل هذا الملخص نهائيًا؟')) return;
  try{
    await db.collection('summaries').doc(id).delete();
    toast('تم حذف السجل 🗑️');
  }catch(err){
    toast('تعذّر الحذف: ' + (err.message || 'خطأ غير معروف'), 'err');
  }
}

/* ═══════════ الإحصائيات والتحليلات (مدمجة في لوحة واحدة) ═══════════
   - منحنيات بسيطة (SVG) بلا أي مكتبة خارجية.
   - الزوار والصفحات الأكثر زيارة تُقرأ من مجموعة "visits" التي يكتبها
     script.js (وثيقة واحدة لكل زائر في اليوم: visits/{تاريخ}_{uid}). */
/* عداد «مستخدمون بالإنترنت» يبدأ من هذا التاريخ. لتصفيره مرة أخرى غيّر التاريخ فقط */
const ONLINE_SINCE = '2026-12-29';
let usersDocs = [];
let visitsDocs = [];
let visitsState = 'loading'; /* loading | ok | error */
let rankPeriod = 7;          /* 1 = اليوم، 7 = أسبوع، 30 = شهر */

const PAGE_NAMES = {
  index: 'الصفحة الرئيسية', chat: 'المنتدى', library: 'مكتبة الكتب', guidance: 'نصائح وتوجيهات',
  calculator: 'حساب المعدل', play: 'المكتسبات القبلية', privacy: 'السياسة والخصوصية',
  'add-files': 'إضافة ملفات', 'submit-summary': 'رفع ملخص', 'study-later': 'الدراسة لاحقًا'
};
const SUBJECT_NAMES = [
  ['accounting', 'المحاسبة'], ['civil', 'الهندسة المدنية'], ['arabic', 'اللغة العربية'], ['economy', 'الاقتصاد'],
  ['electrical', 'الهندسة الكهربائية'], ['french', 'اللغة الفرنسية'], ['english', 'اللغة الإنجليزية'],
  ['islamic', 'العلوم الإسلامية'], ['law', 'القانون'], ['mechanical', 'الهندسة الميكانيكية'],
  ['math', 'الرياضيات'], ['philo', 'الفلسفة'], ['physic', 'الفيزياء'], ['science', 'العلوم الطبيعية'],
  ['social', 'الاجتماعيات'], ['transportation', 'هندسة الطرائق'], ['info', 'الإعلام الآلي'], ['technical', 'تقني رياضي']
];
const PAGE_KINDS = { L: 'دروس', S: 'مواضيع', I: 'تمارين', P: 'فقرات' };

function pageLabel(key){
  if(PAGE_NAMES[key]) return PAGE_NAMES[key];
  const m = /^([LSIP1])_(.+)$/.exec(key);
  if(m){
    const rest = m[2].toLowerCase();
    const hit = SUBJECT_NAMES.find(s => rest.indexOf(s[0]) === 0);
    const name = hit ? hit[1] : m[2];
    return m[1] === '1' ? 'شعبة ' + name : PAGE_KINDS[m[1]] + ' ' + name;
  }
  return key;
}

function tms(c){ return (c && c.toMillis) ? c.toMillis() : (typeof c === 'number' ? c : null); }
function pad2(n){ return String(n).padStart(2, '0'); }
function dayKey(ms){
  const d = new Date(ms);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
/* آخر n يومًا (الأقدم أولًا) بصيغة مفاتيح yyyy-mm-dd بتوقيت المتصفح */
function lastDays(n){
  const out = [], now = new Date();
  for(let i = n - 1; i >= 0; i--){
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({
      key: dayKey(d.getTime()),
      label: d.toLocaleDateString('ar', { month: 'short', day: 'numeric' }),
      tick: d.getDate() + '/' + (d.getMonth() + 1),
      value: 0
    });
  }
  return out;
}
function countByDay(list, getMs, days){
  const map = new Map(days.map(d => [d.key, d]));
  list.forEach(x => {
    const t = getMs(x);
    if(t === null || t === undefined) return;
    const d = map.get(dayKey(t));
    if(d) d.value++;
  });
  return days;
}

/* ── منحنى SVG ناعم ── */
function lineChart(items, id, dims, second){
  const W = dims ? dims.W : 600, H = dims ? dims.H : 210, L = 34, R = 12, T = 14, B = 28;
  const max = Math.max(1, ...items.map(i => i.value), ...(second ? second.online.concat(second.offline) : []).map(i => i.value));
  const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const n = items.length, step = (W - L - R) / Math.max(1, n - 1);
  const yOf = v => T + (H - T - B) * (1 - v / top);
  const pts = items.map((it, i) => ({ x: L + i * step, y: yOf(it.value), it }));
  const clampY = y => Math.max(T, Math.min(H - B, y));

  let d = 'M' + pts[0].x + ' ' + pts[0].y;
  for(let i = 0; i < pts.length - 1; i++){
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
  }
  const base = H - B;
  const area = d + ' L' + pts[pts.length - 1].x + ' ' + base + ' L' + pts[0].x + ' ' + base + ' Z';

  let grid = '';
  for(let k = 0; k <= 4; k++){
    const v = top * k / 4, y = yOf(v);
    grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" style="stroke:var(--empty-border)" stroke-dasharray="3 4"/>' +
            '<text x="' + (L - 6) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="10" style="fill:var(--footer-text)">' + Math.round(v) + '</text>';
  }
  const every = Math.ceil(n / (W > 800 ? 12 : 7));
  let xl = '';
  pts.forEach((p, i) => {
    if(i % every === 0 || i === n - 1) xl += '<text x="' + p.x + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" style="fill:var(--footer-text)">' + esc(p.it.tick) + '</text>';
  });
  const dots = pts.map(p =>
    '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (n <= 14 ? 3.2 : 2.4) + '" style="fill:' + (second ? '#16b364' : 'var(--accent)') + '"><title>' + esc(p.it.label) + ': ' + p.it.value + '</title></circle>' +
    '<circle cx="' + p.x + '" cy="' + p.y + '" r="9" fill="transparent"><title>' + esc(p.it.label) + ': ' + p.it.value + '</title></circle>'
  ).join('');

  const main = second ? '#16b364' : 'var(--accent)';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;direction:ltr;display:block" role="img">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" style="stop-color:' + main + ';stop-opacity:.35"/><stop offset="100%" style="stop-color:' + main + ';stop-opacity:0"/></linearGradient></defs>' +
    grid + '<path d="' + area + '" fill="url(#' + id + ')"/>' +
    '<path d="' + d + '" fill="none" style="stroke:' + main + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    dots + (second ? extraLine(second.online, L, step, yOf, '#38bdf8', 'بالإنترنت', '6 4') +
              extraLine(second.offline, L, step, yOf, '#ff8a1f', 'بدون إنترنت', 'none') : '') + xl + '</svg>';
}

/* خط إضافي: أزرق (بالإنترنت) أو برتقالي (بدون إنترنت) */
function extraLine(items, L, step, yOf, color, name, dash){
  const p = items.map((it, i) => ({ x: L + i * step, y: yOf(it.value), it }));
  return '<polyline points="' + p.map(a => a.x + ',' + a.y).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2.4" stroke-dasharray="' + dash + '" stroke-linejoin="round"/>' +
    p.map(a => '<circle cx="' + a.x + '" cy="' + a.y + '" r="2.8" fill="' + color + '"><title>' + esc(a.it.label) + ' — ' + name + ': ' + a.it.value + '</title></circle>').join('');
}

function anCard(title, body, note){
  return '<div class="an-card"><h3>' + title + '</h3>' + body + (note ? '<div class="an-note">' + note + '</div>' : '') + '</div>';
}
function statCard(value, label){
  return '<div class="admin-stat-card"><div class="admin-stat-value">' + value + '</div><div class="admin-stat-label">' + label + '</div></div>';
}
function sumValues(items){ return items.reduce((s, i) => s + i.value, 0); }

function computeVisits(){
  const days = lastDays(50);
  const keyIndex = new Map(days.map(d => [d.key, d]));
  const last30 = new Set(days.slice(-30).map(d => d.key));
  const last7 = new Set(days.slice(-7).map(d => d.key));
  const today = days[days.length - 1].key;
  const u1 = new Set(), u7 = new Set(), u30 = new Set(), allOn = new Set(), allOff = new Set();
  days.forEach(d => { d.off = 0; d.on = 0; });
  visitsDocs.forEach(v => {
    /* الإجمالي منذ البداية: كل شخص يُحسب مرة واحدة */
    if(v.pages && v.date >= ONLINE_SINCE) allOn.add(v.uid);
    if(v.offline) allOff.add(v.uid);
    const d = keyIndex.get(v.date);
    if(!d) return;
    d.value++; /* وثيقة واحدة = زائر واحد في هذا اليوم */
    if(v.pages) d.on++;
    if(v.offline) d.off++;
    if(last30.has(v.date)) u30.add(v.uid);
    if(last7.has(v.date)) u7.add(v.uid);
    if(v.date === today) u1.add(v.uid);
  });
  return { days, today: u1.size, week: u7.size, month: u30.size, allOnline: allOn.size, allOffline: allOff.size };
}

function topPages(period){
  const keys = new Set(lastDays(period).map(d => d.key));
  const m = new Map();
  visitsDocs.forEach(v => {
    if(!keys.has(v.date) || !v.pages) return;
    Object.keys(v.pages).forEach(k => m.set(k, (m.get(k) || 0) + (Number(v.pages[k]) || 0)));
  });
  return Array.from(m, ([k, value]) => ({ label: pageLabel(k), value })).sort((a, b) => b.value - a.value).slice(0, 10);
}
function hBars(rows){
  if(!rows.length) return '<div class="an-note">لا توجد زيارات مسجّلة في هذه الفترة بعد.</div>';
  const max = Math.max.apply(null, rows.map(r => r.value)) || 1;
  return rows.map((r, i) =>
    '<div class="an-hrow"><span class="an-hrank">' + (i + 1) + '</span><span class="an-hlabel" title="' + esc(r.label) + '">' + esc(r.label) + '</span>' +
    '<span class="an-htrack"><span class="an-hfill" style="width:' + Math.max(3, Math.round(r.value / max * 100)) + '%"></span></span>' +
    '<span class="an-hval">' + r.value + '</span></div>').join('');
}

let devPeriod = 30; /* 1 = اليوم، 7 = أسبوع، 30 = شهر */
const DEVICE_META = [
  ['mobile',  'الهاتف',     '#ff8a1f'],
  ['desktop', 'الحاسوب',    '#38bdf8'],
  ['unknown', 'غير معروف',  '#9aa5ab']
];

/* مستخدمون فريدون (uid) لكل نوع جهاز خلال الفترة */
function deviceCounts(period){
  const keys = new Set(lastDays(period).map(d => d.key));
  const sets = { mobile: new Set(), desktop: new Set(), unknown: new Set() };
  visitsDocs.forEach(v => {
    if(!keys.has(v.date)) return;
    const k = (v.device === 'mobile' || v.device === 'desktop') ? v.device : 'unknown';
    sets[k].add(v.uid);
  });
  return DEVICE_META.map(m => ({ key: m[0], label: m[1], color: m[2], value: sets[m[0]].size }))
    .filter(r => r.key !== 'unknown' || r.value > 0);
}

function deviceChart(rows){
  const total = rows.reduce((s, r) => s + r.value, 0);
  if(!total) return '<div class="an-note">لا توجد زيارات مسجّلة في هذه الفترة بعد.</div>';
  const max = Math.max.apply(null, rows.map(r => r.value)) || 1;
  const bars = rows.map(r => {
    const h = r.value ? Math.max(6, Math.round(r.value / max * 150)) : 3;
    const pct = Math.round(r.value / total * 100);
    return '<div style="flex:1;max-width:96px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%">' +
      '<span style="font-weight:bold;font-size:13px;color:var(--text);margin-bottom:6px;direction:ltr">' + r.value + ' <small style="color:var(--footer-text)">(' + pct + '%)</small></span>' +
      '<div style="width:100%;height:' + h + 'px;background:' + r.color + ';border-radius:10px 10px 0 0;box-shadow:0 0 14px ' + r.color + '55"></div></div>';
  }).join('');
  const labels = rows.map(r =>
    '<div style="flex:1;max-width:96px;text-align:center;font-size:12.5px;font-weight:bold;color:' + r.color + '">' + r.label + '</div>').join('');
  return '<div style="display:flex;align-items:flex-end;justify-content:space-around;gap:16px;height:200px;border-bottom:2px solid var(--empty-border)">' + bars + '</div>' +
    '<div style="display:flex;justify-content:space-around;gap:16px;margin-top:8px">' + labels + '</div>';
}

function loadVisits(){
  visitsState = 'loading';
  db.collection('visits').get()
    .then(snap => { visitsDocs = snap.docs.map(d => d.data()); visitsState = 'ok'; renderStats(); })
    .catch(err => { console.error('visits', err); visitsState = 'error'; renderStats(); });
}

/* ═══════════ الموقع مقابل التطبيق (PWA) ═══════════ */
function renderPlatforms(){
  const root = $('#platformsBody');
  if(!root) return;
  if(visitsState !== 'ok'){
    root.innerHTML = '<div class="admin-empty-note">' +
      (visitsState === 'error' ? 'تعذّر قراءة بيانات الزيارات. أعد تحميل الصفحة.' : 'جارٍ التحميل…') + '</div>';
    return;
  }
  /* كل مستخدم يُحسب مرة واحدة في الفترة. الزيارات القديمة بلا web/app لا تدخل في العد */
  const count = (test, keys) => new Set(visitsDocs.filter(v => (!keys || keys.has(v.date)) && test(v)).map(v => v.uid)).size;
  const periods = [['اليوم', 1], ['آخر 7 أيام', 7], ['آخر 30 يومًا', 30], ['الإجمالي', 0]];
  const section = (title, test) => '<h2 class="admin-section-title">' + title + '</h2><div class="admin-stats-grid">' +
    periods.map(p => statCard(count(test, p[1] ? new Set(lastDays(p[1]).map(d => d.key)) : null), p[0])).join('') + '</div>';
  const daily = test => lastDays(30).map(d => Object.assign(d, { value: count(test, new Set([d.key])) }));
  const isWeb = v => v.web === true, isApp = v => v.app === true;
  const appUids = new Set(visitsDocs.filter(isApp).map(v => v.uid));
  const both = count(v => isWeb(v) && appUids.has(v.uid));

  root.innerHTML =
    section('🌐 مستخدمو الموقع (من المتصفح)', isWeb) +
    section('📱 مستخدمو التطبيق (PWA)', isApp) +
    '<div class="an-grid">' +
      anCard('🌐 الموقع يوميًا (30 يومًا)', lineChart(daily(isWeb), 'gWeb')) +
      anCard('📱 التطبيق يوميًا (30 يومًا)', lineChart(daily(isApp), 'gApp')) +
    '</div>' +
    '<div class="an-note">استعملوا الموقع والتطبيق معًا: ' + both + '. يبدأ القياس من تاريخ رفع هذا التحديث.</div>';
}

function renderStats(){
  renderPlatforms();
  const root = $('#analyticsBody');
  if(!root) return;

  const pendingCount = summariesData.filter(s => s.status === 'pending').length;
  const totalReports = postsData.reduce((sum, p) => sum + (p.reportCount || 0), 0);

  const v = computeVisits();
  const users30 = countByDay(usersDocs, u => tms(u.createdAt), lastDays(50));
  const posts30 = countByDay(postsData.filter(p => !p.deleted), p => tms(p.createdAt), lastDays(50));

  const visitorsCards = visitsState === 'ok'
    ? statCard(v.today, 'زوار اليوم') + statCard(v.week, 'زوار الأسبوع') + statCard(v.month, 'زوار الشهر') +
      statCard('<span style="color:#ff8a1f">' + v.allOffline + '</span>', 'مستخدمون بدون إنترنت (الإجمالي)') +
      statCard('<span style="color:#38bdf8">' + v.allOnline + '</span>', 'مستخدمون بالإنترنت (منذ ' + ONLINE_SINCE + ')')
    : '';
  const generalCards =
    statCard(usersCount, 'عدد المستخدمين') +
    statCard(installsCount === null ? '—' : installsCount, 'تنزيلات التطبيق') +
    statCard(pendingCount, 'ملفات بانتظار المراجعة') +
    statCard(totalReports, 'إجمالي البلاغات');

  let visitsTop = '', visitsBlock;
  if(visitsState === 'loading'){
    visitsBlock = anCard('👁️ الزوار', '<div class="an-note">جارٍ التحميل…</div>');
  } else if(visitsState === 'error'){
    visitsBlock = anCard('👁️ الزوار', '',
      'تعذّر قراءة مجموعة visits. أضف قاعدة visits إلى Firestore Rules كما في الشرح ثم أعد تحميل الصفحة.');
  } else {
    const periodBtns = [[1, 'اليوم'], [7, 'الأسبوع'], [30, 'الشهر']].map(p =>
      '<button type="button" class="an-period' + (rankPeriod === p[0] ? ' active' : '') + '" data-rank-period="' + p[0] + '">' + p[1] + '</button>').join('');
    const devBtns = [[1, 'اليوم'], [7, 'الأسبوع'], [30, 'الشهر']].map(p =>
      '<button type="button" class="an-period' + (devPeriod === p[0] ? ' active' : '') + '" data-dev-period="' + p[0] + '">' + p[1] + '</button>').join('');
    visitsTop =
      anCard('📈 الزوار يوميًا (آخر 50 يومًا)', lineChart(v.days, 'gVisits', { W: 1100, H: 220 }, { online: v.days.map(d => Object.assign({}, d, { value: d.on })),
          offline: v.days.map(d => Object.assign({}, d, { value: d.off })) }) +
        '<div class="an-note"><span style="color:#16b364">●</span> مجموع المستخدمين &nbsp; <span style="color:#38bdf8">●</span> بالإنترنت &nbsp; <span style="color:#ff8a1f">●</span> استعملوا بدون إنترنت</div>',
        'كل زائر يُحسب مرة واحدة في اليوم. التسجيل يبدأ من تاريخ رفع التحديث فقط.');
    visitsBlock =
      anCard('🔥 أكثر الصفحات زيارة <span class="an-periods">' + periodBtns + '</span>', hBars(topPages(rankPeriod)),
        'عدد مرات فتح كل صفحة (تُحتسب مرة واحدة لكل زائر في الجلسة).') +
      anCard('📱💻 الهواتف مقابل الحواسيب <span class="an-periods">' + devBtns + '</span>', deviceChart(deviceCounts(devPeriod)),
        'عدد المستخدمين الفريدين لكل نوع جهاز. «غير معروف» = زيارات سُجّلت قبل هذا التحديث. من يستعمل الهاتف والحاسوب معًا يُحسب في الاثنين.');
  }

  root.innerHTML =
    '<h2 class="admin-section-title">نظرة عامة</h2>' +
    '<div class="admin-stats-grid">' + visitorsCards + generalCards + '</div>' +
    (visitsTop ? '<div style="margin-top:16px">' + visitsTop + '</div>' : '') +
    '<div class="an-grid">' + visitsBlock + '</div>' +
    '<div class="an-grid">' +
      anCard('👥 حسابات جديدة يوميًا (' + sumValues(users30) + ' خلال 50 يومًا)', lineChart(users30, 'gUsers')) +
      anCard('💬 نشاط المنتدى يوميًا (' + sumValues(posts30) + ' خلال 50 يومًا)', lineChart(posts30, 'gPosts'), 'منشورات وردود (آخر 500 عنصر محمَّل).') +
    '</div>';
}
const renderAnalytics = renderStats;

/* ═══════════ آراء المستخدمين (استطلاع ألوان الموقع) ═══════════ */
const FB_LABELS = { too_green: 'فيها أخضر فوق اللازم', cool: 'انتيك', other: 'حاجة أخرى' };

function renderFeedback(){
  const root = $('#feedbackBody');
  if(!root) return;

  if(feedbackState === 'loading'){
    root.innerHTML = '<div class="admin-empty-note">جارٍ تحميل الآراء…</div>';
    return;
  }
  if(feedbackState === 'error'){
    root.innerHTML = anCard('📋 آراء المستخدمين', '',
      'تعذّر قراءة مجموعة feedback. أضف قاعدتها إلى Firestore Rules كما في الشرح ثم أعد تحميل الصفحة.');
    return;
  }

  const list = feedbackData.filter(f => f.poll === 'colors_v1');
  const counts = { too_green: 0, cool: 0, other: 0 };
  list.forEach(f => { if(counts[f.choice] !== undefined) counts[f.choice]++; });
  const total = list.length;

  const rows = Object.keys(FB_LABELS).map(k => ({
    label: FB_LABELS[k] + (total ? ' (' + Math.round(counts[k] / total * 100) + '%)' : ''),
    value: counts[k]
  }));

  const texts = list.filter(f => f.choice === 'other' && f.text)
    .sort((a, b) => ts(b.createdAt) - ts(a.createdAt));

  const textsHtml = texts.length
    ? '<div class="admin-list">' + texts.map(f =>
        '<div class="admin-item">' +
          '<div class="admin-item-head"><span class="admin-item-author">رأي مستخدم</span>' +
          '<span class="admin-item-date">' + fmtDate(ts(f.createdAt)) + '</span></div>' +
          '<div class="admin-item-text">' + esc(f.text) + '</div>' +
          '<div class="admin-item-actions"><button type="button" class="admin-btn danger" data-del-feedback="' + esc(f.id) + '">🗑 حذف</button></div>' +
        '</div>').join('') + '</div>'
    : '<div class="admin-empty-note">لا توجد آراء مكتوبة بعد.</div>';

  root.innerHTML =
    '<h2 class="admin-section-title">استطلاع: كيفاه جاتك ألوان الموقع؟</h2>' +
    '<div class="admin-stats-grid">' +
      statCard(total, 'إجمالي الآراء') +
      statCard(counts.too_green, FB_LABELS.too_green) +
      statCard(counts.cool, FB_LABELS.cool) +
      statCard(counts.other, FB_LABELS.other) +
    '</div>' +
    '<div class="an-grid">' +
      anCard('📊 توزيع الإجابات', hBars(rows), 'كل مستخدم (حساب مجهول لكل متصفح) يصوّت مرة واحدة فقط.') +
    '</div>' +
    '<h2 class="admin-section-title">💬 ملاحظات «حاجة أخرى»</h2>' + textsHtml;
}

/* ═══════════ الأحداث العامة (تفويض نقر واحد) ═══════════ */
document.addEventListener('click', async (e) => {
  const periodBtn = e.target.closest('[data-rank-period]');
  if(periodBtn){ rankPeriod = parseInt(periodBtn.dataset.rankPeriod, 10) || 7; renderStats(); return; }

  const devBtn = e.target.closest('[data-dev-period]');
  if(devBtn){ devPeriod = parseInt(devBtn.dataset.devPeriod, 10) || 30; renderStats(); return; }

  const delFb = e.target.closest('[data-del-feedback]');
  if(delFb){
    if(!confirm('حذف هذا الرأي نهائيًا؟')) return;
    try{
      await db.collection('feedback').doc(delFb.dataset.delFeedback).delete();
      toast('تم حذف الرأي 🗑️');
    }catch(err){
      toast('تعذّر الحذف: ' + (err.message || 'خطأ غير معروف'), 'err');
    }
    return;
  }

  const postBtn = e.target.closest('#adminPostBtn');
  if(postBtn){
    const box = $('#adminPostText');
    if(await publishAdminPost(null, box.value, postBtn)) box.value = '';
    return;
  }

  const replyToggle = e.target.closest('[data-reply-toggle]');
  if(replyToggle){
    const rb = document.querySelector('[data-reply-box="' + replyToggle.dataset.replyToggle + '"]');
    if(rb) rb.classList.toggle('show');
    return;
  }

  const replyConfirm = e.target.closest('[data-reply-confirm]');
  if(replyConfirm){
    const pid = replyConfirm.dataset.replyConfirm;
    const inp = document.querySelector('[data-reply-input="' + pid + '"]');
    if(await publishAdminPost(pid, inp ? inp.value : '', replyConfirm) && inp) inp.value = '';
    return;
  }

  const pinBtn = e.target.closest('[data-pin-post]');
  if(pinBtn){ togglePin(pinBtn.dataset.pinPost); return; }

  const restoreBtn = e.target.closest('[data-restore-post]');
  if(restoreBtn){ restorePost(restoreBtn.dataset.restorePost); return; }

  const banBtn = e.target.closest('[data-ban-user]');
  if(banBtn){ toggleBanUser(banBtn.dataset.banUser, banBtn.dataset.banPost); return; }

  const delPost = e.target.closest('[data-del-post]');
  if(delPost){ deleteForumPost(delPost.dataset.delPost); return; }

  const approveBtn = e.target.closest('[data-approve]');
  if(approveBtn){ approveBtn.disabled = true; await approveSummary(approveBtn.dataset.approve); return; }

  const rejectToggle = e.target.closest('[data-reject-toggle]');
  if(rejectToggle){
    const box = document.querySelector('[data-reject-box="' + rejectToggle.dataset.rejectToggle + '"]');
    if(box) box.classList.toggle('show');
    return;
  }

  const rejectConfirm = e.target.closest('[data-reject-confirm]');
  if(rejectConfirm){
    const id = rejectConfirm.dataset.rejectConfirm;
    const input = document.querySelector('[data-reject-input="' + id + '"]');
    rejectConfirm.disabled = true;
    await rejectSummary(id, input ? input.value.trim() : '');
    return;
  }

  const delSummary = e.target.closest('[data-del-summary]');
  if(delSummary){ deleteSummary(delSummary.dataset.delSummary); return; }
});

/* ═══════════ الاستماع الحي للبيانات (بعد التأكد من صلاحية الأدمن فقط) ═══════════ */
let listenersStarted = false;
let adminUnsubs = [];   /* دوال إيقاف المستمعين: كانت لا تُستدعى فتتضاعف المستمعات عند تسجيل الخروج ثم الدخول */
function stopListeners(){
  adminUnsubs.forEach(function(u){ try{ u(); }catch(e){} });
  adminUnsubs = [];
  listenersStarted = false;
}
function initListeners(){
  if(listenersStarted) return;
  listenersStarted = true;
  loadVisits();
  renderFeedback();

  adminUnsubs.push(db.collection('feedback').orderBy('createdAt', 'desc').limit(500)
    .onSnapshot(snap => {
      feedbackData = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      feedbackState = 'ok';
      renderFeedback();
    }, err => {
      console.error('feedback', err);
      feedbackState = 'error';
      renderFeedback();
    }));

  adminUnsubs.push(db.collection('forumPosts').orderBy('createdAt', 'desc').limit(500)
    .onSnapshot(snap => {
      postsData = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      renderForum();
      renderStats();
    }, err => toast('تعذّر تحميل بيانات المنتدى: ' + err.message, 'err')));

  adminUnsubs.push(db.collection('summaries').orderBy('createdAt', 'desc').limit(500)
    .onSnapshot(snap => {
      summariesData = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      renderSummaries();
      renderAnalytics();
    }, err => toast('تعذّر تحميل الملخصات: ' + err.message, 'err')));

  adminUnsubs.push(db.collection('installs')
    .onSnapshot(snap => { installsCount = snap.size; renderStats(); },
      err => console.error('installs', err)));

  adminUnsubs.push(db.collection('pollVotes')
    .onSnapshot(snap => { pollVotes = snap.docs.map(d => d.data()); renderForum(); },
      err => console.error('pollVotes', err)));

  db.collection('users').get()
    .then(snap => { usersCount = snap.size; usersDocs = snap.docs.map(d => Object.assign({ id: d.id }, d.data())); renderStats(); renderAnalytics(); renderForum(); })
    .catch(() => {});
}

/* ═══════════ الإقلاع ═══════════ */
function boot(){
  /* الإعداد من firebase-shared.js (مكان واحد). لا نستدعي BacFirebase.ready() هنا لأنها تفتح دخولًا مجهولًا يتعارض مع دخول الأدمن */
  firebase.initializeApp(window.BacFirebase.config);
  auth = firebase.auth();
  db = firebase.firestore();

  initTabs();
  initPollForm();

  $('#adminLoginBtn').addEventListener('click', handleLogin);
  $('#adminPasswordInput').addEventListener('keydown', e => { if(e.key === 'Enter') handleLogin(); });
  $('#adminSignoutBtn').addEventListener('click', async () => {
    stopListeners();
    await auth.signOut();
  });

  auth.onAuthStateChanged(user => {
    if(user && !user.isAnonymous){
      checkIsAdminAndEnter(user);
    } else {
      showLogin(loginError);
    }
  });
}

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', boot);
}else{
  boot();
}

})();