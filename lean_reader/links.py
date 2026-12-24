"""Resolve Literature Links in the publisher's local, revision-pinned corpus.

Only the publisher supplies HTML and Lean files. An imported URI is an identifier,
never a file to read, a script to run or a network address to request.
"""
from dataclasses import dataclass
from hashlib import sha256
from html import escape, unescape
import json
import re

from . import bundle, panel, stylesheet
from .literature import _Page, _lean, _gloss_start, _SPACE
from .markup import _claim, icon


def _unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate field {key!r}')
        result[key] = value
    return result


def _invalid(token):
    raise ValueError(f'Invalid JSON number {token}')


def loads(text):
    """Read one self-contained JSON annotation or a JSONL file, preserving metadata."""
    def decode(source):
        obj = json.loads(source, object_pairs_hook=_unique, parse_constant=_invalid)
        if not isinstance(obj, dict):
            raise ValueError('Expected an annotation object')
        return obj

    try:
        return [decode(text)]
    except json.JSONDecodeError:
        return [decode(line) for line in text.split('\n') if line.strip()]


def _one(record, side, kind):
    ends = record.get(side)
    if not isinstance(ends, list) or len(ends) != 1 or not isinstance(ends[0], dict):
        raise ValueError(f'Expected exactly one {kind} {side}')
    end = ends[0]
    if end.get('type') != kind or not isinstance(end.get('uri'), str) or not end['uri']:
        raise ValueError(f'Expected a {kind} {side} with a URI')
    loc = end.get('location')
    if not isinstance(loc, dict) or 'profile' in loc:
        raise ValueError(f'Expected a built-in {kind} location')
    return end


def _span(text, start, end):
    phrase = text[start:end].strip(' \u2060')
    start = text.index(phrase, start, end)
    return start, start + len(phrase)


def _subject(end, uri, digest, page):
    if end['uri'] != uri or end.get('sha256', digest) != digest:
        raise ValueError('Wrong HTML document or stale SHA-256 digest')
    if 'version' in end and 'sha256' not in end:
        raise ValueError('A versioned HTML page needs a matching digest')
    loc = end['location']
    if set(loc) == {'fragment'} and isinstance(loc['fragment'], str):
        spans = page.fragments.get(loc['fragment'], [])
        if len(spans) != 1 or len(spans[0]) != 2:
            raise ValueError('Missing or ambiguous HTML fragment')
        return _span(page.text, *spans[0])
    q = loc.get('quote')
    if (set(loc) != {'quote'} or not isinstance(q, dict) or not q.get('exact')
            or q.keys() - {'exact', 'prefix', 'suffix'} or not all(isinstance(s, str) for s in q.values())):
        raise ValueError('Expected an HTML quote or fragment')
    prefix = q.get('prefix', '')
    full = prefix + q['exact'] + q.get('suffix', '')
    start = page.text.find(full)
    if start < 0 or start != page.text.rfind(full):
        raise ValueError(f"Missing or ambiguous quote {q['exact']!r}. Supply prefix or suffix.")
    start += len(prefix)
    return start, start + len(q['exact'])


@dataclass(frozen=True)
class Selection:
    url: str
    # Character range in a displayed excerpt, or None for the whole excerpt.
    part: tuple | None = None


def _local_bytes(code, position, bounds):
    if position['digest'] != sha256(code.encode()).hexdigest():
        raise ValueError('Stale Lean excerpt')
    raw = code.encode()
    if position.get('crlf'):
        raw = b''.join(line.replace(b'\n', b'\r\n') if i in position['crlf'] else line
                       for i, line in enumerate(raw.splitlines(keepends=True)))
    a, b = (n - position['start'] for n in bounds)
    if a < 0 or b > len(raw):
        return None

    def index(offset):
        if raw[max(0, offset-1):offset+1] == b'\r\n':
            raise ValueError('Selection splits a CRLF')
        return len(raw[:offset].decode().replace('\r\n', '\n'))
    return index(a), index(b)


