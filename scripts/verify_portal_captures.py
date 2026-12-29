"""Validate a local, private copy of the V10.3 comparison gallery without running the app."""
import argparse
import csv
import hashlib
import struct
import zlib
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs" / "konek-business"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def image(root, path, digest, width):
    source = (root / path).resolve(strict=True)
    check(root in source.parents and source.suffix == ".png", "Expected a local PNG")
    raw = source.read_bytes()
    check(hashlib.sha256(raw).hexdigest() == digest, f"Digest mismatch in {path}")
    check(raw.startswith(b"\x89PNG\r\n\x1a\n"), f"Invalid PNG in {path}")
    check(struct.unpack(">II", raw[16:24]) == (width, 900), f"Dimensions changed in {path}")
    offset = 8
    while offset < len(raw):
        size = struct.unpack_from(">I", raw, offset)[0]
        end = offset + 8 + size
        expected = struct.unpack_from(">I", raw, end)[0]
        check(zlib.crc32(raw[offset+4:end]) == expected, f"Damaged PNG in {path}")
        offset = end + 4
    check(offset == len(raw) and raw[-8:-4] == b"IEND", f"Incomplete PNG in {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gallery", type=Path)
    root = parser.parse_args().gallery.resolve(strict=True)
    with (DOCS / "31-v10.3-screen-review.csv").open(encoding="utf-8", newline="") as stream:
        required = {row[0]: row[2] for row in list(csv.reader(stream))[1:]
                    if row[7] not in {"Outside portal scope", "Review guide"}}
    with (DOCS / "39-capture-register.csv").open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    check(len(rows) == len(required) == 304, "Expected 304 in-scope references")
    unique = set()
    for row in rows:
        key = row["Reference"]
        check(required.pop(key, None) == row["Design"], f"Incorrect or repeated reference {key}")
        for view, width in [("Mobile", 390), ("Desktop", 1440)]:
            ref = root / "design" / f"{key}-{width}.jpg"
            check(ref.is_file() and ref.stat().st_size > 0, f"Missing reference {key} at {width}")
            image(root, row[view+" PNG"], row[view+" SHA256"], width)
        pair = (row["Mobile SHA256"], row["Desktop SHA256"])
        if pair in unique:
            check(row["Evidence"] == "Shared", f"Unmarked duplicate pair for {key}")
        unique.add(pair)
    print(f"{len(rows)} references, {len(rows)*2} PNGs checked, {len(unique)} distinct pairs.")
    print("Integrity verification only. Visual and role acceptance require separate evidence.")


if __name__ == "__main__":
    main()
