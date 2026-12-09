#!/usr/bin/env python3
"""Mirror a gameta.gg wiki (used with permission) into the site.

  python3 -I scripts/sync-wiki.py gta6 crawl     # cache every page's HTML for every locale (sitemap + linked pages)
  python3 -I scripts/sync-wiki.py gta6 build     # cache -> src/data/gta6/pages.<lang>.json.gz, CSS, fonts, images
  python3 -I scripts/sync-wiki.py gta6 all

The cache lives in .cache/<wiki>/ (git-ignored); `crawl` keeps cached pages unless --refresh. After a build, upload the
pages to D1 (`npm run upload:wiki -- <wiki>`) and the images and fonts to R2 (`npm run upload:wiki-media -- <wiki>`).
"""
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
import argparse
import gzip
import html
import json
import re
import shutil
import subprocess
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://gameta.gg'
UA = 'Mozilla/5.0 (lamian.dev wiki sync)'
MAX_WIDTH = 1600  # widest image kept; the wiki column is about 1250 CSS px wide


@dataclass
class Wiki:
    id: str
    prefix_before: bool          # /fr/gta6/... (True) or /petit-planet/fr/... (False)
    sitemap: str
    locales: dict                # gameta prefix -> site prefix ('' is English on both)
    wrapper: str                 # class of the element the wiki's CSS is scoped to
    asset_re: str                # group 1: asset path relative to `asset_base`
    asset_base: str              # where group 1 lives on gameta
    font_base: str
    header_re: str
    not_pages: set = field(default_factory=set)
    other_prefixes: set = field(default_factory=set)
    skip_fonts: tuple = ()

    @property
    def media(self):
        return ROOT / 'public/media' / self.id

    @property
    def fonts(self):
        return ROOT / 'public/fonts' / self.id

    @property
    def out(self):
        return ROOT / 'src/data' / self.id


WIKIS = {
    'gta6': Wiki(
        id='gta6',
        prefix_before=True,
        sitemap='/__sitemap__/en.xml',
        locales={'': 'en', 'de': 'de', 'fr': 'fr', 'es': 'es', 'es-mx': 'es-mx', 'pt-br': 'pt-br', 'it': 'it', 'pl': 'pl',
                 'ru': 'ru', 'ja': 'ja', 'ko': 'ko', 'zh-hans': 'zh', 'zh-hant': 'zh-hant'},
        wrapper='g6w',
        asset_re=r'(?:https://gameta\.gg)?/(?:_ipx/[^/"\s)]+/)?media/((?!brand/)[A-Za-z0-9_./%-]+?\.(?:webp|png|jpe?g|svg|gif|avif))',
        asset_base='/media/',
        font_base='/fonts/',
        header_re=r'<header class="hd".*?</header>',
        not_pages={'_nuxt', '_ipx', 'fonts', 'img', 'data', 'api'},
    ),
}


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


# ---------- crawl ----------

class Paths:
    def __init__(self, wiki: Wiki, cache: Path):
        self.wiki, self.cache = wiki, cache
        base = re.escape(wiki.id)
        # gameta path of a wiki page -> (gameta prefix, wiki path), for links and sitemap entries
        if wiki.prefix_before:
            self.pattern = re.compile(rf'^/(?:([a-z]{{2}}(?:-[a-z]{{2,4}})?)/)?{base}(?:/([^"#?]*))?$')
        else:
            self.pattern = re.compile(rf'^/{base}(?:/([a-z]{{2}}(?:-[a-z]{{2,4}})?))?(?:/([^"#?]*))?$')

    def parse(self, href):
        m = self.pattern.match(href.split('#')[0].split('?')[0])
        if not m:
            return None
        prefix, path = m.group(1) or '', (m.group(2) or '').strip('/')
        if not self.wiki.prefix_before and prefix and prefix not in self.wiki.locales and prefix not in self.wiki.other_prefixes:
            path, prefix = '/'.join(p for p in (prefix, path) if p), ''  # first path segment, not a locale
        if prefix and prefix not in self.wiki.locales and prefix not in self.wiki.other_prefixes:
            return None
        if path.split('/')[0] in self.wiki.not_pages or '.' in path.rsplit('/', 1)[-1]:
            return None  # assets and data files (e.g. Nuxt's _payload.json), not pages
        return prefix, path

    def url(self, prefix, path):
        parts = [prefix, self.wiki.id, path] if self.wiki.prefix_before else [self.wiki.id, prefix, path]
        return f"{ORIGIN}/{'/'.join(p for p in parts if p)}/"

    def file(self, prefix, path):
        return self.cache / 'pages' / (prefix or 'en') / path / 'index.html'


