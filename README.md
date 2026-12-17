# Book Graveyard

A small, public browser catalogue for rediscovering books, comparing editions and following original reading links. Live site: [coolcode.ca/bookgraveyard/](https://coolcode.ca/bookgraveyard/).

<!-- coolcode:guide -->
Search any title, author, subject or set of words, optionally limiting the work's first-publication years and Open Library's access category. The starting searches are editable suggestions, not a fixed collection. Results are paginated. Open **Compare editions** on a work, then choose two publication records to compare publisher, date, language, pages, format and ISBN. Use an edition’s ISBN/OCLC/LCCN to find linked digitized volumes at HathiTrust, or enter an identifier directly. HathiTrust access labels are explicitly US labels; confirm access from your own location. A work groups editions; its first-publication year and reading-access label do not describe every edition.

The opening screen uses a small, dated real Open Library capture. **Search books** retrieves live results directly from Open Library; failures preserve the previous results. Add books to a reading shelf, export JSON/CSV, or import a saved search/shelf JSON locally. The shelf stays in the current tab unless **Remember this shelf on this device** is selected. A readable-copy label is not a worldwide public-domain determination, and borrowing can require an Open Library/Internet Archive account. “Graveyard” is a discovery theme, not a claim that titles are forgotten or out of print.

**Expand or customize:** edit `web/config.json` to change `defaultSearch`, add any number of `presets`, or change page sizes and timeouts. Each query has `query`, `field` (`all`, `title`, `author`, `subject`), `from`, `to`, `access` (`any`, `public`, `borrowable`, `no_ebook`) and `sort` (`relevance`, `old`, `new`). Visitors can type searches beyond these presets. After changing the opening search, run `python3 scripts/refresh_data.py` once; review `web/data/opening.json`, then run the normal checks and commit to `main`. The Pages workflow builds and publishes the change. Open Library search uses public access. Open Library asks the owner to register the application/use case using the form linked in its API documentation.
Try E. Pauline Johnson’s Legends of Vancouver or Nellie McClung’s Sowing Seeds in Danny. Sort by estimated reading time, open a sample from a particular book, then step between passages and share the link. Shelf labels describe a subject or author connection. Reading time divides a counted mirrored text by your chosen words-per-minute rate; it is an estimate, not an audiobook duration. Random passages are preserved, bounded samples of these public-domain-labelled texts, with source links and no invented printed page numbers. EPUB labels describe the specific Archive mirror; the Gutenberg formats link lets you check other editions. Save a separate Canadian reading list locally or export/import JSON; the existing general Open Library shelf is preserved.
Choose an edition on the reading desk to trace its Open Library ISBN into the cross-check view. Enter an ISBN from a printed book, compare the two catalogues, or try a book by a Canadian author.
Open Poetry to compare two poems. Search a remembered phrase in PoetryDB, use a result for A or B, and jump to the matching line. Find books opens related Project Gutenberg records by language. Try E. Pauline Johnson’s poetry and follow a collection back to Open Library to compare editions.
Open Borrow Waves to compare Seattle Public Library checkouts before and after a U.S. film or series premiere. Start with Yann Martel’s Life of Pi, switch between print and e-books or inspect the full history. Choose Find another title or Seattle borrowing on a reading desk result. Select the matching catalogue labels and set any month. Check the creator and format, since near matches can include other works. Only complete periods get a percentage change. These are Seattle checkouts. Timing alone does not explain a change.
Open Borrowed Pages to compare titles in one month. Try November 2006 in print, then switch to e-books, digital audiobooks or audio discs. Choose a title for its full history or open its rank in Chart Watch.
<!-- /coolcode:guide -->

## [Borrowed Pages](https://coolcode.ca/bookgraveyard/borrow-waves/monthly/)

Compare a handpicked shelf of 40 titles from Seattle Public Library. In [November 2006](https://coolcode.ca/bookgraveyard/borrow-waves/monthly/?month=2006-11&format=BOOK), 26 titles have print records and 22 have comparable records one year earlier. The Great Gatsby went from 14 checkouts to 36, while The Kite Runner led this shelf with 50. The scope is one library system and the selected catalogue labels.

- Biggest rises uses the absolute difference from the same month a year earlier, within one format. Books without a comparison appear last. Most checkouts orders titles by monthly count, then title. Chart Watch shares this order and the exact month, format and title ID. The CSV keeps missing comparisons blank.
- The 30 additional titles in `web/borrow-waves/settings.json` have no assumed premiere date. Both views use the same Seattle query per title. We reviewed catalogue labels for ambiguous matches and exclude specific sequels, graphic adaptations and collections. Abridged and translated editions may remain. An availability change or a label change can affect a comparison.
- Run `python3 scripts/borrow_waves.py` to refresh. Each matching record counts once regardless of its ISBN list. A failed, truncated or incomplete import preserves the last good capture. Historical loss checks run separately per format. The offline build rechecks IDs, query rules, physical and digital channels, duplicate labels, count reconciliation and dates. It generates `sources/borrowed-pages.json` for both tools. Each title maps months to positive counts or null gaps in the declared format order.

## [Borrow Waves](https://coolcode.ca/bookgraveyard/borrow-waves/)

Compare a Canadian author’s U.S. screen adaptation with checkouts in a nearby U.S. library system. [Life of Pi](https://coolcode.ca/bookgraveyard/borrow-waves/#book=pi&month=2012-11&span=12) and [Station Eleven](https://coolcode.ca/bookgraveyard/borrow-waves/#book=station&month=2021-12&span=12) are starting points. Rank the ten adaptation examples by change or later volume, select a row to inspect its months, move the marker, change formats or widen the chart. The marker month has its own count. Each comparison sums the same number of calendar months on either side, excluding that month. Showing all years changes only the plot and its CSV, not the comparison window. The CSV contains the dates, counts, marker, relative months, format and period for the visible series. It omits free text.

- [The Seattle Public Library, Checkouts by Title](https://data.seattle.gov/Community-and-Culture/Checkouts-by-Title/tmmm-ytt6) is marked Public Domain, starts in April 2005 and reports monthly checkouts by title. The [Socrata endpoint](https://data.seattle.gov/resource/tmmm-ytt6.json) serves both the saved examples and optional live searches without a key. Each example links to its original release source in the chart and to the complete query under Included catalogue labels. Limited openings may precede wide distribution or local availability. The first capture was checked December 13, 2026 and includes observations through August 2026.
- Search asks for a title phrase and filters for title text, optional creator surname and material types BOOK, EBOOK, AUDIOBOOK and SOUNDDISC. Multiple records can share title, creator, format and physical/digital channel. We sum those rows by month. A positive sum is a recorded volume, not a unique reader count, a complete count of every edition or a Canadian measure. Collection changes, closures, holds and publicity can affect circulation. This view does not estimate a film’s causal effect.
- The saved examples require a title prefix and surname and omit specified graphic adaptations and a trilogy. Missing rows stay blank even if they might represent zero. Comparisons require every month on each side to have at least one matching row. Individual formats or labels may still be incomplete. Live searches can return translations, sequels, recordings or unrelated titles. Check the labels before combining them.
- Custom searches stay in memory and leave the browser only when Search Seattle is pressed, or if you choose to follow the underlying query. Copy comparison link encodes a custom query, comparison settings and short hashes of selected labels in a URL fragment. Opening it prepares the search. Press Search Seattle again, review the checked matches and choose Plot selected records. Updated or renamed records can change the result. A saved-title link uses the latest reviewed capture. No search history is stored. Find editions pre-fills a local reading desk search. No Open Library query is made until submission.


## [Poetry](https://coolcode.ca/bookgraveyard/poetry/)

Choose **Lines of a poem** and search for Autumn. Try one result in A and another in B. The selected entry opens on its first matching line when the supplied words occur literally, ignoring case. The slider and bars use the nonblank line number. A line with a section number counts. Blank lines separate groups of lines. Word counts include sequences of Unicode letters and numbers, allowing apostrophes and hyphens within a word. These simple counts describe the supplied text and can differ from other editions. The two charts show up to sixteen consecutive lines each with one common words-per-line scale.

- Poetry data from [PoetryDB](https://poetrydb.org/), curated by The Combed Thunderclap, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The four opening poems have a separate check date. Book Graveyard adds the counts, charts and comparisons. See the [data licence](https://github.com/thundercomb/poetrydb/blob/main/DATA_LICENSE.md).
- [PoetryDB API](https://github.com/thundercomb/poetrydb) uses public GET requests without keys. A search sends a phrase, title or author on submission or preset selection. The API path has fixed fields and the output list requests title, author and line count. A live selection asks for the exact title, requires an author and title match, and checks line count to disambiguate repeated names when possible. Unresolved records stay out of the comparison. The browser holds searches and text in memory for the current page. A source link opens the provider directly.
- [Project Gutenberg CSV](https://www.gutenberg.org/ebooks/offline_catalogs.html) supplies local book discovery. The server reads only the official compressed catalogue. It retains Text entries with “poetry” in a subject or shelf. This includes criticism, translations and anthologies and can miss untagged poems. Text# identifies a Gutenberg title page. The search considers all entered words across title, contributors and subjects independently of word order and accents. Language matches any of the book’s listed language codes. A name suggestion can find different people or mentions in subject headings. Review the result and check [access conditions in your country](https://www.gutenberg.org/policy/terms_of_use.html). Try [Pauline Johnson](https://coolcode.ca/bookgraveyard/poetry/?books=Johnson+Pauline).
- The catalogue supplies eBook metadata only. We link to the original landing pages without collecting eBook text or using the Gutendex demo server, whose [operator recommends self-hosting for sustained use](https://gutendex.com/). A title or poet link to the reading desk preloads the Open Library form locally. Only pressing **Search books** contacts Open Library. This is a keyword search and does not establish an exact edition match.

## Google Books edition checks

Open [ISBN cross-check](https://coolcode.ca/bookgraveyard/google-books/) in the navigation above the main tool.

The [Google Books Volumes API](https://developers.google.com/books/docs/v1/using) checks three ISBNs for books by Canadian authors at publication. GitHub Actions reads the `GOOGLE_BOOKS_API_KEY` secret. Run `python scripts/google_books.py` with that variable to refresh. An exact match requires the supplied ISBN-13 among a returned volume's identifiers, searching the first five matches. The public file `web/sources/google-books.json` keeps the ISBN, match outcome and check time. Book Graveyard supplies its own edition labels and links to Google Books for the record and any preview.

Use `[build-only]` in the commit message for a presentation or client-only release that reuses the existing checked Google Books and poetry records. Scheduled and manual refreshes still run as usual.

For other editions, the comparison view builds an external Google Books link from the selected ISBN. A future catalogue tool can reuse the check by ISBN. The Open Library search and HathiTrust lookup keep their own results.

If an edition page fails to load, retry it or open the work directly at Open Library. A failed page change keeps the previous comparisons and navigation available. Exported search receipts preserve approximate totals and counts of omitted records when supplied.

## Sources and what the labels mean

- [Open Library Search API](https://openlibrary.org/dev/docs/api/search): requested fields are explicit and each page is limited to 12 works by default. First-publication dates come from the catalogue. Unknown dates remain unknown. Search hits with missing or legacy non-work IDs are omitted and counted visibly; the provider's total still includes them, and the original search link exposes the complete source page.
- [Works and Editions API](https://openlibrary.org/dev/docs/api/books): the user opens one work at a time, in pages of 20 editions. **Compare editions** compares catalogue fields, not book text.
- [Search access labels](https://openlibrary.org/search/howto): `public` becomes **Readable copy listed**; `borrowable` becomes **Borrowing listed**; `no_ebook` becomes **Catalogue record**; `printdisabled` becomes **Restricted access**. These are work-level indexed observations, not a promise that a particular edition can be downloaded today.
- [Catalogue licensing](https://openlibrary.org/developers/licensing) and [using the data](https://openlibrary.org/help/faq/using): catalogue metadata is openly reusable; existing rights may apply to contributions and book contents. The general catalogue republishes bibliographic metadata. The Canadian shelf also includes short, attributed passage samples from specifically identified public-domain-labelled mirrors. It does not infer rights from age. Follow the original record to confirm access and rights in your jurisdiction.

No Gutendex demonstration service, proxies, automatic visitor book downloads or book-cover requests are used. Public-domain and borrowable reading links stay on the original Open Library record so current availability can be checked there.

## API registration and traffic

Open Library metadata reads need **no key or login**. The owner should complete **Registering Your Application** on [Open Library's current API page](https://openlibrary.org/developers/api). The provider asks for this use-case registration; it is separate from a visitor account needed for some borrowing. No form has been submitted on the owner's behalf.

Suggested application description for the form:

> Book Graveyard is a free, open-source personal book-discovery tool at https://coolcode.ca/bookgraveyard/ (source: https://github.com/jsdyer/bookgraveyard). Visitors request title, author or subject searches and compare two edition records. We link back to Open Library for reading and current availability. The app requests only a bounded page at a time, caches responses within the tab for 15 minutes, and spaces API calls at least 1.2 seconds apart. There is no autocomplete crawl, scheduled bulk collection, redistribution of book files or commercial data resale. A manually refreshed opening example uses one search request and at most one edition-page request. Expected launch traffic is small but not yet measured. The browser sends ordinary browser identification; our manual collector identifies BookGraveyard and its public project URL. Please advise if you prefer another identification method for direct browser requests.

Use your preferred contact email in their form; it is not a GitHub secret and is not required in this static page. If the provider requests an identified collector, you may deliberately set `refreshUserAgent` to `BookGraveyard/1.0 (your-contact-address)`; doing so sends that contact value to Open Library. The supplied configuration contains the public app URL only.

[Documented limits](https://openlibrary.org/developers/api), reviewed December 12, 2026. Unidentified requests default to **1 per second**, identified requests with application name/contact **3 per second**. This app deliberately stays below the lower limit. Browsers do not reliably permit an application-controlled User-Agent. Reading desk and ISBN requests share the 1.2-second default gap. HTTP 429 pauses new requests for at least one minute or longer if Retry-After says so. Retry is manual. The views coordinate through Web Locks and store two timing values under `coolcode:bookgraveyard:open-library-time` without search details. Where these features are unavailable, each page still spaces its own requests. Responses stay in page memory. This limit cannot coordinate separate devices or browsers. If traffic grows beyond personal discovery use, coordinate with Open Library and use their data dumps for a locally hosted index instead of harvesting the API.

## Expand or customize

### Borrow Waves

Add an object to the examples array in web/borrow-waves/settings.json using a unique lowercase id, title, author, surname, month (YYYY-MM), release label and HTTPS source documenting that U.S. month. Optional exclude strings remove misleading title matches. Change rowLimit and timeoutSeconds there for both the collector and browser. Each query requests one extra row to detect truncation. If over the limit, narrow the title or supply a surname. Run the following commands from the repository root.

    python3 scripts/borrow_waves.py
    node --test tests/*.test.mjs
    python3 -m unittest discover -s tests -v
    python3 scripts/build.py
    python3 tests/browser_smoke.py

Review the labels and counts in web/sources/borrow-waves.json and commit the settings and capture together to main. The existing Pages workflow tests, builds and publishes on push, checks the examples monthly on the third at 10:23 UTC and supports an immediate refresh via Run workflow on main. Empty, truncated or invalid responses, missing historical months and a drop exceeding 10% in previously observed totals leave the earlier file in place. A failed Seattle check allows the other views to publish with the previous dated capture. The job retains validated captures in Git. [Borrow Waves status](https://coolcode.ca/bookgraveyard/sources/borrow-waves-status.json) reports checked_at in UTC and the saved title count. A deployment does not advance the successful check date.

### Poetry and the reading desk

Edit `web/poetry/settings.json` to add a search like `["author","Christina Rossetti"]` to `examples` or a subject string to `books`. Choose a positive `pageSize`, a request timeout in milliseconds and the catalogue refresh age in days. To update the saved poems, set at least two unique `[author,title]` entries in `opening` and run `python3 scripts/poetry_shelf.py --examples`. To update the book shelf only, run `python3 scripts/poetry_shelf.py`. Review the dated source file, use the checks below and publish on main.

The [Pages workflow](.github/workflows/pages.yml) refreshes the official Gutenberg poetry catalogue on the third of each month at 10:23 UTC. **Run workflow** on main performs the same refresh immediately. A regular push also requests the catalogue if the saved copy is at least seven days old by default. Google Books still runs for main pushes and manual runs. Monthly runs skip it. PoetryDB searches always run on request. The saved opening poems keep their recorded date until deliberately changed.

An unsuccessful download, an invalid record or a drop of more than 10 percent in catalogue size leaves the dated capture intact. Scheduled and manual runs fail visibly in this case. A normal push can publish unrelated changes using the previous validated catalogue. Successful updates go into Git history. The [freshness record](https://coolcode.ca/bookgraveyard/sources/poetry-status.json) reports `checked_at` in UTC and `records` from the published shelf. Deployment alone does not change this timestamp. The central watchdog can verify the timestamp without downloading books. A [weekly schedule guard](.github/workflows/schedule-guard.yml) renews these two workflows and preserves manual disables.


`web/config.json` is the source of defaults. Example additional starting point:

```json
{"label":"Early radio","query":"radio","field":"subject","from":"1880","to":"1940","access":"any","sort":"old"}
```

Add it to `presets`; there is no fixed-count assumption. Changing presets alone needs only a build and publication. `defaultSearch` controls the real opening example; refresh that capture when changing it. `pageSize` and `editionPageSize` accept 1–50; keep modest defaults. `requestGapMs` must stay at least 1100. Adjust `timeoutMs`, `cacheMinutes`, `maxShelfItems` and `maxImportBytes` within the documented code validators. `source` is intentionally restricted to the supported Open Library API rather than becoming an arbitrary URL fetcher.

```sh
python3 scripts/refresh_data.py  # Two bounded requests at most; no key
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The collector prints the requested URLs, checks JSON and required arrays, and replaces the retained capture only after both responses validate. A failure leaves the prior capture untouched. Every capture carries UTC retrieval time and source URL; retrieved time is not a book publication date. Refresh is manual, with no scheduled polling. Git retains earlier committed opening captures; exported visitor receipts are independent copies.

Commit reviewed source/config/data changes to `main`; `.github/workflows/pages.yml` checks the app, builds it offline, runs its browser smoke check and deploys the `dist/` directory to GitHub Pages. Do not commit `dist/` or add a CNAME. The CoolCode routing list is managed separately.

## Privacy and testing

Searching sends the query, selected field, first-year range, access filter and sort to Open Library. An edition lookup sends the selected work ID. A linked ISBN pre-fills the form. Submitting it adds the ISBN to the address and sends it to Open Library. No search is sent on initial page load. Import, reading shelf and comparison run in the browser; shelf storage is opt-in under `coolcode:bookgraveyard:shelf`. Removing the checkbox deletes that stored shelf. JSON imports validate their shape and Open Library IDs; rendered records use `textContent`, and links are constructed from validated IDs. CSV values are quoted and formula-like values are escaped. CoolCode's standard page metrics script remains separate from the app's input handling.

The normal build needs Python's standard library and Node for tests, without runtime package dependencies. `tests/browser_smoke.py` is run by CI using the pinned browser-test requirements; it covers a project subpath, arbitrary live-query request construction (with deterministic responses), errors preserving results, comparing editions, shelf export/import and mobile overflow. Stubbed browser tests do not prove future provider availability; check a real arbitrary query after publishing.

## Canadian shelves and text samples

Edit `web/canadian-config.json` to add selected Archive Gutenberg mirror IDs and corresponding Gutenberg numbers, region descriptions and shelf labels. Region can describe the author connection or the work’s subject; those are not interchangeable. Add general arbitrary author/BC/NS subject shortcuts to `web/config.json` independently.

Run `python3 scripts/refresh_canadian.py` manually. It requires the mirror’s explicit `NOT_IN_COPYRIGHT`/`US` metadata, fetches one text per configured book, counts approximate words and retains at most 24 passages of 65–160 words per work. It replaces the collection only after all records validate. The original source and retrieval date remain attached. No scheduled full-text downloading is introduced. Source metadata describes US public-domain status; confirm applicable rights elsewhere. Old text can contain prejudices and OCR errors.

EPUB availability is read from the exact mirror’s file list, never inferred from a filename or another edition. The stable Gutenberg record link offers its current formats; those may differ from the mirror. Our source check found Gutenberg’s website returning503 from this environment, so Gutenberg download availability is deliberately not labelled verified. The Archive text mirrors were fetched successfully.

Canadian-list book IDs persist only when Save is chosen, under `coolcode:bookgraveyard:canadian-list`, separate from the older general shelf. JSON import/export includes only IDs; no passage or visitor query is uploaded. The random button chooses among filtered sample passages. A fragment such as #book=legendsofvancouv03478gut&sample=1 identifies a sample in this edition. A future refresh can change its wording or order. Update the example links in web/index.html when retiring a featured book.

An optional `epubCatalogue` can identify a reviewed Standard Ebooks publication page. The collector checks that it currently offers an EPUB link, and the UI labels it as a separate edition. It never treats that EPUB as the same text/word count or a verified download of the Archive mirror.

### Potential publisher data

**BiblioShare access, reviewed December 16, 2026.** Book Graveyard makes no BiblioShare requests and stores no BiblioShare records. [BookNet Canada’s service page and waitlist](https://booknetcanada.ca/bibliographic-data-distribution/) describe the pause on new token requests during redevelopment. Review the new service and confirm access before adding lookups. A waitlist entry or token alone does not authorize a retained index. [BookNet’s terms](https://booknetcanada.ca/biblioshare-web-services-terms-of-service/) require explicit written consent for harvesting or indexing. Confirm retention and public display rights before including any sample records.

BiblioShare covers books for the Canadian market. Availability or pricing in Canada cannot establish that an author is Canadian, and older or international editions may be missing. Keep author connections, subject, publication location and sales market distinct.

## HathiTrust linked copies

The [Bibliographic API](https://www.hathitrust.org/member-libraries/resources-for-librarians/data-resources/bibliographic-api/) accepts ISBN, OCLC, LCCN, volume ID and catalogue record number. This is an identifier lookup, not a title/keyword search. Compare an Open Library edition, then choose **Find digitized copies at HathiTrust**, or use the separate identifier form. Inspect titles/editions before assuming two records describe the same publication.

Only the selected identifier is sent to `catalog.hathitrust.org`; no lookup occurs on page load. Requests are on demand, bounded to one at a time with a short gap, a 25-second timeout, a one-minute pause after HTTP429, and a 30-response tab cache. No key, JSONP script or proxy is used. The documented endpoint supplies CORS headers; if it is unavailable, prior results remain and the source-response link is available. `usRightsString` is shown as a **US access label**, not a guarantee of Canadian access or unrestricted downloads. The source update date and our check date remain separate.

There are no new scheduled collectors or credentials for this addition. The existing Canadian shelf collector and original Open Library saved receipts are unchanged.
