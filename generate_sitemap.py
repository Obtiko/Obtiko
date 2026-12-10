# -*- coding: utf-8 -*-
"""
Obtiko — generate_sitemap.py
شغّله من جذر المشروع (المجلد الذي فيه index.html) كلما أضفت صفحة جديدة:

    python generate_sitemap.py

يمسح كل صفحات HTML في الجذر وفي Branches ويكتب sitemap.xml جديدًا.
يتخطّى تلقائيًا أي صفحة فيها <meta name="robots" content="noindex ..."> (مثل admin.html و study-later.html).
"""
import glob
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

SITE = 'https://obtiko.github.io/Obtiko/'

# (changefreq, priority) للصفحات الرئيسية في الجذر
ROOT = {
    'index.html': ('weekly', '1.0'),
    'chat.html': ('daily', '0.6'),
    'play.html': ('weekly', '0.8'),
    'calculator.html': ('monthly', '0.8'),
    'library.html': ('weekly', '0.8'),
    'guidance.html': ('monthly', '0.6'),
    'add-files.html': ('monthly', '0.5'),
    'submit-summary.html': ('monthly', '0.4'),
    'privacy.html': ('yearly', '0.3'),
}
# حسب بادئة اسم الصفحة داخل Branches
BRANCHES = {
    '1': ('monthly', '0.9'),   # صفحات الشعب
    'L': ('monthly', '0.7'),   # دروس
    'I': ('monthly', '0.7'),   # سلاسل تمارين
    'P': ('monthly', '0.7'),   # فقرات
    'T': ('monthly', '0.7'),   # مواضيع متنوعة
    'S': ('yearly', '0.7'),    # مواضيع بكالوريا
}


def noindex(path):
    with open(path, encoding='utf-8') as f:
        head = f.read().split('</head>')[0]
    return re.search(r'<meta\s+name=["\']robots["\']\s+content=["\'][^"\']*noindex', head, re.I) is not None


def entry(loc, freq, prio):
    return (f'  <url>\n    <loc>{loc}</loc>\n    <changefreq>{freq}</changefreq>\n'
            f'    <priority>{prio}</priority>\n  </url>')


def main():
    if not os.path.exists('index.html'):
        print('⚠️ شغّل هذا الملف من جذر المشروع (المجلد الذي فيه index.html).')
        sys.exit(1)

    urls, skipped = [], []
    for name in sorted(glob.glob('*.html')):
        if noindex(name):
            skipped.append(name)
            continue
        freq, prio = ROOT.get(name, ('monthly', '0.5'))
        loc = SITE if name == 'index.html' else SITE + name
        urls.append((0 if name == 'index.html' else 1, loc, freq, prio))

    order = {'1': 0, 'L': 1, 'S': 2, 'I': 3, 'P': 4, 'T': 5}
    for path in glob.glob(os.path.join('Branches', '*.html')):
        name = os.path.basename(path)
        if noindex(path):
            skipped.append('Branches/' + name)
            continue
        key = name[0]
        freq, prio = BRANCHES.get(key, ('monthly', '0.5'))
        urls.append((2 + order.get(key, 9), SITE + 'Branches/' + name, freq, prio))

    urls.sort(key=lambda u: (u[0], u[1]))
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
           '\n'.join(entry(u[1], u[2], u[3]) for u in urls) + '\n</urlset>\n')
    with open('sitemap.xml', 'w', encoding='utf-8', newline='\n') as f:
        f.write(xml)

    print(f'✅ تم إنشاء sitemap.xml بـ {len(urls)} رابطًا.')
    if skipped:
        print('تم تخطّي (noindex): ' + ', '.join(skipped))


if __name__ == '__main__':
    main()
