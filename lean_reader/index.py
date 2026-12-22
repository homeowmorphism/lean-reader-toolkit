"""Build a reviewed, finite index of declarations from local Lean files."""
import re
from . import declaration, line_range, source_slice

_HEADER = re.compile(
    r"^(?:@\[.*?\] |protected |noncomputable |public )*"
    r"(?:def|theorem|lemma|abbrev|structure|class|inductive) ([\w.']+)"
)


def discover(files, excerpts, *, skip=(), limit=45):
    """Find candidates in selected excerpts. Explicit ranges take precedence in the calling project.

    This is a heuristic for short, top-level indented declarations, not a Lean parser.
    File keys are full GitHub blob URLs without line fragments. Values are source text.
    """
    result = {}
    for url, excerpt in excerpts.items():
        base = url.split('#')[0]
        source = files[base]
        if source_slice(source, url) != excerpt:
            raise ValueError(f"Excerpt does not match {url}")
        lines = source.splitlines()
        first, _ = line_range(url)
        for start, row in enumerate(excerpt.splitlines(), first):
            match = _HEADER.match(row)
            if not match or match[1] in skip:
                continue
            key = match[1]
            end = start
            while end < len(lines) and lines[end].strip() and lines[end].startswith((' ', '\t')):
                if end >= start + limit:
                    raise ValueError(f"Use an explicit source range for {key}")
                end += 1
            target = f'{base}#L{start}-L{end}'
            if key in result and result[key]['source'] != target:
                raise ValueError(f"Disambiguate {key} with explicit source ranges")
            result[key] = declaration(source, target)
    return result
