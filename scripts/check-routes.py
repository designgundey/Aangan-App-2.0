import re, glob, os

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

routes = set()
for f in glob.glob('app/**/*.tsx', recursive=True):
    r = f.replace(os.sep, '/')[4:-4]
    r = re.sub(r'\([^)]*\)/?', '', r)
    r = re.sub(r'/?_layout$', '', r)
    r = re.sub(r'/?index$', '', r)
    routes.add('/' + r.strip('/') if r.strip('/') else '/')


def exists(t):
    t = t.split('?')[0].split('#')[0]
    t = re.sub(r'\$\{[^}]*\}', 'X', t)
    t = re.sub(r'\([^)]*\)/?', '', t)
    t = '/' + t.strip('/') if t.strip('/') else '/'
    for r in routes:
        pat = '^' + re.sub(r'\\\[[^\]]*\\\]', '[^/]+', re.escape(r)) + '$'
        if re.match(pat, t):
            return True
    return False


targets = {}
rx = re.compile(r"""(?:router\.(?:push|replace|navigate)\(|href=\{?|Redirect href=)\s*[`'"](/[^`'"]*)[`'"]""")
for f in glob.glob('app/**/*.tsx', recursive=True) + glob.glob('src/**/*.ts*', recursive=True):
    if '__tests__' in f:
        continue
    s = open(f, encoding='utf8').read()
    for m in rx.finditer(s):
        targets.setdefault(m.group(1), set()).add(f.replace(os.sep, '/'))

bad = [(t, sorted(fs)) for t, fs in targets.items() if not exists(t)]
print('routes:', len(routes), '| distinct targets:', len(targets))
for t, fs in sorted(bad):
    print('NO ROUTE:', t, '<-', fs[:3])
print('all targets resolve' if not bad else f'{len(bad)} unresolved')
print(sorted(routes))
