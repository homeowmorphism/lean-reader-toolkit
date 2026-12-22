# Lean Reader Toolkit

[**Try it in CFSG-story →**](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=cyclic#cyclic) &nbsp; · &nbsp; [Build a reading](GUIDE.md) &nbsp; · &nbsp; [Embed Live Lean](live/README.md) &nbsp; · &nbsp; [CFSG-story source](https://github.com/homeowmorphism/CFSG-story)

A reader encounters a sentence in an article. *A cyclic group of prime order is simple.* Where does “prime” enter the proof? What does “simple” mean? What breaks if we change seven to eight?

We built this toolkit for [CFSG-story](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/), an illustrated history of the classification of finite simple groups. The article stays in view while the reader follows the mathematics into Lean.

[![The phrase prime order highlighted beside the hypothesis p.Prime in Axiom’s proof.](docs/images/sentence.jpg)](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=cyclic#cyclic)

## Follow a definition

Open [the clock example](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=cyclic#cyclic). Select **prime order** in the prose to see `p.Prime` in [Axiom’s proof](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CAT_native_realization.lean#L34-L37). Hover over `IsSimpleGroup` to preview its definition. Select it, then `H.Normal`, to see the condition a normal subgroup has to satisfy. **Back** retraces the steps. **Axiom source** and **Mathlib source** open the cited lines on GitHub.

| Preview a name | Follow it into Mathlib |
| --- | --- |
| ![Hovering over IsSimpleGroup displays the definition.](docs/images/hover.jpg) | ![The definition of Subgroup.Normal and the way back to IsSimpleGroup.](docs/images/definition.jpg) |

The **source reader** uses excerpts and an index supplied with the article. It works offline after the files load. A reader can follow any path in that index. A name outside the index has no local definition to open.

## Change the mathematics

Return to **Prime order** and choose **Live example**. Change `Nat.Prime 7` to `Nat.Prime 8`. The proof fails because 8 is divisible by 2. Try 11. Click `#print ZMod` to inspect the definition of modular arithmetic.

[![The Live Lean editor sits beside the same paragraph. The output pane shows ZMod.](docs/images/live.jpg)](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=cyclic#cyclic)

The **live component** opens an editable exercise on [Live Lean](https://live.lean-lang.org/). The remote server provides checking, hovers and the InfoView. The server’s installed libraries determine which names it can resolve. The CFSG-story exercise runs in Mathlib. The full Axiom proof stays in the source reader. Opening a shared passage link by itself starts no editor session.

## More of CFSG-story

- [Why five letters?](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/?lean=alternating#alternating) Compare the bound `5 ≤ n` with the 60 elements of A₅, then try the Cayley graph.
- [Galois’s letter](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/history.html#letter) Select matching phrases in a mathematical claim and its Lean expression.
- [The theorem](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/) Choose **View in Lean** and trace the four classes from the statement to their constructions.

## Use the tools in your own article

| What you want | Where to start |
| --- | --- |
| Put a cited declaration beside a sentence | [Example builder](build.py) · [Markup](lean_reader/markup.py) · [Reader](lean_reader/reader.js) · [Styles](lean_reader/reader.css) |
| Add hover previews, navigation and Back | [Declaration index](lean_reader/index.py) · [Source data](source.json) · [Navigation](lean_reader/browse.js) |
| Pair phrases in two texts | [Parallel reading](lean_reader/parallel.js) |
| Add just the editable Lean window | [Single web component](live/lean-live.js) · [Configuration and hosting](live/docs/usage.md) |
| Compute conjugacy classes of small permutation groups | [Standalone JavaScript](permutations.js) · [Worked example](GUIDE.md#compute-a-small-group) |

For a small starting point, download the raw [single-file example](demo.html). It uses two clauses of [Axiom’s theorem](https://github.com/AxiomMath/CFSG/blob/b74053fde8c09f763d5537cedc5270ef8a8676b0/CFSG/Milestones/CFSG_classification.lean#L4636-L4641) and two exercises, [a walk on a clock](Example.lean) and [a permutation of five letters](Alternating.lean). You can open the file directly in a browser.

[![Two worked examples in the standalone reader.](docs/images/example.jpg)](demo.html)

### Build and test

Python 3.10+ and Node 18+ suffice for the build and tests. The last two commands are optional checks with Lean 4.36.0.

```sh
python3 -B build.py
python3 -B -m unittest
node --test permutations.test.cjs live/test.cjs
lean Example.lean
lean Alternating.lean
```

[Integration guide](GUIDE.md) · [Sources, credits and licenses](GUIDE.md#sources-and-permissions) · [Lean Web upstream](https://github.com/leanprover-community/lean4web)

The reader and editor live in this repository. Use only public examples with the public editor service.
