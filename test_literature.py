"""Literature Links examples, including cases where guessing would be ambiguous."""
from hashlib import sha256
import json
import unittest

from lean_reader import linked_sentence, mark_proofs, parallel, source_slice
from lean_reader.literature import annotations, jsonl, source_position

REPO = 'https://github.com/example/test'
REV = 'a' * 40
URL = f'{REPO}/blob/{REV}/src/Example/Defs.lean#L2-L3'
RAW = '-- λ\r\ndef twice (x : ℕ) :=\r\n  x + x\r\n'.encode()
CODE = source_slice(RAW.decode(), URL)
POSITIONS = {URL: source_position(RAW, URL, CODE, declaration='twice')}
TOPICS = {'two': dict(sections=[('Definition', URL)], gloss=[('x + x', 'Double x.')])}


def export(markup, topics=TOPICS, **opts):
    return annotations(f'<body>{markup}</body>', 'demo.html', topics, {URL: CODE},
                       roots={REPO: 'src'}, **opts)


class LiteratureTest(unittest.TestCase):
    def test_precise_selection(self):
        html = linked_sentence('two', 'Double x.', {'Double': 'x + x'}, TOPICS)
        record, = export(html, positions=POSITIONS)
        self.assertEqual(record['subject'][0]['location'], {'quote': {'exact': 'Double'}})
        self.assertEqual(record['subject'][0]['sha256'], sha256(f'<body>{html}</body>'.encode()).hexdigest())
        target, = record['object']
        self.assertEqual((target['uri'], target['version']), (REPO, REV))
        loc = target['location']
        self.assertEqual((loc['module'], loc['declaration']), ('Example.Defs', 'twice'))
        self.assertEqual(RAW[slice(*loc['bytes'])].decode(), target['transcription'])
        self.assertNotIn('lines', loc)
        self.assertEqual(set(record), {'subject', 'object'})
        self.assertEqual(json.loads(jsonl([record])), record)

    def test_lines_and_other_section(self):
        first = URL.replace('#L2-L3', '#L1-L1')
        topic = dict(sections=[('Context', first), ('Definition', URL)], gloss=[('x + x', '', 1)])
        html = mark_proofs('{{two|We ~^0^add x twice^~.}}', TOPICS)
        whole, phrase = annotations(f'<body>{html}</body>', 'a.html', {'two': topic},
                                    {first: '-- λ', URL: CODE})
        self.assertEqual(whole['object'][0]['location']['lines'], [1, 1])
        self.assertEqual(phrase['object'][0]['location']['lines'], [3, 3])
        self.assertNotIn('bytes', phrase['object'][0]['location'])
        self.assertEqual(phrase['subject'][0]['location']['quote']['exact'], 'add x twice')

    def test_quote_text_and_repetitions(self):
        claim = mark_proofs('{{two|add<b>ing</b>&nbsp;  twice}}', TOPICS)
        html = ('<script>adding twice</script><style>adding twice</style>'
                '<template>adding twice</template><i hidden>adding twice</i> A' + claim + ' B' + claim)
        quotes = [r['subject'][0]['location']['quote'] for r in export(html)]
        self.assertNotEqual(*quotes)
        text = 'adding twice Aadding twice Lean View in Lean Badding twice Lean View in Lean'
        for q in quotes:
            self.assertEqual(q['exact'], 'adding twice')
            context = q.get('prefix', '') + q['exact'] + q.get('suffix', '')
            self.assertEqual(text.count(context), 1)
        only, = export('<script>adding twice</script>' + claim)
        self.assertEqual(only['subject'][0]['location']['quote'], {'exact': 'adding twice'})

    def test_utf16_offset_distinguishes_repeated_phrases(self):
        code = '-- 𝔽\n  x + x'
        start = len(code[:code.rindex('x')].encode('utf-16-le')) // 2
        html = '<body>' + mark_proofs('{{two|^0^the second x^}}', TOPICS) + '</body>'
        raw = ('-- λ\n' + code).encode()
        for offsets in ([start], {'0': start}, {0: start}):
            topic = dict(TOPICS['two'], gloss=[('x', '')], glossOffsets=offsets)
            record, = annotations(html, 'a.html', {'two': topic}, {URL: code},
                                  positions={URL: source_position(raw, URL, code)})
            self.assertEqual(record['object'][0]['location']['bytes'], [len(raw)-1, len(raw)])

    def test_parallel_text_selects_successive_occurrences(self):
        html = parallel('{first} and {second}', '{x} + {x}', ['a', 'b'])
        raw = b'-- header\ndef one :=\n  x + x'
        code = source_slice(raw.decode(), URL)
        records = annotations('<body>' + html + '</body>', 'a.html', {}, {URL: code},
                              positions={URL: source_position(raw, URL, code)}, parallel_sources=[URL])
        self.assertEqual([r['object'][0]['location']['bytes'][0] for r in records],
                         [raw.index(b'x'), raw.rindex(b'x')])
        with self.assertRaises(ValueError):
            export(html)

    def test_invalid_inputs(self):
        html = mark_proofs('{{two|^0^twice^}}', TOPICS)
        for positions in ({}, {URL: dict(POSITIONS[URL], digest='wrong')}):
            with self.assertRaisesRegex(ValueError, 'source position'):
                export(html, positions=positions)
        with self.assertRaises(ValueError):
            source_position(RAW, URL, 'a different excerpt')
        with self.assertRaises(ValueError):
            export(html, {'two': dict(TOPICS['two'], glossOffsets=[-1])})
        with self.assertRaises(ValueError):
            export(html, {'two': dict(TOPICS['two'], gloss=[('missing', '')])})
        with self.assertRaises(ValueError):
            source_position(RAW, URL.replace(REV, 'main'), CODE)
