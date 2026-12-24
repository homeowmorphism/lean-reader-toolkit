"""Verify the public authoring entry point with a single independent Mathlib definition."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from writer import write_editor


class CatalogTests(unittest.TestCase):
    def setUp(self):
        entry = json.loads(Path(__file__).with_name('source.json').read_text())['Nat.Prime']
        self.p = dict(key='prime', title='Prime numbers', url=entry['source'],
                      code=entry['code'], status='Checked')
        self.excerpts = {self.p['url']: entry['code']}
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'writer.html'

    def test_standalone(self):
        write_editor(self.path, [self.p], self.excerpts)
        page = self.path.read_text()
        payload = page.split('id="resources">', 1)[1].split('</script>', 1)[0]
        data = json.loads(payload)
        self.assertEqual(data['library'], [dict(self.p, status='Source excerpt', options=[])])
        self.assertEqual(data['sample'], '')

    def test_wrong_source(self):
        with self.assertRaisesRegex(ValueError, 'original excerpt'):
            write_editor(self.path, [dict(self.p, code='theorem foo')], self.excerpts)
        self.assertFalse(self.path.exists())

    def test_wrong_suggestion(self):
        bad = dict(self.p, options=[dict(quote='does_not_exist')])
        with self.assertRaisesRegex(ValueError, 'missing'):
            write_editor(self.path, [bad], self.excerpts)

    def test_duplicate(self):
        with self.assertRaisesRegex(ValueError, 'one catalog entry'):
            write_editor(self.path, [self.p, self.p], self.excerpts)
