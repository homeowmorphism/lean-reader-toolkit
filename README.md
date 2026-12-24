# Lean Reader Toolkit

Write an ordinary sentence. Select a few words and link them to an expression in a Lean proof. When someone clicks those words, the proof opens alongside the article with that expression highlighted.

**[Get the writer](write.html)** · [Read the finished example](demo.html) · [Build with Python](GUIDE.md) · [CFSG-story](https://github.com/homeowmorphism/CFSG-story)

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

**You decide what the words mean.** Lean checks the formal code in its recorded context. The author is responsible for the English claim, its explanation and the match between them. For instance, the proof also establishes finiteness. The word “simple” points specifically to `IsSimpleGroup`.

1. **The writer records two selections.** [The editor](writer/app.js) saves the words and their position in the article, the source of the proof, the selected code and its position, and your optional explanation. Positions distinguish repeated expressions. [The draft code](writer/core.js) shifts links when you type before them. Rewriting a linked phrase removes that link so you can check the new wording.
2. **The checked examples come from a separate build.** [The source file](example/proofs.json) records the exact lines and surrounding imports and namespace. [The checker](lean_reader/checks.py) runs Lean and [a SubVerso exporter](lean_reader/Read.lean) to capture names, types, positions and diagnostics. A normal build reuses [saved results](example/checked.js) and rejects changes to the code, setup, source identifier or toolchain pins. See [how to rerun Lean](GUIDE.md#check-a-proof-with-lean-and-subverso).
3. **The reader follows a link.** Preview and export use the same HTML generator. Clicking a phrase opens the saved passage and highlights its selected range. For prepared proofs, [the reader](lean_reader/browse.js) uses compiler information and [a definition index](example/index.json) to show previews. A definition can open in the margin or at its declaration on GitHub. Unresolved names stay plain.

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

The reader was developed for [CFSG-story](https://github.com/homeowmorphism/CFSG-story). See [sources and permissions](GUIDE.md#sources-and-permissions) before redistributing excerpts.
