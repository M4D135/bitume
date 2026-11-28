#!/usr/bin/env python3
"""Compacte un export FERRO gzip sans changer les octets JSON décompressés.

Dépendance optionnelle : python3 -m pip install zopfli==0.4.3

Exemples :
  python3 compacter_ferro.py peugeot-205-gti.ferro.json.gz
  python3 compacter_ferro.py modele.json.gz --output modele-compact.json.gz

Sans --output, le fichier est remplacé atomiquement après vérification. Le JSON
n'est jamais interprété ni réécrit : nombres, précision et ordre sont conservés.
Après remplacement, régénérer le rapport de validation FERRO, car l'empreinte
du fichier gzip change même si son contenu décompressé reste identique.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import tempfile
import time


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compact(source: Path, destination: Path, iterations: int = 1) -> dict:
    """Return an audit report after a verified, atomic, lossless gzip write."""
    if iterations < 1:
        raise ValueError('Le nombre d’itérations doit être supérieur ou égal à 1.')
    try:
        import zopfli
        import zopfli.gzip
    except ImportError as error:
        raise RuntimeError('Dépendance optionnelle absente : installer zopfli==0.4.3.') from error
    original = source.read_bytes()
    original_hash = digest(original)
    raw = gzip.decompress(original)
    raw_hash = digest(raw)
    started = time.monotonic()
    candidate = zopfli.gzip.compress(raw, numiterations=iterations)
    restored = gzip.decompress(candidate)
    if restored != raw or digest(restored) != raw_hash:
        raise RuntimeError('La vérification sans perte a échoué ; aucun fichier remplacé.')
    # Keep an already more compact gzip instead of enlarging it.
    packed = candidate if len(candidate) < len(original) else original
    same_path = source.resolve() == destination.resolve()
    if digest(source.read_bytes()) != original_hash:
        raise RuntimeError('La source a changé pendant la compression ; aucun fichier remplacé.')
    changed = packed != original
    temp_path = None
    if changed or not same_path:
        destination.parent.mkdir(parents=True, exist_ok=True)
        try:
            with tempfile.NamedTemporaryFile(prefix=destination.name + '.', suffix='.tmp',
                                             dir=destination.parent, delete=False) as stream:
                temp_path = Path(stream.name)
                stream.write(packed)
                stream.flush()
                os.fsync(stream.fileno())
            if gzip.decompress(temp_path.read_bytes()) != raw:
                raise RuntimeError('La vérification du fichier temporaire a échoué.')
            os.chmod(temp_path, source.stat().st_mode & 0o777)
            if same_path and digest(source.read_bytes()) != original_hash:
                raise RuntimeError('La source a changé avant le remplacement ; opération arrêtée.')
            os.replace(temp_path, destination)
            temp_path = None
        finally:
            if temp_path is not None:
                temp_path.unlink(missing_ok=True)
    return {'source': str(source), 'destination': str(destination),
            'original_bytes': len(original), 'compressed_bytes': len(packed),
            'saved_bytes': len(original) - len(packed), 'decompressed_bytes': len(raw),
            'original_sha256': original_hash, 'compressed_sha256': digest(packed),
            'decompressed_sha256': raw_hash, 'byte_identical_after_decompression': True,
            'changed': changed, 'method': 'zopfli' if changed else 'original',
            'iterations': iterations, 'zopfli_version': zopfli.__version__,
            'seconds': round(time.monotonic() - started, 3)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Export FERRO gzip à compacter.')
    parser.add_argument('--output', type=Path, help='Destination ; remplace la source si omise.')
    parser.add_argument('--iterations', type=int, default=1,
                        help='Itérations Zopfli ; 1 par défaut. Plus élevé augmente la durée.')
    parser.add_argument('--report', type=Path, help='Rapport JSON facultatif.')
    args = parser.parse_args()
    if args.iterations < 1:
        parser.error('--iterations doit être supérieur ou égal à 1.')
    try:
        report = compact(args.source, args.output or args.source, args.iterations)
    except (OSError, EOFError, ValueError, RuntimeError) as error:
        parser.exit(1, str(error) + '\n')
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
