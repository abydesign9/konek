"""Build the isolated Personal wallet walkthrough with no network or dependencies."""
from pathlib import Path
import json

here = Path(__file__).resolve().parent
page = (here / 'runtime.html').read_text(encoding='utf8')
for name in ('Front.js', 'Local.js', 'Money.js', 'front.css'):
    key = '@file:' + name + '@'
    if page.count(key) != 1:
        raise ValueError('Missing or ambiguous insertion point for ' + name)
    source = (here / name).read_text(encoding='utf8')
    quoted = json.dumps(source, ensure_ascii=False)[1:-1].replace('<', r'\u003c')
    page = page.replace(key, quoted)
page = page.replace('@frame@', (here / 'frame.js').read_text(encoding='utf8'))
(here / 'Raviion-Four-Wallets.html').write_text(page, encoding='utf8')
