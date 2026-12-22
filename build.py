"""Build a self-contained reader using two clauses from the CFSG project."""
from pathlib import Path
import json
from lean_reader import bundle, mark_proofs, opener, panel, stylesheet

here = Path(__file__).parent
read = lambda path: (here / path).read_text(encoding='utf-8')
symbols = json.loads(read('source.json'))
clauses = {key: symbols.pop(key) for key in ('cyclic', 'alternating')}
aliases = {'p.Prime': 'Nat.Prime', 'H.Normal': 'Subgroup.Normal', 'ℕ': 'Nat'}
topics = {
    'cyclic': {
        'title': 'Cyclic groups of prime order',
        'hint': 'ZMod p is the group of residues under addition. Multiplicative writes that same operation as a product.',
        'sections': [('Cyclic groups', clauses['cyclic']['source'])],
        'gloss': [('p.Prime', 'The number of positions must be prime. Seven qualifies and six does not.'),
                  ('IsSimpleGroup', 'Every normal subgroup is either the identity subgroup or the whole group.')],
        'defaultWord': 0,
        'scope': 'For each prime p the group of residues modulo p is finite, nontrivial and simple. The walk illustrates the difference between two particular clocks.',
        'example': read('Example.lean'),
        'exampleNote': 'In the first example change walk 7 to walk 6. Can a step of two ever land on 1?'
    },
    'alternating': {
        'title': 'Alternating groups',
        'hint': 'Fin n supplies n letters. The alternating group consists of the even permutations of those letters.',
        'sections': [('Alternating groups', clauses['alternating']['source'])],
        'gloss': [('5 ≤ n', 'Here n counts letters. A₅ has five letters and 60 group elements.'),
                  ('IsSimpleGroup', 'A normal subgroup of Aₙ contains just the identity or every even permutation when n is at least five.')],
        'defaultWord': 0,
        'scope': 'This clause gives finiteness, nontriviality and simplicity for every n at least five. The live calculation follows a single even permutation.',
        'example': read('Alternating.lean'),
        'exampleNote': 'Reverse the order of the two swaps in cycle. Which way does 1 move now?'
    }
}
theorem_url = clauses['cyclic']['source'].split('#')[0] + '#L4633-L4648'
site = 'https://finite-simple-groups-atlas.cork16robust.chatgpt.site/'
def passage(key, heading, text):
    illustration = read('illustrations/' + key + '.svg')
    return f"""<section data-lean-scope>
<div class="plate" aria-hidden="true">{illustration}</div>
<div><h2>{heading}</h2>{mark_proofs(text, topics)}{opener(key)}</div>
</section>"""

first = passage('cyclic', 'A clock with seven ticks', """<p>Start at 0 and jump two ticks at a time. On a six-hour clock you visit only 0, 2 and 4. On a seven-hour clock you reach every tick. In fact, any nonzero step works on seven.</p>
<p>{{cyclic|A cyclic group of ~^0^prime order^~ is ^1^simple^.}}</p>""")
second = passage('alternating', 'Five letters, sixty permutations', """<p>Swap 1 with 5, then 1 with 2. The result is the cycle (1 5 2). Two swaps make it even. It’s one of the 60 elements of the alternating group A₅.</p>
<p>{{alternating|The alternating group on ~^0^five or more letters^~ is ^1^simple^.}}</p>""")
script = bundle(topics, {v['source']: v['code'] for v in clauses.values()},
                {'symbols': symbols, 'aliases': aliases},
                repositories={'lean4': 'Lean', 'mathlib4': 'Mathlib', 'CFSG': 'Axiom'})
page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Two families of simple groups · CFSG-story</title>
<style>{stylesheet()}
body{{margin:0;background:#faf7ef;color:#29241e;font:1.18rem/1.48 Georgia,serif}}
main{{margin:auto;width:min(89%,45rem);padding:clamp(26px,5vh,68px) 0}}
header{{border-top:3px double #ae9f86;padding-top:16px;color:#873522;letter-spacing:.16em;font:600 .77rem/1.5 system-ui;text-transform:uppercase}}
h1,main h2{{letter-spacing:-.035em;font-weight:500;line-height:1.1;margin:0}}
h1{{font-size:clamp(2.1rem,5vw,3.4rem);margin:.3em 0 .28em}}
main h2{{font-size:clamp(1.6rem,3vw,2rem)}}
main p{{margin:.55em 0}}main a{{color:#174969;text-underline-offset:.15em}}
section{{border-top:1px solid #bcae96;padding:1.35em 0;display:grid;grid-template-columns:23% 1fr;gap:3%;align-items:center}}
.plate svg{{width:100%}}.view-lean{{margin-top:.1em}}
main>p,footer{{font-size:1.04rem;color:#4c504e}}main>p{{margin-bottom:1.3em}}
footer{{border-top:1px solid #bcae96;padding-top:.35em}}
footer small{{display:block;font:.81rem/1.55 system-ui}}
@media(max-width:620px){{section{{display:block}}.plate{{float:right;width:28%;margin:0 0 .4em .45em}}}}
</style></head><body><main>
<header>CFSG-story  /  Lean 4</header>
<h1>Two families of simple groups</h1>
<p>Choose an underlined phrase to see its place in Axiom’s proof. Follow <b>IsSimpleGroup</b> to find out what “simple” means.</p>
{first}{second}
<footer><p><a href="{site}#cyclic">Try the clocks</a> &ensp;·&ensp; <a href="{site}#alternating">Explore the graph of A₅</a></p>
<small>Excerpts from <a href="{theorem_url}">Axiom’s CFSG theorem</a>. Definitions from Mathlib and Lean 4. Select a linked name to follow its definition. The optional live examples run separate calculations at live.lean-lang.org.</small></footer>
</main>{panel()}
<script>{read('live/lean-live.js')}</script>
<script>{script}</script>
<!-- Source acknowledgments and Apache license
{read('GUIDE.md').split('## Sources and permissions')[-1]}
{read('Lean-license.txt')}
-->
</body></html>"""
(here/'demo.html').write_text(page, encoding='utf-8')
