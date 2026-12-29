"""Compare local webpack client references. Never execute generated JavaScript."""
import gzip
import json
from functools import lru_cache
from pathlib import Path
import sys

@lru_cache(None)
def compressed(root, name):
    asset = (root / name).resolve()
    if not asset.is_relative_to(root / "static") or asset.suffix not in {".js", ".css"}:
        raise ValueError("Unexpected static asset path")
    return len(gzip.compress(asset.read_bytes(), compresslevel=6, mtime=0))

def referenced(root, page):
    manifest = root / "server/app" / page / "page_client-reference-manifest.js"
    source = manifest.read_text()
    data, _ = json.JSONDecoder().raw_decode(source[source.index('{"moduleLoading"'):])
    names = set(json.loads((root / "build-manifest.json").read_text())["rootMainFiles"])
    for entry in data["clientModules"].values():
        names.update(file for file in entry["chunks"] if file.endswith(".js"))
    for files in data["entryCSSFiles"].values():
        names.update(file if isinstance(file, str) else file["path"] for file in files)
    return sum(compressed(root, name) for name in names)

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Pass two local .next directories, baseline first")
    roots = [Path(arg).resolve(strict=True) for arg in sys.argv[1:]]
    print("| Route | Earlier KiB | Current KiB | Change |")
    print("|---|---:|---:|---:|")
    for route in ("business", "business/books", "business/registration", "business/cards",
                  "business/employees", "admin/dashboard", "admin/approvals", "admin/login"):
        old, new = [referenced(root, route) for root in roots]
        print(f"| /{route} | {old/1024:.1f} | {new/1024:.1f} | {new/old-1:+.1%} |")
