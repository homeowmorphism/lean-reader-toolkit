"""Rebuild the single-file example from the toolkit, without a server."""
from pathlib import Path
import json
from lean_reader import bundle, mark_proofs, opener, panel, stylesheet

here = Path(__file__).parent
read = lambda path: (here / path).read_text(encoding='utf-8')
symbols = json.loads(read('source.json'))
url = symbols['List.get']['source']
topics = {
    'letters': {
        'title': 'Finding a letter',
        'hint': symbols['List.get']['hint'],
        'sections': [('List.get', url)],
        'gloss': [('Fin as.length', 'The position comes with a proof that it is smaller than the length of this list.')],
        'defaultWord': 0,
        'scope': 'Given a list of elements of any type and a position within its bounds, List.get returns the element at that position.',
        'example': read('Example.lean'),
        'exampleNote': 'Try changing the index 2 to 4 in the #eval line. The required proof of 4 < 4 fails.'
    }
}
body = mark_proofs("""<p>Count the letters from zero. The A is at position 2. What happens if you ask for position 4?</p>
<p>{{letters|Lean asks you to supply ~^0^a position within the list^~.}} To select the A, you give it the number 2 and a proof that 2 is less than 4. For position 4, there’s no such proof.</p>""", topics)
script = bundle(topics, {url: symbols['List.get']['code']},
                {'symbols': symbols}, repositories={'lean4': 'Lean'})
# This is the only optional dependency. Remove the script below to omit Live Lean.
live = read('live/lean-live.js')
license_text = read('Lean-license.txt')
page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Where is the A? · Lean reader</title>
<style>{stylesheet()}
body{{margin:0;background:#faf7ef;color:#29241e;font:1.22rem/1.52 Georgia,serif}}
main{{margin:auto;width:min(85%,34rem);padding:clamp(32px,9vh,88px) 0}}
header{{border-top:3px double #ae9f86;padding-top:16px;color:#873522;letter-spacing:.18em;font:600 .77rem/1.5 system-ui;text-transform:uppercase}}
h1{{margin:.48em 0 .53em;letter-spacing:-.045em;font-weight:500;line-height:1.06;font-size:clamp(2.2rem,6vw,3.8rem)}}
figure{{display:flex;gap:clamp(4px,1.3vw,12px);margin:25px 0 15px}}
figure span{{width:min(21%,5.1rem);text-align:center}}
figure b{{border:1px solid #ae9f88;border-radius:3px;display:block;font-size:2rem;line-height:1.8;font-weight:400}}
figure small{{font:500 1rem/1.85 system-ui;color:#625c52}}
figure .chosen b{{background:#1e4e69;color:white;border-color:#153d55}}figure .chosen small{{color:#1e4e69;font-weight:750}}
p{{margin:.85em 0}}.view-lean{{margin-top:0}}footer{{font-size:1rem;color:#4c504e;margin-top:2em;border-top:1px solid #bcae96}}
footer a{{color:#174969}}footer small{{display:block;font: .82rem/1.5 system-ui}}
</style></head><body><main>
<header>Lean 4  /  A reading example</header>
<h1>Where is the A in LEAN?</h1>
<figure aria-label="The letters L, E, A, N have indices 0, 1, 2, 3.">
{''.join(f'<span class="{"chosen" if n==2 else ""}"><b>{c}</b><small>{n}</small></span>' for n,c in enumerate("LEAN"))}
</figure>
{body}
{opener('letters')}
<footer><p>Follow <b>Fin</b> in the source, then <b>Nat</b>. Use Back to return to the list.</p>
<small>Source excerpts from <a href="{url}">Lean 4.36.0</a> by Leonardo de Moura and Mario Carneiro. © 2020 Microsoft Corporation. <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0</a>. The optional live exercise connects to live.lean-lang.org.</small></footer>
</main>{panel()}
<script>{live}</script>
<script>{script}</script>
<!-- Lean source license
{license_text}
-->
</body></html>"""
(here/'demo.html').write_text(page,encoding='utf-8')