class _Corpus:
    def __init__(self, excerpts, positions, roots):
        self.excerpts = excerpts
        self.positions = positions or {}
        self.sources = {url: _lean(url, code, 0, None, None, roots or {})
                        for url, code in excerpts.items()}

    def resolve(self, end):
        loc = end['location']
        if (loc.keys() - {'module', 'declaration', 'lines', 'bytes'}
                or not (loc.get('module') or loc.get('declaration')) or 'sha256' in end):
            raise ValueError('Expected a Lean module or declaration')
        if 'bytes' in loc and ('lines' in loc or not end.get('version')):
            raise ValueError('A byte selection needs a version and excludes lines')
        for field in ('lines', 'bytes'):
            if field not in loc:
                continue
            pair = loc[field]
            if (not loc.get('module') or not isinstance(pair, list) or len(pair) != 2
                    or not all(type(n) is int for n in pair)
                    or not (0 <= pair[0] < pair[1] if field == 'bytes' else 0 < pair[0] <= pair[1])):
                raise ValueError(f'Expected a module with a valid {field} range')
        matches = []
        for url, src in self.sources.items():
            where = src['location']
            if end['uri'] != src['uri'] or end.get('version', src['version']) != src['version']:
                continue
            if loc.get('module', where['module']) != where['module']:
                continue
            pos = self.positions.get(url)
            if 'declaration' in loc and (not pos or not loc['declaration'] or
                                         pos.get('declaration') != loc['declaration']):
                continue
            code = self.excerpts[url]
            if 'declaration' in loc and pos['digest'] != sha256(code.encode()).hexdigest():
                raise ValueError('Stale Lean declaration')
            part = None
            if 'bytes' in loc:
                if not pos:
                    continue
                part = _local_bytes(code, pos, loc['bytes'])
                if part is None:
                    continue
            elif 'lines' in loc:
                first, last = where['lines']
                a, b = loc['lines']
                if a < first or b > last:
                    continue
                if (a, b) != (first, last):
                    lines = code.split('\n')
                    start = sum(len(s) + 1 for s in lines[:a-first])
                    part = start, start + len('\n'.join(lines[a-first:b-first+1]))
            elif 'declaration' not in loc:
                continue  # An excerpt cannot stand in for an entire module.
            matches.append(Selection(url, part))
        # Prefer a registered excerpt with precisely the requested lines.
        if 'lines' in loc and any(m.part is None for m in matches):
            matches = [m for m in matches if m.part is None]
        if len(matches) != 1:
            raise ValueError(f'Unresolved or ambiguous Lean selection {loc!r}. Check revision and positions.')
        match = matches[0]
        value = self.excerpts[match.url][slice(*match.part)] if match.part else self.excerpts[match.url]
        if not value or ('transcription' in end and end['transcription'] != value):
            raise ValueError('Lean transcription differs from the pinned selection')
        return match


def _resolve(page, html, uri, records, excerpts, positions, roots):
    corpus = _Corpus(excerpts, positions, roots)
    digest = sha256(html.encode()).hexdigest()
    selections = {}
    for i, record in enumerate(records, 1):
        try:
            if record.get('relation') == 'noMatch':
                raise ValueError('A checked absence cannot open a Lean passage')
            span = _subject(_one(record, 'subject', 'html'), uri, digest, page)
            if span in selections:
                raise ValueError('More than one link for the same prose')
            selections[span] = corpus.resolve(_one(record, 'object', 'lean'))
        except ValueError as exc:
            raise ValueError(f'{uri}, annotation {i}: {exc}') from exc
    return selections


