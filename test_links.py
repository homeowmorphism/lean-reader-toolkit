"""Consumer tests. Plain HTML fixtures have no reader IDs or authoring shorthand."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import unittest

from lean_reader import mark_proofs, parallel, source_slice
from lean_reader.literature import annotations, jsonl, source_position
from lean_reader.links import bind, compile_page, loads, render_article


REPO = 'https://github.com/example/notes'
REV = 'b' * 40
URL = f'{REPO}/blob/{REV}/src/Notes/Double.lean#L2-L3'
RAW = '-- 𝔽\r\ndef double (n : ℕ) :=\r\n  n + n\r\n'.encode()
CODE = source_slice(RAW.decode(), URL)
POS = {URL: source_position(RAW, URL, CODE, declaration='double')}
OPTS = dict(positions=POS, roots={REPO: 'src'})
ARTICLE = '<html><head></head><body><p id="first">Twice &amp;  twice.</p></body></html>'
HERE = Path(__file__).parent


def link(exact='Twice', **selection):
    obj = dict(type='lean', uri=REPO, version=REV, location=dict(module='Notes.Double', **selection))
    subject = dict(type='html', uri='paper.html', location={'quote': {'exact': exact}})
    return dict(subject=[subject], object=[obj])


def render(*links, html=ARTICLE):
    return render_article(html, 'paper.html', links, {URL: CODE}, **OPTS)


def data(page):
    return json.loads(page.split('const folios=')[1].split(';\n')[0])


class ImportTests(unittest.TestCase):
    def test_independent_html_matches_a_repeated_symbol_by_byte(self):
        n = RAW.rindex(b'n')
        record = link('Twice & twice', bytes=[n, n+1])
        record['note'] = '</script><b>text only</b>'
        html = render(record)
        self.assertNotIn(record['note'], html)
        self.assertIn('Twice &amp;  twice', html)
        item = data(html)['link-0']
        self.assertEqual(item['gloss'][0][0], 'n')
        self.assertEqual(item['glossOffsets'], [CODE.rindex('n')])
        self.assertEqual(item['hint'], record['note'])

    def test_fragment_and_declaration(self):
        row = link()
        row['subject'][0]['location'] = {'fragment': 'first'}
        row['object'][0]['location'] = {'declaration': 'double'}
        self.assertEqual(data(render(row))['link-0']['sections'][0][1], URL)

    def test_subrange_and_context(self):
        row = link('aa', lines=[3, 3])
        html = '<head></head><body><script>aaa</script>aaa</body>'
        with self.assertRaisesRegex(ValueError, 'ambiguous'):
            render(row, html=html)
        row['subject'][0]['location']['quote']['prefix'] = 'a'
        page = render(row, html=html)
        self.assertIn('</script>a<span class="claim"', page)
        self.assertEqual(data(page)['link-0']['gloss'][0][0], '  n + n')

    def test_fail_closed(self):
        row = link(lines=[2, 3])
        for end, change in [
            ('subject', dict(uri='different.html')),
            ('subject', dict(sha256='0'*64)),
            ('object', dict(version='main')),
            ('object', dict(uri='file:///tmp/other')),
            ('object', dict(transcription='changed')),
            ('object', dict(location={'declaration': 'other'})),
            ('object', dict(location={'module': 'Notes.Double', 'lines': [3]})),
            ('object', dict(location={'module': 'Notes.Double', 'bytes': [1, 2]})),
        ]:
            bad = deepcopy(row)
            bad[end][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                render(bad)
        for bad in [dict(row, relation='noMatch'), dict(row, object=[]),
                    dict(row, object=row['object']*2)]:
            with self.assertRaises(ValueError):
                render(bad)
        with self.assertRaises(ValueError):
            render(row, row)
        with self.assertRaises(ValueError):
            render(row, html='<head></head><body><a href="/">Twice</a></body>')
        with self.assertRaises(ValueError):
            render(link('Twice & twice', lines=[2, 3]), row)

    def test_utf8_boundaries_and_unpinned_bytes(self):
        start = RAW.index('ℕ'.encode())
        with self.assertRaises(ValueError):
            render(link(bytes=[start+1, start+3]))
        row = link(bytes=[start, start+3])
        del row['object'][0]['version']
        with self.assertRaises(ValueError):
            render(row)

    def test_only_records_choose_the_destination(self):
        topics = {'double': dict(sections=[('Source', URL)], gloss=[('n : ℕ', 'input'), ('n + n', 'sum')])}
        html = '<body>' + mark_proofs('{{double|We ^0^double^ a number.}}', topics) + '</body>'
        rows = annotations(html, 'paper.html', topics, {URL: CODE}, **OPTS)
        # Change just the standard annotation, including the publisher's fingerprint.
        n = RAW.index(b'n + n')
        rows[1]['object'][0] = link(bytes=[n, n+5])['object'][0]
        rows[1]['extensions'] = {'org.example.review': True}
        rows.reverse()
        output, records = compile_page(html, 'paper.html', topics, {URL: CODE}, records=rows, **OPTS)
        self.assertEqual(output, html.replace('data-word="0"', 'data-word="1"'))
        self.assertEqual(records[0]['extensions'], rows[0]['extensions'])
        self.assertEqual(records[0]['subject'][0]['sha256'], sha256(output.encode()).hexdigest())
        self.assertEqual(bind(output, 'paper.html', loads(jsonl(records)), topics, {URL: CODE}, **OPTS), output)
        with self.assertRaisesRegex(ValueError, 'Missing annotation'):
            bind(html, 'paper.html', rows[1:], topics, {URL: CODE}, **OPTS)

    def test_parallel_reading(self):
        html = '<body>' + parallel('{left} and {right}', '{n} + {n}', ['a', 'b']) + '</body>'
        opts = dict(OPTS, parallel_sources=[URL])
        output, rows = compile_page(html, 'paper.html', {}, {URL: CODE}, **opts)
        self.assertEqual(output, html)
        rows[0]['object'], rows[1]['object'] = rows[1]['object'], rows[0]['object']
        with self.assertRaises(ValueError):
            bind(html, 'paper.html', rows, {}, {URL: CODE}, **opts)

    def test_loading(self):
        row = link(lines=[2, 3])
        self.assertEqual(loads(json.dumps(row, indent=2)), [row])
        self.assertEqual(loads(jsonl([row])+'\n'+jsonl([row])), [row, row])
        for invalid in ['[]', '{"subject":[],"subject":[]}', '{"x":NaN}']:
            with self.assertRaises(ValueError):
                loads(invalid)

    def test_article_cli(self):
        page = subprocess.check_output([sys.executable, '-B', 'build.py', '--stdout',
                  '--links', 'example/contributed.jsonl', '--article', 'example/plain.html'], cwd=HERE).decode()
        self.assertEqual(page.count('class="claim"'), 2)
        self.assertEqual(data(page)['link-0']['gloss'][0][0], 'p.Prime')
        self.assertIn('cat_native_realization_alternating', page)
        self.assertIn('const inlineReadings=', page)
