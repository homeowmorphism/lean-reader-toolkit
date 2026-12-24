"""Run with python3 -B -m unittest. Uses a local test fixture and no network."""
import json
from pathlib import Path
import unittest
from lean_reader import bundle, declaration, line_range, mark_proofs, opener, panel, parallel, source_slice
from lean_reader.index import discover

base = 'https://github.com/example/test/blob/' + 'a'*40 + '/Example.lean'
url = base+'#L2-L3'
source = "-- header\ndef twice (x : Nat) :=\n  x + x\n\n"
items = {'two': dict(title='Twice', hint='Add x to itself', sections=[('Definition',url)])}
code = {url: 'def twice (x : Nat) :=\n  x + x'}


class ReaderTest(unittest.TestCase):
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

    def test_story_credits(self):
        from tempfile import TemporaryDirectory
        from writer.story import story_credits
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'assets').mkdir()
            (root/'assets/Mathlib-credits.txt').write_text('Mathlib credit')
            with self.assertRaises(FileNotFoundError):
                story_credits(root)
            (root/'assets/Declaration-credits.txt').write_text('Declaration credit -->')
            text = story_credits(root)
            self.assertIn('Mathlib credit', text)
            self.assertIn('Declaration credit', text)
            self.assertEqual(text.count('-->'), 1)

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

    def test_demo_is_portable(self):
        here = Path(__file__).parent
        page = (here/'demo.html').read_text()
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
