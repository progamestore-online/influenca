"""Assemble a bounded credential-free release artifact from compiled Influenca.
Run after npm ci, npm run build, npm test and Wrangler --dry-run.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile
import zipfile

LIMIT_ZIP = 4 * 1024 * 1024
LIMIT_EXPANDED = 12 * 1024 * 1024
LIMIT_ENTRY = 5 * 1024 * 1024
# webmanifest requires the corresponding narrow platform MIME allowlist fix.
ASSET_SUFFIXES = set("js mjs wasm html css json txt map svg webp png jpg jpeg gif ico avif woff woff2 ttf otf glb webmanifest".split())
MODULE_SUFFIXES = {"js", "mjs", "wasm"}
MARKER = "assets/pgs-build-id.txt"
PROOF = "assets/pgs-release-proof.json"

def safe_files(root, prefix, suffixes):
    items = []
    for src in sorted(root.rglob("*")):
        if src.is_symlink():
            raise ValueError(f"Symlink rejected: {src}")
        if src.is_dir():
            continue
        if not src.is_file():
            raise ValueError(f"Non-file rejected: {src}")
        name = prefix + "/" + src.relative_to(root).as_posix()
        if not re.fullmatch(r"(modules|assets)/[A-Za-z0-9_./-]{1,240}", name) or any(
            p in {"", ".", ".."} or p.startswith(".") for p in name.split("/")
        ):
            raise ValueError(f"Invalid release path: {name}")
        if src.suffix[1:] not in suffixes:
            raise ValueError(f"Unsupported file: {name}")
        items.append((src, name))
    return items

def package(worker, public, bundle, source_sha):
    if not re.fullmatch("[0-9a-f]{40}", source_sha):
        raise ValueError("Invalid source SHA")
    if bundle.exists():
        raise ValueError("Bundle must not already exist")
    if not worker.is_file() or worker.is_symlink() or worker.name != "worker.js":
        raise ValueError("Missing compiled worker.js")
    required = {"assets/index.html", "assets/render3d.js", "assets/manifest.webmanifest"}
    files = [(worker, "modules/worker.js")] + safe_files(public, "assets", ASSET_SUFFIXES)
    names = {name for _, name in files}
    if not required <= names or {MARKER, PROOF} & names:
        raise ValueError("Missing required assets or reserved generated proof path")
    files.sort(key=lambda item: item[1])
    bundle.mkdir(parents=True)
    hashes = {}
    for src, name in files:
        output = bundle / name
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, output)
        hashes[name] = hashlib.sha256(output.read_bytes()).hexdigest()
    (bundle / MARKER).write_text(source_sha, encoding="ascii")
    proof = {"source_sha": source_sha, "sha256": hashes}
    (bundle / PROOF).write_text(json.dumps(proof, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")
    paths = sorted(p for p in bundle.rglob("*") if p.is_file())
    sizes = [p.stat().st_size for p in paths]
    if not (0 < len(paths) <= 500 and sum(sizes) <= LIMIT_EXPANDED and max(sizes) <= LIMIT_ENTRY):
        raise ValueError("Expanded release limits exceeded")
    with tempfile.TemporaryFile() as temp:
        with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for p in paths:
                archive.write(p, p.relative_to(bundle).as_posix())
        zip_size = temp.tell()
    if zip_size > LIMIT_ZIP:
        raise ValueError("Compressed release exceeds 4 MiB")
    print(f"{len(paths)} files; {sum(sizes)} expanded bytes; {max(sizes)} max entry bytes; {zip_size} sample ZIP bytes")
    print("Proof SHA256:", hashlib.sha256((bundle / PROOF).read_bytes()).hexdigest())

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--worker", type=Path, required=True)
    parser.add_argument("--public", type=Path, required=True)
    parser.add_argument("--bundle", type=Path, required=True)
    parser.add_argument("--source-sha", required=True)
    config = parser.parse_args()
    package(config.worker, config.public, config.bundle, config.source_sha)
