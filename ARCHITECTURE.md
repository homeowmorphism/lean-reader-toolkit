# How a sentence finds its proof

[CFSG-story demo](https://homeowmorphism.com/CFSG-story/) · [Example source](example/article.json) · [Build guide](GUIDE.md)

![The author chooses a phrase and a Lean expression. The build combines checked examples and an index. The browser uses those files offline and can open an online editor on request.](docs/architecture.svg)

## Follow one phrase

> A cyclic group of **prime order** is **simple**.

In CFSG-story, choose **Explore the groups**, then **Cyclic groups**. Select **prime order** in the first paragraph. The reader opens [Axiom’s proof, lines 34–37](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37). The hypothesis `[Fact p.Prime]` makes primality available to Lean. Choose **simple** and the highlight moves to `IsSimpleGroup`. The full conclusion also asserts finiteness. An author chose which words refer to which part of the statement. That choice needs mathematical review.

### 1. Record the link

CFSG-story marks phrases in [its chapter source](https://github.com/homeowmorphism/CFSG-story/blob/main/atlas.py) and defines the Lean passages in [folio.py](https://github.com/homeowmorphism/CFSG-story/blob/main/folio.py). For a smaller authoring exercise, the toolkit supplies two proofs from the story. The first section of [article.json](example/article.json) contains a plain sentence and a mapping from words to Lean expressions. The entry `"prime order": "p.Prime"` connects the phrase to the assumption. The label `cyclic` selects the proof in [proofs.json](example/proofs.json).

[The builder](build.py) loads the [selected notes](example/selected.json) for the proof. Each [note](example/notes.json) names a source revision, an exact expression, an explanation and a contributor. [The note checker](lean_reader/notes.py) verifies the source fingerprint and selection. Changing a selected note invalidates its saved approval. The sample notes are agent-written examples. [Propose a note](NOTES.md).

[linked_sentence](lean_reader/markup.py) finds each phrase in the prose and its expression in the topic’s annotations. It escapes the text and gives each link a keyboard control. It rejects missing, ambiguous and overlapping selections. A person still needs to check that the sentence and formal statement agree.

### 2. Check selected examples at build time

The toolkit includes the integration with [SubVerso](https://github.com/leanprover/subverso/tree/d2bedd2af4a6fed903c47d21c7fc86a86f930d3f). Regenerating the data requires separate installations of Lean, Mathlib and SubVerso. The site uses its own HTML renderer. It does not require the Verso document generator.

1. [CheckPlan](lean_reader/checks.py) combines an excerpt with its recorded setup. In [this example](example/proofs.json), `import Mathlib` and a namespace surround the unchanged theorem. The build runs Lean separately because extraction can succeed even when a passage has errors.
2. The SubVerso extractor processes the same module. [Read.lean](lean_reader/Read.lean) uses SubVerso’s own decoder to recover the text, tokens, names, types, local identities and diagnostics. The Python code checks that the text matches, clips the tokens to the excerpt and converts UTF-8 byte offsets to JavaScript’s UTF-16 offsets.
3. The build saves [checked.js](example/checked.js). A fingerprint covers the source identifier, code, surrounding setup and pinned versions. A normal rebuild checks those inputs against the saved data. A trusted fresh compiler run is needed to establish or renew that record. [Rebuild the checks](GUIDE.md#check-a-proof-with-lean-and-subverso).

The button **Try p ≠ 0 instead** shows a recorded failure. The builder replaces `[Fact p.Prime]` with `[NeZero p]` and requires the expected missing-primality diagnostic. Six is the counterexample. The residues 0, 2 and 4 form a proper nontrivial normal subgroup of the additive group modulo six.

### 3. Make names navigable

A type preview and a destination answer different questions. SubVerso can tell us which constant a checked occurrence denotes. A separate index tells the browser where to open it.

- [index.py](lean_reader/index.py) finds candidate declarations in supplied source files. A project selects the ones to show locally. The authoring example combines [definition bodies](source.json) and [navigation data](example/index.json).
- [Locations.lean](lean_reader/Locations.lean) asks Lean for the module and declaration range of a supplied name. [locations.py](lean_reader/locations.py) matches this to the pinned Lean or Mathlib source. Authors can add reviewed destinations for other repositories and contextual spellings.
- [browse.js](lean_reader/browse.js) uses these records for hover, keyboard focus, local definitions, Back and GitHub navigation. Local variables can lead to their binders. A plain source excerpt relies on the selections and mappings available to that project. Unknown names can remain plain. No language server runs in the reader.

### 4. Resolve Literature Links and publish the reader

The [authoring code](lean_reader/literature.py) converts shorthand into [Literature Links](https://github.com/mathlib-initiative/literature-links) records. For **prime order**, the HTML end selects a quote. The Lean end selects bytes 1053 through 1059 of a specific revision of `CAT_native_realization.lean`. Those seven bytes spell `p.Prime`.

The [reader compiler](lean_reader/links.py) accepts those records or [records written elsewhere](example/contributed.jsonl). It resolves the quote against the HTML text, checks the revision against local sources and converts byte positions to the character offsets used for highlighting. It never downloads a file named in a record.

- In CFSG-story and the formatted sample, `compile_page` keeps the layout, discards the template’s destination values and binds every control from the records. A missing or ambiguous match stops the build.
- For [plain HTML](GUIDE.md#read-literature-links), `render_article` makes the controls and reader topics directly. The author only supplies the document, the records and the relevant Lean sources.

The build keeps the prose-to-source records separate from compiler output. SubVerso supplies type information for checked excerpts. Bibliographic credits, explanations and related tabs remain editorial choices. The public JSONL travels alongside the story. The browser never needs to fetch it.

[The bundler](lean_reader/__init__.py) can put the data into a single HTML file or write separate assets. [reader.js](lean_reader/reader.js) opens the selected passage, verifies the visible text against the prepared excerpt and applies the saved highlighting. Reading works offline. GitHub links require a connection.

**Edit in Live Lean** is optional. [The component](live/lean-live.js) opens [Live Lean](https://live.lean-lang.org/) with a copy of the displayed code and setup. Its remote environment can differ from the pinned build. Edits there stay in that copy. The original article and check record remain unchanged.

## Where CFSG-story fits

| Included in the toolkit | Supplied by the story |
| --- | --- |
| Reader, checker, SubVerso adapter, declaration lookup and Live Lean component | Chapters, graphics, bibliography and editorial choices |
| Two starter proofs and their classification clauses | Source selections, setups, aliases and definitions for the full article |
| [One editable source file](example/article.json) and the [example build](build.py) | A static build with separate passage, annotation and index files |

The Python wheel installs the reader package, including the Lean helpers and live component. Use the toolkit source checkout for the authoring example, tests and standalone permutation utility. The [full demo](https://homeowmorphism.com/CFSG-story/) needs only a browser.