def crawl(wiki: Wiki, cache: Path, refresh: bool, workers: int):
    paths = Paths(wiki, cache)
    sitemap = fetch(ORIGIN + wiki.sitemap) or b''
    todo = set()
    for loc in re.findall(rb'<loc>([^<]+)</loc>', sitemap):
        found = paths.parse(re.sub(r'^https?://[^/]+', '', loc.decode()))
        if found and not found[0]:
            todo.add(found[1])

    def get(job):
        prefix, path = job
        file = paths.file(prefix, path)
        if file.exists() and not refresh and file.read_bytes().rstrip().endswith(b'</html>'):
            return
        body = fetch(paths.url(prefix, path))
        time.sleep(0.25)
        if body:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(body)

    done = set()
    while todo:
        jobs = [(prefix, path) for path in sorted(todo) for prefix in wiki.locales]
        print(f'fetching {len(todo)} paths x {len(wiki.locales)} locales', flush=True)
        with ThreadPoolExecutor(workers) as pool:
            for i, _ in enumerate(pool.map(get, jobs), 1):
                if i % 1000 == 0:
                    print(f'  {i}/{len(jobs)}', flush=True)
        done |= todo
        found = set()
        for path in todo:
            file = paths.file('', path)
            if file.exists():
                for href in re.findall(r'href="([^"]*)"', file.read_text(errors='replace')):
                    hit = paths.parse(href)
                    if hit:
                        found.add(hit[1])
        todo = found - done
    print(f'{len(done)} paths cached', flush=True)


# ---------- build ----------

