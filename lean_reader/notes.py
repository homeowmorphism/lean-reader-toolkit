"""Data-only contribution format. The publisher owns the independent review list."""
from hashlib import sha256
import json
import re
from . import line_range


def _digest(text):
    return sha256(text.encode('utf-8')).hexdigest()


def propose(*, id, author, kind, source, body, quote, text):
    """Make a proposed note. Nothing is published by this operation."""
    note = dict(id=id, author=author, kind=kind, source=source,
                excerpt_sha256=_digest(body), quote=quote, text=text)
    _check(note, body)
    return note


def _check(note, body):
    fields = {'id','author','kind','source','excerpt_sha256','quote','text'}
    if set(note) != fields or not all(isinstance(s, str) and s.strip() for s in note.values()):
        raise ValueError('Expected a complete plain-text note')
    if not re.fullmatch(r'[a-z0-9_-]{1,80}', note['id']) or note['kind'] not in ('person','agent'):
        raise ValueError('Invalid note ID or contributor type')
    line_range(note['source'])
    if _digest(body) != note['excerpt_sha256']:
        raise ValueError(f"Source changed for {note['id']}. Review the new revision.")
    quote = note['quote']
    start = body.find(quote)
    if start < 0 or body.find(quote, start+1) >= 0:
        raise ValueError(f"Select a unique phrase for {note['id']}")


def review_digest(note):
    """Identify an exact proposal, including authorship and the pinned revision."""
    return _digest(json.dumps(note, sort_keys=True, ensure_ascii=False, separators=(',', ':')))


def reviewed_gloss(notes, approvals, sections, excerpts):
    """Build glossary entries in publisher-defined order. Unlisted drafts stay out."""
    selected = {}
    for note in notes:
        key = note['id']
        if key not in approvals:
            continue
        if key in selected or review_digest(note) != approvals[key]:
            raise ValueError(f'Duplicate or revised note {key}. Review required.')
        selected[key] = note
    result, spans = [], []
    for key in approvals:
        if key not in selected:
            raise ValueError(f'Missing reviewed note {key}')
        note = selected[key]
        url = note['source']
        indexes = [i for i, (_, source) in enumerate(sections) if source == url]
        if len(indexes) != 1:
            raise ValueError(f'No unique section for {key}')
        body = excerpts[url]
        _check(note, body)
        quote = note['quote']
        start = body.index(quote)
        end = start + len(quote)
        if any(url == u and start < b and a < end for u,a,b in spans):
            raise ValueError(f'Overlapping notes at {key}')
        spans.append((url, start, end))
        # The reader inserts the attribution as textContent. Never accept HTML here.
        credit = note['author'] + (' (agent)' if note['kind'] == 'agent' else '')
        result.append((quote, note['text'] + ' — ' + credit, indexes[0]))
    return result
