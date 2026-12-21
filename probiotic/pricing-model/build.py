#!/usr/bin/env python3
"""One command: python3 build.py
Builds dist/Probiotic_Candy_Pricing_Model.xlsx (model + in-Excel simulator) from assumptions.json, then proves the
workbook's formulas match the reference engine for the plan and for several slider settings."""
import copy, json, warnings, os, shutil, subprocess, sys, tempfile, zipfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import engine as E
warnings.filterwarnings("ignore", category=UserWarning)
import build_xlsx

DIST = os.path.join(HERE, "dist"); os.makedirs(DIST, exist_ok=True)
A0 = json.load(open(os.path.join(HERE, "assumptions.json")))
LEV = {x[0]: x for x in E.SIM_LEVERS if x[0] != "G"}
fails = []


def quant(sim):  # snap slider values to positions exactly as Excel computes them
    out = {}
    for k, v in sim.items():
        _, _, mn, mx, st, _ = LEV[k]; out[k] = mn + round((v - mn) / st) * st
    return out


def check(label, got, want):
    if want is None: ok = got is None or isinstance(got, str)
    elif got is None or isinstance(got, str): ok = False
    else: ok = abs(got - want) <= 1e-6 * max(1, abs(want)) + 0.01
    if not ok: fails.append(f"{label}: workbook {got!r} vs engine {want!r}")


SCENARIOS = [
    ("plan, sliders neutral", {}, {}),
    ("2-week +$1.50, store margin -5 pts, broker -2 pts, sales/store +25%", {}, dict(d_price1=1.5, rm_pts=-0.05, broker_pts=-0.02, vel_pct=0.25, slot_pct=-0.5)),
    ("hybrid, full year, pressed lozenge, 30-day, probiotic 7c, fixed -10%", dict(route=3, basis="runrate", focus_sku=2, medium=1),
     dict(d_pro=0.02, d_sweet=4.0, fixed_pct=-0.1, salary_pct=-0.2, d_price2=5.0, stores_pct=0.2, freight_pct=0.3, ff_pct=1.0, proc_pct=0.5)),
    ("price-sensitive demand, vitamin C, seal -20%, daily pack", dict(focus_sku=0), dict(d_elast=-1.0, d_price0=0.25, d_vitc=60, wrap_pct=-0.2, dm_pts=-0.03, trade_pts=0.02, rep_pts=0.01)),
    ("oral-care aisle year 1, 2-week, probiotic 3c, two pieces a day", dict(route=1, focus_sku=1, dose_per_day=2), dict(d_pro=-0.02, other_pct=-0.5, sec_pct=0.3, disp_pct=-0.2, candy_pct=0.2)),
]

_sk = copy.deepcopy(A0["skus"]); _sk[1]["pack"] = 0; _sk[2]["pack"] = 1
SCENARIOS.append(("aisle, compressed gum, 2-week plain pouch, 30-day airtight bottle, team -15%", dict(route=1, medium=2, focus_sku=2, skus=_sk),
                  dict(salary_pct=-0.15, sec_pct=0.2, d_pro=0.01)))

xlsx_out = os.path.join(DIST, "Probiotic_Candy_Pricing_Model.xlsx")
meta = build_xlsx.build(A0, xlsx_out)
gs_out = os.path.join(DIST, "Probiotic_Candy_Pricing_Model_GoogleSheets.xlsx")
build_xlsx.build(A0, gs_out, target="gsheets")
z = zipfile.ZipFile(xlsx_out); names = z.namelist()
n_ctrl = sum(1 for n in names if n.startswith("xl/ctrlProps/"))
import xml.dom.minidom as md
for n in names:
    if n.endswith((".xml", ".vml", ".rels")): md.parseString(z.read(n))  # every part must be well-formed XML
print(f"[1] Workbook built: {len(meta['sliders'])} sliders, {n_ctrl} scroll-bar controls, all XML parts well-formed")
if n_ctrl != len(meta["sliders"]): fails.append("slider controls missing")

soffice = shutil.which("soffice") or shutil.which("libreoffice")
if not soffice:
    print("[2] LibreOffice not found: skipped formula recalculation check")
