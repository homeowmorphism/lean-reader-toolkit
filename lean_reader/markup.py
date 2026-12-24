"""HTML helpers for trusted author-written prose."""
import html, re

icon='<svg class="lean-icon" width="21" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4.8 1.8 10 7 15.2M17 4.8l5.2 5.2-5.2 5.2M14.5 2l-5 16"/></svg>'
def opener(key):
    if not re.fullmatch(r'[a-z0-9_-]+',key):
        raise ValueError(f"Invalid claim key {key!r}")
    return f'<button type="button" class="view-lean" data-open-lean="{key}" aria-expanded="false" aria-controls="lean-margin">{icon}<span>View in Lean</span></button>'
def _claim(key, label):
    return f'<span class="claim" tabindex="0" role="button" aria-expanded="false" aria-controls="lean-margin" data-lean="{key}" title="View in Lean">{label}<span class="assist"> View in Lean</span></span>'


def linked_sentence(key, text, links, topics):
    """Connect unique phrases of plain prose to exact Lean quotes in a topic's gloss."""
    if key not in topics or not re.fullmatch(r'[a-z0-9_-]+', key):
        raise ValueError(f'Unknown claim {key!r}')
    quotes = [row[0] for row in topics[key].get('gloss', [])]
    if not isinstance(text, str) or not isinstance(links, dict) or not links:
        raise ValueError(f'{key} needs a sentence and phrase links')
    spans = []
    for words, quote in links.items():
        if (not isinstance(words, str) or not words.strip() or text.find(words) == -1
                or text.find(words) != text.rfind(words)):
            raise ValueError(f'{key}: use a phrase that occurs once in the sentence: {words!r}')
        if quotes.count(quote) != 1:
            raise ValueError(f'{key}: expected one annotated Lean expression matching {quote!r}')
        spans.append((text.index(words), words, quotes.index(quote)))
    result, cursor = [], 0
    for start, words, index in sorted(spans):
        if start < cursor:
            raise ValueError(f'{key}: overlapping phrase {words!r}')
        result.append(html.escape(text[cursor:start]))
        label = (f'<span class="ink-link"><span data-word="{index}">'
                 f'{html.escape(words)}&#8288;{icon}</span></span>')
        result.append(_claim(key, label))
        cursor = start + len(words)
    return ''.join(result) + html.escape(text[cursor:])


def mark_proofs(body, available):
    def wrap(m):
        key,label=m.groups()
        if key not in available: raise ValueError("Unknown claim "+key)
        notes=re.search(r'(\[\[[\w ]+\]\])$',label)
        if notes:label=label[:notes.start()]
        if '<a ' in label or '[[' in label: raise ValueError('Keep links outside the claim')
        # Short, always visible underlined concepts within otherwise ordinary prose.
        if '~' in label:
            if label.count('~')!=2: raise ValueError('Underline one phrase per claim')
            a,term,b=label.split('~')
            label=a+'<span class="ink-link">'+term+'&#8288;'+icon+'</span>'+b
        elif 'data-word=' not in label:
            label+=f' <span aria-hidden="true" class="note-lean">{icon} Lean</span>'
        label=re.sub(r'\^(\d+)\^(.+?)\^',r'<span data-word="\1">\2</span>',label)
        return _claim(key, label)+(notes[0] if notes else '')
    return re.sub(r'\{\{([a-z0-9_-]+)\|(.+?)\}\}',wrap,body)
def panel(index_url=None):
    if index_url and (index_url.startswith('//') or not re.fullmatch(r'[a-zA-Z0-9/_#.~-]+',index_url)):
        raise ValueError("Expected a local source index")
    index=f'<a href="{html.escape(index_url,quote=True)}">Source index</a>' if index_url else ''
    return f'''<aside id="lean-margin" hidden aria-label="Lean source" tabindex="-1">
<div id="lean-handle" role="separator" tabindex="0" aria-controls="lean-margin" aria-label="Resize Lean panel" title="Drag or use the arrow keys to resize"></div>
<div class="margin-head"><span>Lean 4</span><h2 id="lean-heading"></h2><button type="button" id="launch-lean" hidden title="Edit these lines and their setup on live.lean-lang.org" aria-expanded="false" aria-controls="live-lean">Edit in Live Lean</button><button type="button" id="close-lean" aria-label="Close Lean source" title="Close (Esc)">×</button></div>
<lean-live id="live-lean" external back="Source" label="Live Lean editor and proof messages"></lean-live>
<div class="margin-body">
<button id="lean-back" type="button" hidden></button>
<div id="lean-sections" role="group" aria-label="Related declarations"></div>
<p id="lean-hint" aria-live="polite"></p>
<button id="try-assumption" type="button" aria-controls="lean-text check-row" hidden>Try a change</button>
<pre id="lean-text" tabindex="0" aria-label="Lean source excerpt" aria-describedby="lean-guide"><code></code></pre>
<div id="check-row"><span id="lean-availability" role="status"></span></div>
<div id="lean-inspect" hidden role="region" aria-labelledby="inspect-name">
<button type="button" aria-label="Close preview">×</button>
<strong id="inspect-name"></strong><code></code><p></p>
<a target="_blank" rel="noopener" aria-label="Open on GitHub in a new tab">Open on GitHub ↗</a>
</div>
<div id="lean-guide"><span>Hover to preview. Click to explore here. <span class="lean-modifier">Ctrl</span>-click for GitHub.</span><span>Tap a name to read its definition or preview here.</span></div>
<div class="reader-actions"><a id="lean-original" target="_blank" rel="noopener">Open source ↗</a>{index}</div>
</div></aside>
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
