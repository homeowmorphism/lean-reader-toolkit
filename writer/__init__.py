"""Build an offline authoring tool from an arbitrary catalog of Lean passages."""
from hashlib import sha256
import json
from pathlib import Path
import re

from lean_reader import bundle, live_script, panel, stylesheet, line_range
from lean_reader.checks import VERSION
from lean_reader.markup import icon


def read(name):
    return (Path(__file__).parent / name).read_text(encoding='utf-8')


bridge = """
const articleData = JSON.parse(document.getElementById('article-data').textContent)
Object.assign(folios, articleData.folios)
Object.assign(extracts, articleData.extracts)
function liveExample(){return null}
"""
article_css = """
body{margin:0;color:#27241e;background:#fbf8f0;font:clamp(1.2rem,2vw,1.5rem)/1.65 Georgia,serif}
main{padding:clamp(25px,7vw,90px) 0;width:min(88%,42rem);margin:auto;overflow-wrap:anywhere}
h1{font:500 clamp(2.3rem,4.4vw,3.7rem)/1.1 Georgia,serif;letter-spacing:-.045em;margin:0 0 .55em}
.article{white-space:pre-wrap}
"""
def write_editor(path, library, excerpts, index=None, checks=None, records=None, repos=None,
                 *, sample='', credits=''):
    """Use trusted excerpts and an optional checked build. No project imports at runtime."""
    library = [dict(entry) for entry in library]
    if len({p['url'] for p in library}) != len(library):
        raise ValueError("Give each source one catalog entry")
    for entry in library:
        line_range(entry['url'])
        body = excerpts.get(entry['url'])
        if not body or entry['code'] != body:
            raise ValueError('Catalog code must match the original excerpt')
        entry.setdefault('options', [])
        if any(not opt['quote'] or opt['quote'] not in body for opt in entry['options']):
            raise ValueError('A suggested expression is missing from its passage')
    reader = bundle({}, excerpts, index, checks=checks, annotations=records,
                    inline_annotations=True, example_provider=bridge, repositories=repos)
    keys = set()
    for entry in library:
        key = entry.get('key') or re.sub(r'[^a-z0-9]+', '-', entry['title'].lower()).strip('-')
        if key in keys:
            key += '-' + sha256(entry['url'].encode()).hexdigest()[:8]
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',key) or key in keys:
            raise ValueError('Expected a unique passage key in lowercase ASCII')
        keys.add(key)
        entry['key'] = key
        entry['status'] = ('Checked · Lean ' + VERSION if checks and entry['url'] in checks.contexts
                           else 'Source excerpt')
    licenses = read('vendor/LICENSES.txt').replace('*/', '* /')
    math_style = '<style>/*' + licenses + '*/' + read('vendor/math.css') + '</style>'
    resources = dict(
        mathStyle=math_style, sample=sample,
        library=library, icon=icon, styles='<style>'+stylesheet()+article_css+read('article.css')+'</style>',
        reader=panel()+'<script>'+live_script()+'</script><script>'+reader+'</script>'+credits)
    writer = (read('template.html')
              .replace('__CREDITS__', credits)
              .replace('__STYLE__', read('style.css'))
              .replace('__CORE__', '\n;'.join(read(f) for f in (
                  'vendor/math.cjs', 'vendor/view.js', 'core.js', 'markdown.js', 'author.js', 'editor.js')))
              .replace('__APP__', read('app.js'))
              .replace('__RESOURCES__', json.dumps(resources,ensure_ascii=False).replace('<',r'\u003c')))
    Path(path).write_text(writer, encoding='utf-8')
