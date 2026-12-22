"""Validate local static-site structure without installing dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://dhanjoro.com/'

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path, self.ids, self.refs, self.errors = path, set(), [], []
        self.title = self.lang = self.viewport = self.description = False
        self.main_count = 0
        self.canonical = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            if a['id'] in self.ids:
                self.errors.append(f'duplicate ID {a["id"]}')
            self.ids.add(a['id'])
        if tag == 'html': self.lang = bool(a.get('lang'))
        if tag == 'title': self.title = True
        if tag == 'main': self.main_count += 1
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical = a.get('href')
        if tag == 'meta':
            self.viewport |= a.get('name') == 'viewport'
            self.description |= a.get('name') == 'description' and bool(a.get('content'))
        for name in ('href', 'src'):
            if name in a: self.refs.append(a[name])

pages = {}
for path in ROOT.glob('*.html'):
    page = Page(path)
    page.feed(path.read_text())
    pages[path.resolve()] = page
assert len(pages) >= 2, 'Expected home and privacy pages'
errors = []
for path, page in pages.items():
    for field in ('title', 'lang', 'viewport', 'description'):
        if not getattr(page, field): page.errors.append(f'missing {field}')
    if page.main_count != 1: page.errors.append('expected one main landmark')
    for ref in page.refs:
        url = urlsplit(ref)
        if url.scheme or url.netloc: continue
        # Root-relative links (needed by 404.html) resolve from the site root.
        base = ROOT if url.path.startswith('/') else path.parent
        target = (base / unquote(url.path).lstrip('/')).resolve() if url.path else path
        if target == ROOT: target = ROOT / 'index.html'
        if not target.is_relative_to(ROOT):
            page.errors.append(f'link escapes root: {ref}')
        elif not target.is_file():
            page.errors.append(f'missing local target: {ref}')
        elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
            page.errors.append(f'missing fragment: {ref}')
    # Cloudflare Pages redirects /name.html to /name, so canonicals must omit .html.
    if path.name != '404.html':
        expected = SITE + ('' if path.name == 'index.html' else path.stem)
        if page.canonical != expected: page.errors.append(f'canonical should be {expected}')
    errors.extend(f'{path.name}: {error}' for error in page.errors)

# The repository root is published, so every other file must be blocked in _redirects.
PUBLIC = {'robots.txt', 'sitemap.xml', '_headers', '_redirects'}
blocked = [line.split()[0] for line in (ROOT / '_redirects').read_text().splitlines()
           if line.strip() and not line.startswith('#')]
if not (ROOT / '404.html').is_file(): errors.append('missing 404.html')
for path in ROOT.iterdir():
    if path.name in PUBLIC | {'.git', '.wrangler', 'node_modules', 'assets'} or path.suffix == '.html': continue
    rule = f'/{path.name}/*' if path.is_dir() else f'/{path.name}'
    if rule not in blocked: errors.append(f'{path.name} would be public: add "{rule}" to _redirects')
assert not errors, '\n'.join(errors)
print(f'PASS: {len(pages)} pages; metadata, main landmarks, unique IDs, local assets, fragment links, canonicals, and public files checked.')
