"""Launch-day step for the legal pages: set the effective date, allow indexing, list them in the sitemap.

python3 scripts/launch.py            sets today's date in India
python3 scripts/launch.py 2027-01-31 sets a given date
"""
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
PLACEHOLDER = 'To be set on the day of publication.'
NOINDEX = '<meta name="robots" content="noindex, follow">'

india = timezone(timedelta(hours=5, minutes=30))
day = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.now(india).date()
changes = {}
for name in ('privacy', 'terms'):
    page = ROOT / f'{name}.html'
    text = page.read_text()
    if text.count(PLACEHOLDER) != 1 or text.count(NOINDEX) != 1:
        sys.exit(f'{page.name}: already launched or edited by hand; nothing was changed')
    changes[page] = text.replace(PLACEHOLDER, f'{day.day} {day:%B %Y}.').replace(NOINDEX, '')
sitemap = ROOT / 'sitemap.xml'
entries = ''.join(f'  <url>\n    <loc>https://dhanjoro.com/{name}</loc>\n  </url>\n' for name in ('privacy', 'terms'))
changes[sitemap] = sitemap.read_text().replace('</urlset>', entries + '</urlset>')
for path, text in changes.items(): path.write_text(text)
print(f'Legal pages dated {day.isoformat()}, indexable and in the sitemap.')