else:
    import openpyxl
    RUNS = [(l, o, sm, "excel") for l, o, sm in SCENARIOS] + [("Google Sheets: " + l, o, sm, "gsheets") for l, o, sm in SCENARIOS[:2]]
    for label, over, sim, target in RUNS:
        a = copy.deepcopy(A0); a.update(over); sim = quant(sim); live = E.apply_sim(a, sim)
        tmp = tempfile.mkdtemp(); src = os.path.join(tmp, "m.xlsx"); m = build_xlsx.build(a, src, sim, target=target)
        out = os.path.join(tmp, "calc"); os.makedirs(out)
        subprocess.run([soffice, "--headless", "--calc", "--convert-to", "xlsx", "--outdir", out, src], capture_output=True, timeout=300)
        wb = openpyxl.load_workbook(os.path.join(out, "m.xlsx"), data_only=True)
        errs = [f"{ws.title}!{c.coordinate}" for ws in wb for row in ws.iter_rows() for c in row if isinstance(c.value, str) and c.value.startswith(("#", "Err:"))
                and not (ws.title == "Chart data" and c.value == "#N/A") and not (ws.title == "Simulator" and c.coordinate in m["spark_cells"])]
        if errs: fails.append(f"[{label}] formula errors: {errs[:8]}")
        for tag, sheet, aa in (("plan", "Plan P&L", a), ("now", "P&L", live)):
            r = E.compute(aa); P = r["pl"]; pl = wb[sheet]
            for lab, cell, want in [("packs", "B6", P["packs"]), ("net sales", "B10", P["net_d"]), ("gross profit", "B20", P["gp"]),
                                    ("contribution", "B26", P["contrib_d"]), ("pretax", f"B{m['R_PT']}", P["pretax"]), ("net profit", f"B{m['R_NET']}", P["netprofit"]),
                                    ("working capital", f"B{m['CB'] + 7}", P["wc"]), ("cash needed", f"B{m['CB'] + 10}", P["cash_need"]),
                                    ("peak loss", f"B{m['CB'] + 1}", P["peak_loss"])]:
                check(f"[{label}] {tag} {lab}", pl[cell].value, want)
            for i, mo in enumerate(r["monthly"]): check(f"[{label}] {tag} month {i + 1}", pl.cell(m["MH"] + 6, 3 + i).value, mo["pretax"])
        rn, rp = E.compute(live)["pl"], E.compute(a)["pl"]; sim_ws = wb["Simulator"]
        check(f"[{label}] Simulator KPI now", sim_ws["C6"].value, rn["netprofit"]); check(f"[{label}] Simulator KPI plan", sim_ws["B6"].value, rp["netprofit"])
        si = a["focus_sku"]; p0 = a["skus"][si]["price"]; grid = [p0 * x for x in build_xlsx.PRICE_MULTS]
        cv = wb["Price curve"]
        for i, ((_, _, nn), (_, _, pn)) in enumerate(zip(E.curve_on_grid(live, si, grid), E.curve_on_grid(a, si, grid))):
            check(f"[{label}] now curve {i}", cv.cell(12 + i, 4).value, nn); check(f"[{label}] plan curve {i}", cv.cell(12 + i, 6).value, pn)
        if live["elasticity"] == 0: check(f"[{label}] now break-even", cv["B9"].value, E.breakeven_price(live, si))
        if a["elasticity"] == 0: check(f"[{label}] plan break-even", cv["C9"].value, E.breakeven_price(a, si))
        if live["elasticity"] == 0:
            lv = {wb["Levers"].cell(rr, 1).value: wb["Levers"].cell(rr, 2).value for rr in range(m["L0"], m["L1"] + 1)}
            for nm, v in E.levers(live): check(f"[{label}] lever {nm}", lv.get(nm), v)
        for i, row in enumerate(E.heatmap(live)):
            for j, v in enumerate(row): check(f"[{label}] heatmap {i},{j}", sim_ws.cell(m["HM0"] + 1 + i, 2 + j).value, v)
        for basis, col in (("year1", 2), ("runrate", 3)):
            b = copy.deepcopy(live); b["basis"] = basis
            for ri, rr in enumerate(E.route_results(b)): check(f"[{label}] route {ri} {basis}", wb["Route compare"].cell(5 + ri, col).value, rr["netprofit"])
        sc = wb["Pack scenarios"]
        for row, u in zip(m["sc_rows"], E.unit_scenarios(live)):
            tagu = f"[{label}] pack scenario row {row}"
            check(tagu + " landed", sc.cell(row, 6).value, u["landed"]); check(tagu + " keep", sc.cell(row, 13).value, u["keep"])
            if (sc.cell(row, 8).value == "OK") != u["ok"]: fails.append(tagu + " freshness flag")
        cd = wb["Chart data"]
        check(f"[{label}] bridge start", cd.cell(m["BR"][0] + 1, 5).value, E.compute(a)["pl"]["netprofit"])
        check(f"[{label}] bridge end", cd.cell(m["BR"][1], 5).value, rn["netprofit"])
        check(f"[{label}] bridge last step", cd.cell(m["BR"][1] - 1, 5).value, rn["netprofit"])
        check(f"[{label}] waterfall end", cd.cell(m["PW"][1] - 1, 5).value, rn["netprofit"])
        shutil.rmtree(tmp, ignore_errors=True)
        print(f"[2] Formulas vs engine — {label}: checked")

