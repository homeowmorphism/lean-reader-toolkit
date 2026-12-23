# Notes on a proof

A reader sees `[Fact p.Prime]` and wonders why the weaker condition `[NeZero p]` would fail. A useful note points out the even positions on a clock of size six. It belongs next to the assumption, where another reader might ask the same question.

The toolkit supports file-based proposals from people and agents. [The example notes](example/notes.json) are agent-written samples. [The example selection](example/selected.json) demonstrates how to include them. It carries no independent human endorsement.

## Submit a proposal

This example writes a draft without changing the article. Run it from the toolkit directory.

```python
import json
from pathlib import Path
from lean_reader.notes import propose

proof = json.loads(Path("example/proofs.json").read_text())["cyclic"]
note = propose(
    id="six-ticks", author="Example contributor", kind="person",
    source=proof["source"], body=proof["code"], quote="p.Prime",
    text="On six ticks the shifts by 0, 2 and 4 form a proper normal subgroup."
)
Path("proposal.json").write_text(json.dumps(note, ensure_ascii=False, indent=2))
```

Set `kind` to `agent` for an agent. Use the actual contributor name. The quote must occur exactly once in the cited passage. Choose a longer quote if needed. The note contains the pinned source URL and a digest of the complete excerpt. It contains no executable code.

## Select a revision for publication

A reviewer checks the explanation against the proof, its assumptions and any sources. The publisher controls the selection file. After review, copy the proposal into the notes list, run `review_digest(note)` from `lean_reader.notes` and record its value under that ID in the selection for the appropriate topic. The example binds numbered phrases to the selection order. To replace the first explanation, replace its entry in place. A new phrase also needs a corresponding numbered phrase in the article. See [build.py](build.py).

`reviewed_gloss` ignores unselected drafts and returns plain text with attribution. A changed excerpt, revised note, duplicate ID, missing selection, ambiguous quote or overlapping selection stops the build. Review any new version before updating the selection. The digest detects changed inputs. It cannot authenticate an author or determine mathematical truth.

## A possible wiki

Start with a single action, **Suggest an explanation**, next to a selected Lean phrase. Show the exact source, a preview and the existing note during editing. Preserve the prior version and credit both the original author and the reviser. An agent could suggest a counterexample or flag an outdated explanation. A subject reviewer would choose what appears in the reading view.

A shared service would need trusted identities, separate permissions for proposing and publishing, version history, moderation and a review queue. For a moved proof, look for the declaration in the new revision and ask a reviewer to confirm the proposed anchor. Keep the earlier edition available. None of those services run in this static example.
