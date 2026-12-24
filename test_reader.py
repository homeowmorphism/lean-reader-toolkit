"""Run with python3 -B -m unittest. Uses a local test fixture and no network."""
import json
from pathlib import Path
import unittest
import subprocess
import sys
from lean_reader import bundle, declaration, line_range, mark_proofs, opener, panel, parallel, source_slice
from lean_reader.index import discover

base = 'https://github.com/example/test/blob/' + 'a'*40 + '/Example.lean'
url = base+'#L2-L3'
source = "-- header\ndef twice (x : Nat) :=\n  x + x\n\n"
items = {'two': dict(title='Twice', hint='Add x to itself', sections=[('Definition',url)])}
code = {url: 'def twice (x : Nat) :=\n  x + x'}


class ReaderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build = Path(__file__).resolve().with_name('build.py')
        cls.page = subprocess.check_output([sys.executable, '-B', build, '--stdout']).decode('utf-8')

    def test_excerpt(self):
        self.assertEqual(source_slice(source, url), code[url])
        self.assertEqual(line_range(url), (2,3))
        self.assertEqual(declaration(source, url)['source'], url)
        for u in [base+'#L3-L2', base+'#L0-L1', base+'#L3-L9', url.replace('a'*40,'main'), 'javascript:noop()']:
            with self.assertRaises(ValueError):
                source_slice(source, u)

    def test_discovery(self):
        self.assertEqual(discover({base:source},code), {'twice':declaration(source,url)})
        self.assertFalse(discover({base:source},code,skip={'twice'}))
        with self.assertRaises(ValueError):
            discover({base:source},{url:'def somethingElse'})
        other = base.replace('Example','Another')
        with self.assertRaises(ValueError):
            discover({base:source,other:source},{**code,other+'#L2-L3':code[url]})

    def test_markup(self):
        self.assertIn('data-word="0"',mark_proofs('{{two|~^0^Twice^~ a number}}',items))
        self.assertIn('aria-expanded="false"',opener('two'))
        self.assertNotIn('Source index',panel())
        self.assertIn('Source index',panel('sources.html#files'))
        for bad in ['javascript:alert()', '//example.org/file']:
            with self.assertRaises(ValueError):
                panel(bad)
        with self.assertRaises(ValueError):
            mark_proofs('{{oops|a}}',items)

    def test_parallel(self):
        html = parallel('{Twice} {x}', '{twice} {x}', ['definition','input'])
        self.assertEqual(html.count('data-pair="1"'),2)
        with self.assertRaises(ValueError):
            parallel('{one}', '{one} {two}', ['one'])

    def test_validation(self):
        for invalid in [dict(aliases={'x':'absent'}), dict(symbols={'x':{'source':url,'code':''}})]:
            with self.assertRaises(ValueError):
                bundle(items,code,invalid)
        with self.assertRaises(ValueError):
            bundle(items,{})
        with self.assertRaises(ValueError):
            bundle({'two':dict(items['two'],gloss=[('xx','not present')])},code)
        self.assertNotIn('</script>',bundle(items,{url:'-- </script>\n'+code[url]}))

    def test_linked_sentence(self):
        from lean_reader import linked_sentence
        topics = {'cyclic': {'gloss': [('p.Prime', 'prime'), ('IsSimpleGroup', 'simple')]}}
        text = '<C> of prime order is simple.'
        links = {'simple': 'IsSimpleGroup', 'prime order': 'p.Prime'}
        html = linked_sentence('cyclic', text, links, topics)
        self.assertIn('&lt;C&gt;', html)
        self.assertIn('data-word="1">simple&', html)
        self.assertLess(html.index('prime order'), html.index('simple'))
        self.assertEqual(html.count('tabindex="0"'), 2)
        self.assertEqual(html.count('role="button"'), 2)

    def test_linked_sentence_rejects_invalid_mappings(self):
        from lean_reader import linked_sentence
        topics = {'cyclic': {'gloss': [('p.Prime', 'prime')]}}
        for links in [{}, {'order':'missing'}, {'prime':'p.Prime'}, {'bogus':'p.Prime'},
                      {'prime order':'p.Prime','order':'p.Prime'}]:
            with self.subTest(links=links), self.assertRaises(ValueError):
                linked_sentence('cyclic','prime order, prime number',links,topics)

    def test_article_download_matches_edited_source(self):
        import re, urllib.parse
        here = Path(__file__).parent
        html = self.page
        data = re.search(r'data:application/json;charset=utf-8,([^"]+)', html)[1]
        self.assertEqual(urllib.parse.unquote(data), (here/'example/article.json').read_text())
        self.assertIn('download="article.json"', html)
        self.assertIn('data-word="1">simple&', html)
        self.assertNotIn('write.html', html)

    def test_edit_and_rebuild(self):
        """Rehearse the first edit in the README, then break one annotation."""
        import shutil
        import tempfile

        here = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ('build.py', 'source.json', 'GUIDE.md', 'Lean-license.txt'):
                shutil.copy(here/name, root)
            for name in ('lean_reader', 'example', 'illustrations', 'live'):
                shutil.copytree(here/name, root/name)
            def build():
                return subprocess.run([sys.executable, '-B', 'build.py'], cwd=root,
                                      capture_output=True, text=True)
            article = root/'example/article.json'
            data = json.loads(article.read_text())
            data['cyclic']['sentence'] = 'Every cyclic group of prime order is simple.'
            article.write_text(json.dumps(data))
            result = build()
            self.assertEqual(result.returncode, 0, result.stderr)
            page = (root/'example/reading.html').read_text()
            self.assertIn('Every cyclic group of ', page)
            from hashlib import sha256
            links = (root/'example/literature-links.jsonl').read_bytes().splitlines()
            self.assertEqual(len(links), 4)
            self.assertEqual({json.loads(line)['subject'][0]['sha256'] for line in links},
                             {sha256(page.encode()).hexdigest()})
            self.assertIn('data-word="0">prime order&', page)
            self.assertIn('data-word="1">simple&', page)

            data['cyclic']['sentence'] = 'Every cyclic group of order p is simple.'
            article.write_text(json.dumps(data))
            result = build()
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('example/article.json: cyclic:', result.stderr)
            self.assertIn('prime order', result.stderr)
            self.assertEqual((root/'example/reading.html').read_text(), page)

            article.write_text('{"cyclic": {}, "cyclic": {}}')
            self.assertIn("duplicate key 'cyclic'", build().stderr)

    def test_stale_annotation_inputs(self):
        from lean_reader.checks import CheckPlan, fingerprint
        plan = CheckPlan(code, {url: {'before':'', 'after':''}})
        record = {url: dict(digest=fingerprint(url, '', code[url], ''),
                            tokens=[[0,3,'keyword','def','']], errors=[])}
        plan.verify(record)
        for prefix, text in [('import Mathlib', code[url]), ('', code[url]+' ')]:
            changed = CheckPlan({url:text}, {url: {'before':prefix, 'after':''}})
            with self.assertRaisesRegex(ValueError, 'Lean inputs changed'):
                changed.verify(record)

    def test_software_license(self):
        here = Path(__file__).parent
        license_text = (here/'LICENSE').read_text()
        self.assertEqual(license_text, (here/'live/LICENSE').read_text())
        self.assertEqual(license_text, (here/'Lean-license.txt').read_text())
        self.assertEqual(json.loads((here/'live/package.json').read_text())['license'], 'Apache-2.0')
        self.assertIn('Apache License, Version 2.0', self.page)
        self.assertIn(license_text, self.page)

    def test_example_is_portable(self):
        here = Path(__file__).parent
        page = self.page
        self.assertNotIn('<script src=',page)
        for key in ('cyclic', 'alternating'):
            self.assertIn(f'data-lean="{key}"', page)
        for proof in json.loads((here/'example/proofs.json').read_text()).values():
            self.assertIn(json.dumps(proof['code'],ensure_ascii=False)[1:-1],page)
            self.assertIn(proof['source'],page)
        self.assertIn('const inlineReadings={',page)
        self.assertIn('const annotationsUrl=null',page)
        for entry in json.loads((here/'source.json').read_text()).values():
            first, last = line_range(entry['source'])
            self.assertEqual(len(entry['code'].splitlines()),last-first+1)
            self.assertIn(entry['source'],page)
        for filename in ['reader.js','browse.js','reader.css','parallel.js']:
            self.assertIn((here/'lean_reader'/filename).read_text(), page)


if __name__ == '__main__':
    unittest.main()
