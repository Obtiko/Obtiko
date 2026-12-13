# -*- coding: utf-8 -*-
"""
Obtiko — perf_html_fix.py
شغّله من جذر المشروع (المجلد الذي فيه index.html):

    python perf_html_fix.py            ← يطبّق
    python perf_html_fix.py --check    ← يعرض ما سيتغيّر دون كتابة أي ملف

1) ب-5: يضيف <link rel="preconnect" href="https://www.gstatic.com" crossorigin>
   في <head> لكل صفحات HTML (الجذر + Branches) إن لم يكن موجودًا،
   مباشرة بعد وسم charset، دون تغيير أي سكربت أو ترتيبه.
2) ب-6: في Branches/*.html فقط، يضيف loading="lazy" decoding="async"
   لكل <img> داخل حاوية class="lessons" إن لم تكن موجودة. لا يلمس أي صورة خارجها.
3) آمن للتكرار، ويحافظ على نهايات الأسطر (CRLF/LF).
"""
import glob
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

CHECK = '--check' in sys.argv
PRECONNECT = '<link rel="preconnect" href="https://www.gstatic.com" crossorigin>'


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def write(p, t):
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(t)


def add_preconnect(src):
    head_end = src.lower().find('</head>')
    head = src if head_end == -1 else src[:head_end]
    if re.search(r'rel=["\']preconnect["\'][^>]*gstatic\.com', head, re.I):
        return src, False
    eol = '\r\n' if '\r\n' in src else '\n'
    m = re.search(r'<meta\s+charset=[^>]*>', src, re.I)
    if m:
        return src[:m.end()] + eol + PRECONNECT + src[m.end():], True
    m = re.search(r'<head[^>]*>', src, re.I)
    if m:
        return src[:m.end()] + eol + PRECONNECT + src[m.end():], True
    return src, False


OPEN_RE = re.compile(r'<(div|section|main)\b[^>]*\bclass\s*=\s*["\'][^"\']*\blessons\b[^"\']*["\'][^>]*>', re.I)


def lessons_spans(src):
    """يعيد (بداية, نهاية) لمحتوى كل حاوية .lessons مع مطابقة وسم الإغلاق المناسب."""
    spans, pos = [], 0
    while True:
        m = OPEN_RE.search(src, pos)
        if not m:
            break
        tag = m.group(1)
        depth, i = 1, m.end()
        tag_re = re.compile(r'<(/?)' + tag + r'\b[^>]*>', re.I)
        end = None
        for t in tag_re.finditer(src, i):
            depth += -1 if t.group(1) else 1
            if depth == 0:
                end = t.start()
                break
        if end is None:
            return spans, True   # غير متوازنة: نتوقف بأمان
        spans.append((m.end(), end))
        pos = end
    return spans, False


def lazy_imgs(src):
    spans, bad = lessons_spans(src)
    count = 0
    for s, e in reversed(spans):
        seg = src[s:e]

        def fix(m):
            nonlocal count
            tag = m.group(0)
            add = ''
            if not re.search(r'\bloading\s*=', tag, re.I):
                add += ' loading="lazy"'
            if not re.search(r'\bdecoding\s*=', tag, re.I):
                add += ' decoding="async"'
            if not add:
                return tag
            count += 1
            return '<img' + add + tag[4:]

        new = re.sub(r'<img\b[^>]*>', fix, seg, flags=re.I)
        src = src[:s] + new + src[e:]
    return src, count, bad


def main():
    if not os.path.exists('index.html'):
        print('⚠️ شغّل هذا الملف من جذر المشروع (المجلد الذي فيه index.html).')
        sys.exit(1)
    files = sorted(glob.glob('*.html')) + sorted(glob.glob(os.path.join('Branches', '*.html')))
    pc = imgs = 0
    for p in files:
        src = read(p)
        new, c1 = add_preconnect(src)
        n = 0
        if p.replace(os.sep, '/').startswith('Branches/'):
            new, n, bad = lazy_imgs(new)
            if bad:
                print('⚠️ حاوية .lessons غير متوازنة، تُركت الصور دون تعديل:', p)
        if new != src:
            if c1: pc += 1
            if n: imgs += n
            print(('سيتم تعديل ' if CHECK else 'تم تعديل ') + p + (' (preconnect)' if c1 else '') + (' (+%d صورة lazy)' % n if n else ''))
            if not CHECK:
                write(p, new)
    print('\npreconnect: %d صفحة | صور lazy: %d' % (pc, imgs))
    if CHECK:
        print('(فحص فقط — لم يُكتب أي ملف)')


if __name__ == '__main__':
    main()
