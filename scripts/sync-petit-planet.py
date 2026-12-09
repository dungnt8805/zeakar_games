#!/usr/bin/env python3
"""Mirror the Petit Planet wiki from gameta.gg (used with permission) into the site.

  python3 -I scripts/sync-petit-planet.py crawl   # refresh the HTML cache (sitemap + every linked page)
  python3 -I scripts/sync-petit-planet.py build   # cache -> src/data/petit-planet/*.json.gz, CSS, fonts, images

The cache lives in .cache/petit-planet (git-ignored). `crawl` keeps already cached pages unless --refresh is given.
Codes, Greenmarket and Glenn's Goods data are live (D1); only their page text comes from here.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import gzip
import html
import json
import re
import shutil
import subprocess
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://gameta.gg'
BASE = '/petit-planet/'
# gameta locale prefix -> site locale ('' is English, which has no prefix on either site)
LOCALES = {'': 'en', 'vi': 'vi', 'zh-hans': 'zh', 'fr': 'fr', 'th': 'th', 'ja': 'ja', 'ko': 'ko'}
OTHER_PREFIXES = {'de', 'es', 'pt', 'it', 'tr', 'id', 'ru', 'zh-hant'}
NOT_PAGES = {'_nuxt', '_ipx', 'fonts', 'planets', 'data', 'pp', 'ui', 'api'}
UA = 'Mozilla/5.0 (lamian.dev Petit Planet sync)'
OUT = ROOT / 'src/data/petit-planet'
MEDIA = ROOT / 'public/media/petit-planet'
FONTS = ROOT / 'public/fonts/petit-planet'
CSS_OUT = ROOT / 'src/styles/petit-planet.css'


def fetch(url, tries=4):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as res:
                return res.read()
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return None
            time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    return None


def cache_file(cache, prefix, path):
    return cache / 'pages' / (prefix or 'en') / path / 'index.html'


def page_url(prefix, path):
    return ORIGIN + BASE + '/'.join(p for p in (prefix, path) if p) + ('/' if prefix or path else '')


def links_in(text):
    for href in re.findall(r'href="/petit-planet/([^"#?]*)"', text):
        parts = href.strip('/').split('/')
        if parts[0] in NOT_PAGES or parts[0] in OTHER_PREFIXES or parts[0] in LOCALES:
            continue
        yield '/'.join(p for p in parts if p)


def crawl(cache, refresh, workers):
    sitemap = fetch(ORIGIN + BASE + 'sitemap.xml')
    paths = set()
    if sitemap:
        for loc in re.findall(rb'<loc>([^<]+)</loc>', sitemap):
            rel = loc.decode().split(BASE, 1)[-1].strip('/')
            first = rel.split('/')[0]
            if first and (first in LOCALES or first in OTHER_PREFIXES):
                continue  # localized copies of the English paths
            paths.add(rel)

    def get(job):
        prefix, path = job
        dest = cache_file(cache, prefix, path)
        if dest.exists() and not refresh and dest.read_bytes().rstrip().endswith(b'</html>'):
            return dest
        body = fetch(page_url(prefix, path))
        time.sleep(0.25)
        if body is None:
            return None
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(body)
        return dest

    done = set()
    todo = set(paths)
    while todo:
        print(f'fetching {len(todo)} paths x {len(LOCALES)} locales', flush=True)
        jobs = [(prefix, path) for path in sorted(todo) for prefix in LOCALES]
        with ThreadPoolExecutor(workers) as pool:
            for i, dest in enumerate(pool.map(get, jobs), 1):
                if i % 500 == 0:
                    print(f'  {i}/{len(jobs)}', flush=True)
        done |= todo
        found = set()
        for path in todo:
            english = cache_file(cache, '', path)
            if english.exists():
                found.update(links_in(english.read_text(errors='replace')))
        todo = found - done
    print(f'{len(done)} paths cached', flush=True)


# ---------- build ----------

ASSET_RE = re.compile(r'/petit-planet/(?:_ipx/[^/"\s)]+/)?((?:pp|ui|planets|img)/[A-Za-z0-9_./-]+?\.(?:webp|png|jpe?g|svg|gif))')


def site_path(lang, path):
    rel = f'/petit-planet/{path}/' if path else '/petit-planet/'
    return rel if lang == 'en' else f'/{lang}{rel}'


def rewrite(fragment, lang, assets):
    def asset(m):
        assets.add(m.group(1))
        return f'/media/petit-planet/{m.group(1)}'

    def link(m):
        parts = [p for p in m.group(1).split('/') if p]
        target = lang
        if parts and parts[0] in LOCALES:
            target = LOCALES[parts.pop(0)]
        elif parts and parts[0] in OTHER_PREFIXES:
            parts.pop(0)
        return f'href="{site_path(target, "/".join(parts))}{m.group(2) or ""}"'

    fragment = re.sub(r'\s(?:srcset|imagesrcset|onerror|data-nuxt-img)(?:="[^"]*")?', '', fragment)
    fragment = re.sub(r'<!--.*?-->', '', fragment, flags=re.S)
    fragment = fragment.replace('\\n', ' ')  # some game strings carry a literal "\n"
    fragment = ASSET_RE.sub(asset, fragment)
    note_widths(fragment)
    # Links to the rest of gameta.gg point back to the wiki home.
    fragment = re.sub(r'href="(?:https?://gameta\.gg)?/(?!petit-planet/)[^"]*"', 'href="/petit-planet/"', fragment)
    fragment = re.sub(r'href="/petit-planet/([^"#?]*)([#?][^"]*)?"', link, fragment)
    return fragment


# Largest CSS width each image is shown at (None: unknown, e.g. a CSS background), to shrink the originals.
WIDTHS = {}
MAX_WIDTH = 1600  # the wiki column is about 1250 CSS px wide


def note_widths(fragment):
    for tag in re.findall(r'<img\b[^>]*>', fragment):
        src = re.search(r'src="/media/petit-planet/([^"]+)"', tag)
        if not src:
            continue
        found = [int(x) for groups in re.findall(r'\swidth="(\d+)"|width:\s*(\d+)px|sizes="[^"]*?(\d+)px"', tag) for x in groups if x]
        rel = src.group(1)
        if not found or WIDTHS.get(rel, 0) is None:
            WIDTHS[rel] = None
        else:
            WIDTHS[rel] = max(WIDTHS.get(rel) or 0, *found)


def optimize_images():
    """Shrink originals to twice the largest width they are shown at (retina), at most MAX_WIDTH, keeping WebP."""
    magick = shutil.which('magick')
    if not magick:
        print('ImageMagick not found; images kept at full size', flush=True)
        return
    files = [p for p in MEDIA.rglob('*.webp')]
    jobs = [(f, min(2 * WIDTHS[rel], MAX_WIDTH) if WIDTHS.get(rel) else MAX_WIDTH) for f in files for rel in [f.relative_to(MEDIA).as_posix()]]
    current = {}
    for i in range(0, len(jobs), 400):
        batch = [str(f) for f, _ in jobs[i:i + 400]]
        out = subprocess.run([magick, 'identify', '-format', '%i %w\n', *batch], capture_output=True, text=True).stdout
        for line in out.splitlines():
            path, _, width = line.rpartition(' ')
            current.setdefault(path, int(width or 0))
    todo = [(f, target) for f, target in jobs if current.get(str(f), 0) > target * 1.15]

    def shrink(job):
        f, target = job
        subprocess.run([magick, str(f), '-resize', f'{target}x', '-quality', '82', str(f)], check=False)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(shrink, todo))
    print(f'{len(todo)} images shrunk', flush=True)

    # Some originals are lossless WebP; re-encode large ones and keep the result when it is much smaller.
    def recompress(f):
        tmp = f.with_suffix('.tmp.webp')
        subprocess.run([magick, str(f), '-quality', '82', str(tmp)], check=False)
        if tmp.exists() and tmp.stat().st_size < f.stat().st_size * 0.7:
            tmp.replace(f)
            return 1
        tmp.unlink(missing_ok=True)
        return 0
    with ThreadPoolExecutor(4) as pool:
        print(f'{sum(pool.map(recompress, [f for f in files if f.stat().st_size > 150_000]))} images re-encoded', flush=True)


def clean_header(header):
    """Drop the wiki's language picker (the site header has one) and the active state of the page it was taken from."""
    header = re.sub(r'<div class="lk [^"]*">.*?</div></div>', '', header, flags=re.S)
    header = re.sub(r'\saria-current="page"', '', header)
    header = re.sub(r'class="router-link-active router-link-exact-active\s*', 'class="', header)
    return re.sub(r'class="([^"]*?)\s*\bon\b\s*"', lambda m: f'class="{m.group(1).strip()}"', header)


