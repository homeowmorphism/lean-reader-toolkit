# Integration guide

Start with the [example and screenshots](../README.md). Run the URL tests with `npm test` on Node 18 or later.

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

Use HTTPS for the server. Local development also accepts HTTP on localhost, 127.0.0.1 or [::1]. Removing the component from the document discards the session. Save any work you need to keep first.
