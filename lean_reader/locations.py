"""Get definition links and previews from the same pinned Mathlib used by CheckPlan."""
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from .checks import MATHLIB, VERSION, HERE


def resolve_names(names):
    paths = [Path(p).resolve() for p in os.environ.get('LEAN_PATH','').split(os.pathsep) if p]
    mathlib = next((p.parents[3] for p in paths if (p / 'Mathlib.olean').is_file()), None)
    if not mathlib:
        raise SystemExit('Set LEAN_PATH to the built Mathlib project and its dependencies')
    if subprocess.check_output(['git', '-C', mathlib, 'rev-parse', 'HEAD'], text=True).strip() != MATHLIB:
        raise SystemExit('Select the pinned Mathlib checkout.')
    if ('version ' + VERSION + ',') not in subprocess.check_output(['lean', '--version'], text=True):
        raise SystemExit('Select Lean ' + VERSION)
    core = Path(subprocess.check_output(['lean', '--print-prefix'], text=True).strip())/'src/lean'
    with TemporaryDirectory() as tmp:
        target = Path(tmp)/'names'
        target.write_text('\n'.join(sorted(set(names))))
        output = subprocess.check_output(['lean', HERE/'Locations.lean'], text=True,
                env=dict(os.environ, LEAN_READER_NAMES=str(target)))
    links = {}
    previews = {}
    for result in output.splitlines():
        if not result.startswith('source\t'):
            continue
        _, name, module, line = result.split('\t')
        rel = module.replace('.', '/') + '.lean'
        if module.startswith('Mathlib.'):
            root = mathlib
            prefix = f'leanprover-community/mathlib4/blob/{MATHLIB}/'
        elif module.startswith(('Init.', 'Lean.', 'Std.')):
            root = core
            prefix = f'leanprover/lean4/blob/v{VERSION}/src/'
        else:
            continue
        file = root / rel
        lines = file.read_text().splitlines() if file.is_file() else []
        if 0 < int(line) <= len(lines):
            previews[name] = lines[int(line)-1].strip()[:185]
            links[name] = f'https://github.com/{prefix}{rel}#L{line}'
    return links, previews