class _Document(_Page):
    """Locate the publisher's control slots and plain text in the original HTML."""
    protected = {'a', 'button', 'textarea', 'select', 'svg', 'math', 'noscript', 'title'}
    void = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}

    def __init__(self, html):
        super().__init__()
        self.html = html
        self.starts = [0] + [m.end() for m in re.finditer('\n', html)]
        self.slots = []
        self.fragments = {}
        self.open_ids = []
        self.nodes = []
        self.blocked = 0
        self.closing = {}
        self.feed(html)
        self.close()
        self.text = self.text.rstrip(' ')
        if self.claim is not None or not self.text:
            raise ValueError('Expected a document with an explicit body')

    def _raw_offset(self):
        line, col = self.getpos()
        return self.starts[line - 1] + col

    def handle_starttag(self, tag, attrs):
        dest = dict(attrs)
        if self.body and not self.skip:
            if tag in self.protected:
                self.blocked += 1
            if tag not in self.void and 'id' in dest:
                span = [len(self.text)]
                self.fragments.setdefault(dest['id'], []).append(span)
                self.open_ids.append((tag, span, 0))
            elif self.open_ids and self.open_ids[-1][0] == tag:
                name, span, depth = self.open_ids[-1]
                self.open_ids[-1] = name, span, depth + 1
            for attr in ('data-lean', 'data-word', 'data-pair'):
                if attr not in dest:
                    continue
                match = re.search(r'\s' + attr + r'="([^"]*)"', self.get_starttag_text())
                if not match:
                    raise ValueError('Use the toolkit markup for formatted controls')
                self.slots.append((self._raw_offset() + match.start(1), self._raw_offset() + match.end(1)))
                # Discard the original destinations. The records supply them.
                if attr == 'data-pair':
                    dest[attr] = str(self.button)
                    self.button += 1
                else:
                    dest[attr] = '0'
            if 'data-lean-parallel' in dest:
                self.button = 0
        super().handle_starttag(tag, list(dest.items()))

    def handle_endtag(self, tag):
        if tag in ('head', 'body') and not self.skip:
            self.closing[tag] = self._raw_offset()
        if self.body and not self.skip:
            if tag in self.protected:
                self.blocked -= 1
            if self.open_ids and self.open_ids[-1][0] == tag:
                name, span, depth = self.open_ids.pop()
                if depth:
                    self.open_ids.append((name, span, depth - 1))
                else:
                    span.append(len(self.text))
        super().handle_endtag(tag)

    def handle_data(self, data):
        before = len(self.text)
        super().handle_data(data)
        if not self.blocked and len(self.text) > before:
            self.nodes.append((before, len(self.text), self._raw_offset(), data))


def _replace(html, edits):
    result, cursor = [], 0
    for a, b, value in sorted(edits):
        if a < cursor:
            raise ValueError('Overlapping selections')
        result.extend((html[cursor:a], value))
        cursor = b
    return ''.join(result) + html[cursor:]


def _only(options, label):
    if len(options) != 1:
        raise ValueError(f'Missing or ambiguous reader destination for {label}')
    return options[0]


def bind(html, uri, records, topics, excerpts, *, positions=None, roots=None, parallel_sources=()):
    """Bind a formatted toolkit template, replacing *all* targets from Literature Links.

    Each whole passage selects a topic by its opening section. Each nested word
    selects an exact range in that topic, including its other sections.
    """
    page = _Document(html)
    links = _resolve(page, html, uri, records, excerpts, positions, roots)
    targets = {}
    for key, item in topics.items():
        if not re.fullmatch(r'[a-z0-9_-]+', key):
            raise ValueError('Invalid topic key')
        for index, (phrase, _, *tabs) in enumerate(item.get('gloss', [])):
            url = item['sections'][tabs[0] if tabs else 0][1]
            start = _gloss_start(item, index, excerpts[url], phrase)
            selection = Selection(url, (start, start + len(phrase)))
            targets.setdefault(selection, []).append((key, index))

    def take(span):
        if span not in links:
            raise ValueError(f'Missing annotation for {page.text[slice(*span)]!r}')
        return links.pop(span)

    controls = []
    for claim in page.claims:
        whole = _span(page.text, claim['start'], claim['end'])
        words = [_span(page.text, a, b) for _, a, b in claim['words']]
        key = None
        if words != [whole]:
            selected = take(whole)
            key = _only([k for k, v in topics.items()
                         if Selection(v['sections'][0][1]) == selected], selected)
        indices = []
        for span in words:
            selected = take(span)
            key, index = _only([(k, i) for k, i in targets.get(selected, []) if key is None or k == key],
                               selected)
            indices.append(str(index))
        controls.append((claim['start'], [key, *indices]))

    for pairs, url in zip(page.pairs, parallel_sources, strict=True):
        spans = [button[0] for button in pairs.values()]
        n = len(spans) // 2
        choices, cursor = {}, 0
        for i, lean in enumerate(spans[n:]):
            phrase = page.text[slice(*lean)]
            start = excerpts[url].find(phrase, cursor)
            if start < 0:
                raise ValueError('The parallel reading no longer matches its Lean source')
            cursor = start + len(phrase)
            choices[Selection(url, (start, cursor))] = i
        order = [choices.get(take(tuple(s))) for s in spans[:n]]
        if order != list(range(n)):
            raise ValueError('The parallel reading disagrees with its ordered explanations')
        controls.append((spans[0][0], [str(i) for i in order + order]))
    if links:
        raise ValueError('An annotation has no corresponding template slot')
    values = [value for _, group in sorted(controls) for value in group]
    return _replace(html, [(a, b, value) for (a, b), value in zip(page.slots, values, strict=True)])


