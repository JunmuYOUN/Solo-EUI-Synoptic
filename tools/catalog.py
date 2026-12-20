"""Publish only paths, byte counts and checksums of verified science products."""
from collections import defaultdict
import argparse
import json
from pathlib import Path
import re

KEY = re.compile(
    r"(?:AIA_synoptic/(?:094|131|171|193|211|304|335)|Weighted_Temperature|EM/(?:0\.6-1|1-2|2-4|4-8)MK)/[0-9]{8}T(?:00|06|12|18)\.fits"
    r"|EUI/(?P<wave>174|304)/solo_L1_eui-fsi(?P=wave)-image_[0-9]{8}T[0-9]{9}_V[0-9]{2}\.fits"
)
SITE = Path(__file__).resolve().parents[1] / "docs"


def build(checksums, stats):
    metadata = json.loads(stats.read_text())
    catalog = defaultdict(list)
    seen = set()
    for line in checksums.read_text().splitlines():
        digest, key = line.split("  ", 1)
        if (key in seen or not KEY.fullmatch(key)
                or not re.fullmatch("[a-f0-9]{64}", digest)):
            raise ValueError(f"Unexpected or duplicate entry: {key}")
        size = metadata[key][0]
        if not isinstance(size, int) or size <= 0 or size % 2880:
            raise ValueError(f"Invalid FITS length: {key}")
        seen.add(key)
        folder, name = key.rsplit("/", 1)
        catalog[folder].append([name, size, digest])
    if seen != set(metadata) or not seen:
        raise ValueError("The two inventories must contain the same files")
    for entries in catalog.values():
        entries.sort()
    return catalog


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checksums", type=Path)
    parser.add_argument("stats", type=Path)
    args = parser.parse_args()
    catalog = build(args.checksums, args.stats)
    dest = SITE / "catalog.json"
    with dest.open("w", encoding="utf-8", newline="\n") as out:
        out.write("{\n")
        for i, folder in enumerate(sorted(catalog)):
            if i:
                out.write(",\n")
            out.write(json.dumps(folder) + ":[\n")
            out.write(",\n".join(json.dumps(row, separators=(",", ":")) for row in catalog[folder]))
            out.write("\n]")
        out.write("\n}\n")
    print(f"{sum(map(len, catalog.values())):,} files in {len(catalog)} folders")


if __name__ == "__main__":
    main()
