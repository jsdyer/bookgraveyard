"""Refresh the reviewed examples using Seattle Public Library's public monthly counts."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / "web"
SETTINGS = ROOT / "borrow-waves/settings.json"
TARGET = ROOT / "sources/borrow-waves.json"
API = "https://data.seattle.gov/resource/tmmm-ytt6.json"
FORMATS = ("BOOK", "EBOOK", "AUDIOBOOK", "SOUNDDISC")


def endpoint(item, limit):
    title, surname = item["title"], item["surname"]
    if any(re.search(r'[%_"\\]|[\x00-\x1f]', v) or not v.strip() for v in (title, surname)):
        raise ValueError("Use plain title and surname search terms")
    where = "materialtype in('BOOK','EBOOK','AUDIOBOOK','SOUNDDISC')"
    for key, value in (("title", title), ("creator", surname)):
        where += " AND upper(" + key + ") like '%" + value.upper().replace("'", "''") + "%'"
    return API + "?" + urlencode({
        "$q": f'"{title}"',
        "$select": "checkoutyear,checkoutmonth,title,creator,usageclass,materialtype,checkouts",
        "$where": where, "$limit": limit + 1,
    })


def collect(item, rows, limit):
    if not isinstance(rows, list) or not 0 < len(rows) <= limit:
        raise ValueError("Missing or truncated checkout records")
    groups = {}
    prefix = item["title"].casefold()
    for row in rows:
        title = row["title"]
        creator = row.get("creator", "")
        name = title.casefold()
        # Requiring the title at the beginning drops study guides and sequels
        # whose subtitles contain the original title.
        if (not name.startswith(prefix) or (len(name) > len(prefix) and name[len(prefix)].isalnum())
                or item["surname"].casefold() not in creator.casefold()
                or any(s.casefold() in name for s in item.get("exclude", []))):
            continue
        year, month, count = [int(row[k]) for k in ("checkoutyear", "checkoutmonth", "checkouts")]
        medium = row["materialtype"]
        key = f"{year:04d}-{month:02d}"
        if not (1 <= month <= 12 and "2005-04" <= key <= datetime.now(timezone.utc).strftime("%Y-%m")
                and count > 0 and medium in FORMATS and row["usageclass"] in ("Physical", "Digital")):
            raise ValueError("Unexpected date, count or format")
        label = title, creator, medium, row["usageclass"]
        months = groups.setdefault(label, {})
        months[key] = months.get(key, 0) + count
    if not groups:
        raise ValueError("No matching title and author")
    return [{"title": title, "author": author, "format": medium, "channel": channel,
             "months": dict(sorted(values.items()))}
            for (title, author, medium, channel), values in sorted(groups.items())]


def totals(groups):
    by_month = {}
    for row in groups:
        for month, n in row["months"].items():
            by_month[month] = by_month.get(month, 0) + n
    return by_month


def refresh(settings, previous, fetch):
    limit = settings["rowLimit"]
    books = []
    for item in settings["examples"]:
        key = item["id"]
        if not re.fullmatch("[a-z0-9-]+", key) or any(b["id"] == key for b in books):
            raise ValueError("Unique book id required")
        if not item["source"].startswith("https://") or not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", item["month"]):
            raise ValueError("Check release source and month")
        url = endpoint(item, limit)
        groups = collect(item, fetch(url), limit)
        values = totals(groups)
        before = next((b for b in previous.get("books", []) if b["id"] == key), None)
        if before:
            old = totals(before["groups"])
            if any(k not in values for k in old) or sum(values[k] for k in old) < sum(old.values()) * 0.9:
                raise ValueError(f"Lost months or unexpected drop for {key}")
        books.append({**item, "query": url, "groups": groups})
        print(item["title"], min(values), max(values), len(groups), sum(values.values()), flush=True)
    if not books:
        raise ValueError("Empty reading list")
    return {"checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "books": books}


def main():
    settings = json.loads(SETTINGS.read_text(encoding="utf-8"))
    previous = json.loads(TARGET.read_text(encoding="utf-8")) if TARGET.exists() else {}

    def fetch(url):
        time.sleep(1)
        req = Request(url, headers={"User-Agent": "BookGraveyard/1.0 (+https://coolcode.ca/bookgraveyard/)"})
        with urlopen(req, timeout=settings["timeoutSeconds"]) as response:
            raw = response.read(12_000_001)
            if len(raw) > 12_000_000:
                raise ValueError("Excessive response")
            return json.loads(raw)
    checked = refresh(settings, previous, fetch)
    temporary = TARGET.with_suffix(".tmp")
    temporary.write_text(json.dumps(checked, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temporary.replace(TARGET)


if __name__ == "__main__":
    main()
