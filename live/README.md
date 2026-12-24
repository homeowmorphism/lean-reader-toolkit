# Lean Live Embed

Give readers a way to **change a line of mathematics and see what Lean says**, right beside the article. This small web component opens [Live Lean](https://live.lean-lang.org/) inside your page. Readers need a browser and an internet connection. They don’t need to install Lean.

[Try the example in Live Lean](https://live.lean-lang.org/?mobile=true&wordWrap=true&theme=light#project=mathlib-stable&code=import%20Mathlib%0A%0A%23print%20ZMod%0A%23print%20Nat.Prime%0A%23print%20isSimpleGroup_of_prime_card%0A%0Aexample%20%3A%20Nat.Prime%207%20%3A%3D%20by%20decide%0Aexample%20%3A%20%286%20%3A%20ZMod%207%29%20%2B%201%20%3D%200%20%3A%3D%20by%20decide) · [Add it to your page](#add-it-to-your-page) · [Controls and configuration](docs/usage.md)

## The standalone component

![A short mathematical passage followed by the Try in Live Lean button.](docs/standalone.jpg)

The [standalone example](demo.html) starts with a question about simple groups. The reader can open a working editor by pressing **Try in Live Lean**. In [CFSG-story](https://homeowmorphism.com/CFSG-story/?lean=cyclic#cyclic), **Edit in Live Lean** opens the selected proof and its setup. The surrounding reader supplies the text, definitions and saved checks. [See where the component fits](../ARCHITECTURE.md).

## Earlier exercise example

These screenshots illustrate a separate exercise. The current version of CFSG-story opens the selected proof with its setup.

**1. Read a claim.** The article below describes a clock with seven positions. The reader has opened the article’s source panel. It shows where prime order appears in Axiom’s proof. The article supplies this panel, the drawing and the link to the original file.

![Cyclic groups in the CFSG-story, with a seven-position clock on the left and the published Lean source on the right.](docs/atlas-source.jpg)

**2. Try it.** Choose **Live example**. The component opens an editable example in the same space. Select `#print ZMod` and Lean shows its definition in the output pane, called the InfoView. Type `#print Fin` on a new line to follow the next definition.

![Live Lean beside the same passage, showing an editable example and Lean’s definition of ZMod in the InfoView.](docs/atlas-live.jpg)

**3. Break the proof.** In `example : Nat.Prime 7 := by decide`, change `7` to `8`. Lean flags the line. Eight has a divisor other than 1 and itself. Try `11` and the error should disappear. The last line tests a different fact. On the seven-position clock, one step past 6 takes you back to 0.

Choose **Expand** for more room or **← Source** to return to the article. Reopening the same example keeps your edits while the component stays mounted. **New tab** starts with the original example.

## What runs where?

- **The article** chooses a short example and links it to the explanation. Here the source is a historical snapshot of the classification proof. The exercise uses ordinary Mathlib.
- **This component** opens, resizes and hides an embedded editor. It passes the example to the chosen Lean Web service. No editor loads until the example opens.
- **[Lean Web](https://github.com/leanprover-community/lean4web)** provides the editor, hovers, proof checking and InfoView. Following definitions depends on the project installed on that server. A Mathlib session can inspect `ZMod`. It cannot check the entire classification repository without that project and its dependencies.

The default service is public. **Only use public code there.** The screenshots show the CFSG-story integration. The standalone demo below uses the component’s own button.

## Add it to your page

Copy [lean-live.js](lean-live.js) next to your HTML file and paste this where you want the editor. No build step is required.

```html
<script defer src="./lean-live.js"></script>
<lean-live note="Select #print ZMod, then change 7 to 8 in the primality test.">
import Mathlib

#print ZMod
#print Nat.Prime
#print isSimpleGroup_of_prime_card

example : Nat.Prime 7 := by decide
example : (6 : ZMod 7) + 1 = 0 := by decide
</lean-live>
```

From the `live/` directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and visit the [standalone demo](http://127.0.0.1:8000/demo.html). For custom buttons, hosting and privacy, see the [integration guide](docs/usage.md).

## Use it with a source reader

The [toolkit](../README.md) also provides an offline declaration reader. [CFSG-story](https://github.com/homeowmorphism/CFSG-story) uses both. In the story, choose **Cyclic groups**, select **prime order**, then choose **Edit in Live Lean**.

Run the component tests from this directory with `node --test test.cjs`.

## License

The component’s original code is licensed under the [Apache License, Version 2.0](LICENSE). Include the license when redistributing the component. The prose and screenshots are separate from the software license. [Lean Web](https://github.com/leanprover-community/lean4web) retains its own terms.
