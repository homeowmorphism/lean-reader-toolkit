"""Package the two-proof demonstration independently from a private article library."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED


def pack(dest):
    root = Path(__file__).resolve().parent.parent
    page = (root / 'write.html').read_text(encoding='utf-8')
    payload = page.split('id="resources">', 1)[1].split('</script>', 1)[0]
    library = json.loads(payload)['library']
    starter = json.loads((root / 'example/proofs.json').read_text())
    if [(p['key'], p['url'], p['code']) for p in library] != [
        (key, p['source'], p['code']) for key, p in starter.items()
    ]:
        raise ValueError('Only package the two-proof starter')
    # Keep the linked source credits. Omit references to the project owner's private repo.
    page = page.replace('[CFSG-story](https://github.com/homeowmorphism/CFSG-story)', 'CFSG-story')
    page = page.replace('<body>', '<body data-example>', 1)
    page = page.replace('<title>Write with Lean · Lean Reader</title>', '<title>Why seven? · Lean Reader</title>')
    dest.mkdir(parents=True, exist_ok=True)
    (dest / 'Lean-Reader.html').write_text(page, encoding='utf-8')
    with ZipFile(dest / 'Lean-Reader-Kit.zip', 'w', ZIP_DEFLATED) as archive:
        archive.writestr('Lean-Reader.html', page)
        archive.write(root / 'writer/START.md', 'README.md')
        archive.write(root / 'example/seven.md', 'seven.md')
        for file in ('author.js', 'core.js', 'markdown.js', 'vendor/math.cjs', 'vendor/LICENSES.txt'):
            archive.write(root / 'writer' / file, 'writer/' + file)
        script = (root / 'writer/agent.cjs').read_text(encoding='utf-8')
        archive.writestr('writer/agent.cjs', script.replace('../write.html', '../Lean-Reader.html'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    pack(parser.parse_args().output)
