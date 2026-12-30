"""Turns AnAge (data/anage_data.txt) and data/invertebrates/*.json into game-data.js and sources.html,
and prints each day's best fence.

Run:  python tools/build_data.py
"""
import csv, glob, html, itertools, json, math, os
from collections import defaultdict
from realms import realm

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "anage_data.txt")
OUT = os.path.join(ROOT, "public", "game-data.js")
SMALL = os.path.join(ROOT, "data", "invertebrates", "*.json")
PAGE = os.path.join(ROOT, "public", "sources.html")

VERTEBRATES = {"Aves", "Mammalia", "Reptilia", "Amphibia", "Teleostei", "Chondrichthyes",
               "Chondrostei", "Holostei", "Coelacanthi", "Cephalaspidomorphi", "Dipnoi"}
# Short lives that are real, not just badly studied, so the filter must not drop them.
TRULY_SHORT = {"Labord's chameleon", "Pink salmon", "Eurasian shrew", "White-toothed pygmy shrew",
               "Domestic cattle", "Domestic dog", "Domestic cat", "Horse", "Lion"}
# Weights in the source that are plainly wrong for the species.
BAD_WEIGHT = {"Bosc's monitor and Savannah monitor"}
# Weight listed at about a quarter of the real animal, or far above it.
BAD_WEIGHT |= {"Greater long-tailed hamster", "Eurasian pygmy shrew"}
# Single figures that disagree badly with close relatives and could not be confirmed: birth weight, age at adulthood, litters a year.
BAD_BIRTH = {"Indiana bat", "Mediterranean horseshoe bat", "Lesser horseshoe bat", "Greater sac-winged bat", "Hairy-tailed mole", "Giant armadillo", "Northern bat"}
BAD_ADULT = {"Dama gazelle", "Green-winged teal", "Turkey vulture"}  # the vulture's 11 years is one bird, the only breeder of known age
# A slipped decimal point: San Diego Zoo gives 0.18 to 0.29 g, AnAge 0.0235 g.
FIX_BIRTH = {"Tasmanian devil": .235}
BAD_YEARLY = {"Asian house shrew"}
BAD_ENERGY = {"Old World harvest mouse"}  # twice what a mouse of 6 g should burn
# Clutch listed as 43 eggs, a lost decimal point.
BAD_CLUTCH = {"Horned lark"}


def num(v):
    try:
        f = float(v)
        return f if f > 0 else None
    except ValueError:
        return None


def load():
    rows = []
    with open(SRC, encoding="utf-8") as f:
        for x in csv.DictReader(f, delimiter="\t"):
            if x["Class"] not in VERTEBRATES or not x["Common name"]:
                continue
            w = num(x["Adult weight (g)"]) or num(x["Body mass (g)"])
            if x["Common name"] in BAD_WEIGHT:
                w = None
            if x["Common name"] in BAD_CLUTCH:
                x["Litter/Clutch size"] = ""
            if x["Order"] == "Monotremata":  # lays eggs, so it has no pregnancy
                x["Gestation/Incubation (days)"] = ""
            rows.append(dict(o=x["Order"], f=x["Family"], n=x["Common name"], s=f"{x['Genus']} {x['Species']}", c=x["Class"], w=w,
                             a=num(x["Maximum longevity (yrs)"]), g=num(x["Gestation/Incubation (days)"]),
                             l=num(x["Litter/Clutch size"]),
                             m=None if x["Common name"] in BAD_ADULT else (num(x["Female maturity (days)"]) or num(x["Male maturity (days)"])),
                             k=num(x["Weaning (days)"]), b=None if x["Common name"] in BAD_BIRTH or x["Class"] != "Mammalia" else FIX_BIRTH.get(x["Common name"]) or num(x["Birth weight (g)"]),
                             y=None if x["Common name"] in BAD_YEARLY else num(x["Litters/Clutches per year"]),
                             h=x["Common name"] not in BAD_ENERGY and num(x["Metabolic rate (W)"]) and num(x["Body mass (g)"]) and num(x["Metabolic rate (W)"]) / num(x["Body mass (g)"]) * 1000, q=x["Data quality"], z=x["Sample size"]))
    return rows


