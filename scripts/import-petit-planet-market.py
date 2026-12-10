"""Build src/site/data/petit-planet/market.json and codes-seed.json from a gameta.gg Petit Planet mirror, and download their icons.

Usage: python3 -I scripts/import-petit-planet-market.py <raw-dir> <repo-dir> [--no-download]

<raw-dir> holds planets_names_<locale>.json (from /petit-planet/data/planets/<locale>.json) and
pages/<locale>/codes/index.html (the mirrored codes page). Site locale 'zh' is gameta's 'zh-hans'.
Icons go to public/media/petit-planet/ and existing files are kept.
"""
import html
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

LOCALES = {'en': 'en', 'vi': 'vi', 'zh': 'zh-hans', 'fr': 'fr', 'th': 'th', 'ja': 'ja', 'ko': 'ko'}
ORIGIN = 'https://gameta.gg/petit-planet'
MONTHS = {m: i + 1 for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}


def load_names(raw):
    out = {}
    for site, src in LOCALES.items():
        path = os.path.join(raw, f'planets_names_{src}.json')
        if os.path.exists(path):
            with open(path, encoding='utf-8') as f:
                out[site] = json.load(f)
    if 'en' not in out:
        sys.exit('planets_names_en.json is required')
    return out


def localized(names, section, key, index=None):
    result = {}
    for site, data in names.items():
        value = data.get(section, {}).get(key)
        if value is None:
            continue
        result[site] = value[index] if index is not None else value
    return result


def parse_codes(page):
    """Rows of the codes table: code, rewards [(key, name, qty)], ends label."""
    body = re.search(r'<tbody.*?</tbody>', page, re.S)
    rows = []
    for tr in re.findall(r'<tr>(.*?)</tr>', body.group(0) if body else '', re.S):
        code = re.search(r'class="ccode">([^<]+)<', tr)
        if not code:
            continue
        rewards = []
        for tag, qty in re.findall(r'(<img\b[^>]*>)[^<]*?×\s*([\d,]+)', tr):
            alt = re.search(r'\balt="([^"]*)"', tag)
            key = re.search(r'\bsrc="[^"]*?/((?:pp|ui)/[A-Za-z0-9_]+)\.webp"', tag)
            if key:
                rewards.append((key.group(1), html.unescape(alt.group(1)) if alt else '', int(qty.replace(',', ''))))
        end = re.search(r'class="c-end">(.*?)</td>', tr, re.S)
        rows.append({
            'code': html.unescape(code.group(1)).strip(),
            'rewards': rewards,
            'ends': html.unescape(re.sub(r'<[^>]+>', '', end.group(1))).strip() if end else '',
            'new': 'tk-new' in tr,
        })
    return rows


def parse_end(label):
    """'24 Feb 2027, 23:59 (UTC+8)' -> epoch ms; anything else (e.g. no end date) -> None."""
    m = re.match(r'(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}), (\d{1,2}):(\d{2}) \(UTC([+-]\d{1,2})\)', label)
    if not m:
        return None
    day, mon, year, hh, mm, off = m.groups()
    tz = timezone(timedelta(hours=int(off)))
    return int(datetime(int(year), MONTHS[mon], int(day), int(hh), int(mm), tzinfo=tz).timestamp() * 1000)


def download(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return False
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (lamian.dev content import)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            with open(dest, 'wb') as f:
                f.write(data)
            time.sleep(0.2)
            return True
        except Exception as err:  # noqa: BLE001 - network hiccups are retried, then reported
            last = err
            time.sleep(1 + attempt)
    print(f'download failed {url}: {last}', file=sys.stderr)
    return False


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    raw, repo = sys.argv[1], sys.argv[2]
    fetch = '--no-download' not in sys.argv
    names = load_names(raw)
    en = names['en']

    crops = [{'id': cid, 'names': localized(names, 'crops', cid)} for cid in en['crops']]
    items = [
        {'id': iid, 'tab': v[1], 'kind': v[2], 'names': localized(names, 'items', iid, 0)}
        for iid, v in en['items'].items()
    ]
    kinds = {k: {'head': v[1], 'names': localized(names, 'kinds', k, 0)} for k, v in en['kinds'].items()}
    heads = {h: localized(names, 'heads', h) for h in en['heads']}

    # Codes pages: reward names line up by row and position across locales.
    pages = {}
    for site, src in LOCALES.items():
        path = os.path.join(raw, 'pages', src, 'codes', 'index.html')
        if os.path.exists(path):
            with open(path, encoding='utf-8') as f:
                pages[site] = parse_codes(f.read())
    if 'en' not in pages:
        sys.exit('pages/en/codes/index.html is required')
    rewards = {}
    for site, rows in pages.items():
        for row in rows:
            for key, name, _ in row['rewards']:
                entry = rewards.setdefault(key, {'icon': f'/media/petit-planet/{key}.webp', 'names': {}})
                entry['names'].setdefault(site, name)

    market = {
        'source': 'gameta.gg/petit-planet (imported by scripts/import-petit-planet-market.py)',
        'crops': crops, 'items': items, 'kinds': kinds, 'heads': heads,
        'rewards': dict(sorted(rewards.items(), key=lambda kv: kv[1]['names'].get('en', kv[0]))),
    }
    # Codes on the page at import time date from the launch (4 Dec 2026, UTC+8); keep the page's order.
    launch = int(datetime(2026, 12, 4, tzinfo=timezone(timedelta(hours=8))).timestamp() * 1000)
    seed = [{
        'code': row['code'],
        'rewards': [{'item': key, 'qty': qty} for key, _, qty in row['rewards']],
        'endsAt': parse_end(row['ends']),
        'endsLabel': row['ends'] if parse_end(row['ends']) else None,
        'addedAt': launch - i,
    } for i, row in enumerate(pages['en'])]

    out_dir = os.path.join(repo, 'src', 'data', 'petit-planet')
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'market.json'), 'w', encoding='utf-8') as f:
        json.dump(market, f, ensure_ascii=False, indent='\t')
        f.write('\n')
    with open(os.path.join(out_dir, 'codes-seed.json'), 'w', encoding='utf-8') as f:
        json.dump(seed, f, ensure_ascii=False, indent='\t')
        f.write('\n')
    print(f'market.json: {len(crops)} crops, {len(items)} items, {len(kinds)} kinds, {len(rewards)} rewards; codes-seed.json: {len(seed)} codes')
    print('locales with codes pages:', ', '.join(pages))

    if not fetch:
        return
    media = os.path.join(repo, 'public', 'media', 'petit-planet')
    jobs = [(f'{ORIGIN}/planets/ui/{n}.webp', os.path.join(media, 'planets', 'ui', f'{n}.webp')) for n in ('dough', 'glenn', 'arrow')]
    jobs += [(f'{ORIGIN}/planets/k/{k}.webp', os.path.join(media, 'planets', 'k', f'{k}.webp')) for k in kinds]
    jobs += [(f'{ORIGIN}/planets/i/{c["id"]}.webp', os.path.join(media, 'planets', 'i', f'{c["id"]}.webp')) for c in crops]
    jobs += [(f'{ORIGIN}/planets/i/{i["id"]}.webp', os.path.join(media, 'planets', 'i', f'{i["id"]}.webp')) for i in items]
    jobs += [(f'{ORIGIN}/{key}.webp', os.path.join(media, f'{key}.webp')) for key in rewards]
    got = sum(download(url, dest) for url, dest in jobs)
    print(f'icons: {got} downloaded, {len(jobs) - got} already present or failed')


if __name__ == '__main__':
    main()
