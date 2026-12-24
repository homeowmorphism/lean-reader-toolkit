# Lean Reader Toolkit

Lean Reader Toolkit is a reusable publishing pipeline for mathematical articles backed by Lean. It builds static HTML pages where readers can select a phrase and inspect the corresponding Lean code in the margin.

[CFSG-story](https://homeowmorphism.com/CFSG-story/) uses the toolkit to tell the history of the classification of finite simple groups, from Galois’s last letter to a modern formal proof.

**[Open the demo](https://homeowmorphism.com/CFSG-story/)** · [Story source](https://github.com/homeowmorphism/CFSG-story) · [Components](#what-runs-where) · [Architecture](ARCHITECTURE.md) · [Build guide](GUIDE.md)

## Try one sentence

Open [Cyclic groups](https://homeowmorphism.com/CFSG-story/#cyclic). Try taking steps of two on the six-point circle and the seven-point circle. What changes when you add one point?

> A cyclic group of **prime order** is **simple**.

1. Select **prime order** or [open the proof directly](https://homeowmorphism.com/CFSG-story/?lean=cyclic#cyclic). The reader highlights `p.Prime` in [Axiom’s proof](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37).
2. Select **simple**. The highlight moves to `IsSimpleGroup` in the conclusion. Follow that name in the code to read its definition. **Back** returns to the proof.
3. Choose **Try p ≠ 0 instead**. Lean now needs evidence that `p` is prime. Six explains why. The shifts by 0, 2 and 4 form a proper nontrivial normal subgroup of the six shifts.

Hover over a name or focus it with the keyboard for a preview. Click `p.Prime` to read its definition, then click `Irreducible` to keep its signature visible below the code. Ctrl-click or ⌘-click either name to open its declaration on GitHub.

[![CFSG-story pairs an English claim with the corresponding hypothesis in Lean.](docs/images/sentence.jpg)](https://homeowmorphism.com/CFSG-story/?lean=cyclic#cyclic)

*The cyclic example in CFSG-story. Reading and the saved Lean checks work offline.*

## Make one edit

To try authoring, use the two proofs extracted from the story in this toolkit’s [example directory](example/). Open [article.json](example/article.json) in any editor. Here are the two fields that connect the first sentence to Lean.

```json
{
  "sentence": "A cyclic group of prime order is simple.",
  "links": {
    "prime order": "p.Prime",
    "simple": "IsSimpleGroup"
  }
}
```

Change **A cyclic group** to **Every cyclic group** in the sentence. From the toolkit directory run the following with Python 3.10 or newer.

```sh
python3 -B build.py
```

Open the generated `example/reading.html` in a browser. Both links still work. To change the linked words themselves, edit the matching key in `links` too. The build stops if a phrase is missing, repeated or overlaps another link. An author still needs to check that the words accurately describe the mathematics.

The same files work for people and agents. [Add your own passage](GUIDE.md#build-a-reading) or [propose a note](NOTES.md).

## Bring your own Literature Links

The build converts the short mappings above into [Literature Links](https://github.com/mathlib-initiative/literature-links) records. It uses those records to determine which code each phrase opens and writes all four sample records to `example/literature-links.jsonl` for other tools to read.

You can skip the shorthand. Try this with [ordinary HTML](example/plain.html) and [two independently written annotations](example/contributed.jsonl).

```sh
python3 -B build.py --article example/plain.html --links example/contributed.jsonl
```

Open `example/imported.html`. **Prime order** opens the hypothesis `p.Prime`. The last sentence opens the alternating group theorem. Try changing the first quote to `Seven is prime` in the JSONL file and rebuilding. The link moves without an edit to the article.

[Supported inputs and custom projects](GUIDE.md#read-literature-links) · [CFSG-story’s records](https://github.com/homeowmorphism/CFSG-story/blob/main/dist/literature-links.jsonl)

## What runs where

[![Authors choose the links. Lean and SubVerso prepare checked examples and the reader uses saved data. The live editor is optional.](docs/architecture.svg)](ARCHITECTURE.md)

The generated pages need **no Lean server**. Reading, saved type information and local definition lookup work offline. External source links and the optional live editor require a connection.

| Component | What it does |
| --- | --- |
| [Annotation generator](lean_reader/literature.py) | Converts phrase mappings into Literature Links records with HTML quotes and pinned Lean source locations. It records exact byte ranges when source positions are available. |
| [Literature Links compiler](lean_reader/links.py) | Resolves HTML-to-Lean records against the article and local Lean excerpts at build time. It creates clickable phrases in plain HTML or assigns destinations to controls in an existing layout. |
| [SubVerso integration](lean_reader/Read.lean) | Saves names, types and source positions from selected Lean checks for offline previews on hover or keyboard focus. The [checker](lean_reader/checks.py) verifies the saved inputs on a normal rebuild. |
| [Declaration browser](lean_reader/browse.js) | Follows indexed definitions in the margin, keeps a **Back** history and links to declarations at pinned GitHub revisions. |
| [Live Lean integration](live/) | Opens an editable copy of a supported example in the embedded [Live Lean](https://live.lean-lang.org/) editor on request. The public service receives the code and its setup. Its Mathlib version may differ from the saved check. |

In the story, **Checked** means Lean accepted that passage in its recorded context. **Source excerpt** identifies lines shown without an independent check here. The checks cover 41 of the story’s 88 excerpts. They do not certify the entire classification, the English or the phrase links.

## Use the library

The Python package includes the static reader, Lean helpers and optional live component. Install it from this checkout in a virtual environment with `python3 -m pip install .`. Regenerating compiler data requires [Lean, Mathlib and SubVerso](GUIDE.md#check-a-proof-with-lean-and-subverso). The sample, tests and [permutation utility](permutations.js) are included in the source checkout.

[Architecture](ARCHITECTURE.md) · [Test commands](GUIDE.md#check-a-clean-copy) · [Sources and permissions](GUIDE.md#sources-and-permissions)

## License

The toolkit’s original code is licensed under the [Apache License, Version 2.0](LICENSE). This includes the Python package, Lean helpers, JavaScript reader, stylesheets, Live Lean component and tests.

The software license excludes explanatory prose, annotations, illustrations and screenshots, including content embedded in source files. Third-party code and quoted Lean excerpts retain their own terms. See [Sources and permissions](GUIDE.md#sources-and-permissions).
