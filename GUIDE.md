# Reading Lean alongside an article

For a diagram and the route from one phrase to a declaration, see [Architecture](ARCHITECTURE.md). [Try one sentence](README.md#try-one-sentence) before building your own example.

[CFSG-story](https://homeowmorphism.com/CFSG-story/) is the demo. On the home page, choose **Explore the groups**, **Cyclic groups**, then **prime order**. The **Simplicity** tab shows the checked proof. Follow a name into its definition and use **Back** to resume reading.

Use `?lean=KEY#SECTION` to open a reading directly. No remote editor starts on page load.

## Change the sample

The authoring exercise isolates two proofs from CFSG-story. Edit [example/article.json](example/article.json), then run `python3 -B build.py` from the toolkit root. Open `example/reading.html` in a browser. The **Download article.json** link gives you the same file that produced the page. Drop your edited copy into `example/` to rebuild using the supplied proofs, notes and illustrations.

Each section has a heading, an introduction, a sentence and a mapping named `links`. Each key in that mapping must occur once in the sentence. Each value must name one selected Lean expression for that section. For instance, `"simple": "IsSimpleGroup"` connects the English adjective to the conclusion. Reordering phrases is fine. Missing or ambiguous matches stop the build. The example treats article fields as plain text.

To change the explanations, follow [the notes workflow](NOTES.md). Changing a proof or its setup also requires [regenerating its check](#check-a-proof-with-lean-and-subverso). The example builder has two prepared topics. The library can also build articles with any number of topics.

## What to take

| Part | What it does | What you supply |
| --- | --- | --- |
| [lean_reader](lean_reader/) | Connects passages to a side panel, previews definitions on hover or focus, follows indexed names, keeps Back history and links to source lines. It also pairs two texts phrase by phrase. | Reviewed excerpts, explanations and source links |
| [live/lean-live.js](live/lean-live.js) | A standalone web component that opens the remote editor, messages and proof goals on demand. | A short example and an available Lean Web project |
| [permutations.js](permutations.js) | Enumerates a small permutation group and computes conjugacy class sizes from generators in plain JavaScript. | One or more permutations of the same set |

The checker and [SubVerso adapter](lean_reader/Read.lean) are included in the Python package. You can use the live component and the permutation utility independently of the reader. The small example includes two illustrations and two passages from CFSG-story. Nothing here requires its web server or source tree.

## Build a reading

Use Python 3.10 or later. [build.py](build.py) emits a standalone page, `example/reading.html`, and a separate [Literature Links file](#export-literature-links). It uses the Python standard library. For a site with a strict content security policy, write the return values of `bundle` and `stylesheet` into separate files and use a deferred script and a stylesheet link.

To build a small article using one definition from the example, run the following from the toolkit directory. The resulting page needs neither a compiler nor an editor service.

```python
from pathlib import Path
import json
from lean_reader import bundle, linked_sentence, panel, stylesheet

entry = json.loads(Path("source.json").read_text())["Nat.Prime"]
url = entry["source"]
topics = {"prime": {
    "title": "Prime numbers", "sections": [("Definition", url)],
    "gloss": [("Prime", "Mathlib’s definition for natural numbers.")]
}}
text = linked_sentence("prime", "Seven is a prime number.", {"prime": "Prime"}, topics)
script = bundle(topics, {url: entry["code"]})
Path("article.html").write_text(
    '<!doctype html><meta charset="utf-8"><title>Seven</title>'
    f'<style>{stylesheet()}</style><body><main><p>{text}</p></main>{panel()}'
    f'<script>{script}</script></body>', encoding='utf-8'
)
```

The one-file example displays a source excerpt. It has no saved proof check. `linked_sentence(key, text, links, topics)` handles plain prose. For trusted HTML and a custom layout, the lower-level `mark_proofs` helper is also available.

1. Start with a public Lean file at a particular Git commit or release. Record a line range of the form `https://github.com/OWNER/PROJECT/blob/REVISION/Path.lean#L10-L15`. Use a full lowercase commit hash when possible. Version tags such as `v4.36.0` are supported but can be moved.
2. Use `source_slice(file_text, url)` for an excerpt or `declaration(file_text, url, hint)` for an indexed name. Give these functions the complete file from the cited revision. They check the range and slice the text locally. They cannot authenticate the file you give them.
3. Map each topic to a title, hint and one or more labelled source ranges in `sections`. A glossary item has a literal Lean phrase, an explanation and optionally a zero-based section number. In trusted article HTML, `{{key|A ~short phrase~ in context.}}` marks a claim. Use `~^0^short phrase^~` to connect the phrase to glossary item zero. Use one claim per line or several complete claims on a line.
4. Call `mark_proofs(html, topics)` and add `opener(key)` wherever a separate button helps. Use a container with `data-lean-scope` to distinguish repeated copies of the same claim. Insert `panel()` once per document. The optional argument is a local source index link. Load the reader CSS and built script. This version reserves the reader IDs and classes in markup.py and uses the body class `with-lean` when open.
5. To pair two short texts directly, use `parallel("{two} plus {three}", "{2} + {3}", ["First summand", "Second summand"])` with your own corresponding passages. Each brace pair needs one note. Use `&lcub;` and `&rcub;` for literal braces. Check every correspondence yourself.
6. For **Edit in Live Lean**, load the component before the reader script and include a [checked passage and its context](#check-a-proof-with-lean-and-subverso). A separate exercise can also be supplied as the topic’s `example` string. The component only contacts the editor when opened. Omit it for offline reading alone.

```html
<script src="live/lean-live.js" defer></script>
<lean-live>#eval 2 + 3</lean-live>
```

## Read Literature Links

[Literature Links](https://github.com/mathlib-initiative/literature-links) records specify the destinations that the reader opens. For a working example, the only connections between [this page](example/plain.html) and the two sample proofs are in [this JSONL file](example/contributed.jsonl).

```sh
python3 -B build.py --article example/plain.html --links example/contributed.jsonl
```

The command writes `example/imported.html`. It uses the sample’s local Lean excerpts, positions, definition index and saved checks. Supply your own trusted HTML with the same two proofs by changing both paths. Use the page’s file name as the HTML URI and keep the two inputs together. The command does not modify the input article.

For a different Lean project, use the library. This example assumes that `url` identifies a particular line range in a pinned GitHub Lean file, as in [Build a reading](#build-a-reading), and that `original.lean` holds the exact file bytes at that revision.

```python
from pathlib import Path
from lean_reader import source_slice
from lean_reader.literature import source_position
from lean_reader.links import loads, render_article

raw = Path("original.lean").read_bytes()
code = source_slice(raw.decode(), url)
inputs = loads(Path("links.jsonl").read_text(encoding="utf-8"))
html = Path("notes.html").read_bytes().decode()
page = render_article(html, "notes.html", inputs, {url: code},
                      positions={url: source_position(raw, url, code)})
Path("reader.html").write_bytes(page.encode())
```

Repeat the mapping entries for additional excerpts. For a declaration selector, give `source_position` the fully qualified `declaration` and the range that holds it. Supply `roots` when the Lean source root differs from the repository root. The illustration above enables reading and highlighting. To include definitions and compiler data, pass the optional `index`, `checks` and `annotations` arguments as in [build.py](build.py).

### Supported records

- Use one self-contained JSON object or one object per line. Each link needs one HTML subject and one Lean object. The reader compares URIs as provided. Keep relative references beside the files that they describe.
- Select prose by a unique quote, optionally with prefix and suffix, or an element ID in `fragment`. For a new article, use ordinary HTML with explicit head and body tags. Each selection must fit in one plain text node outside interactive elements. Supply trusted page templates. The importer does not sanitize the surrounding HTML.
- Select a known declaration, an inclusive pair of module lines or a versioned half-open byte range. The local catalog must resolve each target uniquely. With no Lean version supplied, the reader uses a unique local match. Pin the revision for reproducible links. Locations in PDF or LaTeX, CSS selectors, folder defaults, joint targets and checked absences are outside this reader’s scope.
- Supplied HTML digests and Lean transcriptions must match. The reader treats a note as text. No title, URI, relation or review status can grant a Lean check. Run the [upstream validator](https://github.com/mathlib-initiative/literature-links#try-it) to check the complete format.

For a page with an existing layout, use `compile_page` with its topics and excerpts. It compiles shorthand by default. Pass `records=loads(text)` to provide all the bindings yourself. Each control must resolve to a registered topic or a highlighted phrase within it. For example, after building the formatted sample, run `python3 -B build.py --links example/literature-links.jsonl --stdout` to reproduce it from the companion file. In this mode the template supplies the placement and the records supply the destinations.

## Export Literature Links

Run `python3 -B build.py` to regenerate `example/literature-links.jsonl` alongside the sample page. Each line is a self-contained annotation in the [format maintained by the Literature Links contributors](https://github.com/mathlib-initiative/literature-links/blob/main/docs/spec.md). The `--stdout` option still emits only HTML.

For the article above, add these lines after writing the page.

```python
from lean_reader.literature import annotations, jsonl

html = Path("article.html").read_bytes().decode("utf-8")
excerpts = {url: entry["code"]}
links = annotations(html, "article.html", topics, excerpts)
Path("literature-links.jsonl").write_bytes(jsonl(links).encode("utf-8"))
```

Use a relative URI for a sibling page or the canonical URL of a published article. Pass the final UTF-8 HTML with an explicit `body` and the same topics and excerpts used by `bundle`. The exporter reads the reader’s static markup, hashes the page and quotes each passage with enough context to distinguish repeated words. Whole passages point to the first section. Explicit phrase links use their own section and narrow the selection to its source lines. Other tabs and definition previews are left out.

To pinpoint a phrase within a line, measure its excerpt once using the **original file bytes from the pinned commit**. Avoid checkout newline conversions.

```python
from lean_reader.literature import source_position

raw = Path("original.lean").read_bytes()
positions = {url: source_position(raw, url, excerpts[url], declaration="Nat.Prime")}
links = annotations(html, "article.html", topics, excerpts, positions=positions)
Path("literature-links.jsonl").write_bytes(jsonl(links).encode("utf-8"))
```

Save the mapping as JSON for offline builds, as in [example/positions.json](example/positions.json). Only supply a fully qualified `declaration` when it contains the selected terms. With `positions` enabled, a missing entry or changed excerpt stops the export. The half-open byte range counts from the start of the module. If a project lives below the repository root, pass `roots={repository_url: "subdirectory"}`. For `parallel` readings, include one URL per pair of texts in `parallel_sources`, in document order. Mark Lean phrases in source order.

The exporter records author choices. It leaves mathematical equivalence and review status unspecified. To check file structure, install the [upstream checker](https://github.com/mathlib-initiative/literature-links#try-it) and run `literature-links validate example/literature-links.jsonl` with Python 3.11 or newer.

## Definition links

Pass a dictionary as the third argument of `bundle`. Its optional `symbols` map contains local definitions with `source`, `code` and `hint`. Its `aliases` map joins alternative spellings to those names. The optional `locations` map provides direct links to pinned GitHub declaration lines and `signatures` holds previews. The reader gives local definitions priority. Unresolved names stay plain. For an example, see [the example index](example/index.json). Use `source_index=Path("source-index.js")` to load a large index only when the reader first opens.

`lean_reader.index.discover(files, excerpts, skip=...)` suggests definitions using cached source text. `lean_reader.locations.resolve_names(names)` looks up fully qualified names in the pinned Mathlib environment described below. It returns locations and signatures. Review ambiguous abbreviations and constructors. The index supports `spellings` for global mappings, `overrides` keyed by a source URL or its file URL, and `bindings` for earlier variables. Each binding row records the first applicable line, the introduction line and space-separated names. An optional fourth field holds the text of the introduction line for previews when the variable was declared before the excerpt. Compiler identities take priority for checked constants and locals. For source-only passages, inspect the results in context.

Hover or focus a name to preview it. A click, tap or Enter opens an indexed definition in the margin. For names with only a source link and preview, the same action keeps the preview open below the code. Escape dismisses it. Ctrl-click or ⌘-click a linked name to open its pinned source on GitHub in a new tab. A small ↗ cursor signals that shortcut. The preview also has an explicit GitHub link for touch and keyboard users.

## Share the margin with references

An article can present its bibliography in the same resizable margin. Create a hidden element with class `margin-reference` inside `#lean-margin`, after the Lean content. Include buttons with `data-back-lean` and `data-close-margin`. Keep the citation’s ordinary link to the bibliography as a fallback.

After filling the reference, call `document.getElementById('lean-margin').showReference(link, reference)` on an unmodified click. The reader keeps the current definition and scroll position. **Back to Lean** or Escape returns to that definition. The close button dismisses the entire margin. The [CFSG-story example](https://github.com/homeowmorphism/CFSG-story/blob/main/ui.js) uses separate ink colors for the two kinds of sources.

## Check a proof with Lean and SubVerso

[The example builder](build.py) uses `CheckPlan(excerpts, contexts, variants)`. Each context gives the exact `before` and `after` strings for one excerpt URL. A variant describes one substitution and the specific failure expected from Lean. The variants argument defaults to an empty dictionary. Supply trusted source and setup only. Running Lean can execute project code.

The optional checker uses Lean 4.36.0, [Mathlib at fc4f59e](https://github.com/leanprover-community/mathlib4/tree/fc4f59e577feb1a4956671bc04ac18aaaf8cd842) and [SubVerso at d2bedd2](https://github.com/leanprover/subverso/tree/d2bedd2af4a6fed903c47d21c7fc86a86f930d3f). With matching built checkouts, set `MATHLIB_ROOT` to the Mathlib checkout. Build the exporter and regenerate the example with the following commands.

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
node --test navigation.test.cjs permutations.test.cjs live/test.cjs
```

Use Node 18+ for the JavaScript tests. The navigation test builds the article in memory with `python3`. Set `PYTHON` to use a different Python executable. With Lean 4.36.0, run `lean Example.lean` and `lean Alternating.lean`. They print the walks on seven and six ticks and the images of the five letters. Neither calculation requires Mathlib. The hosted editor uses the version installed on its server.

## Sources and permissions

The toolkit’s original code is licensed under the [Apache License, Version 2.0](LICENSE). This license covers the reader code embedded in generated pages. It excludes prose, annotations, illustrations and screenshots. Third-party code and quoted Lean excerpts retain their own terms.

[Source data](source.json) retains original lines and revision links. The two clauses and [two supporting proofs](example/proofs.json) come from AxiomMath/CFSG at b74053f. The [definition previews](example/index.json) include links to their precise source lines. The explanatory text and live exercises are separate. The illustrations come from [CFSG-story](https://github.com/homeowmorphism/CFSG-story).

The following definitions are distributed under [Apache 2.0](Lean-license.txt). The credits below follow their source headers.

- Mathlib at fc4f59e. IsSimpleGroup © 2021 Aaron Anderson. Subgroup and Subgroup.Normal © 2020 Kexing Ying. Nontrivial © 2020 Sébastien Gouëzel. Finite © 2022 Kyle Miller. Nat.Prime © 2015 Microsoft Corporation, by Leonardo de Moura, Jeremy Avigad and Mario Carneiro. Multiplicative © 2018 Mario Carneiro. ZMod © 2022 Eric Rodriguez. alternatingGroup © 2021 Aaron Anderson, by Aaron Anderson and Antoine Chambert-Loir.
- Lean 4.36.0. Fin and Nat © 2020 Microsoft Corporation, by Leonardo de Moura and Mario Carneiro.

The [web component](live/) opens an editor provided by [Lean Web](https://github.com/leanprover-community/lean4web). The server is separate.