class Builder:
    def __init__(self, wiki: Wiki, cache: Path):
        self.wiki, self.cache = wiki, cache
        self.paths = Paths(wiki, cache)
        self.asset_re = re.compile(wiki.asset_re)
        self.assets = set()
        self.widths = {}
        self.styles = set()
        self.stylesheets = set()

    def site_path(self, lang, path):
        rel = f'/{self.wiki.id}/{path}/' if path else f'/{self.wiki.id}/'
        return rel if lang == 'en' else f'/{lang}{rel}'

    def rewrite(self, fragment, lang):
        wiki = self.wiki

        def asset(m):
            self.assets.add(m.group(1))
            return f'/media/{wiki.id}/{m.group(1)}'

        def link(m):
            href, rest = m.group(1), m.group(2) or ''
            if href.startswith(('/media/', '/fonts/')):
                return m.group(0)
            hit = self.paths.parse(href)
            if hit is None:
                return f'href="{self.site_path(lang, "")}"'  # the rest of gameta.gg: back to the wiki home
            prefix, path = hit
            return f'href="{self.site_path(wiki.locales.get(prefix, lang) if prefix else lang, path)}{rest}"'

        fragment = re.sub(r'\s(?:srcset|imagesrcset|sizes|onerror|data-nuxt-img)(?:="[^"]*")?', '', fragment)
        fragment = re.sub(r'<!--.*?-->', '', fragment, flags=re.S)
        fragment = fragment.replace('\\n', ' ')  # some game strings carry a literal "\n"
        fragment = self.asset_re.sub(asset, fragment)
        self.note_widths(fragment)
        fragment = re.sub(r'href="(?:https?://gameta\.gg)?(/[^"#?]*)([#?][^"]*)?"', link, fragment)
        return fragment

    def note_widths(self, fragment):
        prefix = f'/media/{self.wiki.id}/'
        for tag in re.findall(r'<img\b[^>]*>', fragment):
            src = re.search(rf'src="{re.escape(prefix)}([^"]+)"', tag)
            if not src:
                continue
            found = [int(x) for groups in re.findall(r'\swidth="(\d+)"|width:\s*(\d+)px', tag) for x in groups if x]
            rel = src.group(1)
            if not found or self.widths.get(rel, 0) is None:
                self.widths[rel] = None
            else:
                self.widths[rel] = max(self.widths.get(rel) or 0, *found)

    def clean_header(self, header, lang):
        header = re.sub(r'<div class="(?:lm|si) [^"]*"[^>]*>.*?</div>(?:</div>)?', '', header, flags=re.S)
        header = re.sub(r'<a href="[^"]*" class="hd-name"[^>]*>.*?</a>',
                        f'<a href="{self.site_path(lang, "")}" class="hd-name hd-text">GTA 6 Wiki</a>', header, flags=re.S)
        header = re.sub(r'\saria-current="[^"]*"', '', header)
        header = re.sub(r'class="([^"]*?)\s*\b(?:at-exact|at|on)\b\s*', lambda m: f'class="{m.group(1).strip()} ', header)
        return re.sub(r'class="\s+', 'class="', header)

    def build(self, download=True):
        wiki = self.wiki
        wiki.out.mkdir(parents=True, exist_ok=True)
        headers, counts = {}, {}
        for prefix, lang in wiki.locales.items():
            root = self.cache / 'pages' / (prefix or 'en')
            pages = {}
            for file in sorted(root.rglob('index.html')):
                path = file.parent.relative_to(root).as_posix()
                path = '' if path == '.' else path
                raw = file.read_text(errors='replace')
                main = re.search(r'<main([^>]*)>(.*)</main>', raw, re.S) or map_page(raw)
                if not main:
                    continue
                head = raw[: raw.find('<body')]
                self.styles.update(re.findall(r'<style[^>]*>(.*?)</style>', raw, re.S))
                self.stylesheets.update(re.findall(r'<link rel="stylesheet"[^>]*href="(/_nuxt/[^"]+\.css)"', head))
                if lang not in headers:
                    header = re.search(wiki.header_re, raw, re.S)
                    if header:
                        headers[lang] = self.clean_header(self.rewrite(header.group(0), lang), lang)
                main_class = re.search(r'class="([^"]*)"', main.group(1))
                body = self.rewrite(main.group(2), lang)
                if main_class:
                    body = f'<div class="{main_class.group(1)}">{body}</div>'
                title_m = re.search(r'<title>(.*?)</title>', head, re.S)
                title = html.unescape(title_m.group(1)).strip() if title_m else ''
                title = re.sub(r'\s*[|·–-]\s*gameta(?:\.gg)?\s*$', '', title, flags=re.I)
                h1 = re.search(r'<h1[^>]*>(.*?)</h1>', body, re.S)
                image = self.asset_re.search(meta(head, 'og:image'))
                if image:
                    self.assets.add(image.group(1))
                pages[path] = {
                    'title': title,
                    'description': meta(head, 'description'),
                    'image': image.group(1) if image else None,
                    'h1': text_of(h1.group(1)) if h1 else title,
                    'html': body,
                }
            with gzip.open(wiki.out / f'pages.{lang}.json.gz', 'wt', encoding='utf-8') as out:
                json.dump(pages, out, ensure_ascii=False, separators=(',', ':'))
            counts[lang] = len(pages)
            print(f'{lang}: {len(pages)} pages', flush=True)
        # Keep headers this build doesn't make (languages translated by scripts/wiki-translate.py).
        headers_file = wiki.out / 'headers.json'
        if headers_file.exists():
            headers = {**json.loads(headers_file.read_text()), **headers}
        headers_file.write_text(json.dumps(headers, ensure_ascii=False, indent=1))
        self.build_css()
        if download:
            self.download_assets()
            self.optimize_images()
        print(json.dumps(counts))

    def build_css(self):
        wiki = self.wiki
        css = '\n'.join((fetch(ORIGIN + href) or b'').decode() for href in sorted(self.stylesheets))
        css += '\n' + '\n'.join(sorted(self.styles))
        for font in set(re.findall(rf'{re.escape(wiki.font_base)}([A-Za-z0-9_./-]+?\.woff2?)', css)):
            if font.split('/')[0] in wiki.skip_fonts:
                continue
            dest = wiki.fonts / font
            if not dest.exists():
                data = fetch(f'{ORIGIN}{wiki.font_base}{font}')
                if data:
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(data)
        css = re.sub(rf'url\(["\']?{re.escape(wiki.font_base)}', lambda m: m.group(0).replace(wiki.font_base, f'/fonts/{wiki.id}/'), css)
        css = self.asset_re.sub(lambda m: (self.assets.add(m.group(1)), f'/media/{wiki.id}/{m.group(1)}')[1], css)
        (ROOT / 'src/styles' / f'{wiki.id}.css').write_text(scope_css(css, wiki.wrapper))

    def download_assets(self):
        wiki = self.wiki

        def get(rel):
            dest = wiki.media / rel
            if dest.exists():
                return
            data = fetch(f'{ORIGIN}{wiki.asset_base}{rel}')
            time.sleep(0.1)
            if data:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
            else:
                print('missing asset', rel, flush=True)
        print(f'{len(self.assets)} assets', flush=True)
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(get, sorted(self.assets)))

    def optimize_images(self):
        """Shrink originals to twice the largest width they are shown at (at most MAX_WIDTH) and re-encode lossless ones."""
        magick = shutil.which('magick')
        if not magick:
            print('ImageMagick not found; images kept at full size', flush=True)
            return
        media = self.wiki.media
        files = list(media.rglob('*.webp'))
        jobs = [(f, min(2 * self.widths[rel], MAX_WIDTH) if self.widths.get(rel) else MAX_WIDTH)
                for f in files for rel in [f.relative_to(media).as_posix()]]
        current = {}
        for i in range(0, len(jobs), 400):
            out = subprocess.run([magick, 'identify', '-format', '%i %w\n', *[str(f) for f, _ in jobs[i:i + 400]]], capture_output=True, text=True).stdout
            for line in out.splitlines():
                path, _, width = line.rpartition(' ')
                current.setdefault(path, int(width or 0))
        todo = [(f, t) for f, t in jobs if current.get(str(f), 0) > t * 1.15]
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda job: subprocess.run([magick, str(job[0]), '-resize', f'{job[1]}x', '-quality', '82', str(job[0])], check=False), todo))

        def recompress(f):
            tmp = f.with_suffix('.tmp.webp')
            subprocess.run([magick, str(f), '-quality', '82', str(tmp)], check=False)
            if tmp.exists() and tmp.stat().st_size < f.stat().st_size * 0.7:
                tmp.replace(f)
                return 1
            tmp.unlink(missing_ok=True)
            return 0
        with ThreadPoolExecutor(4) as pool:
            again = sum(pool.map(recompress, [f for f in files if f.stat().st_size > 150_000]))
        print(f'{len(todo)} images shrunk, {again} re-encoded', flush=True)


