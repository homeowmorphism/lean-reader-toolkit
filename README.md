# Lean Live Embed

Drop a small Live Lean editor and InfoView into an article. The editor opens only on request. Readers can select a `#print` line, edit a proof, expand the window, then return to the same passage. Going back keeps the editor session mounted. No framework or build step is required.

## Quick start

Serve this folder with `python3 -m http.server 8000 --bind 127.0.0.1` and visit [the demo](http://127.0.0.1:8000/demo.html). Run the URL tests with `npm test` on Node 18 or later.

```html
<script defer src="./lean-live.js"></script>
<lean-live note="Select a #print line to inspect a declaration.">
import Mathlib

#print Group
#print DivInvMonoid
#print Monoid

example : Nat.Prime 7 := by decide
</lean-live>
```

Escape HTML metacharacters such as `&lt;` and `&amp;` in markup. When starting from a JavaScript string, pass the raw string directly to the component.

## Using a reader’s own controls

```html
<button id="play">Try live</button>
<lean-live external id="editor" back="Source"></lean-live>
<script type="module">
  await customElements.whenDefined('lean-live')
  const live = document.getElementById('editor')
  document.getElementById('play').onclick = () => live.open({
    code: "import Mathlib\n\n#print IsSimpleGroup\n#print Subgroup.Normal",
    note: 'Click a line to see the definition below.'
  })
</script>
```

Set `project` (default `mathlib-stable`) and `server` (default [Live Lean](https://live.lean-lang.org/)) on the element or in the options to `open`. The project must be installed on that server. Set `label` on the element for the accessible frame title. Attributes `back` and `note` set the visible return label and instructions. CSS custom properties are `--lean-ink`, `--lean-paper`, `--lean-line` and `--lean-height`. The component emits `lean-open`, `lean-close` and `lean-resize`.

- `close()` hides the session. `open()` with the same snippet resumes it.
- `expand(true)` and `expand(false)` resize the same frame.
- `dispose()` releases the frame and discards its edits. Changing the initial snippet also starts a new session.
- **New tab** uses the original example. The parent cannot read a cross-origin editor’s current buffer. Use the editor’s own copy controls for edits.
- The public project list can change. Verify any imports against the [project catalogue](https://live.lean-lang.org/api/projects). For other libraries use a trusted Lean Web server with the required [project configured](https://github.com/leanprover-community/lean4web/blob/main/doc/Projects.md).

## How it works

The custom element uses the documented [Lean Web URL arguments](https://github.com/leanprover-community/lean4web/blob/main/doc/Usage.md) with a responsive iframe. A site with a content security policy needs to permit the chosen server in `frame-src`. The browser sends the code to the selected Lean service for checking. Only use public examples on the public service. The parent sends no referrer. Do not let untrusted content select the server.

The embed leaves proof checking, hovers and goal display to [Lean Web](https://github.com/leanprover-community/lean4web). A frame load says nothing about proof success. Check the InfoView for diagnostics. For imported declarations, use `#print` or `#check`. Cross-file navigation depends on the editor and its project. The component neither bundles external libraries nor supplies a separate symbol index.
