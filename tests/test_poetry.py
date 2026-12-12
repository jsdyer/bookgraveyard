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