def compile_page(html, uri, topics, excerpts, *, records=None, **options):
    """Compile author shorthand or supplied Literature Links to static reader markup."""
    from .literature import annotations

    if records is None:
        records = annotations(html, uri, topics, excerpts, **options)
    records = list(records)
    output = bind(html, uri, records, topics, excerpts, **options)
    # The same quote still selects the same prose after replacing only attributes.
    # Preserve the contributor's metadata and leave the input records untouched.
    digest = sha256(output.encode()).hexdigest()
    published = [dict(r, subject=[dict(r['subject'][0], sha256=digest)]) for r in records]
    return output, published


def _text_edits(page, labels):
    """Wrap selections without treating text or character references as new HTML."""
    edits = []
    for start, end, offset, text in page.nodes:
        inside = sorted(span for span in labels if start <= span[0] < span[1] <= end)
        if not inside:
            continue
        stop = page.html.find('<', offset)
        if stop < 0 or unescape(page.html[offset:stop]) != text:
            raise ValueError('Use one ordinary HTML text node for each quote')
        # One entry per normalized text boundary, in decoded character offsets.
        edges = [0]
        for match in _SPACE.finditer(text):
            edges.extend(range(edges[-1] + 1, match.start() + 1))
            edges.append(match.end())
        edges.extend(range(edges[-1] + 1, len(text) + 1))
        edges = edges[-(end-start+1):]  # Leading space may belong to the prior node.
        chunks, cursor = [], 0
        for span in inside:
            a, b = (edges[i - start] for i in span)
            if a < cursor:
                raise ValueError('Overlapping annotations')
            key, word = labels.pop(span)
            phrase = escape(text[a:b])
            if word:
                phrase = f'<span data-word="0">{phrase}&#8288;{icon}</span>'
            else:
                phrase += '&#8288;' + icon
            chunks.extend((escape(text[cursor:a]), _claim(key, f'<span class="ink-link">{phrase}</span>')))
            cursor = b
        edits.append((offset, stop, ''.join(chunks) + escape(text[cursor:])))
    if labels:
        raise ValueError('Each new link must fit in one plain text node outside interactive content')
    return edits


def render_article(html, uri, records, excerpts, *, positions=None, roots=None, index=None,
                   checks=None, annotations=None):
    """Turn ordinary, trusted HTML and Literature Links into a standalone reader.

    Each link needs one HTML quote or fragment and one local Lean selection.
    No glossary, data attributes or topic keys are required from the author.
    """
    page = _Document(html)
    if page.slots or set(page.closing) != {'head', 'body'}:
        raise ValueError('Supply unmarked HTML with explicit head and body elements')
    records = list(records)
    if not records:
        raise ValueError('No annotations supplied')
    selections = _resolve(page, html, uri, records, excerpts, positions, roots)
    topics, labels, used = {}, {}, {}
    for i, ((span, target), record) in enumerate(zip(selections.items(), records, strict=True)):
        key = f'link-{i}'
        obj = record['object'][0]
        loc = obj['location']
        title = obj.get('title') or loc.get('declaration') or loc['module']
        hint = record.get('note', '')
        if not isinstance(title, str) or not isinstance(hint, str):
            raise ValueError('A title and a note must be text')
        topic = dict(title=title, sections=[('Source', target.url)], hint=hint)
        code = used[target.url] = excerpts[target.url]
        if target.part:
            a, b = target.part
            topic['gloss'] = [(code[a:b], hint)]
            topic['glossOffsets'] = [len(code[:a].encode('utf-16-le')) // 2]
        topics[key] = topic
        labels[span] = (key, target.part is not None)
    edits = _text_edits(page, labels)
    head, body = page.closing['head'], page.closing['body']
    edits.append((head, head, '<style>' + stylesheet() + '</style>'))
    if checks is not None:
        used.update({url: excerpts[url] for url in checks.contexts})
    script = bundle(topics, used, index, checks=checks, annotations=annotations, inline_annotations=True)
    edits.append((body, body, panel() + '<script>' + script + '</script>'))
    return _replace(html, edits)
