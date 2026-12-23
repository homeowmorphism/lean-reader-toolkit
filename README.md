# Lean Reader Toolkit

**[Open the two-proof demo](demo.html)** · [Build an article](GUIDE.md) · [Propose a note](NOTES.md) · [Embed Live Lean](live/README.md) · [CFSG-story](https://github.com/homeowmorphism/CFSG-story)

Why does a cyclic group need *prime* order to be simple? Click **prime order** in the demo. The reader opens [Axiom’s four-line proof](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37) at `p.Prime`. Try **p ≠ 0 instead**. Lean still needs a proof that the number is prime. On a six-hour clock, the even positions show exactly what goes wrong.

This is the reader behind CFSG-story. The Python package turns an article, its cited Lean excerpts and an optional definition index into static HTML assets. It works independently of the story. Download [demo.html](demo.html) and open it locally to try the reader offline.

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

Python 3.10+ is enough to build the included article with its saved annotations. Use Node 18+ to run the JavaScript tests.

```sh
python3 -B build.py
python3 -B -m unittest
node --test navigation.test.cjs permutations.test.cjs live/test.cjs
```

To import the reader from another project, install this directory in a virtual environment with `python3 -m pip install .`. See the [guide](GUIDE.md) for a minimal example and the optional Lean build. No Lean installation is needed by readers.

The check mark covers the displayed Lean code in its recorded context. Explanations need editorial review. Opening an article does not contact a Lean server. Only send public examples to the public editor. See [sources and permissions](GUIDE.md#sources-and-permissions).
