# -*- coding: utf-8 -*-
"""
Obtiko — seo_fix.py
شغّله من جذر المشروع (المجلد الذي فيه index.html):

    python seo_fix.py            ← يطبّق الإصلاح
    python seo_fix.py --check    ← يعرض ما سيتغيّر فقط دون كتابة أي ملف

ماذا يفعل (دون المساس بالتصميم أو أي كود آخر في الصفحات):
 1) صفحات Branches/*.html: يضيف فقط الوسوم الناقصة بعد <title> مباشرة:
    description، robots، canonical، Open Graph، Twitter Card، وBreadcrumb (JSON-LD).
    لا يغيّر أي وسم موجود أصلًا، فتبقى أوصاف صفحات I_ وP_ وصفحات الشعب 1_ كما هي.
 2) كل صفحات HTML (الجذر + Branches): يوحّد نص حقوق النشر في <footer> إلى «© 2026 Obtiko».
 3) آمن للتكرار: تشغيله مرة ثانية لا يغيّر شيئًا.
"""
import glob
import html
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

SITE = 'https://obtiko.github.io/Obtiko/'
OG_IMAGE = SITE + 'assets/og-cover.png?v=2'
COPYRIGHT = '© 2026 Obtiko'
CHECK_ONLY = '--check' in sys.argv

BRANCH_FILES = {
    '1_math.html': 'الرياضيات',
    '1_science.html': 'العلوم التجريبية',
    '1_technical.html': 'تقني رياضي',
    '1_economy.html': 'تسيير واقتصاد',
}


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def esc(s):
    return html.escape(s, quote=True)


def clean_text(s):
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s).strip()
    s = re.sub(r'^[^\u0600-\u06FFA-Za-z0-9]+', '', s)   # حذف الإيموجي في البداية
    return re.sub(r'\s+', ' ', s).strip()


def clean_title(t):
    t = clean_text(t)
    t = re.sub(r'\s*[-|–]?\s*Obtiko\s*$', '', t).strip(' -|–')
    return t


def branch_map(folder):
    """أي صفحة تتبع أي شعبة: من الروابط الموجودة داخل صفحات الشعب 1_*.html"""
    m = {}
    for fname, label in BRANCH_FILES.items():
        p = os.path.join(folder, fname)
        if not os.path.exists(p):
            continue
        for ref in set(re.findall(r'["\'/]((?:L|S|I|P|T)_[A-Za-z0-9_]+\.html)', read(p))):
            m.setdefault(ref, []).append(label)
    return m


def has(head, pattern):
    return re.search(pattern, head, re.I) is not None


def build_missing(fname, src, branches):
    """يعيد قائمة أسطر الوسوم الناقصة فقط."""
    head_end = src.lower().find('</head>')
    head = src[:head_end] if head_end != -1 else src
    t = re.search(r'<title>(.*?)</title>', src, re.S | re.I)
    if not t:
        return None, 'لا يوجد <title>'
    title = clean_title(t.group(1)) or 'Obtiko'
    full_title = title + ' | Obtiko'
    h1 = re.search(r'<h1[^>]*>(.*?)</h1>', src, re.S | re.I)
    h1t = clean_text(h1.group(1)) if h1 else title

    kind = fname[0]
    name = title if kind == 'T' else h1t
    labels = branches.get(fname, [])
    br = ''
    if len(labels) == 1:
        br = ' لشعبة ' + labels[0]
    elif len(labels) == 2:
        br = ' لشعبتي ' + labels[0] + ' و' + labels[1]

    if kind == 'L':
        desc = f'{name} لتلاميذ البكالوريا في الجزائر{br}: دروس وملخصات مصوّرة يمكنك قراءتها أو تنزيلها مجانًا على منصة Obtiko.'
    elif kind == 'S':
        desc = f'{name} لتلاميذ البكالوريا في الجزائر{br}: مواضيع بكالوريا لسنوات سابقة بصيغة PDF للقراءة والتنزيل مجانًا على منصة Obtiko.'
    elif kind == 'T':
        desc = f'{name} لتلاميذ البكالوريا في الجزائر{br}: مواضيع متنوعة مختارة للتدرّب والمراجعة، للقراءة والتنزيل مجانًا على منصة Obtiko.'
    elif kind == 'I':
        desc = f'{name} لتلاميذ البكالوريا في الجزائر{br}: سلاسل تمارين للتدرّب على منصة Obtiko.'
    elif kind == 'P':
        desc = f'{name} لتلاميذ البكالوريا في الجزائر{br}: فقرات جاهزة للمراجعة على منصة Obtiko.'
    else:
        desc = f'{name} على منصة Obtiko لمراجعة البكالوريا في الجزائر.'

    m = re.search(r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']', head, re.S | re.I)
    existing_desc = html.unescape(m.group(1)) if m else None
    og_desc = existing_desc or desc
    url = SITE + 'Branches/' + fname

    lines = []
    def add(cond, line):
        if cond:
            lines.append(line)

    add(not has(head, r'name=["\']description["\']'), f'<meta name="description" content="{esc(desc)}">')
    add(not has(head, r'name=["\']robots["\']'), '<meta name="robots" content="index, follow">')
    add(not has(head, r'rel=["\']canonical["\']'), f'<link rel="canonical" href="{url}">')
    add(not has(head, r'property=["\']og:type["\']'), '<meta property="og:type" content="website">')
    add(not has(head, r'property=["\']og:site_name["\']'), '<meta property="og:site_name" content="Obtiko">')
    add(not has(head, r'property=["\']og:locale["\']'), '<meta property="og:locale" content="ar_DZ">')
    add(not has(head, r'property=["\']og:title["\']'), f'<meta property="og:title" content="{esc(full_title)}">')
    add(not has(head, r'property=["\']og:description["\']'), f'<meta property="og:description" content="{esc(og_desc)}">')
    add(not has(head, r'property=["\']og:url["\']'), f'<meta property="og:url" content="{url}">')
    add(not has(head, r'property=["\']og:image["\']'), f'<meta property="og:image" content="{OG_IMAGE}">')
    add(not has(head, r'name=["\']twitter:card["\']'), '<meta name="twitter:card" content="summary_large_image">')
    add(not has(head, r'name=["\']twitter:title["\']'), f'<meta name="twitter:title" content="{esc(full_title)}">')
    add(not has(head, r'name=["\']twitter:description["\']'), f'<meta name="twitter:description" content="{esc(og_desc)}">')
    add(not has(head, r'name=["\']twitter:image["\']'), f'<meta name="twitter:image" content="{OG_IMAGE}">')
    if not has(head, r'application/ld\+json'):
        import json
        ld = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'الرئيسية', 'item': SITE},
                {'@type': 'ListItem', 'position': 2, 'name': title, 'item': url},
            ],
        }
        lines.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>')
    return lines, None


