"""Read the JSON assignments from a local CFSG-story build without running site scripts."""
from hashlib import sha256
import json

from lean_reader import line_range
from lean_reader.checks import CheckPlan


def story_credits(folder):
    """Keep the source notices with the full library, including in exported HTML."""
    files = ('Mathlib-credits.txt', 'Declaration-credits.txt')
    notes = [(folder / 'assets' / name).read_text(encoding='utf-8') for name in files]
    if not all(note.strip() for note in notes):
        raise ValueError('The story build needs both source notices.')
    body = '\n'.join(notes).replace('--', '- -')
    return f'<!-- CFSG-story source notices\n{body}\n-->'


def load_story(folder):
    values = {}
    for line in (folder / 'margin.js').read_text(encoding='utf-8').split('\n'):
        if line.startswith('const ') and line.endswith(';'):
            name, _, raw = line[6:-1].partition('=')
            if name in ('folios', 'extracts', 'liveContexts', 'variants',
                        'repositories', 'annotationsUrl', 'indexUrl'):
                values[name] = json.loads(raw)

    def asset(key, name):
        path = folder / name
        digest = sha256(path.read_bytes()).hexdigest()[:10]
        if values[key] != name + '?v=' + digest:
            raise ValueError(f'{name} has changed. Rebuild CFSG-story before importing.')
        return path

    annotations = asset('annotationsUrl', 'lean-annotations.js')
    raw = asset('indexUrl', 'source-index.js').read_text(encoding='utf-8').strip()
    index = json.loads(raw.removeprefix('document.currentScript.definitions=').removesuffix(';'))
    excerpts = values['extracts']
    plan = CheckPlan(excerpts, values['liveContexts'], values['variants'])
    library = {}
    for item in values['folios'].values():
        for at, (label, url) in enumerate(item['sections']):
            line_range(url)
            title = item['title']
            if len(item['sections']) > 1:
                title += ' · ' + label
            entry = library.setdefault(url, dict(title=title, url=url, code=excerpts[url], options=[]))
            for quote, note, *where in item.get('gloss', []):
                if (where or [0])[0] != at:
                    continue
                if not quote or quote not in excerpts[url]:
                    raise ValueError(f'Stale Lean annotation for {title}')
                if not any(o['quote'] == quote for o in entry['options']):
                    entry['options'].append(dict(quote=quote, note=note))
    if library.keys() != excerpts.keys():
        raise ValueError('Every story excerpt must have a title and a source.')
    return library, excerpts, index, plan, annotations, values['repositories']
