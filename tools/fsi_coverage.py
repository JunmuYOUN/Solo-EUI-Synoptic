"""Build the FSI observation strip from the ROB EUI release 7.0 L1 file list."""
from bisect import bisect_left, bisect_right
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
import json
import re
import sys

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "coverage"
PATTERN = re.compile(
    r"\./L1/(\d{4}/\d\d/\d\d)/solo_L1_eui-fsi(174|304)-image_"
    r"(\d{8})T(\d\d)(\d\d)(\d\d)(\d{3})_V(\d+)\.fits"
)
DAY = 86_400_000
LIMIT = 60_000


def observations(source):
    images = {"174": {}, "304": {}}
    with source.open(encoding="utf-8") as stream:
        for line in stream:
            match = PATTERN.fullmatch(line.strip())
            if not match:
                continue
            folder, wave, stamp, hr, minute, sec, ms, version = match.groups()
            day = date.fromisoformat(folder.replace("/", "-"))
            if day.strftime("%Y%m%d") != stamp:
                raise ValueError(line)
            t = day.toordinal() * DAY + ((int(hr) * 60 + int(minute)) * 60 + int(sec)) * 1000 + int(ms)
            images[wave][t] = max(int(version), images[wave].get(t, 0))
    return images


def daily_records(images):
    """Report all valid combinations, with each pair assigned to the 174 UTC day."""
    times304 = sorted(images["304"])
    days = defaultdict(lambda: {"174": [], "304": [], "both": []})
    for t in times304:
        day, ms = divmod(t, DAY)
        days[day]["304"].append([ms, images["304"][t]])
    for t in sorted(images["174"]):
        day, ms = divmod(t, DAY)
        record = days[day]
        index = len(record["174"])
        record["174"].append([ms, images["174"][t]])
        left = bisect_left(times304, t - LIMIT)
        right = bisect_right(times304, t + LIMIT)
        for other in times304[left:right]:
            # Milliseconds relative to the 174 day can cross either UTC midnight.
            record["both"].append([index, other - day * DAY, images["304"][other]])
    return days


def save(path, data):
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


def build(source):
    days = daily_records(observations(source))
    first, last = min(days), max(days)
    start = date.fromordinal(first)
    counts, months = [], defaultdict(dict)
    for i in range(last - first + 1):
        iso = (start + timedelta(days=i)).isoformat()
        record = days[first + i]
        counts.append([len(record[k]) for k in ("both", "174", "304")])
        months[iso[:7]][iso] = record
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for month, records in months.items():
        save(OUTPUT / (month + ".json"), records)
    save(OUTPUT / "days.json", {"start": start.isoformat(), "counts": counts})
    print("UTC", start, date.fromordinal(last))
    for i, name in enumerate(("Both", "174", "304")):
        values = [r[i] for r in counts]
        print(name, sum(values), "on", sum(v > 0 for v in values), "days; max/day", max(values))
    print("Pairs across midnight", sum(not 0 <= t < DAY for r in days.values() for _, t, _ in r["both"]))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
