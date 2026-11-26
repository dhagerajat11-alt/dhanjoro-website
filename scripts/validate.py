"""Validate local static-site structure without installing dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path, self.ids, self.refs, self.errors = path, set(), [], []
        self.title = self.lang = self.viewport = self.description = False
        self.main_count = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            if a['id'] in self.ids:
                self.errors.append(f'duplicate ID {a["id"]}')
            self.ids.add(a['id'])
        if tag == 'html': self.lang = bool(a.get('lang'))
        if tag == 'title': self.title = True
        if tag == 'main': self.main_count += 1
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
        target = (path.parent / unquote(url.path)).resolve() if url.path else path
        if not target.is_relative_to(ROOT):
            page.errors.append(f'link escapes root: {ref}')
        elif not target.is_file():
            page.errors.append(f'missing local target: {ref}')
        elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
            page.errors.append(f'missing fragment: {ref}')
    errors.extend(f'{path.name}: {error}' for error in page.errors)
assert not errors, '\n'.join(errors)
print(f'PASS: {len(pages)} pages; metadata, main landmarks, unique IDs, local assets, and fragment links checked.')
