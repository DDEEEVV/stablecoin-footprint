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

    def test_peg_panel(self):
        data=json.loads((update.ROOT/'snapshot.json').read_text())
        self.assertEqual(len(data['market']),366)
        self.assertEqual(set(data['coins']),set(update.COINS))
        for coin in data['coins'].values():
            for key in ('units','prices'):
                self.assertEqual(len(coin[key]),366)
                self.assertGreater(coin[key][-1],0)
                self.assertTrue(all(v is None or v>0 for v in coin[key]))
            self.assertTrue(set(coin['networks']).issubset(update.SERIES))

    def test_duplicate_observation(self):
        d=date(2026,1,1)
        with self.assertRaises(ValueError):
            update.indexed([{'date':1767225600}]*2,d,d)

    def test_offline_copy_matches(self):
        payload=(update.ROOT/'offline.js').read_text().strip()
        raw=payload.removeprefix('window.footprintSnapshot=').removesuffix(';')
        self.assertEqual(json.loads(raw),json.loads((update.ROOT/'snapshot.json').read_text()))
