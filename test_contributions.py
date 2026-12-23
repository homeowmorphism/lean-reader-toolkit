from copy import deepcopy
import json
from pathlib import Path
import tempfile
import unittest
from lean_reader import bundle, live_script
from lean_reader.checks import CheckPlan, pack, utf16
from lean_reader.notes import propose, reviewed_gloss, review_digest

base = 'https://github.com/demo/sample/blob/'+('a'*40)+'/Twice.lean'
url = base+'#L1-L1'
body = 'def twice (n : Nat) := n + n'
sections = [('Twice',url)]
topics = {'twice':dict(title='Twice',sections=sections)}
excerpts = {url:body}
here = Path(__file__).parent


class Contributions(unittest.TestCase):
    def setUp(self):
        self.note = propose(id='double', author='A reader', kind='person', source=url,
                            body=body, quote='n + n', text='Add the input to itself.')
        self.approvals = {'double': review_digest(self.note)}

    def test_drafts_not_visible_and_no_automatic_approval(self):
        draft = dict(self.note, id='other', kind='agent')
        self.assertEqual(reviewed_gloss([draft],{},sections,excerpts),[])
        self.assertEqual(reviewed_gloss([draft,self.note],self.approvals,sections,excerpts),
                         [('n + n','Add the input to itself. — A reader',0)])
        for k in ('author','text','source','quote'):
            with self.assertRaises(ValueError):
                revised = {**self.note,k:'changed'}
                reviewed_gloss([revised],self.approvals,sections,excerpts)

    def test_moved_changed_ambiguous_duplicate_and_overlapping(self):
        for collection,where,sources in [([],sections,excerpts), ([self.note],[],excerpts),
                ([self.note],sections,{url:body+' '}),([self.note,self.note],sections,excerpts)]:
            with self.assertRaises(ValueError):
                reviewed_gloss(collection,self.approvals,where,sources)
        for quote in ('n','missing'):
            bad = dict(self.note,quote=quote)
            with self.assertRaises(ValueError):
                reviewed_gloss([bad],{'double':review_digest(bad)},sections,excerpts)
        another = dict(self.note,id='sum', quote='+')
        both = dict(self.approvals,sum=review_digest(another))
        with self.assertRaises(ValueError):
            reviewed_gloss([self.note,another],both,sections,excerpts)

    def test_plain_text(self):
        note = dict(self.note,kind='agent',text='</script><script>test')
        gloss = reviewed_gloss([note],{'double':review_digest(note)},sections,excerpts)
        self.assertIn('(agent)',gloss[0][1])
        self.assertNotIn('</script>',bundle({'twice':dict(topics['twice'],gloss=gloss)},excerpts))


class ReaderBuild(unittest.TestCase):
    def test_arbitrary_project(self):
        dest = base.replace('Twice','Definitions')+'#L7'
        js = bundle(topics,excerpts,dict(locations={'Nat':dest}))
        self.assertIn(dest,js)
        self.assertIn('const liveContexts={}',js)
        self.assertNotIn('folios.cyclic',js)
        self.assertNotIn('CFSGIndex',js)
        self.assertIn('customElements',live_script())
        with self.assertRaises(ValueError):
            bundle(topics,excerpts,dict(locations={'Nat':dest.replace('a'*40,'main')}))
        with tempfile.TemporaryDirectory() as folder:
            name = Path(folder)/'source.js'
            split = bundle(topics,excerpts,dict(locations={'Nat':dest}),source_index=name)
            self.assertNotIn(dest,split)
            self.assertIn(dest,name.read_text())

    def test_checked_sources_must_match(self):
        proof = json.loads((here/'example/proofs.json').read_text())
        original = {v['source']:v['code'] for v in proof.values()}
        contexts = {v['source']:v['context'] for v in proof.values()}
        key = proof['cyclic']['source']
        plan = CheckPlan(original,contexts,{key:dict(key='nonzero', original='[Fact p.Prime]',
            replacement='[NeZero p]',expected='Fact (Nat.Prime p)')})
        path = here/'example/checked.js'
        data = plan.load(path)
        for change in ('source','setup','error','token','rejection'):
            changed = deepcopy(plan)
            records = deepcopy(data)
            if change=='source': changed.excerpts[key]+=' '
            if change=='setup': changed.contexts[key]['before']+=' '
            if change=='error': records[key]['errors']=['error']
            if change=='token': records[key]['tokens'][0][1]=50000
            if change=='rejection': records['nonzero']['errors']=[]
            with self.assertRaises(ValueError):
                changed.verify(records)
        with self.assertRaises(ValueError):
            bundle(topics,{**original,**excerpts,key:'different'},checks=plan,annotations=path)

    def test_unicode_local_identity(self):
        setup = '-- 😸\n'
        text = '∀ x, x'
        at = len((setup+'∀ ').encode())
        raw = dict(source=setup+text,tokens=[dict(start=at+i,text='x',kind='var',localId='x.1',
                   type='Nat') for i in [0,3]],errors=[])
        tokens = pack(raw,(url,setup,text,''))['tokens']
        self.assertEqual([t[:4] for t in tokens],[[2,3,'var','2'],[5,6,'var','2']])
        self.assertEqual(utf16('😸'),2)