def mark_live(path, body):
    """Codes, Greenmarket and Glenn's Goods data is live (D1): leave a marker where the site renders it."""
    if path == 'codes':
        return re.sub(r'<table class="ctab">.*?</table>', '<!--pp:codes-->', body, count=1, flags=re.S)
    if path in ('greenmarket', 'glenns-goods'):
        return re.sub(r'<section class="panel pv-tools">.*$', '<!--pp:market--></div>', body, count=1, flags=re.S)
    return body


def text_of(fragment):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', fragment))).strip()


def meta(head, name):
    m = re.search(rf'<meta[^>]+(?:name|property)="{name}"[^>]+content="([^"]*)"', head)
    return html.unescape(m.group(1)) if m else ''


def build(cache, assets_too=True):
    assets = set()
    index = {}
    OUT.mkdir(parents=True, exist_ok=True)
    styles = set()
    headers = {}
    for prefix, lang in LOCALES.items():
        root = cache / 'pages' / (prefix or 'en')
        pages = {}
        for file in sorted(root.rglob('index.html')):
            path = file.parent.relative_to(root).as_posix()
            path = '' if path == '.' else path
            raw = file.read_text(errors='replace')
            main = re.search(r'<main[^>]*>(.*)</main>', raw, re.S)
            if not main:
                continue
            head = raw[: raw.find('<body')]
            for style in re.findall(r'<style[^>]*>(.*?)</style>', raw, re.S):
                styles.add(style)
            if lang not in headers:
                header = re.search(r'<header class="bar".*?</header>', raw, re.S)
                if header:
                    headers[lang] = clean_header(rewrite(header.group(0), lang, assets))
            body = mark_live(path, rewrite(main.group(1), lang, assets))
            title = html.unescape(re.search(r'<title>(.*?)</title>', head, re.S).group(1)).strip() if '<title>' in head else ''
            title = re.sub(r'\s*[|·–-]\s*gameta\s*$', '', title, flags=re.I)
            h1 = re.search(r'<h1[^>]*>(.*?)</h1>', body, re.S)
            pages[path] = {
                'title': title,
                'description': meta(head, 'description'),
                'image': (ASSET_RE.search(meta(head, 'og:image')) or [None, None])[1],
                'h1': text_of(h1.group(1)) if h1 else title,
                'html': body,
            }
        with gzip.open(OUT / f'pages.{lang}.json.gz', 'wt', encoding='utf-8') as out:
            json.dump(pages, out, ensure_ascii=False, separators=(',', ':'))
        index[lang] = len(pages)
        print(f'{lang}: {len(pages)} pages', flush=True)
    (OUT / 'headers.json').write_text(json.dumps(headers, ensure_ascii=False, indent=1))
    (OUT / 'inline.css').write_text('\n'.join(sorted(styles)))
    build_css(cache, assets)
    if assets_too:
        download_assets(assets)
        optimize_images()
    else:
        print(f'{len(assets)} assets (not downloaded)')
    print(json.dumps(index))


