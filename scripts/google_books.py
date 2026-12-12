import json
import os
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_json(url, headers):
    request = Request(url, headers={"Accept": "application/json", **headers})
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError("response exceeds the expected size")
    return json.loads(raw)



SOURCE = "Google Books"
BINDINGS = ("GOOGLE_BOOKS_API_KEY",)
SNAPSHOT = Path("sources/google-books.json")
ENDPOINT = "https://www.googleapis.com/books/v1/volumes"
EDITIONS = {
    "9780385490818": "The Handmaid’s Tale · Margaret Atwood",
    "9780553213133": "Anne of Green Gables · L. M. Montgomery",
    "9780307743725": "Dear Life · Alice Munro",
}


def exact_match(payload, isbn):
    if payload.get("kind") != "books#volumes" or type(payload.get("totalItems")) is not int:
        raise ValueError("unexpected Google Books response")
    items = payload.get("items", [])
    if not isinstance(items, list) or (payload["totalItems"] > 0 and not items):
        raise ValueError("incomplete book results")
    return any(identifier.get("type") == "ISBN_13" and identifier.get("identifier") == isbn
               for item in items for identifier in item["volumeInfo"].get("industryIdentifiers", []))


def collect():
    records = []
    for isbn in EDITIONS:
        query = urlencode({"q": "isbn:" + isbn, "maxResults": 5,
                           "fields": "kind,totalItems,items(volumeInfo(industryIdentifiers))"})
        payload = read_json(ENDPOINT + "?" + query, {"X-Goog-Api-Key": os.environ[BINDINGS[0]]})
        records.append({"isbn": isbn, "matched": exact_match(payload, isbn)})
    return {"records": records}


def render(site):
    path = site / SNAPSHOT
    data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    matched = {r["isbn"]: r["matched"] for r in data["records"]} if data else {}
    intro = (f'<p>Catalogue checked {escape(data["checked_at"][:10])} UTC.</p>' if data
             else "<p>The first automated ISBN check is pending. You can open each edition below.</p>")
    items = []
    for isbn, title in EDITIONS.items():
        result = {True: "Exact ISBN found", False: "No exact ISBN in the first five results"}.get(matched.get(isbn), "Awaiting check")
        items.append(f'<li><a href="https://books.google.com/books?vid=ISBN{isbn}">{escape(title)}</a>'
                     f'<br>ISBN {isbn} · {result} · <a href="?isbn={isbn}">Compare this edition</a></li>')
    return intro + "<ul>" + "".join(items) + "</ul>"


def main():
    if any(not os.environ.get(name, "").strip() for name in BINDINGS):
        print("::warning::" + SOURCE + " credentials are incomplete. No new capture.")
        return
    try:
        data = collect()
        data["checked_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        path = ROOT / "web" / SNAPSHOT
        path.parent.mkdir(parents=True, exist_ok=True)
        pending = path.with_suffix(".tmp")
        pending.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        pending.replace(path)
    except HTTPError as exc:
        raise SystemExit(f"{SOURCE} returned HTTP {exc.code}.") from None
    except (OSError, URLError, ValueError, TypeError, KeyError, IndexError):
        raise SystemExit(f"{SOURCE} returned an unavailable or unexpected response.") from None
    print(f"{SOURCE}: verified {len(data['records'])} records.")


if __name__ == "__main__":
    main()
