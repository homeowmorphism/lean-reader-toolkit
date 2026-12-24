"""Build a reader from a plain article and Literature Links or the short authoring example."""
from pathlib import Path
import json
import argparse
import sys
from html import escape
from urllib.parse import quote
from lean_reader.checks import CheckPlan
from lean_reader.notes import reviewed_gloss
from lean_reader.literature import jsonl
from lean_reader.links import compile_page, loads, render_article
from lean_reader import live_script, bundle, linked_sentence, panel, stylesheet

here = Path(__file__).parent
read = lambda path: (here / path).read_text(encoding='utf-8')
def unique_fields(pairs):
    fields = {}
    for name, value in pairs:
        if name in fields:
            raise ValueError(f'duplicate key {name!r}')
        fields[name] = value
    return fields

symbols = json.loads(read('source.json'))
clauses = {key: symbols.pop(key) for key in ('cyclic', 'alternating')}
proofs = json.loads(read('example/proofs.json'))
excerpts = {p['source']:p['code'] for p in [*proofs.values(), *clauses.values()]}
index = dict(json.loads(read('example/index.json')), symbols=symbols)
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
parser.add_argument('--stdout', action='store_true', help='Write the article to standard output instead of example/reading.html')
parser.add_argument('--links', type=Path, help='Use a complete Literature Links JSON or JSONL file')
parser.add_argument('--article', type=Path, help='Bind --links to a plain local HTML page using the sample proofs')
args = parser.parse_args()
if args.subverso:
    checks.build(args.subverso, records)

positions = json.loads(read('example/positions.json'))
try:
    links_in = loads(args.links.read_text(encoding='utf-8')) if args.links else None
except (OSError, ValueError) as error:
    parser.error(str(error))
credits = f"""<!-- Source acknowledgments and Apache license
{read('GUIDE.md').split('## Sources and permissions')[-1]}
{read('Lean-license.txt')}
-->"""
if args.article:
    if links_in is None:
        parser.error('Supply --links with --article')
    output = here/'example/imported.html'
    if not args.stdout and output.resolve() in {args.article.resolve(), args.links.resolve()}:
        parser.error('Use --stdout to avoid overwriting the input')
    try:
        page = render_article(args.article.read_bytes().decode(), args.article.name, links_in,
                              excerpts, positions=positions, index=index, checks=checks,
                              annotations=records)
    except ValueError as error:
        parser.error(str(error))
    result = (page + credits).encode()
    if args.stdout:
        sys.stdout.buffer.write(result)
    else:
        output.write_bytes(result)
    sys.exit(0)

source = read('example/article.json')
try:
    article = json.loads(source, object_pairs_hook=unique_fields)
except ValueError as error:
    raise SystemExit(f'example/article.json: {error}') from None
notes = json.loads(read('example/notes.json'))
selected = json.loads(read('example/selected.json'))
topics = {}
for key, label in [('cyclic', 'Cyclic groups of prime order'), ('alternating', 'Alternating groups')]:
    sections = [('Proof', proofs[key]['source']), ('Classification', clauses[key]['source'])]
    topics[key] = dict(title=label, sections=sections,
        hint='Follow an underlined name to read its definition.',
        notes={'Classification': 'This clause comes from the full classification theorem. It needs the surrounding project, so this example shows the source without a separate Lean check.'},
        gloss=reviewed_gloss(notes, selected[key], sections, excerpts))

if set(article) != set(topics):
    parser.error('Each example needs one article section and one proof topic.')

theorem_url = clauses['cyclic']['source'].split('#')[0] + '#L4633-L4648'
site = 'https://github.com/homeowmorphism/CFSG-story'
def passage(key):
    section = article[key]
    try:
        sentence = linked_sentence(key, section['sentence'], section['links'], topics)
    except (ValueError, KeyError) as error:
        raise SystemExit(f'example/article.json: {error}') from None
    illustration = read('illustrations/' + key + '.svg')
    return f"""<section id="{key}" data-lean-scope>
<div class="plate" aria-hidden="true">{illustration}</div>
<div><h2>{escape(section['heading'])}</h2>
<p>{escape(section['intro'])}</p>
<p class="statement">{sentence}</p></div>
</section>"""


script = bundle(topics, excerpts, index, checks=checks, annotations=records,
                inline_annotations=True,
                repositories={'lean4': 'Lean', 'mathlib4': 'Mathlib', 'CFSG': 'Axiom'})
page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Two families of simple groups · CFSG-story</title>
<style>{stylesheet()}
body{{margin:0;background:#faf7ef;color:#29241e;font:1.18rem/1.48 Georgia,serif}}
main{{margin:auto;width:min(89%,47rem);padding:clamp(24px,4vh,64px) 0}}
header{{border-top:3px double #ae9f86;padding-top:16px;color:#873522;letter-spacing:.16em;font:600 .77rem/1.5 system-ui;text-transform:uppercase}}
h1,main h2{{letter-spacing:-.035em;font-weight:500;line-height:1.1;margin:0}}
h1{{font-size:clamp(2.1rem,5vw,3.4rem);margin:.3em 0 .28em}}
main h2{{font-size:clamp(1.6rem,3vw,2rem)}}
main p{{margin:.55em 0}}main a{{color:#174969;text-underline-offset:.15em}}
section{{border-top:1px solid #bcae96;padding:1.15em 0;display:grid;grid-template-columns:23% 1fr;gap:3%;align-items:center}}
.plate svg{{width:100%}}.statement{{margin-bottom:0}}
main .claim:focus-visible{{outline:2px solid #215578;outline-offset:3px}}
.with-lean main{{container-type:inline-size}}
@container(max-width:510px){{section{{display:block}}.plate{{float:right;width:28%;margin:0 0 .4em .45em}}}}
main>p,footer{{font-size:1.04rem;color:#4c504e}}main>p{{margin-bottom:1.3em}}
footer{{border-top:1px solid #bcae96;padding-top:.35em}}
footer small{{display:block;font:.81rem/1.55 system-ui}}
@media(max-width:620px){{section{{display:block}}.plate{{float:right;width:28%;margin:0 0 .4em .45em}}}}
</style></head><body><main>
<header>CFSG-story  /  Lean 4</header>
<h1>Two families of simple groups</h1>
<p>Choose an underlined phrase to see its place in Axiom’s Lean proof. Can you find the assumption and the conclusion?</p>
{passage('cyclic')}{passage('alternating')}
<footer><p><a href="{site}">CFSG-story</a> &ensp;·&ensp; <a href="{theorem_url}">Axiom’s theorem</a> &ensp;·&ensp; <a href="data:application/json;charset=utf-8,{quote(source, safe='')}" download="article.json">Download article.json</a></p>
<small>Lean checked the two proofs in their recorded settings. The classification clauses are source excerpts. The explanations are agent-written. “Edit in Live Lean” sends a copy of the proof and setup to the online editor.</small></footer>
</main>{panel()}
<script>{live_script()}</script>
<script>{script}</script>
{credits}
</body></html>"""
try:
    page, links = compile_page(page, 'reading.html', topics, excerpts, positions=positions, records=links_in)
except ValueError as error:
    parser.error(str(error))
if args.stdout:
    sys.stdout.buffer.write(page.encode('utf-8'))
else:
    (here/'example/reading.html').write_bytes(page.encode())
    (here/'example/literature-links.jsonl').write_bytes(jsonl(links).encode())
