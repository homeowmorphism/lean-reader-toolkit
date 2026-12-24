# Reading Lean alongside an article

For Markdown authoring, download [write.html](write.html) and follow [the writer walkthrough](README.md#try-it-in-one-sentence).

Open [demo.html](demo.html) locally. Select **prime order** or **five or more letters**. The Proof tab displays the exact lines checked with Lean. The Classification tab shows the corresponding clause of the larger theorem. Its source label indicates that this fragment has no separate Lean check.

Use `?lean=KEY#SECTION` to open a reading directly. No remote editor starts on page load.

## What to take

| Part | What it does | What you supply |
| --- | --- | --- |
| [lean_reader](lean_reader/) | Connects passages to a side panel, previews definitions on hover or focus, follows indexed names, keeps Back history and links to source lines. It also pairs two texts phrase by phrase. | Reviewed excerpts, explanations and source links |
| [live/lean-live.js](live/lean-live.js) | A standalone web component that opens the remote editor, messages and proof goals on demand. | A short example and an available Lean Web project |
| [permutations.js](permutations.js) | Enumerates a small permutation group and computes conjugacy class sizes from generators in plain JavaScript. | One or more permutations of the same set |

The modules work independently. The small example includes two illustrations and two passages from CFSG-story. Nothing here requires its web server or source tree.

## Build a writer for your own project

Use the source checkout for the editor. The Python wheel contains the reader. This small catalog uses a single Mathlib definition already included in the checkout.

```python
import json
from pathlib import Path
from writer import write_editor

entry = json.loads(Path("source.json").read_text())["Nat.Prime"]
url = entry["source"]
library = [dict(key="prime", title="Prime numbers", url=url, code=entry["code"],
                options=[dict(quote="Irreducible", note="The predicate used in the definition.")])]
write_editor(Path("my-writer.html"), library, {url: entry["code"]})
```

Open `my-writer.html` and search for `prime`. You can also run `node writer/agent.cjs show prime --writer my-writer.html` and use `[prime](lean:prime#Irreducible)` in a draft. Pass that same writer to `check` and `render`.

Supply each passage as a title, a stable lowercase key, a GitHub source URL pinned to a commit and line range, and the exact code. Keep a separate trusted mapping from URLs to excerpts. The builder checks the two copies agree. It does not fetch or authenticate the original. The optional `options` field holds suggested quotes and explanations. Pasted code and user-supplied status strings cannot confer a Lean check.

For prepared proofs, pass the optional definition `index`, a `checks` plan and matching SubVerso `records`. [The starter build](build.py) illustrates this. The optional `sample` is Markdown that opens when the URL ends in `#example`. Only bundle trusted inputs. Credits, the reader and all excerpts travel with an annotated article.

For JavaScript integrations, `require('./writer/author.js').toolkit(resources)` exposes `search`, `describe`, `read`, `insert`, `inspect`, `save`, `report` and `render`. The [CLI](writer/agent.cjs) loads resources from the bundled HTML. The [tests](writer/author.test.cjs) illustrate selecting a repeated expression and preserving a note.

## Build a reading

Use Python 3.10 or later. [build.py](build.py) emits the standalone writer and the reading demo as separate HTML files. It uses the Python standard library. For a site with a strict content security policy, write the return values of `bundle` and `stylesheet` into separate files and use a deferred script and a stylesheet link.

To build a small article using one definition from the demo, run the following from the toolkit directory. The resulting page needs neither a compiler nor an editor service.

```python
from pathlib import Path
import json
from lean_reader import bundle, mark_proofs, panel, stylesheet

entry = json.loads(Path("source.json").read_text())["Nat.Prime"]
url = entry["source"]
topics = {"prime": {"title": "Prime numbers", "sections": [("Definition", url)]}}
text = mark_proofs("Seven is a {{prime|~prime~ number}}.", topics)
script = bundle(topics, {url: entry["code"]})
Path("article.html").write_text(
    '<!doctype html><meta charset="utf-8"><title>Seven</title>'
    f'<style>{stylesheet()}</style><main><p>{text}</p></main>{panel()}'
    f'<script>{script}</script>'
)
```

1. Start with a public Lean file at a particular Git commit or release. Record a line range of the form `https://github.com/OWNER/PROJECT/blob/REVISION/Path.lean#L10-L15`. Use a full lowercase commit hash when possible. Version tags such as `v4.36.0` are supported but can be moved.
2. Use `source_slice(file_text, url)` for an excerpt or `declaration(file_text, url, hint)` for an indexed name. Give these functions the complete file from the cited revision. They check the range and slice the text locally. They cannot authenticate the file you give them.
3. Map each topic to a title, hint and one or more labelled source ranges in `sections`. A glossary item has a literal Lean phrase, an explanation and optionally a zero-based section number. In trusted article HTML, `{{key|A ~short phrase~ in context.}}` marks a claim. Use `~^0^short phrase^~` to connect the phrase to glossary item zero. Use one claim per line or several complete claims on a line.
4. Call `mark_proofs(html, topics)` and add `opener(key)` wherever a separate button helps. Use a container with `data-lean-scope` to distinguish repeated copies of the same claim. Insert `panel()` once per document. The optional argument is a local source index link. Load the reader CSS and built script. This version reserves the reader IDs and classes in markup.py and uses the body class `with-lean` when open.
5. To pair two short texts directly, use `parallel("{two} plus {three}", "{2} + {3}", ["First summand", "Second summand"])` with your own corresponding passages. Each brace pair needs one note. Use `&lcub;` and `&rcub;` for literal braces. Check every correspondence yourself.
6. For live exercises, load the component before the reader script and add `example` to the topic. Omit the component to keep the page entirely static. Only the optional exercise uses remote Lean. The component can also be used alone.

```html
<script src="live/lean-live.js" defer></script>
<lean-live>#eval 2 + 3</lean-live>
```

## Use the full CFSG-story library

The starter writer works by itself. To use the rest of the story’s passages, supply a trusted local build of [CFSG-story](https://github.com/homeowmorphism/CFSG-story) and choose an output path outside this repository.

```sh
python3 -B build.py --story-dist ../CFSG-story/dist --story-output ../CFSG-Writer.html
```

[The importer](writer/story.py) reads the JSON in `margin.js`, verifies the build’s file fingerprints for `source-index.js` and `lean-annotations.js`, then passes the recorded proof data through the same checks as the starter. Every excerpt keeps its original source. A source excerpt without an independent check stays labelled **Source excerpt**. In this edition, search for a title or a fragment of Lean, choose a passage and select the part to highlight.

Keep the expanded writer and its exported articles private unless you can share all the included source material. They embed the story’s whole proof library and definition index. Drafts reference built-in passages by pinned URL. Reopen a draft in the edition that supplied those URLs.

## Definition links

Pass a dictionary as the third argument of `bundle`. Its optional `symbols` map contains local definitions with `source`, `code` and `hint`. Its `aliases` map joins alternative spellings to those names. The optional `locations` map provides direct links to pinned GitHub declaration lines and `signatures` holds previews. The reader gives local definitions priority. Unresolved names stay plain. For an example, see [the demo index](example/index.json). Use `source_index=Path("source-index.js")` to load a large index only when the reader first opens.

`lean_reader.index.discover(files, excerpts, skip=...)` suggests definitions using cached source text. `lean_reader.locations.resolve_names(names)` looks up fully qualified names in the pinned Mathlib environment described below. It returns locations and signatures. Review ambiguous abbreviations and constructors. The index supports `spellings` for global mappings, `overrides` keyed by a source URL or its file URL, and `bindings` for earlier variables. Each binding row records the first applicable line, the introduction line and space-separated names. Compiler identities take priority for checked constants and locals. For source-only passages, inspect the results in context.

## Check a proof with Lean and SubVerso

[The demo builder](build.py) uses `CheckPlan(excerpts, contexts, variants)`. Each context gives the exact `before` and `after` strings for one excerpt URL. A variant describes one substitution and the specific failure expected from Lean. The variants argument defaults to an empty dictionary. Supply trusted source and setup only. Running Lean can execute project code.

The optional checker uses Lean 4.36.0, [Mathlib at fc4f59e](https://github.com/leanprover-community/mathlib4/tree/fc4f59e577feb1a4956671bc04ac18aaaf8cd842) and [SubVerso at d2bedd2](https://github.com/leanprover/subverso/tree/d2bedd2af4a6fed903c47d21c7fc86a86f930d3f). With matching built checkouts, set `MATHLIB_ROOT` to the Mathlib checkout. Build the exporter and regenerate the demo with the following commands.

```sh
export ELAN_TOOLCHAIN=leanprover/lean4:v4.36.0
(cd ../subverso && lake build subverso-extract-mod)
export LEAN_PATH="$(cd "$MATHLIB_ROOT" && lake env python3 -c 'import os; print(os.pathsep.join(os.path.abspath(p) for p in os.environ["LEAN_PATH"].split(os.pathsep) if p))')"
python3 -B build.py --subverso ../subverso
```

In your own build use `checks.build(subverso_path, output_path)` and pass `checks=checks, annotations=output_path` to `bundle`. By default, keep the generated file next to the page. Set `inline_annotations=True` for a single file. A missing annotation file at runtime leaves the source readable. To include the editor, load `live_script()` before the bundle. The editor receives the recorded setup and displayed proof when explicitly opened. Its server may use another Mathlib release.

Lean runs independently before extraction. The builder checks that SubVerso reproduced the text and preserves token positions and local variable identities. It compares fingerprints of the excerpt, setup and pinned revisions on subsequent builds. Cached checks rely on trusted artifacts. Rebuild after changing the exporter. Context-dependent examples may need the full enclosing declaration. Neither the check nor the compiler verifies the prose. See [Notes on a proof](NOTES.md) for the optional review workflow.

## Compute a small group

```js
const {permutationClasses} = require('./permutations.js')
const result = permutationClasses([[1,0,2], [1,2,0]])
// S₃ has order 6. Its two nonidentity classes have sizes 2 and 3.
// result.divisors is [1, 3, 6].
```

In a browser, include permutations.js as an ordinary script and call `permutationClasses` directly. Each array gives the images of 0, 1, … in order. The function lists the sizes of nonidentity classes and calculates which sums of whole classes, including the identity, divide the group order. These are candidate normal subgroup orders. The divisibility test alone cannot establish that a candidate exists. For a nontrivial group, if only 1 and the group order remain, simplicity follows. Enumeration has a default guard of 10,000 group elements. Memory and time grow with the degree, group order and number of classes. Use small trusted examples.

## Check a clean copy

```sh
python3 -B build.py
python3 -B -m unittest
node --test navigation.test.cjs permutations.test.cjs live/test.cjs writer/*.test.cjs
```

Use Node 18+ for the JavaScript tests. With Lean 4.36.0, run `lean Example.lean` and `lean Alternating.lean`. They print the walks on seven and six ticks and the images of the five letters. Neither calculation requires Mathlib. The hosted editor uses the version installed on its server.

## Sources and permissions

[Source data](source.json) retains original lines and revision links. The two clauses and [two supporting proofs](example/proofs.json) come from AxiomMath/CFSG at b74053f. The [definition previews](example/index.json) include links to their precise source lines. The explanatory text and live exercises are separate. The illustrations come from [CFSG-story](https://github.com/homeowmorphism/CFSG-story).

The following definitions are distributed under [Apache 2.0](Lean-license.txt). The credits below follow their source headers.

- Mathlib at fc4f59e. IsSimpleGroup © 2021 Aaron Anderson. Subgroup and Subgroup.Normal © 2020 Kexing Ying. Nontrivial © 2020 Sébastien Gouëzel. Finite © 2022 Kyle Miller. Nat.Prime © 2015 Microsoft Corporation, by Leonardo de Moura, Jeremy Avigad and Mario Carneiro. Multiplicative © 2018 Mario Carneiro. ZMod © 2022 Eric Rodriguez. alternatingGroup © 2021 Aaron Anderson, by Aaron Anderson and Antoine Chambert-Loir.
- Lean 4.36.0. Fin and Nat © 2020 Microsoft Corporation, by Leonardo de Moura and Mario Carneiro.

The [web component](live/) opens an editor provided by [Lean Web](https://github.com/leanprover-community/lean4web). The server is separate. The private project code has no publication license.
