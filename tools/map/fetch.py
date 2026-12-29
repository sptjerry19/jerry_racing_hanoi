"""Download the OpenStreetMap extracts for the parts of the road that data/osm does not hold yet.

  python tools/map/fetch.py raw-folder        asks Overpass, one file per stretch and kind; files that exist are kept
  python tools/map/fetch.py raw-folder merge  adds them to data/osm/*.json; an element that is already there stays as it is

Needs the ring road itself in <raw-folder>/ring.json (the route relation 7385141 with its ways, `out body geom`).
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np

from osm import LAT0, LON0, M_LAT, M_LON, ROOT, length, resample, stitch, xz

raw = Path(sys.argv[1])
URL, AGENT = "https://overpass-api.de/api/interpreter", "hanoi-map-study/1.0"
KINDS = {
    "roads": 'way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)(_link)?$"]({near:800});',
    "buildings": 'way["building"]({near:460});way["building"]["building:levels"~"^(1[2-9]|[2-9][0-9])"]({near:1500});way["building"]["height"~"^([4-9][0-9]|[1-9][0-9][0-9])"]({near:1500});'
                 'relation["building"]({near:460});',
    "parts": 'way["building:part"]({near:460});',
    "places": 'nwr["amenity"]({near:460});nwr["shop"]({near:460});nwr["office"]({near:460});nwr["tourism"]({near:460});nwr["leisure"]({near:900});nwr["landuse"]({near:900});nwr["natural"="water"]({near:1500});'
              'nwr["water"]({near:1500});way["waterway"~"river|canal|stream"]({near:900});nwr["public_transport"]({near:300});nwr["railway"]({near:900});nwr["historic"]({near:900});way["power"="line"]({near:500});node["power"="tower"]({near:500});nwr["man_made"]({near:460});',
}


def stretches():
    """The road outside the stretch that is built already, cut into pieces of about 4 km."""
    ways = [e for e in json.loads((raw / "ring.json").read_text(encoding="utf8"))["elements"] if e["type"] == "way" and e["tags"]["highway"] in ("motorway", "trunk")
            and any(n in e["tags"].get("name", "") for n in ("cao tốc Vành đai 3", "Cầu Thanh Trì", "Cầu Thăng Long"))]
    out = []
    for name, chain in (("ring", next(c for c in stitch([w for w in ways if "cao tốc" in w["tags"]["name"]]) if length(c) > 20000)),
                        ("thanglong", next(c for c in stitch([w for w in ways if "Thăng Long" in w["tags"]["name"]]) if length(c) > 3000)),
                        ("thanhtri", next(c for c in stitch([w for w in ways if "Thanh Trì" in w["tags"]["name"]]) if length(c) > 3000))):
        line = resample(chain, 200)
        for i in range(0, len(line) - 1, 20): out.append((f"{name}{i // 20}", line[i: i + 21]))
    return out


def query(kind, line):
    points = ",".join(f"{LAT0 - z / M_LAT:.5f},{LON0 + x / M_LON:.5f}" for x, z in line)
    body = KINDS[kind]
    for r in (300, 460, 500, 800, 900, 1500): body = body.replace("{near:%d}" % r, f"around:{r},{points}")
    return f"[out:json][timeout:120];({body});out body geom;"


def ask():
    for name, line in stretches():
        for kind in KINDS:
            file = raw / f"{name}-{kind}.json"
            if file.exists(): continue
            for attempt in range(6):
                try:
                    request = urllib.request.Request(URL, urllib.parse.urlencode({"data": query(kind, line)}).encode(), {"User-Agent": AGENT})
                    data = urllib.request.urlopen(request, timeout=150).read()
                    count = len(json.loads(data)["elements"])
                    file.write_bytes(data); print(file.name, count, f"{len(data) // 1000} kB", flush=True)
                    break
                except Exception as error:
                    print(file.name, "again:", error, flush=True); time.sleep(15 * (attempt + 1))
            time.sleep(2)


def merge():
    for kind in KINDS:
        path = ROOT / "data/osm" / f"{kind}.json"; whole = json.loads(path.read_text(encoding="utf8"))
        known = {(e["type"], e["id"]) for e in whole["elements"]}; before = len(known)
        for file in sorted(raw.glob(f"*-{kind}.json")):
            for e in json.loads(file.read_text(encoding="utf8"))["elements"]:
                if (e["type"], e["id"]) not in known: known.add((e["type"], e["id"])); whole["elements"].append(e)
        path.write_text(json.dumps(whole, ensure_ascii=False), encoding="utf8"); print(kind, before, "->", len(known))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    merge() if sys.argv[2:] == ["merge"] else ask()
