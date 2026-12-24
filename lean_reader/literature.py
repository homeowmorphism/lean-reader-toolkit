"""Author Literature Links v1 records from the reader's HTML and source selections.

The inverse lives in lean_reader.links. Neither the browser nor the ordinary build needs a
network connection, a Lean process or the Literature Links Python package.
"""
from hashlib import sha256
from html.parser import HTMLParser
import json
import re

from . import line_range

_SPACE = re.compile(r'[\t-\r \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+')


def source_position(raw, url, excerpt, *, declaration=None):
    """Locate an excerpt once in the original, pinned Lean file (raw bytes).

    Save the returned value keyed by the full range URL for offline exports.
    A browser offset into a snippet isn't a UTF-8 offset into its module.
    """
    first, last = line_range(url)
    lines = raw.splitlines(keepends=True)
    block = b''.join(lines[first - 1:last])
    if last > len(lines) or block.decode().replace('\r\n', '\n').replace('\r', '\n').rstrip() != excerpt:
        raise ValueError(f'Excerpt differs from pinned file: {url}')
    record = dict(start=sum(map(len, lines[:first - 1])), digest=sha256(excerpt.encode()).hexdigest())
    # Excerpts have LF newlines. Preserve the extra bytes in a CRLF source.
    crlf = [i for i, line in enumerate(lines[first - 1:last]) if line.endswith(b'\r\n')]
    if crlf:
        record['crlf'] = crlf
    if declaration:
        record['declaration'] = declaration
    return record


def _lean(url, code, start, phrase, positions, roots):
    first, last = line_range(url)
    repo, path = url.split('/blob/')
    version, path = path.split('/', 1)
    path = path.split('#')[0]
    root = roots.get(repo, '')
    if root and not path.startswith(root.rstrip('/') + '/'):
        raise ValueError(f'{path} is outside the Lean source root {root}')
    module = path[len(root):].lstrip('/').removesuffix('.lean').replace('/', '.')
    loc = dict(module=module, lines=[first, last])
    target = dict(type='lean', uri=repo, version=version, location=loc)
    if phrase is None:
        return target
    if not phrase or start < 0 or not code.startswith(phrase, start):
        raise ValueError(f'Missing Lean selection {phrase!r} in {url}')
    if positions is None:
        # With only the excerpt available, cite the lines containing the selection.
        line = first + code.count('\n', 0, start)
        loc['lines'] = [line, line + phrase.count('\n')]
        return target
    pos = positions.get(url)
    if not pos or pos['digest'] != sha256(code.encode()).hexdigest() or pos['start'] < 0:
        raise ValueError(f'Missing or stale source position for {url}')

    def offset(i):
        prefix = code[:i]
        newlines = prefix.count('\n')
        return pos['start'] + len(prefix.encode()) + sum(n < newlines for n in pos.get('crlf', ()))

    del loc['lines']
    loc['bytes'] = [offset(start), offset(start + len(phrase))]
    target['transcription'] = phrase
    if pos.get('declaration'):
        loc['declaration'] = pos['declaration']
    return target


def _quote(text, start, end):
    """Use enough adjacent text to select this occurrence, including overlaps."""
    selection = text[start:end].strip(' \u2060')
    if not selection:
        raise ValueError('Empty prose selection')
    start = text.index(selection, start, end)
    end = start + len(selection)
    width = 0
    while True:
        lo, hi = max(0, start - width), end + width
        context = text[lo:hi]
        if text.find(context) == text.rfind(context):
            result = {'exact': selection}
            if lo < start:
                result['prefix'] = text[lo:start]
            if text[end:hi]:
                result['suffix'] = text[end:hi]
            return result
        width = max(16, width * 2)


