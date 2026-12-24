# Lean Reader Toolkit

**Write mathematics in ordinary language. Let readers explore the Lean behind it.**

[CFSG-story](https://github.com/homeowmorphism/CFSG-story) is the full demonstration. It follows the classification of finite simple groups from Galois’s last letter to a modern formal proof. Click a phrase in the story and the corresponding Lean appears in the margin.

**[Try the small demo](demo.html)** · [Edit the example](example/article.json) · [How it works](ARCHITECTURE.md) · [Build guide](GUIDE.md)

## Try one sentence

On GitHub, open [demo.html](demo.html), choose **Download raw file** and open it in a browser. This one file includes the illustrations, excerpts and saved Lean annotations. Reading works offline.

> A cyclic group of **prime order** is **simple**.

1. Select **prime order**. The reader highlights `p.Prime` in [Axiom’s proof](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37).
2. Select **simple**. The highlight moves to `IsSimpleGroup` in the conclusion. Follow that name in the code to read its definition. **Back** returns to the proof.
3. Choose **Try p ≠ 0 instead**. Lean now needs evidence that `p` is prime. Six explains why. The shifts by 0, 2 and 4 form a proper nontrivial normal subgroup of the six shifts.

[![CFSG-story pairs an English claim with the corresponding hypothesis in Lean.](docs/images/sentence.jpg)](https://github.com/homeowmorphism/CFSG-story)

*The reader in CFSG-story. The small demo uses two examples from the same project.*

## Make one edit

Open [example/article.json](example/article.json) in any editor. Here are the two fields that connect the first sentence to Lean.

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

Reopen `demo.html`. Both links still work. To change the linked words themselves, edit the matching key in `links` too. The build stops if a phrase is missing, repeated or overlaps another link. An author still needs to check that the words accurately describe the mathematics.

The same files work for people and agents. [Add your own passage](GUIDE.md#build-a-reading) or [propose a note](NOTES.md).

## What runs where

[![Authors choose the links. Lean and SubVerso prepare checked examples and the reader uses saved data. The live editor is optional.](docs/architecture.svg)](ARCHITECTURE.md)

- **At build time**, [the checker](lean_reader/checks.py) runs Lean on selected proofs. [The SubVerso adapter](lean_reader/Read.lean) saves names, types and locations within the text. A normal rebuild reuses the saved results and verifies their inputs.
- **In the browser**, [the reader](lean_reader/reader.js) highlights the chosen expression. A separate [index](example/index.json) supplies definitions and pinned GitHub destinations. Hover or use keyboard focus for a preview.
- **On request**, [the Live Lean component](live/) opens an editable copy on the public server. Its Mathlib version may differ from the saved check. Only send public code.

In this example, **Proof** shows a theorem checked in its recorded Mathlib context. **Classification** shows a clause from a larger file with a source link. The two local checks cover the example proofs. They do not certify the whole classification, the English or its annotations.

## Use the library

The Python package includes the static reader, Lean helpers and optional live component. Install it from this checkout in a virtual environment with `python3 -m pip install .`. Regenerating compiler data requires [Lean, Mathlib and SubVerso](GUIDE.md#check-a-proof-with-lean-and-subverso). The sample, tests and [permutation utility](permutations.js) are included in the source checkout.

[Architecture](ARCHITECTURE.md) · [Test commands](GUIDE.md#check-a-clean-copy) · [Sources and permissions](GUIDE.md#sources-and-permissions)
