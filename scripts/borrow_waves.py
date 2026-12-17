"""Refresh the reviewed examples using Seattle Public Library's public monthly counts."""
from concurrent.futures import ThreadPoolExecutor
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


def matches(item, title, creator):
    name, prefix = title.casefold(), item["title"].casefold()
    return (name.startswith(prefix) and (len(name) == len(prefix) or not name[len(prefix)].isalnum())
            and item["surname"].casefold() in creator.casefold()
            and not any(s.casefold() in name for s in item.get("exclude", [])))


def collect(item, rows, limit):
    if not isinstance(rows, list) or not 0 < len(rows) <= limit:
        raise ValueError("Missing or truncated checkout records")
    groups = {}
    for row in rows:
        title = row["title"]
        creator = row.get("creator", "")
        if not matches(item, title, creator):
            continue
        fields = [str(row[k]) for k in ("checkoutyear", "checkoutmonth", "checkouts")]
        if not all(re.fullmatch("[0-9]+", field) for field in fields):
            raise ValueError("Non-integer checkout field")
        year, month, count = map(int, fields)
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


def shelf(settings):
    items = settings["examples"] + settings.get("archive", [])
    ids = set()
    for item in items:
        key = item["id"]
        if not re.fullmatch("[a-z0-9-]+", key) or key in ids:
            raise ValueError("Unique book id required")
        ids.add(key)
        if item in settings["examples"]:
            if not item["source"].startswith("https://") or not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", item["month"]):
                raise ValueError("Check release source and month")
    if not items:
        raise ValueError("Empty reading list")
    return items


def monthly(snapshot, settings):
    """Build the shared shelf from the checked catalogue labels. Gaps stay null."""
    items, books = shelf(settings), snapshot["books"]
    if [b["id"] for b in books] != [item["id"] for item in items]:
        raise ValueError("Shelf and download disagree")
    checked = datetime.fromisoformat(snapshot["checked_at"])
    if checked.tzinfo is None:
        raise ValueError("Check date must have a timezone")
    labels, result = set(), []
    for book, item in zip(books, items):
        if (any(book.get(k) != v for k, v in item.items())
                or book["query"] != endpoint(item, settings["rowLimit"])):
            raise ValueError("Unexpected title or query")
        months, count = {}, 0
        for group in book["groups"]:
            title, author, medium = group["title"], group["author"], group["format"]
            label = title, author, medium
            channel = "Physical" if medium in ("BOOK", "SOUNDDISC") else "Digital"
            if (label in labels or not matches(item, title, author) or not group["months"]
                    or medium not in FORMATS or group["channel"] != channel):
                raise ValueError("Duplicate or invalid catalogue label")
            labels.add(label)
            column = FORMATS.index(medium)
            for month, value in group["months"].items():
                if (not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month)
                        or not "2005-04" <= month <= checked.strftime("%Y-%m")
                        or type(value) is not int or value < 1):
                    raise ValueError("Invalid monthly value")
                cells = months.setdefault(month, [None] * len(FORMATS))
                cells[column] = (cells[column] or 0) + value
                count += value
        if (not months or count != book["checkouts"] or
                not len(book["groups"]) <= book["matchedRows"] <= book["sourceRows"] <= settings["rowLimit"]):
            raise ValueError("Checkout totals or row counts disagree")
        result.append({k: book[k] for k in ("id", "title", "author")} | {"months": dict(sorted(months.items()))})
    return {"schema": 1, "checked": snapshot["checked_at"], "formats": list(FORMATS), "books": result}


def refresh(settings, previous, fetch):
    limit = settings["rowLimit"]
    items = shelf(settings)
    old_books = {b["id"]: b for b in previous.get("books", [])}
    if old_books.keys() - {b["id"] for b in items}:
        raise ValueError("Review removed books before refreshing")

    def fetch_book(item):
        url = endpoint(item, limit)
        rows = fetch(url)
        groups = collect(item, rows, limit)
        accepted = [r for r in rows if matches(item, r["title"], r.get("creator", ""))]
        key = item["id"]
        if key in old_books:
            for medium in FORMATS:
                old = totals(g for g in old_books[key]["groups"] if g["format"] == medium)
                new = totals(g for g in groups if g["format"] == medium)
                if old.keys() - new.keys() or sum(new[k] for k in old) < sum(old.values()) * 0.9:
                    raise ValueError(f"Lost months or unexpected drop for {key} ({medium})")
        return {**item, "query": url, "groups": groups, "matchedRows": len(accepted),
                "sourceRows": len(rows), "checkouts": sum(int(r["checkouts"]) for r in accepted)}

    with ThreadPoolExecutor(max_workers=3) as pool:
        books = list(pool.map(fetch_book, items))
    snapshot = {"checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "books": books}
    monthly(snapshot, settings)
    return snapshot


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
