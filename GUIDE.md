# Reading Lean alongside an article

The working example is [CFSG-story](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=cyclic#cyclic). This link opens the passage on cyclic groups with its proof alongside it. Use `?lean=KEY#SECTION` to share an indexed passage without starting a remote session.

For a small example you can adapt, open [demo.html](demo.html). Choose **prime order** or **five or more letters**. Follow **IsSimpleGroup** and then **Subgroup**. Back returns to the previous definition. On a narrow screen the reader opens below the text.

Both readings use consecutive clauses of [Axiom’s classification theorem](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CFSG_classification.lean#L4633-L4648). The optional **Live example** sends only the selected exercise to the configured server. Try changing `walk 7` to `walk 6` in [Example.lean](Example.lean) or reversing the two swaps in [Alternating.lean](Alternating.lean). Keep private code off public servers.

## What to take

| Part | What it does | What you supply |
| --- | --- | --- |
| [lean_reader](lean_reader/) | Connects passages to a side panel, previews definitions on hover or focus, follows indexed names, keeps Back history and links to source lines. It also pairs two texts phrase by phrase. | Reviewed excerpts, explanations and source links |
| [live/lean-live.js](live/lean-live.js) | A standalone web component that opens the remote editor, messages and proof goals on demand. | A short example and an available Lean Web project |
| [permutations.js](permutations.js) | Enumerates a small permutation group and computes conjugacy class sizes from generators in plain JavaScript. | One or more permutations of the same set |

The modules work independently. The small example includes two illustrations and two passages from CFSG-story. Nothing here requires its web server or source tree.

## Build a reading

Use Python 3.10 or later. [build.py](build.py) is a complete example that emits a single HTML file. It uses the Python standard library. For a site with a strict content security policy, write the return values of `bundle` and `stylesheet` into separate files and use a deferred script and a stylesheet link.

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

The source reader matches tokens and optional aliases against an explicit index. The example includes eleven declarations. You can follow as many linked declarations as the supplied sources contain. For larger collections, `lean_reader.index.discover(files, excerpts, skip=...)` suggests ranges for short top-level declarations visible in selected excerpts. The files dictionary uses GitHub blob URLs without line fragments as keys and complete source text as values. Review namespaces, indentation, comments, notation, overloads and multiline declarations. Set ambiguous ranges by hand. The static reader does no elaboration, name resolution by type or proof checking. Treat authored HTML and any custom JavaScript exercise provider as trusted build inputs.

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
node --test permutations.test.cjs live/test.cjs
```

Use Node 18+ for the JavaScript tests. With Lean 4.36.0, run `lean Example.lean` and `lean Alternating.lean`. They print the walks on seven and six ticks and the images of the five letters. Neither calculation requires Mathlib. The hosted editor uses the version installed on its server.

## Sources and permissions

[Source data](source.json) retains original lines and revision links. The two short theorem excerpts are from AxiomMath/CFSG at b74053f. The explanatory text and live exercises are separate. The illustrations come from [CFSG-story](https://github.com/homeowmorphism/CFSG-story).

The following definitions are distributed under [Apache 2.0](Lean-license.txt). The credits below follow their source headers.

- Mathlib at fc4f59e. IsSimpleGroup © 2021 Aaron Anderson. Subgroup and Subgroup.Normal © 2020 Kexing Ying. Nontrivial © 2020 Sébastien Gouëzel. Finite © 2022 Kyle Miller. Nat.Prime © 2015 Microsoft Corporation, by Leonardo de Moura, Jeremy Avigad and Mario Carneiro. Multiplicative © 2018 Mario Carneiro. ZMod © 2022 Eric Rodriguez. alternatingGroup © 2021 Aaron Anderson, by Aaron Anderson and Antoine Chambert-Loir.
- Lean 4.36.0. Fin and Nat © 2020 Microsoft Corporation, by Leonardo de Moura and Mario Carneiro.

The [web component](live/) opens an editor provided by [Lean Web](https://github.com/leanprover-community/lean4web). The server is separate. The private project code has no publication license.
