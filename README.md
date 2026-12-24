# Lean Reader Toolkit

Write an ordinary sentence. Select a few words and link them to an expression in a Lean proof. When someone clicks those words, the proof opens alongside the article with that expression highlighted.

**[Writer](write.html)** · [Reading demo](demo.html) · [Architecture](ARCHITECTURE.md) · [Build guide](GUIDE.md) · [CFSG-story](https://github.com/homeowmorphism/CFSG-story)

The toolkit grew out of [CFSG-story](https://github.com/homeowmorphism/CFSG-story), an illustrated history of finite simple groups. Use the **writer** to annotate prose, the **reader** to follow a proof and the optional **Lean and SubVerso build** to prepare checked examples. Readers can open the resulting HTML offline.

## Try it in one sentence

On GitHub, open [write.html](write.html), choose **Download raw file**, then open the saved file in your browser. It works offline. You can write and read without installing Python or Lean.

The writer opens on a blank page. Type this sentence.

> A cyclic group of **prime order** is **simple**.

1. Select **prime order** in the sentence. Search for `cyclic` and click **Cyclic groups of prime order**.
2. Choose `p.Prime` in [Axiom’s proof](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37). Keep the suggested explanation, edit it or leave it blank. Click **Link phrase**.
3. Select **simple** and use the same search to link it to `IsSimpleGroup`.
4. Click **Preview** and try both links. The highlight moves between the hypothesis and the conclusion.

Try **p ≠ 0 instead** in the reader. Lean now needs a proof that `p` is prime. Six illustrates why the distinction matters. Adding two repeatedly modulo six visits only 0, 2 and 4. Those three residues form a proper nontrivial subgroup. The group is abelian, so that subgroup is normal.

## Write your own article

Select a phrase and search by title or Lean code. Click a result to open it. The starter file includes two checked proofs and four suggested explanations. You can also drag across any part of the code. Use **Linked phrases** to revise or remove a link.

For your own code, select words in the article, choose **Paste Lean** and paste the code. A name is optional. Choose **Add passage**, then select a smaller expression if you like. Click **Link phrase**. Pasted passages appear as **Unchecked**. They stay local and have no automatic definition links.

| To do this | Use |
| --- | --- |
| Keep writing later | **Save draft** downloads a JSON file containing the text, saved links and all pasted passages. Reopen it with **Open draft** in the same edition of the writer. |
| Give someone a readable page | **Download HTML** saves a self-contained article with its reader, the bundled proof library and the full text of each linked pasted passage. Unused pasted passages stay out of the article. |

Save your draft before closing the tab. The writer has no account, autosave or publishing service. Only **Edit in Live Lean** sends a supported proof and its setup to the public editor. Changes there stay in that editor.

## How it works

[![An author links prime order to p.Prime. The build saves checked annotations and a separate definition index. The browser can read both offline or start Live Lean on request.](docs/architecture.svg)](ARCHITECTURE.md)

| When | What happens |
| --- | --- |
| Writing | You choose which occurrence of **prime order** points to `p.Prime`. [The writer](writer/core.js) keeps both selections. You are responsible for the mathematical correspondence. |
| Preparing examples | [The checker](lean_reader/checks.py) runs Lean with the recorded setup. [Read.lean](lean_reader/Read.lean) uses SubVerso to extract the names and types in that same code. The build saves the results for offline use. |
| Following a proof | [The reader](lean_reader/browse.js) combines those results with a separate [definition index](example/index.json). Clicking a name can open a local definition or a specific line on GitHub. The optional editor sends a copy to Live Lean. |

**[Follow one phrase through the source code](ARCHITECTURE.md)** · [Regenerate the checks](GUIDE.md#check-a-proof-with-lean-and-subverso)

The SubVerso adapter ships with the toolkit. Regenerating checks requires separate builds of Lean, Mathlib and SubVerso. The default build reuses the saved results and checks that the inputs still match. It runs without a compiler. The article uses its own HTML layout and needs no Verso installation.

The [four starter notes](example/notes.json) were written by an agent. [The selection file](example/selected.json) identifies the versions included in the starter. The [contribution guide](NOTES.md) explains how a person or agent can propose a change. Notes you write in your draft belong to that article.

[![A phrase in the story alongside the corresponding hypothesis in Lean.](docs/images/sentence.jpg)](demo.html)

## What you can reuse

| Feature | How to try it | Source |
| --- | --- | --- |
| Inline explanations | Click a phrase in the article to highlight its Lean counterpart. | [Markup](lean_reader/markup.py) and [reader](lean_reader/reader.js) |
| Definition navigation | Hover over `IsSimpleGroup`, then follow it to `H.Normal`. Back retraces your path. Ctrl-click or ⌘-click goes to the declaration on GitHub. | [Navigation](lean_reader/browse.js) and [definition lookup](lean_reader/locations.py) |
| Build-time checks | The two proofs have saved Lean results. The **Classification** tab shows a source excerpt. Change a checked input and the build refuses stale results. | [Checker](lean_reader/checks.py) and [SubVerso exporter](lean_reader/Read.lean) |
| Notes from people or agents | Each note identifies one phrase, a pinned revision and a contributor. Only selected versions enter the article. | [Contribution format](NOTES.md) and [sample notes](example/notes.json) |
| Optional live editing | On a checked proof, choose **Edit in Live Lean**. The editor gets a copy of those exact lines and their setup. | [Standalone web component](live/lean-live.js) |
| Small permutation groups | Enumerate a group and calculate its conjugacy classes separately from the reader. | [JavaScript](permutations.js) |

| Hover over a name | Follow its definition |
| --- | --- |
| ![The reader previews IsSimpleGroup beside the text.](docs/images/hover.jpg) | ![The definition of Subgroup.Normal with a path back.](docs/images/definition.jpg) |

Screenshots show the original CFSG-story integration. The standalone demo has the current controls.

## Build and test

Python 3.10+ builds `write.html` and `demo.html` from the saved annotations. Use Node 18+ to run the JavaScript tests.

```sh
python3 -B build.py
python3 -B -m unittest
node --test navigation.test.cjs permutations.test.cjs live/test.cjs writer/core.test.cjs
```

If you have a local [CFSG-story build](GUIDE.md#use-the-full-cfsg-story-library), you can also make a searchable writer with all its passages.

```sh
python3 -B build.py --story-dist ../CFSG-story/dist --story-output ../CFSG-Writer.html
```

To import the reader from another project, install this directory in a virtual environment with `python3 -m pip install .`. See the [guide](GUIDE.md) for a minimal example and the optional Lean build. No Lean installation is needed by readers.

The Python package includes the reader, both Lean helpers and the Live Lean component. The writer, examples and tests are in the source checkout. See [sources and permissions](GUIDE.md#sources-and-permissions) before redistributing excerpts.
