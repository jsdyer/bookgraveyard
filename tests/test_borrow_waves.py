from datetime import datetime
import json
import unittest
from urllib.parse import urlsplit, parse_qs

from scripts.borrow_waves import SETTINGS, TARGET, collect, refresh, endpoint, totals

NEW = dict(id='another', title="A Reader's Test", author='Another Writer', surname='Writer',
           source='https://example.org/film', release='Film', month='2020-01', exclude=['anthology'])
SAMPLE = dict(checkoutyear='2020',checkoutmonth='1',checkouts='5',title=NEW['title'],
              creator='Writer, Another', materialtype='BOOK', usageclass='Physical')


class CheckoutTests(unittest.TestCase):
    def test_rows_roll_up_by_month_without_conflating_formats_authors_or_related_works(self):
        rows = [SAMPLE, SAMPLE, dict(SAMPLE,materialtype='EBOOK',usageclass='Digital'),
                dict(SAMPLE,creator='Other Name'),dict(SAMPLE,title='About '+NEW['title']),
                dict(SAMPLE,title=NEW['title']+'s'),dict(SAMPLE,title=NEW['title']+' anthology')]
        groups = collect(NEW, rows, 10)
        self.assertEqual(len(groups),2)
        self.assertEqual(totals(groups),{'2020-01':15})

    def test_extension_and_query(self):
        result = refresh(dict(examples=[NEW],rowLimit=50),{},lambda url:[SAMPLE])
        self.assertEqual(result['books'][0]['groups'][0]['title'], NEW['title'])
        args = parse_qs(urlsplit(result['books'][0]['query']).query)
        self.assertEqual(args['$limit'],['51'])
        self.assertIn("READER''S",args['$where'][0])

    def test_reject_partial_captures(self):
        prev=refresh(dict(examples=[NEW],rowLimit=5),{},lambda url:[SAMPLE])
        for rows in ([], [dict(SAMPLE,checkoutmonth='13')], [dict(SAMPLE,checkouts='-1')], [SAMPLE]*6,
                     [dict(SAMPLE,checkoutmonth='2')], [dict(SAMPLE,checkouts='2')]):
            with self.subTest(rows=rows),self.assertRaises(ValueError):
                refresh(dict(examples=[NEW],rowLimit=5),prev,lambda url:rows)

    def test_saved_examples_have_reviewed_queries_and_real_months(self):
        data = json.loads(TARGET.read_text())
        settings = json.loads(SETTINGS.read_text())
        self.assertIsNotNone(datetime.fromisoformat(data['checked_at']).tzinfo)
        self.assertEqual([x['id'] for x in data['books']],[x['id'] for x in settings['examples']])
        for book in data['books']:
            self.assertEqual(book['query'],endpoint(book,settings['rowLimit']))
            self.assertGreater(len(totals(book['groups'])),0)