class _Match:
    def __init__(self, attrs, body):
        self._groups = (attrs, body)

    def group(self, i):
        return self._groups[i - 1]


def map_page(raw):
    """Map pages are a full-screen app with no <main>: keep their title and the article under the map (div.mk)."""
    start = raw.find('<div class="mpw')
    if start < 0:
        return None
    h1 = re.search(r'<h1[^>]*>.*?</h1>', raw[start:], re.S)
    article = raw.find('<div class="mk', start)
    end = raw.rfind('</div>', start, raw.find('<div class="sw-dim', start))  # closes div.mpw
    if not h1 or article < 0 or end < article:
        return None
    body = f'<section class="g6-maphead">{h1.group(0)}</section>' + raw[article:end]
    return _Match('class="wrap page"', body)


def text_of(fragment):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', fragment))).strip()


def meta(head, name):
    m = re.search(rf'<meta[^>]+(?:name|property)="{name}"[^>]+content="([^"]*)"', head)
    return html.unescape(m.group(1)) if m else ''


# ---------- CSS scoping ----------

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


def scope_selector(sel, w):
    parts, depth, start = [], 0, 0
    for i, ch in enumerate(sel):  # top-level commas only, not those inside :is(...)
        depth += {'(': 1, ')': -1}.get(ch, 0)
        if ch == ',' and depth == 0:
            parts.append(sel[start:i])
            start = i + 1
    parts.append(sel[start:])
    out = []
    for part in (p.strip() for p in parts):
        if not part:
            continue
        root = re.match(r'^(?::root|html)((?:\[[^\]]*\]|:lang\([^)]*\)|:not\([^)]*\))*)\s*(?:body\b)?', part)
        if root and (root.group(1) or root.end() == len(part) or part[root.end():root.end() + 1] in (' ', '>', '.', ':', '[', '')):
            quals, rest = root.group(1), part[root.end():].strip()
            # html[lang=ko] body .x -> html[lang=ko] .W .x ; :root -> .W ; body .x -> .W .x
            base = f'html{quals} .{w}' if quals else f'.{w}'
            out.append(base + (rest if rest[:1] in (':', '[', '.') and not quals else (' ' + rest if rest else '')))
        elif re.match(r'^body\b', part):
            rest = part[4:].strip()
            out.append(f'.{w}' + (rest if rest[:1] in (':', '[', '.') else (' ' + rest if rest else '')))
        elif part == '*':
            out.append(f'.{w},.{w} *')
        elif part.startswith(':lang('):
            out.append(f'.{w}{part},.{w} {part}')
        else:
            out.append(f'.{w} {part}')
    return ','.join(out)


def scope_css(css, w):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    out = []
    for prelude, block in split_rules(css):
        if block is None:
            if not prelude.startswith('@import'):
                out.append(prelude + ';')
        elif prelude.startswith(('@media', '@supports', '@container', '@layer')):
            out.append(f'{prelude}{{{scope_css(block, w)}}}')
        elif prelude.startswith(('@font-face', '@keyframes', '@-webkit-keyframes', '@property', '@counter-style')):
            out.append(f'{prelude}{{{block}}}')
        elif prelude.startswith('@'):
            continue
        else:
            out.append(f'{scope_selector(prelude, w)}{{{block}}}')
    return '\n'.join(out)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('wiki', choices=sorted(WIKIS))
    parser.add_argument('step', choices=['crawl', 'build', 'all'])
    parser.add_argument('--refresh', action='store_true', help='re-download pages that are already cached')
    parser.add_argument('--workers', type=int, default=6)
    parser.add_argument('--no-assets', action='store_true', help='skip downloading images')
    args = parser.parse_args()
    wiki = WIKIS[args.wiki]
    cache = ROOT / '.cache' / wiki.id
    if args.step in ('crawl', 'all'):
        crawl(wiki, cache, args.refresh, args.workers)
    if args.step in ('build', 'all'):
        Builder(wiki, cache).build(not args.no_assets)


if __name__ == '__main__':
    main()
