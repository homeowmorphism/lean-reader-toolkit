"""HTML helpers for trusted author-written prose."""
import html, re

icon='<svg class="lean-icon" width="21" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4.8 1.8 10 7 15.2M17 4.8l5.2 5.2-5.2 5.2M14.5 2l-5 16"/></svg>'
def opener(key):
    if not re.fullmatch(r'[a-z0-9_-]+',key):
        raise ValueError(f"Invalid claim key {key!r}")
    return f'<button type="button" class="view-lean" data-open-lean="{key}" aria-expanded="false" aria-controls="lean-margin">{icon}<span>View in Lean</span></button>'
def mark_proofs(body, available):
    def wrap(m):
        key,label=m.groups()
        if key not in available: raise ValueError("Unknown claim "+key)
        notes=re.search(r'(\[\[[\w ]+\]\])$',label)
        if notes:label=label[:notes.start()]
        if '<a ' in label or '[[' in label: raise ValueError('Keep links outside the claim')
        # Short, always visible underlined concepts within otherwise ordinary prose.
        title="View in Lean"
        if '~' in label:
            if label.count('~')!=2: raise ValueError('Underline one phrase per claim')
            a,term,b=label.split('~')
            label=a+'<span class="ink-link">'+term+'&#8288;'+icon+'</span>'+b
        elif 'data-word=' not in label:
            label+=f' <span aria-hidden="true" class="note-lean">{icon} Lean</span>'
        label=re.sub(r'\^(\d+)\^(.+?)\^',r'<span data-word="\1">\2</span>',label)
        return f'<span class="claim" tabindex="0" role="button" aria-expanded="false" aria-controls="lean-margin" data-lean="{key}" title="{title}">{label}<span class="assist"> View in Lean</span></span>'+(notes[0] if notes else '')
    return re.sub(r'\{\{([a-z0-9_-]+)\|(.+?)\}\}',wrap,body)
def panel(index_url=None):
    if index_url and (index_url.startswith('//') or not re.fullmatch(r'[a-zA-Z0-9/_#.~-]+',index_url)):
        raise ValueError("Expected a local source index")
    index=f'<a href="{html.escape(index_url,quote=True)}">Source index</a>' if index_url else ''
    return f'''<aside id="lean-margin" hidden aria-label="Lean source" tabindex="-1">
<div class="margin-head"><span>Lean 4</span><h2 id="lean-heading"></h2><button type="button" id="close-lean" aria-label="Close Lean source" title="Close (Esc)">×</button></div>
<lean-live id="live-lean" external back="Source" label="Live Lean editor and proof messages"></lean-live>
<div class="margin-body">
<button id="lean-back" type="button" hidden></button>
<div id="lean-sections" role="group" aria-label="Related declarations"></div>
<p id="lean-hint" aria-live="polite"></p>
<pre id="lean-text" tabindex="0" aria-label="Lean source excerpt" aria-describedby="lean-guide"><code></code></pre>
<div id="lean-guide"><span>Hover over a name to preview it. Click to follow it.</span><span>Tap an underlined name to see its definition.</span></div>
<div class="reader-actions"><a id="lean-original" target="_blank" rel="noopener">Open source ↗</a><button type="button" id="launch-lean" hidden title="Try a separate exercise with Live Lean" aria-controls="live-lean"><svg width="12" height="12" viewBox="0 0 13 14" aria-hidden="true"><path d="M2 1.5L11 7 2 12.5Z" fill="currentColor"/></svg>Live example</button></div>
<button id="lean-more" type="button" aria-controls="lean-details" aria-expanded="false">Source details</button>
<div id="lean-details" hidden><div id="lean-info"></div><div class="code-reference"><span id="lean-file"></span><span id="lean-revision"></span></div>
<div class="margin-base"><a id="lean-related" hidden target="_blank" rel="noopener">Related source ↗</a><a id="lean-folder" target="_blank" rel="noopener">Browse folder ↗</a>{index}</div></div></div></aside>
<div id="declaration-tip" role="tooltip" hidden><strong></strong><code></code><p></p><small></small></div>'''


def parallel(prose, lean, notes):
    """Match successive brace-delimited phrases. Use &lcub; and &rcub; for literal braces."""
    def mark(text):
        chunks = re.split(r'\{([^{}]+)\}', text)
        if any('{' in s or '}' in s for s in chunks) or len(chunks) != 2 * len(notes) + 1 or not notes:
            raise ValueError("Provide one phrase in each text per explanatory note")
        out = []
        for i, chunk in enumerate(chunks):
            phrase = html.escape(chunk.replace('&lcub;', '{').replace('&rcub;', '}'))
            if i % 2:
                pressed = 'true' if i == 1 else 'false'
                phrase = f'<button type="button" class="term" data-pair="{i//2}" aria-pressed="{pressed}">{phrase}</button>'
            out.append(phrase)
        return ''.join(out)
    explanations = ''.join('<span'+(' hidden' if i else '')+'>'+html.escape(t)+'</span>' for i,t in enumerate(notes))
    return (f'<div class="reading" data-lean-parallel><p class="translation">{mark(prose)}</p>'
            f'<code class="snippet">{mark(lean)}</code>'
            f'<p aria-live="polite" class="gloss">{explanations}</p></div>')
