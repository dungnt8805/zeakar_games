#!/usr/bin/env python3
"""Machine-translate a mirrored wiki into a language gameta doesn't have, through a translation memory.

  python3 -I scripts/wiki-translate.py gta6 vi extract --chunks 6   # untranslated English strings -> .cache/gta6/i18n/vi/todo-NN.json
  (translate each todo-NN.json into done-NN.json: same keys, translated values)
  python3 -I scripts/wiki-translate.py gta6 vi merge                # done-NN.json -> src/data/gta6/i18n/vi.json (the memory)
  python3 -I scripts/wiki-translate.py gta6 vi apply                # English pages + memory -> src/data/gta6/pages.vi.json.gz

Strings are the text between tags and the alt/title/placeholder/aria-label attributes, trimmed; each distinct string
is translated once, so names and labels repeated across pages stay consistent. Keys are short hashes of the English.
"""
from hashlib import sha1
from pathlib import Path
import argparse
import gzip
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]
TEXT = re.compile(r'>([^<]+)<')
ATTR = re.compile(r'(\s(?:alt|title|placeholder|aria-label)=")([^"]*)(")')
SKIP = re.compile(r'(<(script|style|svg|code)\b[^>]*>.*?</\2>)', re.S)


def key(text):
    return sha1(text.encode()).hexdigest()[:12]


def translatable(text):
    # Words, not numbers, prices, codes or punctuation.
    return len(text) >= 2 and re.search(r'[A-Za-z]{2}', text) is not None


def strings_of(page):
    out = []
    body = SKIP.sub('', page['html'])
    for raw in TEXT.findall(body):
        text = html.unescape(raw).strip()
        if translatable(text):
            out.append(text)
    for _, raw, _ in ATTR.findall(body):
        text = html.unescape(raw).strip()
        if translatable(text):
            out.append(text)
    for field in ('title', 'description', 'h1'):
        if translatable(page.get(field) or ''):
            out.append(page[field].strip())
    return out


def load_pages(wiki, lang):
    return json.load(gzip.open(ROOT / 'src/data' / wiki / f'pages.{lang}.json.gz', 'rt', encoding='utf-8'))


def memory_path(wiki, lang):
    return ROOT / 'src/data' / wiki / 'i18n' / f'{lang}.json'


def load_memory(wiki, lang):
    path = memory_path(wiki, lang)
    return json.loads(path.read_text()) if path.exists() else {}


def headers_strings(wiki):
    headers = json.loads((ROOT / 'src/data' / wiki / 'headers.json').read_text())
    return [t for t in (html.unescape(s).strip() for s in TEXT.findall(headers.get('en', ''))) if translatable(t)]


def extract(wiki, lang, chunks):
    memory = load_memory(wiki, lang)
    todo = {}
    for page in load_pages(wiki, 'en').values():
        for text in strings_of(page):
            k = key(text)
            if k not in memory:
                todo[k] = text
    for text in headers_strings(wiki):
        if key(text) not in memory:
            todo[key(text)] = text
    out = ROOT / '.cache' / wiki / 'i18n' / lang
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('todo-*.json'):
        old.unlink()
    items = list(todo.items())  # page order, so pieces of one sentence (split by links) stay next to each other
    size = -(-len(items) // max(1, chunks))
    for i in range(0, len(items), size or 1):
        (out / f'todo-{i // size:02d}.json').write_text(json.dumps(dict(items[i:i + size]), ensure_ascii=False, indent=0))
    print(f'{len(items)} strings ({sum(len(v) for v in todo.values())} chars) to translate in {out}')


def merge(wiki, lang):
    memory = load_memory(wiki, lang)
    folder = ROOT / '.cache' / wiki / 'i18n' / lang
    added = 0
    for done in sorted(folder.glob('done-*.json')):
        # done-NN.json, or done-NN-<part>.json when a chunk was written in slices
        todo = json.loads((folder / f"todo-{re.match(r'done-(\d+)', done.name).group(1)}.json").read_text())
        for k, value in json.loads(done.read_text()).items():
            if k in todo and isinstance(value, str) and value.strip():
                memory[k] = value.strip()
                added += 1
    path = memory_path(wiki, lang)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(dict(sorted(memory.items())), ensure_ascii=False, indent=0))
    print(f'{added} translations merged; memory has {len(memory)}')


def translate_fragment(fragment, memory, missing):
    def text(m):
        raw = m.group(1)
        stripped = html.unescape(raw).strip()
        if not translatable(stripped):
            return m.group(0)
        hit = memory.get(key(stripped))
        if hit is None:
            missing.add(stripped)
            return m.group(0)
        lead = raw[: len(raw) - len(raw.lstrip())]
        tail = raw[len(raw.rstrip()):]
        return f'>{lead}{html.escape(hit, quote=False)}{tail}<'

    def attr(m):
        stripped = html.unescape(m.group(2)).strip()
        hit = memory.get(key(stripped)) if translatable(stripped) else None
        if hit is None:
            if translatable(stripped):
                missing.add(stripped)
            return m.group(0)
        return f'{m.group(1)}{html.escape(hit)}{m.group(3)}'

    parts = SKIP.split(fragment)
    out = []
    for i, part in enumerate(parts):
        if i % 3 == 1:
            out.append(part)       # a skipped block, kept as is
        elif i % 3 == 2:
            continue               # the tag name captured by SKIP
        else:
            out.append(ATTR.sub(attr, TEXT.sub(text, part)))
    return ''.join(out)


def apply(wiki, lang):
    memory = load_memory(wiki, lang)
    missing = set()
    pages = {}
    for path, page in load_pages(wiki, 'en').items():
        t = lambda s: memory.get(key(s.strip()), s) if s else s
        pages[path] = {
            'title': t(page['title']),
            'description': t(page['description']),
            'image': page['image'],
            'h1': t(page['h1']),
            'html': translate_fragment(page['html'], memory, missing),
        }
    headers_file = ROOT / 'src/data' / wiki / 'headers.json'
    headers = json.loads(headers_file.read_text())
    prefix = f'/{lang}/{wiki}/'
    headers[lang] = translate_fragment(headers['en'], memory, missing).replace(f'href="/{wiki}/', f'href="{prefix}')
    headers_file.write_text(json.dumps(headers, ensure_ascii=False, indent=1))
    # English pages link to English paths; point them at this language.
    for page in pages.values():
        page['html'] = re.sub(rf'href="/{re.escape(wiki)}/', f'href="{prefix}', page['html'])
    with gzip.open(ROOT / 'src/data' / wiki / f'pages.{lang}.json.gz', 'wt', encoding='utf-8') as out:
        json.dump(pages, out, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(pages)} pages written; {len(missing)} strings still untranslated')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('wiki')
    parser.add_argument('lang')
    parser.add_argument('step', choices=['extract', 'merge', 'apply'])
    parser.add_argument('--chunks', type=int, default=6)
    args = parser.parse_args()
    {'extract': lambda: extract(args.wiki, args.lang, args.chunks), 'merge': lambda: merge(args.wiki, args.lang), 'apply': lambda: apply(args.wiki, args.lang)}[args.step]()


if __name__ == '__main__':
    main()
