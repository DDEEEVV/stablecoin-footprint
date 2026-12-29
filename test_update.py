import json
import unittest
from unittest.mock import patch
from datetime import date, timedelta
import update


class SnapshotTests(unittest.TestCase):
    def test_contract(self):
        data = json.loads((update.ROOT / "snapshot.json").read_text())
        dates = list(map(date.fromisoformat, data["dates"]))
        self.assertEqual(len(dates), 366)
        self.assertTrue(all(b-a == timedelta(days=1) for a,b in zip(dates, dates[1:])))
        self.assertEqual(list(data["series"]), update.SERIES)
        for series in data["series"].values():
            self.assertEqual(len(series), len(dates))
            self.assertTrue(all(0 < v < float("inf") for v in series))

    def test_incomplete_response(self):
        with patch.object(update, "fetch", return_value={}):
            with self.assertRaisesRegex(ValueError, "Missing"):
                update.build(date(2026, 12, 28))