def load_small():
    """Animals without backbones. AnAge has almost no weights for them, so each figure was looked up with its own source.
    Ages count from hatching, so a mayfly's years under water are included."""
    rows, seen, fixes = [], set(), {}
    for name in ("invertebrates-patch.json", "invertebrates-fixes.json"):  # later weights, then corrections
        path = os.path.join(ROOT, "data", name)
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for x in json.load(f):
                    fixes.setdefault(x["sci"], []).append(x)
    for path in sorted(glob.glob(SMALL)):
        with open(path, encoding="utf-8") as f:
            for x in json.load(f):
                for fix in fixes.get(x["sci"], []):
                    extra = [fix.get(k) for k in ("weight_note", "age_note", "note_add")]
                    x["note"] = " ".join(filter(None, [x.get("note"), *extra]))
                    patch = "note_add" not in fix
                    x.update({k: v for k, v in fix.items() if k in x and k != "sci" and not (patch and v is None)})
                if x["sci"] in seen:
                    continue
                seen.add(x["sci"])
                rows.append(dict(o=x["order"], f="", n=x["name"], s=x["sci"], c="x" + x["class"], w=x.get("weight_g"), a=x.get("age_yr"),
                                 g=None, l=None, q="", z="", alias=x.get("aliases") or [], src=x))
    return rows


def write_sources(rows):
    def link(u):
        return f'<a href="{html.escape(u, True)}" rel="noopener">{html.escape(u.split("/")[2].removeprefix("www."))}</a>' if u else ""
    body = "".join(f'<tr><td>{html.escape(r["n"])}<i>{html.escape(r["s"])}</i><td>{r["w"]:g} g {link(r["src"].get("weight_src"))}'
                   f'<td>{r["a"]:g} yr {link(r["src"].get("age_src"))}<td>{html.escape(r["src"].get("note") or "")}' for r in sorted(rows, key=lambda r: r["n"]))
    with open(PAGE, "w", encoding="utf-8", newline="\n") as f:
        f.write(f"""<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Far Corners: sources</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{{margin:0;padding:24px 20px 60px;background:#0a2530;color:#dbe8e4;font:16px/1.45 Barlow,"Segoe UI",sans-serif}}main{{max-width:1100px;margin:auto}}a{{color:#ffe08a}}div{{overflow-x:auto}}
table{{border-collapse:collapse;min-width:760px}}td,th{{text-align:left;vertical-align:top;padding:9px 16px 9px 0;border-top:1px solid #21424c}}td a,td i{{display:block;font-size:14px}}td:last-child{{color:#9dbbbd;font-size:14px}}</style>
<main><p><a href="./">Back to the game</a></p><h1>Where the figures come from</h1>
<p>Mammals, birds, reptiles, amphibians and fish: <a href="https://genomics.senescence.info/species/">AnAge build 15</a>, CC BY 3.0. The {len(rows)} animals without backbones are listed here, each with its own source. Their ages count from hatching.</p>
<div><table><tr><th>Animal<th>Weight<th>Longest known life<th>Notes</tr>{body}</table></div></main></html>""")


def drop_understudied(rows):
    """A record age from few sightings can only be too low. Drop those far below the trend for their class."""
    groups = defaultdict(list)
    for r in rows:
        if r["w"] and r["a"]:
            groups[r["c"]].append(r)
    dropped = 0
    for g in groups.values():
        n = len(g)
        xs, ys = [math.log10(r["w"]) for r in g], [math.log10(r["a"]) for r in g]
        mx, my = sum(xs) / n, sum(ys) / n
        sxx = sum((x - mx) ** 2 for x in xs)
        b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx if n >= 10 else 0
        for r, x, y in zip(g, xs, ys):
            gap = y - (my + b * (x - mx))
            limit = {"large": -9, "huge": -9, "medium": -.45}.get(r["z"], -.2)
            if r["n"] not in TRULY_SHORT and (gap < limit or r["q"] == "questionable"):
                r["a"] = None
                dropped += 1
    return dropped


# Measures kept in game-data.js, in this order after the family. The first five come straight from AnAge.
EXTRA = "mkbyhLSCTD"


def measure(rows):
    """Measures worked out from the raw figures, for mammals and birds.
    L: record age over the age expected for its weight (a straight line on log axes through all mammals and birds).
    S: newborn as % of an adult. C: % of the record age spent growing up. D: a whole litter as % of an adult.
    T: young in a lifetime, if it bred at the usual rate from adulthood to its record age."""
    both = [r for r in rows if r["c"] in ("Mammalia", "Aves")]
    pts = [(math.log10(r["w"]), math.log10(r["a"])) for r in both if r["w"] and r["a"]]
    mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    k = sum((x - mx) * (y - my) for x, y in pts) / sum((x - mx) ** 2 for x, _ in pts)
    for r in rows:
        r.update({key: None for key in "LSCTD"})
    for r in both:
        w, a, grown = r["w"], r["a"], r["m"] and r["m"] / 365.25
        r["L"] = w and a and a / 10 ** (my + k * (math.log10(w) - mx))
        r["S"] = w and r["b"] and 100 * r["b"] / w
        r["D"] = r["S"] and r["l"] and r["S"] * r["l"]
        r["C"] = grown and a and grown < a and 100 * grown / a or None
        r["T"] = r["C"] and r["l"] and r["y"] and r["l"] * r["y"] * (a - grown)
    for r in rows:
        for key in EXTRA:
            r[key] = float(f"{r[key]:.4g}") if r.get(key) else None


