"""Build a static directory tree for GitHub Pages from the verified inventory."""
from pathlib import Path
from html import escape
import json
import sys

SITE = Path(__file__).resolve().parents[1] / "docs"
LABELS = {
    "EUV_synoptic": "AIA and FSI synoptic EUV maps, 7 wavelengths",
    "EM": "Emission measure, 4 temperature intervals and total (0.1–10 MK)",
    "EUI": "FSI 174 and 304 Å, corrected for flat field and exposure time",
    "Weighted_Temperature": "DEM-weighted mean temperature (MK)",
    "Temperature_Width": "DEM-weighted temperature standard deviation (MK)",
    "Chi_squared": "χ² of the six-channel DEM fit, blended across views",
}
HEADINGS = ["Name", "Last modified (UTC)", "Size", "Description"]


def size_text(n):
    if not n:
        return "-"
    if n < 1024:
        return str(n)
    if n < 1024 ** 2:
        return f"{n / 1024:.1f}K"
    return f"{n / 1024 ** 2:.1f}M"


def row(name, href, date="", size=0, description="", icon="", parent=False):
    link = f'<a href="{escape(href)}">{escape(name)}</a>' if href else escape(name)
    tag = "<tr data-parent>" if parent else "<tr>"
    return (f'{tag}<td>{icon}</td><td>{link}</td><td>{date}</td>'
            f'<td data-bytes="{size}">{size_text(size)}</td><td>{escape(description)}</td></tr>')


def write_index(folder, entries, published, *, em_total_date=None):
    directory = SITE / folder
    directory.mkdir(exist_ok=True, parents=True)
    prefix = "../" * len(Path(folder).parts)
    label = "/Solo-EUI-Synoptic/" + (folder + "/" if folder else "")
    revision = "?flat=20261222" if folder.startswith("png/EUI/") else ""
    strip = ""
    if not folder:
        strip = "\n" + Path(__file__).with_name("coverage.html").read_text(encoding="utf-8")
    headings = "".join(f'<th><button data-name="{h}">{h}</button></th>' for h in HEADINGS)
    lines = [
        '<!doctype html><html lang="en"><head><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        f'<title>Index of {label}</title>',
        f'<link rel="icon" type="image/png" href="{prefix}ssw-lab.png">',
        f'<link rel="stylesheet" href="{prefix}style.css?v=4">' +
        ('\n<link rel="stylesheet" href="coverage.css?v=4">' if not folder else ''),
        f'<script defer src="{prefix}archive.js{revision}"></script></head>',
        '<body><header class="archive-header">',
        '<a class="lab-logo" href="https://sunspaceweather.khu.ac.kr/" title="Sun and Space Weather Laboratory">',
        f'<img src="{prefix}ssw-lab.png" width="60" height="60" alt="Sun and Space Weather Laboratory, Kyung Hee University"></a>',
        f'<h1><a id="home" href="{prefix or "./"}" title="Archive home">{label}</a></h1>',
        f'</header><main>{strip}<table>',
        f'<thead><tr><th></th>{headings}</tr></thead><tbody>',
    ]
    if folder:
        # EM_total is grouped under EM in the browser but keeps its published URL.
        parent = "../EM/" if Path(folder).name == "EM_total" else "../"
        lines.append(row("Parent Directory", parent, icon="↰", parent=True))
    lines.extend(entries)
    if em_total_date:
        icon = f'<img src="{prefix}folder.svg" width="18" height="16" alt="">'
        lines.append(row("EM_total/", "../EM_total/", em_total_date,
                         description="Total line-of-sight emission measure, 0.1–10 MK", icon=icon))
    lines.append("</tbody></table>")
    if not published:
        lines.append("<p>File listing only. FITS downloads are being prepared.</p>")
    lines.extend([
        '</main><footer class="archive-footer">',
        '<a href="https://doi.org/10.1051/0004-6361/202452304" '
        'title="Can we properly determine differential emission measures from Solar Orbiter/EUI/FSI with deep learning?">'
        'Youn et al. (2025), A&amp;A, 695, A125</a>',
        '<span>Developed by Junmu Youn &middot; <a href="mailto:jmyoun@khu.ac.kr">jmyoun@khu.ac.kr</a></span>',
        '</footer></body></html>',
    ])
    (directory / "index.html").write_text("\n".join(lines) + "\n",encoding="utf-8",newline="\n")


def build(stats):
    stats = {k.replace("AIA_synoptic/", "EUV_synoptic/"): v for k, v in stats.items()}
    catalog = json.loads((SITE / "catalog.json").read_text())
    url = json.loads(Path(__file__).with_name("release.json").read_text())["downloadBase"]
    if url and not url.startswith("https://"):
        raise ValueError("Use an HTTPS release URL")
    folders = {"": []}
    latest = {}
    links = []
    for folder, files in catalog.items():
        if folder.startswith("EUI/") or any(not f[0].endswith(("T00.fits", "T12.fits")) for f in files):
            raise ValueError("Non-public FITS product")
        listing = []
        for filename, size, _ in files:
            key = folder + "/" + filename
            length, timestamp = stats[key]
            if length != size:
                raise ValueError(key)
            href = url + "/" + key if url else None
            if href:
                links.append(href)
            listing.append(row(filename, href, timestamp, size))
            latest[folder] = max(latest.get(folder, ""), timestamp)
        write_index(folder, listing, url)
        if "/" in folder:
            parent, child = folder.split("/")
            desc = {"EUV_synoptic": "Synoptic EUV", "EUI": "FSI observations", "EM": "Emission measure"}[parent]
            if parent != "EM":
                desc += f", {int(child)} Å"
            folders.setdefault(parent, []).append((child, desc))
            latest[parent] = max(latest.get(parent, ""), latest[folder])
    if "EM_total" in latest:
        latest["EM"] = max(latest.get("EM", ""), latest["EM_total"])
        folders.setdefault("EM", [])
    folders[""] = [(name, label) for name, label in LABELS.items() if name in latest]
    if url:
        (SITE / "files.txt").write_text("\n".join(links) + "\n", encoding="utf-8", newline="\n")
    for parent, children in folders.items():
        prefix = "../" if parent else ""
        icon = f'<img src="{prefix}folder.svg" width="18" height="16" alt="">'
        entries = []
        for name, desc in children:
            folder = (parent + "/" if parent else "") + name
            entries.append(row(name + "/", name + "/", latest[folder], description=desc, icon=icon))
        if not parent:
            resources = [("README.txt", "Data description"), ("catalog.json", "File list and SHA-256 checksums")]
            if url:
                resources.append(("files.txt", "Direct FITS download URLs"))
            for name, desc in resources:
                entries.append(row(name, name, size=(SITE / name).stat().st_size, description=desc))
        write_index(parent, entries, url, em_total_date=latest.get("EM_total") if parent == "EM" else None)

    # Preserve legacy FITS URLs while keeping only the two format roots on the landing page.
    if url and (SITE / "png/catalog.json").is_file():
        if __package__:
            from .formats import build_formats
        else:
            from formats import build_formats
        build_formats(SITE, catalog, stats, url, LABELS, row, write_index)


if __name__ == "__main__":
    build(json.loads(Path(sys.argv[1]).read_text()))
