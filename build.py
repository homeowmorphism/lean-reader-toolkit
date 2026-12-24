"""Build a standalone Lean writer and a two-proof reading demo."""
from pathlib import Path
import json
import argparse
from lean_reader.markup import icon
from lean_reader.checks import CheckPlan, VERSION
from lean_reader.notes import reviewed_gloss
from lean_reader import live_script, bundle, mark_proofs, opener, panel, stylesheet

here = Path(__file__).parent
read = lambda path: (here / path).read_text(encoding='utf-8')
symbols = json.loads(read('source.json'))
clauses = {key: symbols.pop(key) for key in ('cyclic', 'alternating')}
proofs = json.loads(read('example/proofs.json'))
excerpts = {p['source']:p['code'] for p in [*proofs.values(), *clauses.values()]}
index = dict(json.loads(read('example/index.json')), symbols=symbols)
notes = json.loads(read('example/notes.json'))
selected = json.loads(read('example/selected.json'))
topics = {}
for key, label in [('cyclic', 'Cyclic groups of prime order'), ('alternating', 'Alternating groups')]:
    sections = [('Proof', proofs[key]['source']), ('Classification', clauses[key]['source'])]
    topics[key] = dict(title=label, sections=sections, defaultWord=0,
        hint='Select a highlighted phrase in the article to see its explanation.',
        gloss=reviewed_gloss(notes, selected[key], sections, excerpts))

variant = dict(key='nonzero', original='[Fact p.Prime]', replacement='[NeZero p]',
    expected='Fact (Nat.Prime p)', label='Try p ≠ 0 instead', restore='Restore prime p',
    hint='Six is nonzero. Its even residues form a proper nontrivial normal subgroup.',
    message='Lean still needs a proof that p is prime.',
    prompt='Restore [Fact p.Prime] to repair the proof.')
checks = CheckPlan(excerpts, {p['source']:p['context'] for p in proofs.values()},
                   {proofs['cyclic']['source']:variant})
records = here/'example/checked.js'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--subverso',type=Path,help='Recheck the proofs with this SubVerso checkout')
parser.add_argument('--story-dist', type=Path, help='Also import a local CFSG-story dist directory')
parser.add_argument('--story-output', type=Path, help='Write the expanded writer outside this repository')
args = parser.parse_args()
if bool(args.story_dist) != bool(args.story_output):
    parser.error('Use --story-dist and --story-output together')
if args.story_output and args.story_output.resolve().is_relative_to(here.resolve()):
    parser.error('Choose an output outside the toolkit to keep the story build separate')
if args.subverso:
    checks.build(args.subverso, records)

theorem_url = clauses['cyclic']['source'].split('#')[0] + '#L4633-L4648'
site = 'https://github.com/homeowmorphism/CFSG-story'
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
script = bundle(topics, excerpts, index, checks=checks, annotations=records,
                inline_annotations=True,
                repositories={'lean4': 'Lean', 'mathlib4': 'Mathlib', 'CFSG': 'Axiom'})
credits = f"""<!-- Source acknowledgments and Apache license
{read('GUIDE.md').split('## Sources and permissions')[-1]}
{read('Lean-license.txt')}
-->"""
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
<p>Choose an underlined phrase to see its place in Axiom’s proof. Hover over <b>IsSimpleGroup</b> for its definition, or click to explore it.</p>
{first}{second}
<footer><p><a href="{theorem_url}">Axiom’s classification theorem</a> &ensp;·&ensp; <a href="{site}">CFSG-story</a></p>
<small>These sample notes were written by an agent. The check mark applies to the Lean proof. Choose “Edit in Live Lean” to send a copy of that proof and its setup to live.lean-lang.org.</small></footer>
</main>{panel()}
<script>{live_script()}</script>
<script>{script}</script>
{credits}
</body></html>"""
(here/'demo.html').write_text(page, encoding='utf-8')

# The writer reuses the same reader, proof records, selected notes and source links.
# Only the prose and its phrase selections are supplied by the person writing.
bridge = """
const articleData = JSON.parse(document.getElementById('article-data').textContent)
Object.assign(folios, articleData.folios)
Object.assign(extracts, articleData.extracts)
function liveExample(){return null}
"""
article_css = """
body{margin:0;color:#27241e;background:#fbf8f0;font:clamp(1.2rem,2vw,1.5rem)/1.65 Georgia,serif}
main{padding:clamp(25px,7vw,90px) 0;width:min(88%,42rem);margin:auto;overflow-wrap:anywhere}
h1{font:500 clamp(2.3rem,4.4vw,3.7rem)/1.1 Georgia,serif;letter-spacing:-.045em;margin:0 0 .55em}
.article{white-space:pre-wrap}
"""
def write_editor(path, library, excerpts, index, checks, records, repos, notices=credits):
    reader = bundle({}, excerpts, index, checks=checks, annotations=records,
                    inline_annotations=True, example_provider=bridge, repositories=repos)
    for entry in library:
        entry['status'] = ('Checked · Lean ' + VERSION if entry['url'] in checks.contexts
                           else 'Source excerpt')
    resources = dict(
        library=library, icon=icon, styles='<style>'+stylesheet()+article_css+'</style>',
        reader=panel()+'<script>'+live_script()+'</script><script>'+reader+'</script>'+notices)
    writer = (read('writer/template.html')
              .replace('__CREDITS__', notices)
              .replace('__STYLE__', read('writer/style.css'))
              .replace('__CORE__', read('writer/core.js'))
              .replace('__APP__', read('writer/app.js'))
              .replace('__RESOURCES__', json.dumps(resources,ensure_ascii=False).replace('<',r'\u003c')))
    path.write_text(writer, encoding='utf-8')


sample = [dict(title=topics[key]['title'], url=p['source'], code=p['code'],
               options=[dict(quote=q, note=t) for q,t,_ in topics[key]['gloss']])
          for key,p in proofs.items()]
write_editor(here/'write.html', sample, excerpts, index, checks, records,
             {'lean4':'Lean', 'mathlib4':'Mathlib', 'CFSG':'Axiom'})

if args.story_dist:
    from writer.story import load_story, story_credits
    entries, texts, definitions, plan, annotations, repos = load_story(args.story_dist)
    # Retain the two starter proofs and their selected notes when a source is shared.
    library = []
    for starter in sample:
        original = entries.pop(starter['url'])
        if original['code'] != starter['code']:
            raise ValueError('The story and starter proof editions differ')
        quotes = {opt['quote'] for opt in starter['options']}
        extra = [o for o in original['options'] if o['quote'] not in quotes]
        library.append(dict(starter, options=starter['options'] + extra))
    library.extend(sorted(entries.values(), key=lambda e:e['title'].casefold()))
    write_editor(args.story_output, library, texts, definitions, plan, annotations, repos,
                 credits + story_credits(args.story_dist))
    print(f'Loaded {len(library)} passages including {len(plan.contexts)} checked proofs.')