GROUPS = {"m": ("Mammalia",), "b": ("Aves",), "mb": ("Mammalia", "Aves")}


def cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3:
        return pts
    def half(ps):
        out = []
        for p in ps:
            while len(out) > 1 and cross(out[-2], out[-1], p) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(pts) + half(pts[::-1])


def area(h):
    return abs(sum(h[i][0] * h[(i + 1) % len(h)][1] - h[(i + 1) % len(h)][0] * h[i][1] for i in range(len(h)))) / 2


with open(os.path.join(ROOT, "data", "maps.json"), encoding="utf-8") as f:
    MAPS = json.load(f)  # in day order from day 2: id, animals, measure across, measure up, name, drawing. The four older charts are listed by id alone.
DECKS = [("all", None, "w", "a"), ("pregnancy", ("Mammalia",), "w", "g"), ("birds", ("Aves",), "w", "a"),
         ("litters", ("Mammalia",), "l", "a"), ("eggs", ("Aves",), "w", "l")] + [(m[0], GROUPS[m[1]], m[2], m[3]) for m in MAPS if len(m) > 1]


def main():
    rows = load()
    print(len(rows), "vertebrates;", drop_understudied(rows), "ages dropped as under-studied or questionable")
    measure(rows)
    small = load_small()
    write_sources([r for r in small if r["w"] and r["a"]])
    rows += small
    print(len(small), "animals without backbones,", sum(1 for r in small if r["w"] and r["a"]), "of them complete")
    best = {}
    for name, cls, x, y in DECKS:
        pts = {}
        n = 0
        for r in rows:
            if (cls is None or r["c"] in cls) and r.get(x) and r.get(y):
                n += 1
                pts.setdefault((math.log10(r[x]), math.log10(r[y])), r)
        h = hull(list(pts))
        top = max(itertools.combinations(h, 5), key=lambda c: area(hull(list(c))))
        best[name] = [pts[p]["s"] for p in top]
        print(f"\n{name}: {n} animals. Outer edge:")
        for p in h:
            r = pts[p]
            print("  *" if p in top else "   ", r["n"], "|", r[x], "|", r[y], "|", r["z"], r["q"])
    orders, families = sorted({r["o"] for r in rows}), sorted({r["f"] for r in rows})
    data = [[r["n"], r["s"], r["c"][:4] if r["c"][0] == "x" else r["c"][:2] + r["c"][-1], r["w"], r["a"], r["g"], r["l"], orders.index(r["o"]), families.index(r["f"]), realm(r["n"], r["s"], r["c"], r["o"], r["f"]), *(r.get(k) for k in EXTRA)] for r in rows]
    for d in data:
        while d[-1] is None:
            d.pop()
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Built by tools/build_data.py from AnAge build 15 (genomics.senescence.info), CC BY 3.0.\n")
        f.write("// Animals without backbones: see sources.html.\n")
        f.write("// name, scientific name, class, weight g, record age yr, pregnancy or incubation days, litter or clutch, order, family, land/water/air (tools/realms.py),\n")
        f.write("// days to adulthood, days to weaning, newborn g, litters a year, resting watts per kg, then measures explained in tools/build_data.py:\n// life for its size, newborn % of adult, % of life growing up, young in a lifetime, litter % of adult\n")
        f.write("const ANIMALS=[\n" + ",\n".join(json.dumps(d, ensure_ascii=False, separators=(",", ":")) for d in data) + "\n];\n")
        f.write("const ORDERS=" + json.dumps(orders) + ",FAMILIES=" + json.dumps(families) + ";\n")
        f.write("const SMALL_NAMES=" + json.dumps({r["s"]: ",".join(r["alias"]) for r in small if r["alias"]}, ensure_ascii=False) + ";\n")
        f.write("const CLASSES=" + json.dumps({r["s"]: r["c"][1:] for r in small}, ensure_ascii=False) + ";\n")
        f.write("const MAPS=" + json.dumps(MAPS, ensure_ascii=False) + ";\n")
        f.write("const BEST=" + json.dumps(best, ensure_ascii=False) + ";\n")
    print("\nwrote", OUT, os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
