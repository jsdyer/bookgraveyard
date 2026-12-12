import unittest
from scripts.google_books import EDITIONS, exact_match


class ExactEditions(unittest.TestCase):
    def test_checks_edition_identifier(self):
        isbn = next(iter(EDITIONS))
        result = {"kind": "books#volumes", "totalItems": 1, "items": [{"volumeInfo": {
            "industryIdentifiers": [{"type": "ISBN_13", "identifier": isbn}]}}]}
        self.assertTrue(exact_match(result, isbn))
        self.assertFalse(exact_match(result, "9780553213133"))
        self.assertFalse(exact_match({"kind": "books#volumes", "totalItems": 0}, isbn))
        with self.assertRaises(ValueError):
            exact_match({"error": {}}, isbn)
