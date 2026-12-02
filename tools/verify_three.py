"""Verify the pinned offline Three.js dependency and its runtime import closure."""
import hashlib
import json
from pathlib import Path
import re


VENDOR = Path(__file__).resolve().parents[1] / 'www' / 'vendor' / 'three'
manifest = json.loads((VENDOR / 'manifest.json').read_text())
assert manifest['version'] == '0.187.0'
for name, metadata in manifest['files'].items():
    path = VENDOR / name
    data = path.read_bytes()
    assert len(data) == metadata['bytes'], f'Size mismatch for {name}'
    assert hashlib.sha256(data).hexdigest() == metadata['sha256'], f'Checksum mismatch for {name}'
    if path.suffix != '.js':
        continue
    imports = re.findall(r'''(?:from\s*|import\s*)['"]([^'"]+)['"]''', data.decode())
    for reference in imports:
        assert reference.startswith('./'), f'Nonlocal import in {name}: {reference}'
        dependency = (path.parent / reference).resolve()
        assert dependency.parent == VENDOR.resolve()
        assert dependency.name in manifest['files']
print('Verified Three.js r187 checksums and local runtime imports (2.13 MB).')
