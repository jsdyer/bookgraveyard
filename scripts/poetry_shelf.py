"""Filter Project Gutenberg's published metadata feed. Never request eBook contents."""
import argparse
import csv
import gzip
import io
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
SETTINGS = ROOT / 'web/poetry/settings.json'
TARGET = ROOT / 'web/sources/poetry.json'
URL = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz'
USER_AGENT = 'BookGraveyard/1.0 (+https://coolcode.ca/bookgraveyard/)'


def catalogue(file):
    books = []
    ids = set()
    for r in csv.DictReader(file):
        if r['Type'] != 'Text' or 'poetry' not in (r['Bookshelves']+' '+r['Subjects']).lower():
            continue
        ident = int(r['Text#'])
        if ident < 1 or ident in ids or not r['Title'].strip() or not r['Language'].strip():
            raise ValueError('Missing or duplicate catalogue fields')
        ids.add(ident)
        books.append([ident, ' '.join(r['Title'].split()), r['Authors'].strip(),
                      [code.strip() for code in r['Language'].split(';')], r['Subjects'].strip()])
    if not books:
        raise ValueError('Empty catalogue')
    return books


def download(url):
    with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=45) as r:
        if r.status != 200:
            raise ValueError('Unsuccessful source response')
        return r.read()


def poems(settings):
    pair = []
    for author, title in settings['opening']:
        url = 'https://poetrydb.org/title/' + quote(title, safe='') + ':abs'
        result = [x for x in json.loads(download(url)) if x['author'] == author and x['title'] == title]
        if len(result) != 1 or not any(line.strip() for line in result[0]['lines']):
            raise ValueError('Opening poem changed')
        pair.append(result[0])
    if len(pair) < 2:
        raise ValueError('Select at least two opening poems')
    return pair


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--due', action='store_true')
    parser.add_argument('--examples', action='store_true')
    args = parser.parse_args()
    settings = json.loads(SETTINGS.read_text())
    now = datetime.now(timezone.utc)
    old = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    if args.due and old and (now - datetime.fromisoformat(old['checked'])).days < settings['refreshDays']:
        return
    if args.examples or not old:
        old.update(poems=poems(settings), poemDate=now.date().isoformat(),
                   attribution='PoetryDB curated by The Combed Thunderclap · https://poetrydb.org · CC BY 4.0')
    books = catalogue(io.StringIO(gzip.decompress(download(URL)).decode('utf-8-sig'), newline=''))
    if len(books) < 0.9 * len(old.get('books', [])):
        raise ValueError('Large decline in record count, retaining dated capture')
    old.update(books=books, checked=now.isoformat(), source=URL)
    tmp = TARGET.with_suffix('.tmp')
    tmp.write_text(json.dumps(old, ensure_ascii=False, separators=(',', ':'))+'\n')
    tmp.replace(TARGET)
    print(len(books), 'poetry catalogue entries')


if __name__ == '__main__':
    main()
