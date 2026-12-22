# Lean Reader Toolkit

Connect a sentence in a mathematical article to the exact lines of Lean that express it. Readers can preview a name, open its definition and retrace their steps without losing their place in the article.

**[Single-file demo](demo.html)** · [Integration guide](GUIDE.md) · [Example in Lean](Example.lean) · [See the reader in the atlas](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/)

![Hovering over Fin in the source pane opens its declaration and a short explanation.](docs/images/hover.jpg)

## Try it in one minute

Download the raw [demo.html](demo.html) file and open it in a browser. The text, highlighted source and definitions work offline.

1. Click **a position within the list** or **View in Lean**. Lean’s `List.get` requires a position smaller than the length of the list.
2. Hover over **Fin** for a preview. Click **Fin**, then **Nat**, to read the definitions. **Back** restores the previous source and position.
3. Choose **Live example** to run [Example.lean](Example.lean). Change the index 2 in `#eval` to 4. The four positions are numbered 0 through 3, so Lean cannot prove that 4 is in bounds.

| The sentence and its source | Two definitions later |
| --- | --- |
| ![A phrase about positions matches Fin as.length.](docs/images/sentence.jpg) | ![The definition of Nat with a Back to Fin button.](docs/images/definition.jpg) |

## What comes with the toolkit

| Component | Example | Implementation |
| --- | --- | --- |
| Source reader | The underlined phrase opens a matching Lean declaration. | [Build a page](build.py) · [Reader](lean_reader/reader.js) · [Styles](lean_reader/reader.css) |
| Declaration index | Follow `List.get → Fin → Nat`. | [Index builder](lean_reader/index.py) · [Selected definitions](source.json) · [Navigation](lean_reader/browse.js) |
| Paired passages | Select 5, 7 and 11 in [Galois’s letter and its modern reading](https://finite-simple-groups-atlas.cork16robust.chatgpt.site/history.html#letter). | [Markup](lean_reader/markup.py) · [Highlighting](lean_reader/parallel.js) |
| Live editor | Open a separate editable exercise on demand. | [Included component](live/lean-live.js) · [Preview and integration guide](https://github.com/homeowmorphism/lean-live-embed#readme) |
| Small permutation groups | Compute conjugacy class sizes from generators. | [JavaScript module](permutations.js) · [Tests](permutations.test.cjs) |

The static reader follows names in the supplied index. It does no type inference. The live editor connects to a Lean Web service only when opened. Use public examples with the public service. The [guide](GUIDE.md) explains how to choose source ranges, check them against a particular revision and supply your own examples.

### A calculation without the reader

```js
const {permutationClasses} = require('./permutations.js')
const s3 = permutationClasses([[1,0,2], [1,2,0]])
console.log(s3.order, s3.classes) // 6 [2, 3]
```

These generators swap two entries and cycle three. The group they generate has six elements. Apart from the identity, the two conjugacy classes contain the two 3-cycles and the three transpositions.

## Rebuild and test

Python 3.10+ and Node 18+ suffice for the build and tests. No package installation is required.

```sh
python3 -B build.py
python3 -B -m unittest
node --test permutations.test.cjs live/test.cjs
```

To check just the example with a local Lean installation, run `lean Example.lean`. Lean 4.36.0 evaluates the selected letter to `"A"`. The hosted editor uses its own selected Lean version.

[Atlas of Symmetry](https://github.com/homeowmorphism/atlas-of-symmetry) uses this reader throughout the site. [Lean Live Embed](https://github.com/homeowmorphism/lean-live-embed) is also available separately. See [attribution and permissions](GUIDE.md#sources-and-permissions) and the [license for the Lean excerpts](Lean-license.txt).
