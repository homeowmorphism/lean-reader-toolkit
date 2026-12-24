# Lean Reader

Open **Lean-Reader.html** in a browser. Click **prime order**, then **simple**. The proof stays put as the highlight moves. Choose **Edit this example** to change the article or **New article** to start from scratch.

- Type Markdown, including `## Heading`, `**bold**`, `$C_p$` and `$$x^2$$`. Click a formula to change its LaTeX. **Markdown** shows the source.
- Select words, search for `cyclic` or `alternating`, click a title and pick the matching expression. Choose **Link phrase**.
- **Save draft** keeps editable Markdown on your computer. **Download HTML** produces a standalone article. A linked pasted passage is included in full. Check it before sharing.

The two bundled proofs carry saved Lean checks and SubVerso annotations. You decide what the words mean. Pasted code is unchecked. Only **Edit in Live Lean** sends the selected supported proof and setup to the public service. Reading and writing work offline.

## For an agent

Use Node 18+ in this directory. No package installation or web service is required.

```sh
node writer/agent.cjs list cyclic
node writer/agent.cjs show cyclic
node writer/agent.cjs check seven.md
node writer/agent.cjs render seven.md article.html
```

Edit your own copy of `seven.md`. Use an exact target from `show`. To link a different expression, run `node writer/agent.cjs show cyclic "Finite (Multiplicative (ZMod p))"` with any unique substring of the proof.

```md
A cyclic group $C_p$ of [prime order](lean:cyclic#p.Prime) is [simple](lean:cyclic#IsSimpleGroup).
```

Preserve any `lean-reader-v2` comment at the end of a draft. It holds notes and exact source ranges for links created in the writer. Check before rendering. The command validates references and formula rendering against this library. It does not run Lean. A failure gives JSON on stderr and a nonzero exit status.

The starter links to the original Axiom Lean code and Mathlib declarations. Source acknowledgments and third-party notices are embedded in the HTML. The sample explanations were written by an agent.
