import io
import unittest
from scripts.poetry_shelf import catalogue


class ShelfTest(unittest.TestCase):
    header = 'Text#,Type,Title,Language,Authors,Subjects,Bookshelves\n'
    row = '101,Text,Test,en; fr,Smith,poetry,\n'

    def test_text_only_with_subject_or_shelf(self):
        source = self.header+self.row+'102,Image,Photo,en,Smith,Poetry,\n103,Text,Test2,en,,,Category: Poetry\n104,Text,Poetry,en,,,\n'
        rows = catalogue(io.StringIO(source))
        self.assertEqual([r[0] for r in rows], [101,103])
        self.assertEqual(rows[0][3], ['en','fr'])

    def test_reject_empty_and_duplicate(self):
        for source in (self.header,self.header+self.row+self.row):
            with self.assertRaises(ValueError):
                catalogue(io.StringIO(source))


class RefreshTest(unittest.TestCase):
    def test_ordinary_publication_and_monthly_refresh(self):
        import gzip
        import json
        import tempfile
        from datetime import datetime, timezone
        from pathlib import Path
        from unittest.mock import patch
        from scripts import poetry_shelf
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'poetry.json'
            data = {'checked': datetime.now(timezone.utc).isoformat(), 'books': [[1]], 'poems': ['example']}
            target.write_text(json.dumps(data))
            original = target.read_bytes()
            payload = gzip.compress((ShelfTest.header + ShelfTest.row).encode())
            with patch.object(poetry_shelf, 'TARGET', target), patch.object(poetry_shelf, 'download', return_value=payload) as get:
                with patch('sys.argv', ['poetry_shelf.py', '--due']):
                    poetry_shelf.main()
                get.assert_not_called()
                self.assertEqual(original, target.read_bytes())
                with patch('sys.argv', ['poetry_shelf.py']):
                    poetry_shelf.main()
                get.assert_called_once_with(poetry_shelf.URL)
                current = json.loads(target.read_text())
                self.assertEqual(current['books'][0][0], 101)
                self.assertEqual(current['poems'], ['example'])
                for bad in (b'bad gzip', gzip.compress(ShelfTest.header.encode())):
                    get.return_value = bad
                    with patch('sys.argv', ['poetry_shelf.py']), self.assertRaises((ValueError, OSError)):
                        poetry_shelf.main()
                    self.assertEqual(json.loads(target.read_text()), current)
