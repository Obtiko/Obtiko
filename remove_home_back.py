# شغّله من جذر المشروع: python remove_home_back.py
import re, pathlib
BACK = re.compile(r'[ \t]*<a\b(?=[^>]*class="back")(?=[^>]*href="(?:\.\./)?index\.html")[^>]*>.*?</a>[ \t]*(?:\r?\n){0,2}', re.S)
for p in pathlib.Path('.').rglob('*.html'):
    old = p.read_bytes().decode('utf-8')
    new = BACK.sub(lambda m: m[0] if 'width:100%;margin:12px 0 0' in m[0] else '', old)
    if new != old:
        p.write_bytes(new.encode('utf-8'))
        print('تم:', p)
