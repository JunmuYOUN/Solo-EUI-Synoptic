"""Generate the FITS and PNG trees from the public 12 h selection, including FSI previews only."""
from pathlib import Path
from collections import defaultdict
import csv
import json
import re


def build_formats(site, catalog, stats, url, labels, row, write_index):
    def folder_row(parent, child, modified, description):
        icon_path = "../" * len(Path(parent).parts) + "folder.svg"
        icon = f'<img src="{icon_path}" width="18" height="16" alt="">'
        return row(child + "/", child + "/", modified, description=description, icon=icon)

    png = json.loads((site / "png/catalog.json").read_text(encoding="utf-8"))
    if set(png) - set(catalog) != {"EUI/174", "EUI/304"} or not set(catalog) <= set(png):
        raise ValueError("FITS and PNG components differ")
    for component, items in catalog.items():
        if [n[:-5] + ".png" for n, _, _ in items] != [v[0] for v in png[component]]:
            raise ValueError("Mismatching previews in " + component)
    with (site / "png/scales.csv").open(encoding="utf-8") as stream:
        ranges = list(csv.DictReader(stream))
    if set(png) != {r["component"] for r in ranges} or len(png) != len(ranges):
        raise ValueError("Missing or duplicate display limits")
    if any(float(r["vmin"]) >= float(r["vmax"]) for r in ranges):
        raise ValueError("Invalid display limits")

    (site / "fits").mkdir(exist_ok=True)
    for resource in ("README.txt", "catalog.json", "files.txt"):
        (site / "fits" / resource).write_bytes((site / resource).read_bytes())

    top = []
    for kind, inventory in (("fits", catalog), ("png", png)):
        root = site / kind
        base = url.rstrip("/") + ("/png/" if kind == "png" else "/")
        grouped = defaultdict(list)
        latest = {}
        links = []
        for component, items in sorted(inventory.items()):
            rows = []
            for entry in items:
                name, size, digest = entry[:3]
                key = component + "/" + name
                if not name.endswith("." + kind) or "/" in name or not re.fullmatch("[a-f0-9]{64}", digest):
                    raise ValueError(key)
                if kind == "fits":
                    length, modified = stats[key]
                    if length != size:
                        raise ValueError(key)
                else:
                    modified = entry[3]
                # The corrected FSI previews retain their public v1.2 URLs.
                prefix = base.replace("/v1.4/png/", "/v1.2/png/") if component.startswith("EUI/") else base
                link = prefix + key
                links.append(link)
                rows.append(row(name, link, modified, size))
                latest[component] = max(latest.get(component, ""), modified)
            write_index(kind + "/" + component, rows, True)
            if "/" in component:
                parent, channel = component.split("/")
                if parent == "EM":
                    desc = "Emission measure, " + channel[:-2].replace("-", "–") + " MK"
                else:
                    desc = ("Synoptic EUV" if parent == "EUV_synoptic" else "Flat-field and exposure-corrected FSI")
                    desc += f", {int(channel)} Å"
                grouped[parent].append(folder_row(kind + "/" + parent, channel, latest[component], desc))
                latest[parent] = max(latest.get(parent, ""), latest[component])
        if "EM_total" in latest:
            latest["EM"] = max(latest.get("EM", ""), latest["EM_total"])
            grouped.setdefault("EM", [])
        for parent, rows in grouped.items():
            write_index(kind + "/" + parent, rows, True,
                        em_total_date=latest.get("EM_total") if parent == "EM" else None)
        if kind == "png":
            (root / "files.txt").write_text("\n".join(links) + "\n", encoding="utf-8", newline="\n")
        else:
            if (root / "files.txt").read_text().splitlines() != links:
                raise ValueError("Unexpected order or values in the FITS URL list")
        entries = [folder_row(kind, parent, latest[parent], desc) for parent, desc in labels.items() if parent in latest]
        resources = [("README.txt", "Data description" if kind == "fits" else "PNG display conventions")]
        if kind == "png":
            resources.append(("scales.csv", "Fixed display ranges for each component"))
        resources.extend([("catalog.json", "File list and SHA-256 checksums"), ("files.txt", f"Direct {kind.upper()} URLs")])
        for filename, desc in resources:
            # GitHub Pages serves the LF-normalized Git blobs.
            size = len((root / filename).read_bytes().replace(b"\r\n", b"\n"))
            entries.append(row(filename, filename, size=size, description=desc))
        write_index(kind, entries, True)
        label = "FITS data" if kind == "fits" else "Fixed-scale PNG previews"
        count = sum(len(rows) for name, rows in inventory.items() if not name.startswith("EUI/"))
        text = f"{label} · v1.4 · 00 and 12 UTC · {count:,} maps"
        if kind == "png":
            text += f" + {len(links) - count:,} flat-corrected FSI previews"
        top.append(folder_row("", kind, max(latest.values()), text))
    write_index("", top, True)
