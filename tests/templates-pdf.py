"""Check physical bounds and actual ink coordinates in the Chromium PDFs (requires PyMuPDF)."""
import json
import sys
from collections import Counter
import fitz

spec = json.load(open(sys.argv[1], encoding="utf-8"))
PT_PER_MM = 72 / 25.4
checks = 0

def check(test, why):
    global checks
    assert test, why
    checks += 1

def within(observed, expected, limit=0.38):
    return abs(observed - expected) <= limit

with fitz.open(spec["legacy"]) as legacy:
    prev = "".join(p.get_text() for p in legacy)
    check("Hanging marks" in prev and "Blue Hour" in prev, "regular print still has the coordinate list")
    check("100 mm check line" not in prev, "regular print is not a template")

for condition in spec["tests"]:
    t = condition["t"]
    reconstructed = {}
    seen_registration = Counter()
    with fitz.open(condition["pdf"]) as doc:
        check(len(doc) == t["count"], f'{condition["pdf"]}: {len(doc)} pages, expected {t["count"]}')
        for page, q in zip(doc, t["sheets"]):
            ink = page.get_text()
            check(within(page.rect.width / PT_PER_MM, t["w"]/10, .45), f"{page.rect} width")
            check(within(page.rect.height / PT_PER_MM, t["h"]/10, .45), f"{page.rect} height")
            check(f'Sheet {q["number"]} / {t["count"]}' in ink, ink)
            check("100 mm check line" in ink and "Start at" in ink and "Hanging marks" not in ink, ink)
            check(page.get_pixmap(clip=fitz.Rect(0, 0, 4, 4), alpha=False).samples[:3] == bytes([255,255,255]), "print background must not use colored ink")
            lines=[]
            for draw in page.get_drawings():
                for item in draw["items"]:
                    if item[0]=="l":
                        a,b=item[1:]
                        lines.append((a.x/PT_PER_MM,a.y/PT_PER_MM,b.x/PT_PER_MM,b.y/PT_PER_MM))
            rulers = [line for line in lines if abs(line[1]-line[3])<.04 and abs(abs(line[2]-line[0])-100)<.4]
            check(any(within(min(x,x2),t["xMargin"]/10) and within(y,(t["h"]/10-17)) for x,y,x2,y2 in rulers), "100 mm calibration ink at physical sheet position")
            crosses = []
            for x,y,x2,y2 in lines:
                if abs(y-y2)<.04 and within(abs(x2-x),8,.13):
                    cx=(x+x2)/2
                    if any(within(vx,cx,.07) and abs(vx-vx2)<.04 and within(abs(vy2-vy),8,.13) and within((vy+vy2)/2,y,.07) for vx,vy,vx2,vy2 in lines):
                        crosses.append((cx,y))
            check(len(crosses)==len(q["marks"]), f"crosshair count: {crosses}, {q['marks']}")
            for u in q["marks"]:
                matches=[(x,y) for x,y in crosses if within(x,u["x"]/10) and within(y,u["y"]/10)]
                check(len(matches)==1, f"crosshair misplaced: {u}, {crosses}")
                x,y=matches[0]
                check(u["label"] in ink, "missing hook label")
                x+=q["x"]/10-t["xMargin"]/10
                y+=q["y"]/10-t["yStart"]/10
                if u["label"] in reconstructed:
                    oldx,oldy=reconstructed[u["label"]]
                    check(within(x,oldx,.12) and within(y,oldy,.12), "replicated crosshair does not align")
                reconstructed[u["label"]]=(x,y)
            for g in q["guides"]:
                # Registration targets have a centered 2 mm horizontal tick.
                tick=[((x+x2)/2,y) for x,y,x2,y2 in lines if abs(y-y2)<.04 and within(abs(x2-x),2,.09) and within((x+x2)/2,g["x"]/10) and within(y,g["y"]/10)]
                check(len(tick)==1 and g["label"] in ink, f"registration target missing: {g}")
                gx,gy=tick[0]
                key=(g["label"],round(gx+q["x"]/10-t["xMargin"]/10,1),round(gy+q["y"]/10-t["yStart"]/10,1))
                seen_registration[key]+=1
        check(len(reconstructed)==len(t["marks"]), "a hook disappeared across pages")
        for m in t["marks"]:
            x,y=reconstructed[m["label"]]
            check(within(x,m["x"]/10) and within(y,m["y"]/10), "recovered paper position differs")
        if len(t["marks"])==2:
            x,y=reconstructed[t["marks"][0]["label"]]
            xx,yy=reconstructed[t["marks"][1]["label"]]
            check(within(abs(xx-x),t["spanX"]/10,.16) and within(abs(yy-y),t["spanY"]/10,.16),f"separation lost: {xx-x:.3f} x {yy-y:.3f} mm")
        check(all(v==2 for v in seen_registration.values()),f"neighbouring sheets do not share the same registration coordinates: {seen_registration}")
print(f"{checks} independent PDF checks passed (page bounds, ruler, exact hook offsets, registration, legacy report).")