def build_css(cache, assets):
    entry = next((cache / 'pages' / 'en').glob('index.html')).read_text()
    href = re.search(r'href="(/petit-planet/_nuxt/entry\.[^"]+\.css)"', entry).group(1)
    css = fetch(ORIGIN + href).decode()
    css += '\n' + (OUT / 'inline.css').read_text()
    for font in set(re.findall(r'/petit-planet/fonts/([A-Za-z0-9_./-]+?\.woff2?)', css)):
        if font.split('/')[0] in ('ru', 'zh-hant'):
            continue  # scripts for languages this site does not serve
        dest = FONTS / font
        if not dest.exists():
            data = fetch(f'{ORIGIN}/petit-planet/fonts/{font}')
            if data:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
    css = css.replace('/petit-planet/fonts/', '/fonts/petit-planet/')
    css = ASSET_RE.sub(lambda m: (assets.add(m.group(1)), f'/media/petit-planet/{m.group(1)}')[1], css)
    css = re.sub(r'@font-face\{[^}]*/fonts/petit-planet/(?:ru|zh-hant)/[^}]*\}', '', css)
    CSS_OUT.write_text(scope_css(css))


def split_rules(css):
    """Top-level rules as (prelude, block) with braces balanced; at-statements end with ';'."""
    rules, i, n = [], 0, len(css)
    while i < n:
        j = i
        while j < n and css[j] not in '{;':
            j += 1
        if j >= n:
            break
        prelude = css[i:j].strip()
        if css[j] == ';':
            rules.append((prelude, None))
            i = j + 1
            continue
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        rules.append((prelude, css[j + 1:k - 1]))
        i = k
    return rules