def fix_footer(src):
    """يوحّد نص حقوق النشر داخل <footer>. يعيد (النص الجديد، هل تغيّر)."""
    def repl(m):
        inner = m.group(2)
        if '<' in inner or '©' not in inner:
            return m.group(0)
        lead = re.match(r'\s*', inner).group(0)
        trail = re.search(r'\s*$', inner).group(0)
        if inner.strip() == COPYRIGHT:
            return m.group(0)
        return m.group(1) + lead + COPYRIGHT + trail + m.group(3)
    new = re.sub(r'(<footer[^>]*>)(.*?)(</footer>)', repl, src, flags=re.S | re.I)
    return new, new != src


def main():
    if not os.path.exists('index.html'):
        print('⚠️ شغّل هذا الملف من جذر المشروع (المجلد الذي فيه index.html).')
        sys.exit(1)

    folder = 'Branches'
    bmap = branch_map(folder) if os.path.isdir(folder) else {}
    seo_changed, foot_changed, problems = [], [], []

    # 1) SEO لصفحات Branches
    for path in sorted(glob.glob(os.path.join(folder, '*.html'))):
        fname = os.path.basename(path)
        src = read(path)
        eol = '\r\n' if '\r\n' in src else '\n'
        lines, err = build_missing(fname, src, bmap)
        if err:
            problems.append(f'{fname}: {err}')
            continue
        if lines:
            m = re.search(r'</title>', src, re.I)
            block = eol + eol.join(lines)
            new = src[:m.end()] + block + src[m.end():]
            seo_changed.append((fname, len(lines)))
            if not CHECK_ONLY:
                write(path, new)

    # 2) توحيد حقوق النشر (الجذر + Branches)
    for path in sorted(glob.glob('*.html') + glob.glob(os.path.join(folder, '*.html'))):
        src = read(path)
        new, changed = fix_footer(src)
        if changed:
            foot_changed.append(path.replace(os.sep, '/'))
            if not CHECK_ONLY:
                write(path, new)

    verb = 'سيتم تعديل' if CHECK_ONLY else 'تم تعديل'
    print(f'\n— SEO: {verb} {len(seo_changed)} صفحة')
    for f, n in seo_changed:
        print(f'   {f}  (+{n} وسم)')
    print(f'\n— حقوق النشر: {verb} {len(foot_changed)} صفحة')
    for f in foot_changed:
        print('   ' + f)
    if problems:
        print('\n⚠️ صفحات لم تُعالَج:')
        for p in problems:
            print('   ' + p)
    if not seo_changed and not foot_changed:
        print('\n✅ لا شيء للتعديل — كل الصفحات مكتملة.')
    elif CHECK_ONLY:
        print('\n(هذا فحص فقط — لم يُكتب أي ملف. شغّل: python seo_fix.py للتطبيق)')


if __name__ == '__main__':
    main()
