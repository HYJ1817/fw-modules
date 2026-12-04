"""Regenerate the self-contained QX script; no network or external Python packages."""
from pathlib import Path
import hashlib

root = Path(__file__).resolve().parent
locked = {
    'crypto-js.min.js': '769a555de553babc35a3338f344dd7aa16260c93cea2c7db290707c90484e7cc',
    'pako.min.js': 'ede2693a4a6a5126b9d35669062b358ecab6ae7b9b86a1cf302feb45a8514907',
}
parts = ['/* 糖心 Vlog · Rex/QX 1.0.0 — see bundled third-party licenses. */']
for name, digest in locked.items():
    source = (root / 'vendor' / name).read_bytes()
    if hashlib.sha256(source).hexdigest() != digest:
        raise SystemExit(f'Dependency hash mismatch: {name}')
    parts.append(source.decode('utf-8'))
bridge = (root / 'bridge-core.js').read_text(encoding='utf-8')
marker = '/* @include cover-core.js */'
if bridge.count(marker) != 1:
    raise SystemExit('Missing or ambiguous cover include')
parts.append(bridge.replace(marker, (root / 'cover-core.js').read_text(encoding='utf-8')))
(root / 'tx-rex-bridge.js').write_text('\n;\n'.join(parts).rstrip() + '\n', encoding='utf-8')