P = E.compute(A0)["pl"]; be = E.breakeven_price(A0, A0["focus_sku"]); be = f"${be:.2f}" if be else "none (fixed costs too high for this volume)"
print(f"\nPlan — {A0['routes'][A0['route']]['name']}: net profit {P['netprofit']:,.0f}, cash needed {P['cash_need']:,.0f}, break-even price of the chosen pack {be}")
if fails:
    print(f"\nFAILED: {len(fails)} checks"); [print("  " + f) for f in fails[:40]]; sys.exit(1)
print("ALL CHECKS PASSED"); print(f"Workbook: {xlsx_out}"); print(f"Google Sheets version: {gs_out}")

# ---------------- deck numbers come from the same engine ----------------
def deck_data(a):
    us = E.unit_scenarios(a); mid = a["scenario_probiotic"][len(a["scenario_probiotic"]) // 2]
    pick = lambda mi, si, pk, pro=mid: next(u for u in us if u["medium"] == mi and u["sku"] == si and u["pack"] == pk and abs(u["probiotic"] - pro) < 1e-9)
    routes = {}
    for basis in ("year1", "runrate"):
        b = copy.deepcopy(a); b["basis"] = basis; routes[basis] = [round(r["netprofit"] / 1000) for r in E.route_results(b)]
    aisle = copy.deepcopy(a); aisle["route"] = 1; aisle["basis"] = "runrate"; bev = E.compute(aisle)["pl"]["be_vol_mult"]
    vel = sum(aisle["routes"][1]["plan"][6]["vel"])
    ck = copy.deepcopy(a); ck["route"] = 0; ck["focus_sku"] = 0
    days = {0: "Daily", 1: "2-week", 2: "30-day"}
    NM = len(a["media"])
    return {
        "route_names": [r["name"] for r in a["routes"]], "routes_y1": routes["year1"], "routes_full": routes["runrate"],
        "aisle_be_mult": bev, "aisle_plan_vel": vel, "aisle_be_vel": bev * vel if bev else None, "aisle_stores": aisle["routes"][1]["plan"][6]["stores"],
        "checkout_daily_be_price": E.breakeven_price(ck, 0),
        "prices": [s["price"] for s in a["skus"]], "days": [s["days"] for s in a["skus"]],
        "landed": {f"{mi}-{si}-{pk}": pick(mi, si, pk)["landed"] for mi in range(NM) for si, pk in E.FORMATS},
        "keep": {f"{mi}-{si}-{pk}": pick(mi, si, pk)["keep"] for mi in range(NM) for si, pk in E.FORMATS},
        "keep_lo_hi_30": [pick(0, 2, 2, a["scenario_probiotic"][0])["keep"], pick(0, 2, 2, a["scenario_probiotic"][-1])["keep"]],
        "fmt_labels": [f"{days[si]}, {E.PACK_NAMES[pk].lower()}" + ("" if E.open_pack_ok(a, a["skus"][si], pk) else " (stale)") for si, pk in E.FORMATS], "fmt_keys": [f"{si}-{pk}" for si, pk in E.FORMATS],
        "fmt_ok": [E.open_pack_ok(a, a["skus"][si], pk) for si, pk in E.FORMATS],
        "carrier_names": ["Hard candy", "Pressed lozenge", "Compressed gum"][:NM],
        "carrier_cost": [(E.media_base(a, mi) + a["media"][mi]["process_pc"]) / a["media"][mi]["good_yield"] for mi in range(NM)],
        "carrier_score": [sum(m["scores"].values()) for m in a["media"]],
        "probiotic_range": a["scenario_probiotic"], "fresh_plain": a["fresh_plain_days"], "fresh_airtight": a["fresh_airtight_days"],
    }

json.dump(deck_data(A0), open(os.path.join(DIST, "deck_data.json"), "w"), indent=1)
node = shutil.which("node")
if node:
    deck_dir = os.path.join(HERE, "deck")
    r = subprocess.run([node, "build_deck.js", os.path.join(DIST, "deck_data.json"), os.path.join(DIST, "Probiotic_Category_Exploration.pptx")], cwd=deck_dir, capture_output=True, text=True)
    print("Deck:", r.stdout.strip() or r.stderr.strip()[-500:])
    if r.returncode != 0: sys.exit(1)
