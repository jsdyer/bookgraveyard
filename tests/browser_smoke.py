"""CI browser checks: bounded catalogue requests, comparison, saved receipts and mobile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import shutil
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / 'browser-checks'
    screenshots.mkdir(exist_ok=True)
    seed = json.loads((ROOT/'web/data/opening.json').read_text())
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT/'dist', Path(temporary)/'bookgraveyard')
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={'width': 1280, 'height': 1000})
                errors, requests = [], []
                fail = {'value': False}
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.route('**/assets/tool-metrics.js', lambda route: route.fulfill(body='', content_type='text/javascript'))

                def source(route):
                    requests.append(route.request.url)
                    if fail['value']:
                        route.fulfill(status=503, content_type='application/json', body='{}', headers={'Access-Control-Allow-Origin':'*'})
                    elif '/editions.json' in route.request.url:
                        route.fulfill(json={**seed['editions'][0]['data'], 'size': 120}, headers={'Access-Control-Allow-Origin':'*'})
                    else:
                        payload = json.loads(json.dumps(seed['search']))
                        payload['docs'][0]['title'] = '<img src=x onerror=alert(1)> Test metadata'
                        route.fulfill(json=payload, headers={'Access-Control-Allow-Origin':'*'})

                page.route('https://catalog.hathitrust.org/api/**', lambda route: route.fulfill(json={'records': {'1': {'titles': ['Digitized test volume'], 'recordURL': 'https://catalog.hathitrust.org/Record/000000001'}}, 'items': [{'fromRecord': '1', 'itemURL': 'https://babel.hathitrust.org/cgi/pt?id=mdp.1', 'usRightsString': 'Full View', 'rightsCode': 'pd', 'orig': 'Test institution', 'lastUpdate': '20260101'}]}, headers={'Access-Control-Allow-Origin':'*'}))
                page.route('https://openlibrary.org/**', source)
                page.goto(f'http://127.0.0.1:{server.server_port}/bookgraveyard/')
                page.locator('#results .book-card').first.wait_for()
                # Assert source text: the caption is visually uppercased by CSS.
                assert 'Retained opening search' in page.locator('#capture-label').text_content()
                assert len(requests) == 0, 'Page load must not query the provider'
                initial_count = page.locator('#results .book-card').count()
                page.locator('#canadian-books article').first.wait_for()
                page.get_by_role('link',name='Legends of Vancouver',exact=True).first.click()
                page.get_by_role('button',name='Next passage').click()
                page.wait_for_url('**#book=legendsofvancouv03478gut&sample=2')
                page.reload()
                # Reload can finish before the Canadian shelf fetch resolves.
                # Wait for the restored UI and verify the actual passage as well.
                restored = page.locator('#canadian-passage')
                expect(restored).to_contain_text('Sample 2 of')
                books = json.loads((ROOT/'web/data/canadian.json').read_text())['books']
                book = next(b for b in books if b['id'] == 'legendsofvancouv03478gut')
                expect(restored.locator('blockquote')).to_have_text(book['passages'][1]['text'])
                page.get_by_role('button',name='Close passage').click()
                page.locator('#canadian-order').select_option('short')
                assert 'Legends of Vancouver' in page.locator('#canadian-books article').first.inner_text()
                page.locator('#canadian-more').click()
                assert page.locator('#canadian-books article').count() > 6
                page.locator('#canadian-group').select_option('Nova Scotia')
                assert page.locator('#canadian-books article').count() > 0
                page.locator('#canadian-random').click()
                assert len(page.locator('#canadian-passage blockquote').inner_text()) > 100
                page.get_by_role('button',name='Save to Canadian list',exact=True).first.click()
                page.locator('#canadian-saved').check()
                assert page.locator('#canadian-books article').count() == 1
                page.locator('#canadian-speed').fill('300')
                assert '300 words/minute' in page.locator('#canadian-books').inner_text()
                page.locator('#canadian-group').select_option('')
                page.locator('#canadian-saved').uncheck()
                page.locator('#query').fill('papermaking')
                page.locator('#field').select_option('subject')
                page.locator('#search').click()
                page.wait_for_function("document.querySelector('#capture-label').textContent.startsWith('Live search')")
                assert 'subject=papermaking' in requests[-1]
                assert page.locator('#results .book-card').count() == initial_count
                assert page.locator('#results .book-card img').count() == 0
                assert '<img src=x' in page.locator('#results .book-card h3').first.text_content()
                page.get_by_role('button', name='+ Your shelf', exact=True).first.click()
                assert page.locator('#shelf-count').text_content() == '1'
                with page.expect_download() as saved:
                    page.locator('#export-shelf').click()
                shelf_path = Path(temporary)/'shelf.json'
                saved.value.save_as(shelf_path)
                assert json.loads(shelf_path.read_text())['kind'] == 'shelf'
                page.locator('#clear-shelf').click()
                page.locator('#import').set_input_files(shelf_path)
                page.wait_for_function("document.querySelector('#shelf-count').textContent==='1'")
                page.locator('#remember').check()
                assert page.evaluate("localStorage.getItem('coolcode:bookgraveyard:shelf') !== null")
                page.locator('#remember').uncheck()
                assert page.evaluate("localStorage.getItem('coolcode:bookgraveyard:shelf') === null")
                comparison_key = seed['editions'][0]['work'].split('/')[-1]
                page.locator('#results .book-card').filter(has_text=comparison_key).get_by_role('button', name='Compare editions', exact=True).click()
                page.locator('.edition-option').first.wait_for()
                page.locator('.edition-option input').nth(0).check()
                page.locator('.edition-option input').nth(1).check()
                assert page.locator('#comparison article').count() == 2
                # Use a different work so pagination uses the mocked multi-page source.
                page.locator('#results .book-card').filter(has_not_text=comparison_key).get_by_role('button', name='Compare editions', exact=True).first.click()
                page.locator('.edition-option input').first.check()
                other_key = page.locator('#work-source').get_attribute('href')
                assert comparison_key not in other_key
                fail['value'] = True
                page.locator('#editions-next').click()
                page.locator('#edition-retry').wait_for()
                assert page.locator('#editions-next').is_enabled()
                assert page.locator('#comparison article').count() == 1
                assert other_key == page.locator('#work-source').get_attribute('href')
                fail['value'] = False
                page.locator('#edition-retry').click()
                page.wait_for_function("document.querySelector('#editions-page').textContent==='Edition page 2'")
                assert page.locator('#edition-retry').is_hidden()
                page.locator('#close-editions').click()
                page.locator('#hathi-type').select_option('oclc')
                page.locator('#hathi-id').fill('424023')
                page.locator('#hathi-submit').click()
                page.locator('#hathi-results article').first.wait_for()
                assert 'US access label: Full View' in page.locator('#hathi-results').inner_text()
                fail['value'] = True
                page.locator('#query').fill('different failure query')
                page.locator('#search').click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Previous results are unchanged')")
                assert page.locator('#results .book-card').count() == initial_count
                page.screenshot(path=str(screenshots/'desktop.png'), full_page=True)
                page.set_viewport_size({'width':390,'height':844})
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.set_viewport_size({'width':320,'height':740})
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                assert page.locator('.hero h1 em').evaluate('e=>e.getBoundingClientRect().right <= window.innerWidth - 16')
                page.screenshot(path=str(screenshots/'mobile.png'), full_page=True)
                # Poetry loads its saved examples locally, including the book shelf.
                sample = json.loads((ROOT/'web/sources/poetry.json').read_text())
                hits = []
                def poems(route):
                    hits.append(route.request.url)
                    if '/lines/no-result/' in hits[-1]:
                        route.fulfill(json={'status': 404}, headers={'Access-Control-Allow-Origin':'*'})
                    elif '/lines/' in hits[-1]:
                        route.fulfill(json=[{'author':'Author', 'title':'A <img src=x>', 'linecount':2}], headers={'Access-Control-Allow-Origin':'*'})
                    else:
                        route.fulfill(json=[{'author':'Author','title':'A <img src=x>','lines':['First','Snow at dusk']}], headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://poetrydb.org/**', poems)
                page.locator('.tool-views a[href="./poetry/"]').click()
                page.locator('#pair article').first.wait_for()
                assert page.locator('#pair article').count() == 2
                assert not hits
                page.locator('#pair article input').first.press('ArrowRight')
                assert 'Line 2 of ' in page.locator('#pair article').first.inner_text()
                page.locator('#pair article button').first.click()
                assert page.inner_text('#poem-title') == sample['poems'][0]['title']
                page.keyboard.press('Escape')
                page.click('#books-tab')
                page.fill('#query','Johnson Pauline')
                page.select_option('#language','en')
                assert 'Flint and Feather' in page.inner_text('#titles')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                assert not hits
                page.click('#poems-tab')
                page.select_option('#field','lines')
                page.fill('#words','snow')
                page.click('#search button')
                expect(page.locator('#results')).to_contain_text('A <img src=x>')
                assert not page.locator('#results h3 img').count()
                page.locator('#results article button').first.click()
                expect(page.locator('#pair article blockquote').first).to_have_text('Snow at dusk')
                assert len(hits)==2
                page.fill('#words','no-result')
                page.click('#search button')
                expect(page.locator('#message')).to_contain_text('0 results')
                assert 'Snow at dusk' in page.inner_text('#pair')
                page.locator('#pair a').first.click()
                expect(page.locator('#query')).to_have_value('Author')
                assert page.input_value('#field')=='author'
                assert page.url.endswith('#poet=Author')
                # A shared ISBN link never queries a third party until submitted.
                lookups=[]
                def edition(route):
                    lookups.append(route.request.url)
                    route.fulfill(status=429 if len(lookups)>1 else 200,
                                  headers={'Access-Control-Allow-Origin': '*'},
                                  json={'isbn_13':['9780385490818'], 'title':'A test book'})

                page.route('https://openlibrary.org/isbn/**',edition)
                page.goto(f'http://127.0.0.1:{server.server_port}/bookgraveyard/google-books/?isbn=9780385490818')
                expect(page.locator('#isbn-input')).to_have_value('9780385490818')
                assert not lookups
                page.locator('#isbn-form button').click()
                expect(page.locator('#edition-title')).to_have_text('A test book')
                page.locator('#isbn-form button').click()
                expect(page.locator('#edition-title')).to_have_text('A test book')
                assert len(lookups)==1
                page.fill('#isbn-input','9780553213133')
                page.locator('#isbn-form button').click()
                expect(page.locator('#isbn-state')).to_contain_text('slow down')
                page.locator('#isbn-form button').click()
                expect(page.locator('#isbn-state')).to_contain_text('slow down')
                assert len(lookups)==2
                assert page.locator('#edition-links a').count()==2
                # Borrow Waves uses a local capture until the visitor submits a Seattle query.
                seattle=[]
                def checkouts(route):
                    seattle.append(route.request.url)
                    if len(seattle)>1:
                        route.fulfill(status=429,headers={'Access-Control-Allow-Origin':'*'})
                        return
                    row=dict(title='Another work <b>text</b>',creator='Another author',checkoutyear='2018',
                             checkoutmonth='5',materialtype='BOOK',usageclass='Physical',checkouts='12')
                    route.fulfill(json=[row,dict(row,creator='Different author',checkouts='4')],
                                  headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://data.seattle.gov/**',checkouts)
                page.locator('.tool-views a[href="../borrow-waves/"]').click()
                page.wait_for_selector('#chart svg')
                assert not seattle
                expect(page.locator('#title')).to_have_text('Life of Pi')
                assert page.locator('#data tr').count()==25
                page.locator('#scrub').press('ArrowRight')
                assert 'Dec 2012' in page.inner_text('#reading')
                page.select_option('#books','station')
                page.select_option('#format','BOOK')
                page.select_option('#span','6')
                assert page.locator('#data tr').count()==13
                page.click('#extent')
                assert page.locator('#data tr').count()>13
                page.click('#table-view summary')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.screenshot(path=str(screenshots/'borrow-mobile.png'))
                page.set_viewport_size({'width':1280,'height':920})
                page.locator('#ranks button').first.click()
                assert page.input_value('#format')==''
                assert not seattle
                page.screenshot(path=str(screenshots/'borrow-compare.png'))
                page.locator('.tool-views a[href="./monthly/"]').click()
                page.click('#vintage')
                expect(page.locator('#year')).to_have_value('2006')
                expect(page.locator('#coverage')).to_contain_text('titles have a record')
                assert page.locator('#shelf a:first-child').count() >= 20
                assert 'month=2006-11&format=BOOK' in page.locator('#watch').get_attribute('href')
                page.set_viewport_size({'width':320,'height':800})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.select_option('#format','AUDIOBOOK')
                page.select_option('#order','count')
                assert page.locator('#shelf a:first-child').count()>0
                with page.expect_download() as download:
                    page.click('#download')
                assert download.value.suggested_filename=='seattle-2006-11-AUDIOBOOK.csv'
                page.click('#vintage')
                title=page.locator('#shelf a:first-child').first.inner_text()
                page.locator('#shelf a:first-child').first.click()
                expect(page.locator('#title')).to_have_text(title)
                expect(page.locator('#marker')).to_have_value('2006-11')
                expect(page.locator('#format')).to_have_value('BOOK')
                assert page.locator('#ranks button').count()==10
                page.click('#related-month')
                expect(page.locator('#headline')).to_have_text(title)
                assert '&book=' in page.locator('#watch').get_attribute('href')
                assert not seattle
                page.set_viewport_size({'width':1280,'height':920})
                page.goto(f'http://127.0.0.1:{server.server_port}/bookgraveyard/borrow-waves/#q=Another+work&month=2018-05')
                expect(page.locator('#words')).to_have_value('Another work')
                assert not seattle
                page.click('#find')
                expect(page.locator('#choices label')).to_have_count(2)
                assert not page.locator('#choices b').count()
                page.locator('#choices input').first.check()
                page.click('#apply')
                expect(page.locator('#during')).to_have_text('12')
                expect(page.locator('#before')).to_have_text('—')
                page.click('#toggle')
                page.click('#find')
                expect(page.locator('#result')).to_contain_text('slow down')
                expect(page.locator('#during')).to_have_text('12')
                assert not errors, errors
                browser.close()
            print('Browser checks passed: retained data, arbitrary search, preserved errors, editions, shelf export/import, borrowing comparisons and mobile')
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
