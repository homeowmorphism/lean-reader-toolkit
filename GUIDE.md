# Reading Lean alongside an article

Open [demo.html](demo.html) in a browser. Choose **a position within the list** or **View in Lean**. Follow **Fin** and then **Nat**. Back returns to the previous definition and finally to the sentence. On a narrow screen the reader opens below the text.

The source pane works offline. The optional **Live example** sends the sample in [Example.lean](Example.lean) to the hosted Lean Web service when you open it. Try changing the 2 in the evaluation to 4. Lean will ask for a proof that 4 is less than 4. Leave private or unpublished material out of exercises sent to a public server.

## What to take

| Part | What it does | What you supply |
| --- | --- | --- |
| [lean_reader](lean_reader/) | Connects passages to a side panel, previews definitions on hover or focus, follows indexed names, keeps Back history and links to source lines. It also pairs two texts phrase by phrase. | Reviewed excerpts, explanations and source links |
| [live/lean-live.js](live/lean-live.js) | A standalone web component that opens the remote editor, messages and proof goals on demand. | A short example and an available Lean Web project |
| [permutations.js](permutations.js) | Enumerates a small permutation group and computes conjugacy class sizes from generators in plain JavaScript. | One or more permutations of the same set |

The modules work independently. The article, historical material, group diagrams and project-specific source selections stay in the atlas. Nothing here requires its web server or source tree.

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

The source reader matches tokens and optional aliases against an explicit index. The example includes four declarations. You can follow as many linked declarations as the supplied sources contain. For larger collections, `lean_reader.index.discover(files, excerpts, skip=...)` suggests ranges for short top-level declarations visible in selected excerpts. The files dictionary uses GitHub blob URLs without line fragments as keys and complete source text as values. Review namespaces, indentation, comments, notation, overloads and multiline declarations. Set ambiguous ranges by hand. The static reader does no elaboration, name resolution by type or proof checking. Treat authored HTML and any custom JavaScript exercise provider as trusted build inputs.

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

Node 18 or later runs the JavaScript tests. The optional check `lean Example.lean` was run with Lean 4.36.0. The expected evaluation is `"A"`. Remote Live Lean uses its own selected release. It needs network access, a working server session and permission to embed the editor in the hosting page.

## Sources and permissions

The extracts in [source.json](source.json) are from [Lean 4.36.0, Init/Prelude.lean](https://github.com/leanprover/lean4/blob/v4.36.0/src/Init/Prelude.lean), by Leonardo de Moura and Mario Carneiro, copyright 2020 Microsoft Corporation. The [Apache 2.0 license](Lean-license.txt) accompanies the extracts. Explanations are separate. The included private embed component is a snapshot of commit e566a2e. The hosted editor is [Lean Web](https://github.com/leanprover-community/lean4web). This archive does not include the server or grant a publication license for the private project code.