class _Page(HTMLParser):
    """Read only markup emitted by the toolkit, retaining the HTML text layer."""
    def __init__(self):
        super().__init__()
        self.text = ''
        self.skip = 0
        self.body = False
        self.spans = []
        self.claims = []
        self.pairs = []
        self.pair = None
        self.claim = None

    def handle_data(self, data):
        if self.body and not self.skip:
            chunk = _SPACE.sub(' ', data)
            self.text += chunk.lstrip(' ') if not self.text or self.text.endswith(' ') else chunk

    def handle_starttag(self, tag, attrs):
        if tag == 'body':
            self.body = True
        if tag in ('script', 'style', 'template'):
            self.skip += 1
        if not self.body or self.skip:
            return
        attrs = dict(attrs)
        at = len(self.text)
        if 'data-lean-parallel' in attrs:
            self.pairs.append({})
        if tag == 'button' and 'data-pair' in attrs:
            self.pair = self.pairs[-1].setdefault(int(attrs['data-pair']), [])
            self.pair.append([at])
        if tag != 'span':
            return
        word = None
        if 'data-lean' in attrs:
            if self.claim is not None:
                raise ValueError('Nested Lean claims')
            self.claim = dict(key=attrs['data-lean'], start=at, words=[])
            self.claims.append(self.claim)
        elif self.claim is not None:
            if 'data-word' in attrs:
                word = [int(attrs['data-word']), at]
                self.claim['words'].append(word)
            if {'assist', 'note-lean'}.intersection(attrs.get('class', '').split()):
                self.claim.setdefault('end', at)
        self.spans.append(('data-lean' in attrs, word))

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'template'):
            self.skip -= 1
        if tag == 'body':
            self.body = False
        if not self.body or self.skip:
            return
        if tag == 'button' and self.pair is not None:
            self.pair[-1].append(len(self.text))
            self.pair = None
        if tag == 'span' and self.spans:
            claim, word = self.spans.pop()
            if word is not None:
                word.append(len(self.text))
            if claim:
                self.claim.setdefault('end', len(self.text))
                self.claim = None


def _gloss_start(item, index, code, phrase):
    """Use the same default occurrence and UTF-16 offsets as reader.js."""
    offsets = item.get('glossOffsets', {})
    if isinstance(offsets, dict):
        offset = offsets.get(str(index), offsets.get(index))
    else:
        offset = offsets[index] if index < len(offsets) else None
    if offset is None:
        return code.find(phrase)
    encoded = code.encode('utf-16-le')
    if type(offset) is not int or not 0 <= offset * 2 < len(encoded):
        raise ValueError(f'Invalid gloss offset for {phrase!r}')
    return len(encoded[:2 * offset].decode('utf-16-le'))


def annotations(html, uri, topics, excerpts, *, positions=None, roots=None, parallel_sources=()):
    """Return the links in one UTF-8 HTML document, without modifying its markup.

    Pass the same topics and excerpts as bundle(). Optional parallel_sources
    lists the pinned source URL for each parallel reading in document order.
    No link implies mathematical equivalence, formal verification or review.
    """
    page = _Page()
    page.feed(html)
    page.close()
    if page.claim is not None or not uri or not page.text:
        raise ValueError(f'Expected a complete HTML page with a URI: {uri!r}')
    text = page.text.rstrip(' ')
    digest = sha256(html.encode()).hexdigest()
    records = []

    def add(span, url, phrase=None, start=0):
        subject = dict(type='html', uri=uri, sha256=digest, location=dict(quote=_quote(text, *span)))
        obj = _lean(url, excerpts[url], start, phrase, positions, roots or {})
        records.append(dict(subject=[subject], object=[obj]))

    for claim in page.claims:
        item = topics[claim['key']]
        words = claim['words']
        span = [claim['start'], claim['end']]
        # linked_sentence wraps a single highlighted phrase in each control.
        if len(words) != 1 or text[slice(*span)].strip(' \u2060') != text[slice(*words[0][1:])].strip(' \u2060'):
            add(span, item['sections'][0][1])
        for index, a, b in words:
            if not 0 <= index < len(item.get('gloss', [])):
                raise ValueError(f"Unknown phrase {claim['key']}[{index}]")
            phrase, _, *section = item['gloss'][index]
            tab = section[0] if section else 0
            if not 0 <= tab < len(item['sections']):
                raise ValueError(f"Unknown section {claim['key']}[{tab}]")
            url = item['sections'][tab][1]
            code = excerpts[url]
            start = _gloss_start(item, index, code, phrase)
            add([a, b], url, phrase, start)

    for pairs, url in zip(page.pairs, parallel_sources, strict=True):
        cursor = 0
        for prose, lean in pairs.values():
            phrase = text[slice(*lean)]
            start = excerpts[url].find(phrase, cursor)
            add(prose, url, phrase, start)
            cursor = start + len(phrase)
    return records


def jsonl(records):
    """Serialize complete, independent Literature Links records, one per line."""
    return ''.join(json.dumps(record, ensure_ascii=False, allow_nan=False,
                              separators=(',', ':')) + '\n' for record in records)
