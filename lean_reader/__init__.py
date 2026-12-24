"""Create a static Lean source reader. No network access or Lean process at build time."""
from pathlib import Path
import json
import re

from .markup import linked_sentence, mark_proofs, opener, panel, parallel

_ROOT = Path(__file__).parent
_RANGE = re.compile(
    r'https://github\.com/[\w.-]+/[\w.-]+/blob/(?:[0-9a-f]{40}|v\d+\.\d+\.\d+(?:-rc\d+)?)'
    r'/[^?#\s]+\.lean#L([1-9]\d*)-L([1-9]\d*)'
)


def line_range(url):
    """Return the inclusive, one-based line numbers of a commit or release link."""
    match = _RANGE.fullmatch(url)
    if not match or int(match[1]) > int(match[2]) or "/.." in url:
        raise ValueError(f"Expected a GitHub Lean file at a fixed revision and range: {url}")
    return int(match[1]), int(match[2])


def source_slice(text, url):
    """Slice a cached source file supplied by the caller, preserving internal whitespace."""
    first, last = line_range(url)
    lines = text.splitlines()
    if last > len(lines):
        raise ValueError(f"Only {len(lines)} lines in source for {url}")
    return '\n'.join(lines[first-1:last]).rstrip()


def declaration(text, url, hint=""):
    return dict(code=source_slice(text, url), source=url, hint=hint)


def live_script():
    """The optional web component, either installed or in a source checkout."""
    script = _ROOT/'live/lean-live.js'
    if not script.is_file():
        script = _ROOT.parent/'live/lean-live.js'
    return script.read_text(encoding='utf-8')


def stylesheet():
    return (_ROOT/'reader.css').read_text(encoding="utf-8")


def _validate(items, excerpts, index):
    for key, item in items.items():
        if not re.fullmatch(r'[a-z0-9_-]+', key) or not item['title'] or not item['sections']:
            raise ValueError(f"Invalid entry {key}")
        for label, url in item['sections']:
            line_range(url)
            if not label or not excerpts.get(url, '').strip():
                raise ValueError(f"Missing excerpt for {key} / {label}")
        for text, _, *section in item.get('gloss', []):
            at = section[0] if section else 0
            if len(section)>1 or not 0 <= at < len(item['sections']) or not text or text not in excerpts[item['sections'][at][1]]:
                raise ValueError(f"Unmatched phrase in {key}: {text!r}")
        if 'defaultWord' in item and not 0 <= item['defaultWord'] < len(item.get('gloss', [])):
            raise ValueError(f"Invalid default phrase for {key}")
        if 'focus' in item and item['focus'] not in excerpts[item['sections'][0][1]]:
            raise ValueError(f"Missing focus in {key}")
    for name, entry in index['symbols'].items():
        line_range(entry['source'])
        if not entry['code'].strip():
            raise ValueError(f"Empty definition for {name}")
    for url in index.get('locations', {}).values():
        if not re.fullmatch(r'https://github\.com/[\w.-]+/[\w.-]+/blob/(?:[a-f0-9]{40}|v\d+\.\d+\.\d+(?:-rc\d+)?)/[\w./-]+\.lean#L[1-9][0-9]*', url) or '/..' in url:
            raise ValueError(f'Expected a pinned GitHub definition link: {url}')
    for scope in index.get('overrides', {}).values():
        for name in scope.values():
            if name not in index['symbols'] and name not in index.get('locations', {}):
                raise ValueError(f'No destination for {name}')
    for path, rows in index.get('bindings', {}).items():
        line_range(path+'#L1-L1')
        for since, at, names, *snippet in rows:
            if (min(since,at)<1 or not names.strip() or len(snippet)>1
                    or (snippet and (not isinstance(snippet[0], str) or not snippet[0].strip()))):
                raise ValueError(f'Invalid binder for {path}')
    for alias, name in index['aliases'].items():
        if name not in index['symbols']:
            raise ValueError(f"Alias {alias} points to missing definition {name}")


def bundle(items, excerpts, index=None, *, repositories=None, example_provider=None, source_index=None,
           checks=None, annotations=None, inline_annotations=False):
    """Build a single script. Only use a trusted JS function for example_provider."""
    index = {'symbols': {}, 'aliases': {}, **(index or {})}
    _validate(items, excerpts, index)
    if (checks is None) != (annotations is None):
        raise ValueError("A check plan and its saved annotations must be supplied together")
    contexts, variants, saved, annotations_url, version = {}, {}, {}, None, None
    if checks is not None:
        from .checks import VERSION
        version = VERSION
        for url in checks.contexts:
            if url not in excerpts or excerpts[url] != checks.excerpts[url]:
                raise ValueError(f'Bundle differs from the checked excerpt for {url}')
        contexts, variants = checks.contexts, checks.variants
        if inline_annotations:
            saved = checks.load(annotations)
        else:
            annotations_url = checks.validate(annotations)
    index_url = None
    if source_index:
        # Keep source browsing optional, including for an unpacked file:// copy.
        from hashlib import sha256
        encoded = json.dumps(index, ensure_ascii=False)
        content = 'document.currentScript.definitions=' + encoded + ';\n'
        source_index.write_text(content, encoding='utf-8')
        index_url = source_index.name + '?v=' + sha256(content.encode()).hexdigest()[:10]
        index = dict(symbols={}, aliases={})
    data = dict(folios=items, extracts=excerpts, declarations=index, indexUrl=index_url,
                repositories=repositories or {}, liveContexts=contexts, variants=variants,
                annotationsUrl=annotations_url, inlineReadings=saved, leanVersion=version)
    parts = [";(()=>{", "'use strict'"]
    for name, value in data.items():
        encoded = json.dumps(value, ensure_ascii=False).replace('<', r'\u003c')
        parts.append('const '+name+'='+encoded+';')
    parts.append(example_provider or "function liveExample(key, symbol){return symbol ? null : folios[key]?.example}")
    for script in ('parallel.js', 'browse.js', 'reader.js'):
        parts.append((_ROOT/script).read_text(encoding='utf-8'))
    return '\n'.join(parts)+'\n})();\n'