def scope_selector(sel):
    parts, depth, start = [], 0, 0
    for i, ch in enumerate(sel):  # split on top-level commas only, not those inside :is(...)
        depth += {'(': 1, ')': -1}.get(ch, 0)
        if ch == ',' and depth == 0:
            parts.append(sel[start:i])
            start = i + 1
    parts.append(sel[start:])
    out = []
    for part in (p.strip() for p in parts):
        if not part:
            continue
        root = re.match(r'^(?::root|html|body)(?=$|[\s:\[.>~+])', part)
        if root:
            rest = part[root.end():]
            # The page root becomes .ppw itself: html:lang(vi) -> .ppw:lang(vi), body .x -> .ppw .x
            out.append('.ppw' + (rest if rest[:1] in (':', '[', '.') else (' ' + rest.strip() if rest.strip() else '')))
        elif part == '*':
            out.append('.ppw,.ppw *')
        elif part.startswith(':lang('):
            out.append(f'.ppw{part},.ppw {part}')
        else:
            out.append('.ppw ' + part)
    return ','.join(out)


def scope_css(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    out = []
    for prelude, block in split_rules(css):
        if block is None:
            if not prelude.startswith('@import'):
                out.append(prelude + ';')
        elif prelude.startswith(('@media', '@supports', '@container', '@layer')):
            out.append(f'{prelude}{{{scope_css(block)}}}')
        elif prelude.startswith(('@font-face', '@keyframes', '@-webkit-keyframes', '@property', '@counter-style')):
            out.append(f'{prelude}{{{block}}}')
        elif prelude.startswith('@'):
            continue
        else:
            out.append(f'{scope_selector(prelude)}{{{block}}}')
    return '\n'.join(out)


def download_assets(assets):
    def get(rel):
        dest = MEDIA / rel
        if dest.exists():
            return
        data = fetch(f'{ORIGIN}/petit-planet/{rel}')
        time.sleep(0.1)
        if data:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        else:
            print('missing asset', rel, flush=True)
    todo = sorted(assets)
    print(f'{len(todo)} assets', flush=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(get, todo))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('step', choices=['crawl', 'build', 'all'])
    parser.add_argument('--cache', type=Path, default=ROOT / '.cache/petit-planet')
    parser.add_argument('--refresh', action='store_true', help='re-download pages that are already cached')
    parser.add_argument('--workers', type=int, default=3)
    parser.add_argument('--no-assets', action='store_true', help='skip downloading images')
    args = parser.parse_args()
    if args.step in ('crawl', 'all'):
        crawl(args.cache, args.refresh, args.workers)
    if args.step in ('build', 'all'):
        build(args.cache, not args.no_assets)


if __name__ == '__main__':
    main()
