# Designing Lean Reader for people and agents

24 December 2026 · Targeted literature review and implementation notes

What should a new author encounter first? What does an agent need to produce the same article? I looked for comparisons of software instruction, contextual programming examples, agent search, error feedback and tool descriptions. I read the results and methods in the four papers below. They cover different tasks and populations, so their effect sizes do not combine into a single estimate. This is a focused scan. None of these studies tested Lean Reader.

## What a person sees

**Begin with an action.** In a [meta-analysis of software training manuals, pp. 4–6](https://files.eric.ed.gov/fulltext/ED491708.pdf#page=5), Paul Ginns, Nina Hollender and Peter Reimann (AERA, 2006) found better performance with task-oriented minimalist instruction across 13 comparisons involving 288 students. They reported a standardized mean difference of 1.12, with a 95% confidence interval of 0.83 to 1.41. The older manuals bundled several features. The result says little about the optimal number of buttons.

The shareable file begins with a short argument. A reader can click *prime order* and *simple*, see how the two highlights differ, then choose **Edit this example**. Someone already writing an article can open the blank writer directly. The MVP is the experience of following a phrase into a proof. A full document editor can wait.

**Put examples beside the choice.** In [The Example Guru, CHI 2017, pp. 6–7 of the PDF](https://www.michellebrachman.com/chi-2017-final.pdf#page=6), Michelle Ichinco, Wint Hnin and Caitlin Kelleher studied 78 novice programmers using an animation environment. In the contextual suggestions condition, 82% opened at least one suggestion. In the documentation condition, 41% opened at least one entry. These were young programmers. Opening an example alone tells us little about understanding it.

The writer asks the author to select words and choose a proof. Only then does it offer expressions from that proof, beside the original lines. An author can select a different range and supply an explanation. Nothing is selected in advance.

## What an agent sees

**Separate discovery from reading.** In [SWE-agent, NeurIPS 2024, Table 3](https://proceedings.neurips.cc/paper_files/paper/2024/file/5a7c947568c1b1328ccc5230172e1e7c-Paper-Conference.pdf#page=6), John Yang and colleagues compared interfaces on 300 SWE-bench Lite tasks with GPT-4 Turbo. Summarized search resolved 18% of tasks, sequential search 12% and no search tool 15.7%. A separate comparison reported 18% with lint feedback and 15% without it. The rankings come from one software repair setup. The table gives no uncertainty intervals for these differences.

`list` returns only keys, names and check status. `show` returns one passage, its source and exact targets. `check` reports problems with the draft before export. A missing target produces a line number, an error and a next action. `render` validates before it opens the output file. The previous article survives a bad link.

**Give one working example.** [EASYTOOL, NAACL 2025, Appendix and Table 7](https://aclanthology.org/2025.naacl-long.44.pdf#page=13), by Siyu Yuan and colleagues, reports a manual analysis of 100 sampled ToolBench items by three annotators. With GPT-4, the reported parameter error rate fell from 14 to 1 on the table’s scale when the instructions gained one example. With three examples it remained 1. Models, APIs and sampling limit the comparison. Another model may benefit from different examples.

The command help includes a working sentence. For a different proof, `show` can encode an exact expression the agent supplies. The agent can edit a small Markdown file using its existing tools. It never needs to drive the browser.

## What both interfaces share

`writer/author.js` handles the proof catalog, search, targets and reports. `writer/markdown.js` parses the article, resolves the links and typesets math. The browser and the command line call these same modules. `writer.write_editor` accepts a project’s own catalog. CFSG is one source of examples.

Sharing a parser and checking source ranges are engineering decisions. They reduce opportunities for the interfaces to disagree. A saved Lean check applies to the recorded formal proof in its original context. A well-formed Markdown link can still attach the wrong mathematical claim. A reviewer must read the claim and the selected Lean together.

## What we checked

- The test suite compares the HTML generated through the JavaScript API and command line byte for byte. It covers invalid and ambiguous references, repeated expressions, legacy drafts, malformed links, unsupported math and unchecked pasted code.
- The extracted starter kit rendered the sample without installing packages. A failed render left an existing file unchanged. A separate writer built around a Mathlib definition of primality worked with the same commands.
- In the local CFSG edition, all 88 passages survived selecting the full excerpt, saving Markdown, reopening it and rendering HTML. The saved results cover 41 proofs. The other 47 are source excerpts.
- A local test with Node 24.11.0 (run `node writer/measure.cjs path/to/writer.html` from the checkout) measured parsing and link inspection for 15 runs at each of four document lengths. With the expanded writer, the 35,880-character sample took 7.01 ms at the median and 8.86 ms at the maximum in one run. This measures a repeated sample on one machine. It excludes browser layout and typing latency.

## What would change the design

Ask new authors to link a hypothesis and conclusion, repair an ambiguous link and give their article to a second reader. Compare starting with the article against starting blank. Record correct matches, time to the first successful link and errors recovered without help. Ask readers to explain precisely what the check mark covers.

Give agents the same tasks with fixed model versions and budgets. Compare the four commands with a full catalog dump. Score correct targets and false claims of verification separately from valid HTML, and count tool calls and tokens. These comparisons remain proposed. The automated tests establish implementation behavior only.
