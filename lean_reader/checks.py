"""Check individual excerpts, then extract Lean's annotations for the margin."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from dataclasses import dataclass, field
import json
import os
import subprocess

HERE = Path(__file__).resolve().parent
VERSION = '4.36.0'
SUB = 'd2bedd2af4a6fed903c47d21c7fc86a86f930d3f'
MATHLIB = 'fc4f59e577feb1a4956671bc04ac18aaaf8cd842'
SCRIPT = 'document.currentScript.readings='


def fingerprint(key, before, body, after):
    return sha256(json.dumps([VERSION, SUB, MATHLIB, key, before, body, after]).encode()).hexdigest()


def utf16(s):
    return len(s.encode('utf-16-le')) // 2


def pack(raw, case, expected_error=None):
    key, before, body, after = case
    if raw['source'] != before + body + after:
        raise ValueError(f'SubVerso failed to reproduce the input for {key}')
    if bool(raw['errors']) != bool(expected_error):
        raise ValueError(f'Unexpected diagnostics for {key}: {raw["errors"]}')
    if expected_error and (len(raw['errors']) != 1 or expected_error not in raw['errors'][0]):
        raise ValueError(f'The changed version of {key} failed for another reason')
    data = body.encode()
    base = len(before.encode())

    def offset(n):
        return utf16(data[:n].decode())

    tokens = []
    # Preserve the binding site across repeated uses, including shadowed names.
    # Never point into setup code outside the displayed source.
    binders = {}
    for t in raw['tokens']:
        a = t['start'] - base
        if 'localId' in t:
            binders.setdefault(t['localId'], a)
        if not 0 <= a < len(data):
            continue
        value = t['text']
        b = a + len(value.encode())
        if data[a:b].decode() != value:
            raise ValueError('Token offset mismatch')
        kind = t['kind']
        if kind in ('var', 'const', 'keyword', 'sort') or 'type' in t and kind != 'const anon-ctor':
            name = t.get('name', '')
            if kind == 'var':
                binder = binders.get(t.get('localId'), -1)
                name = str(offset(binder)) if binder >= 0 else ''
            tokens.append([offset(a), offset(b), kind, name, t.get('type', '')])
    return dict(digest=fingerprint(*case), tokens=tokens, errors=raw['errors'])



@dataclass
class CheckPlan:
    """Trusted source excerpts, their file contexts and optional counterexamples.

    Variants are keyed by source URL. A variant must make exactly one change
    and trigger a specific Lean diagnostic. It never gets a checked badge.
    """
    excerpts: dict
    contexts: dict
    variants: dict = field(default_factory=dict)

    def cases(self):
        seen = set(self.contexts)
        if self.variants.keys() - self.contexts.keys():
            raise ValueError('A variant needs a checked base passage')
        for url, c in self.contexts.items():
            body = self.excerpts[url]
            yield url, c['before'], body, c['after']
            if url in self.variants:
                v = self.variants[url]
                if (not v['key'] or v['key'] in seen or not v['expected'] or not v['original']
                        or body.count(v['original']) != 1 or not v['replacement']
                        or v['replacement'] == v['original']):
                    raise ValueError(f'Review variant for {url}')
                seen.add(v['key'])
                yield v['key'], c['before'], body.replace(v['original'], v['replacement']), c['after']

    def expected(self):
        return {v['key']: v['expected'] for v in self.variants.values()}

    def verify(self, records):
        errors = self.expected()
        cases = list(self.cases())
        digests = {case[0]: fingerprint(*case) for case in cases}
        if {k: r['digest'] for k, r in records.items()} != digests:
            raise ValueError('Lean inputs changed. Regenerate annotations before publishing.')
        for key, _, body, _ in cases:
            record = records[key]
            messages = record['errors']
            if key in errors:
                if len(messages) != 1 or errors[key] not in messages[0]:
                    raise ValueError(f'Expected rejection missing for {key}')
            elif messages:
                raise ValueError(f'Unexpected Lean error for {key}')
            if not record['tokens'] or any(not 0 <= a < b <= utf16(body)
                                           for a,b,*_ in record['tokens']):
                raise ValueError(f'Invalid Lean token ranges for {key}')

    def load(self, path):
        text = Path(path).read_text(encoding='utf-8')
        if not text.startswith(SCRIPT) or not text.endswith(';\n'):
            raise ValueError('Missing SubVerso data')
        records = json.loads(text[len(SCRIPT):-2])
        self.verify(records)
        return records

    def validate(self, path):
        self.load(path)
        path = Path(path)
        return path.name + '?v=' + sha256(path.read_bytes()).hexdigest()[:10]

    def build(self, subverso, output, jobs=2):
        """Run the compiler and exporter on trusted inputs, then atomically save."""
        records = _compile(self, Path(subverso).resolve(), jobs)
        self.verify(records)
        text = json.dumps(records, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
        output = Path(output)
        target = output.with_suffix('.tmp')
        target.write_text(SCRIPT + text + ';\n', encoding='utf-8')
        target.replace(output)
        print(f'Checked {len(self.contexts)} excerpts. Expected rejections: {len(self.variants)}.')


def _compile(plan, sub, jobs):
    tool = sub / '.lake/build/bin/subverso-extract-mod'
    if not tool.exists():
        raise SystemExit('Build subverso-extract-mod with Lean ' + VERSION)
    def check_revision(repo, rev):
        if subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip() != rev:
            raise SystemExit('Wrong revision at '+str(repo))
    check_revision(sub, SUB)
    env = os.environ.copy()
    env['LEAN_SYSROOT'] = subprocess.check_output(['lean', '--print-prefix'], text=True).strip()
    if ('version ' + VERSION + ',') not in subprocess.check_output(['lean', '--version'], text=True):
        raise SystemExit('Select Lean ' + VERSION)
    paths = [Path(p).resolve() for p in env.get('LEAN_PATH', '').split(os.pathsep) if p]
    mathlib = next((p for p in paths if (p/'Mathlib.olean').is_file()), None)
    if not mathlib:
        raise SystemExit('Set LEAN_PATH to the built Mathlib project and its dependencies')
    check_revision(mathlib.parents[3], MATHLIB)
    env['LEAN_PATH'] = os.pathsep.join(map(str, [sub/'.lake/build/lib/lean', *paths]))
    env['LEAN_SRC_PATH'] = ''
    env.setdefault('LEAN_NUM_THREADS', '3')
    inputs = list(plan.cases())
    errors = plan.expected()
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        def extract(pair):
            i, (key, setup, code, end) = pair
            module = f'Passage{i}'
            source = setup + code + end
            file = folder/(module+'.lean')
            file.write_text(source)
            # Extraction can also succeed on erroneous input. Check with Lean separately.
            checked = subprocess.run(['lean', file.name], cwd=folder, env=env, text=True,
                                     stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            if key in errors:
                ok = checked.returncode == 1 and errors[key] in checked.stdout
            else:
                ok = checked.returncode == 0 and 'uses `sorry`' not in checked.stdout
            if not ok:
                raise ValueError(f'{key}\n{checked.stdout}')
            target = folder/(module+'.json')
            subprocess.run([tool, '--not-server', module, target], cwd=folder, env=env, check=True)
            print(module, 'expected error' if key in errors else 'checked', flush=True)
            return target
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            files = list(pool.map(extract, enumerate(inputs)))
        subprocess.run(['lean', '--run', HERE/'Read.lean', *files], cwd=folder, env=env, check=True)
        records = {case[0]: pack(json.loads(Path(str(path)+'.reading').read_text()), case, errors.get(case[0]))
                   for case, path in zip(inputs, files)}
        return records
