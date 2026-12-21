"""Reference pricing engine for the probiotic oral-care candy. build.py checks the Excel workbook against it."""
import copy

COMP_KEYS = ["base", "probiotic", "vitc", "process", "wrap", "secondary", "display", "qa_inbound"]
COMP_LABELS = ["Carrier (candy or lozenge)", "Probiotic", "Vitamin C", "Coating / compression", "Individual seal", "Carton, bottle or pouch", "Checkout display", "QA + inbound"]


def media_base(a, mi):
    p, m = a["piece"], a["media"][mi]
    if m["base_pc"] is None:  # hard candy bought from a candy maker
        return ((p["weight_g"] / 1000 * p["sweet_kg"] + p["flavor_pc"]) / p["plant_yield"] + p["conv_pc"]) / (1 - p["maker_margin"])
    return m["base_pc"]


def pieces(a, s):
    return s["days"] * a["dose_per_day"]


PACK_NAMES = {2: "Each piece sealed", 1: "Airtight bottle + desiccant", 0: "Plain pouch"}


def pack_cost(a, s, mi=None, probiotic_pc=None, pack=None):
    mi = a["medium"] if mi is None else mi
    p, m = a["piece"], a["media"][mi]
    pro = p["probiotic_pc"] if probiotic_pc is None else probiotic_pc
    pk = s["pack"] if pack is None else pack
    n, gy = pieces(a, s), m["good_yield"]
    c = {"base": n * media_base(a, mi) / gy, "probiotic": n * pro / gy, "vitc": n * (p["vitc_mg"] / 1e6 * p["vitc_kg"]) / gy,
         "process": n * m["process_pc"] / gy, "wrap": n * (p["wrap_pc"] + p["seal_pc"]) * (pk == 2) / gy,
         "secondary": s["carton"] if pk == 2 else s["bottle"] if pk == 1 else s["pouch"], "display": s["display"] * a["display"]["cost"] / a["display"]["packs"],
         "qa_inbound": s["qa"] + s["inbound"]}
    c["landed"] = sum(c[k] for k in COMP_KEYS)
    return c


def fresh_days(a, pack):
    return a["fresh_plain_days"] if pack == 0 else a["fresh_airtight_days"]


def open_pack_ok(a, s, pack=None):
    pk = s["pack"] if pack is None else pack
    return s["days"] <= fresh_days(a, pk)


def staff_monthly(a, st):
    L = a["labor"]
    return st["count"] * (st["salary"] / 12 * (1 + L["payroll_tax"] + L["workers_comp"] + L["retirement"]) + L["benefits_mo"]) * st.get("mult", 1) * a.get("staff_mult", 1)


def fixed_lines(a):
    """Company costs per month: the team (fully loaded) first, then overhead."""
    return [("Team: " + st["role"], staff_monthly(a, st)) for st in a["staff"]] + [(o["name"], o["monthly"]) for o in a["overhead"]]


def compute(a):
    pk = [pack_cost(a, s) for s in a["skus"]]
    plan = a["routes"][a["route"]]["plan"]
    run = a["basis"] == "runrate"
    rows, chans = [], []
    for ci, ch in enumerate(a["channels"]):
        pl = plan[ci]; stores, start = pl["stores"], pl["start"]
        months = 12 if run else max(0, 13 - start)
        weeks = months * 52 / 12 if stores > 0 else 0
        k_common = (1 - ch["trade"] - ch["returns"]) * (1 - ch["broker"] - ch["rep"])
        cr = {"name": ch["name"], "packs": 0, "net": 0, "contrib": 0, "months": months, "start": 1 if run else start, "stores": stores}
        n_active, ff_cost = 0, 0
        for si, s in enumerate(a["skus"]):
            vel = pl["vel"][si]
            if vel > 0 and stores > 0:
                n_active += 1; ff_cost += pk[si]["landed"] + ch["freight"]
            E = (s["price"] / s["ref_price"]) ** a["elasticity"] if a["elasticity"] != 0 else 1.0
            packs = stores * vel * a["vel_mult"] * E * weeks
            inv = s["price"] * (1 - ch["rm"]) * (1 - ch["dm"])
            net = inv * (1 - ch["trade"] - ch["returns"])
            landed = pk[si]["landed"]
            comm = net * (ch["broker"] + ch["rep"])
            cpp = net - landed - comm - ch["freight"] - ch["other"]
            r = {"ci": ci, "si": si, "packs": packs, "price": s["price"], "inv": inv, "net": net, "landed": landed, "comm": comm,
                 "freight": ch["freight"], "other": ch["other"], "cpp": cpp, "gross": packs * inv, "trade_d": packs * inv * ch["trade"],
                 "returns_d": packs * inv * ch["returns"], "net_d": packs * net, "cogs_d": packs * landed, "broker_d": packs * net * ch["broker"],
                 "rep_d": packs * net * ch["rep"], "freight_d": packs * ch["freight"], "other_d": packs * ch["other"], "contrib_d": packs * cpp,
                 "k": (1 - ch["rm"]) * (1 - ch["dm"]) * k_common}
            rows.append(r)
            cr["packs"] += packs; cr["net"] += r["net_d"]; cr["contrib"] += r["contrib_d"]
        launch = 0 if run else 1
        cr["slot_d"] = launch * stores * ch["slot"] * n_active
        cr["ff_d"] = launch * stores * ch["freefill"] * ff_cost
        cr["onetime_d"] = launch * (ch["onetime"] if stores > 0 else 0)
        chans.append(cr)
    tot = lambda key: sum(r[key] for r in rows)
    P = {k: tot(k) for k in ["packs", "gross", "trade_d", "returns_d", "net_d", "cogs_d", "broker_d", "rep_d", "freight_d", "other_d", "contrib_d"]}
    P["comp"] = {k: sum(r["packs"] * pk[r["si"]][k] for r in rows) for k in COMP_KEYS}
    P["gp"] = P["net_d"] - P["cogs_d"]
    for k in ("slot_d", "ff_d", "onetime_d"): P[k] = sum(c[k] for c in chans)
    P["launch_d"] = P["slot_d"] + P["ff_d"] + P["onetime_d"]
    FL = fixed_lines(a)
    P["fixed_lines"] = [m * 12 for _, m in FL]
    P["fixed_d"] = sum(P["fixed_lines"]); P["interest_d"] = a["interest_mo"] * 12
    P["pretax"] = P["contrib_d"] - P["launch_d"] - P["fixed_d"] - P["interest_d"]
    P["tax_d"] = max(0, P["pretax"]) * a["tax"]; P["netprofit"] = P["pretax"] - P["tax_d"]
    P["gm"] = P["gp"] / P["net_d"] if P["net_d"] else 0
    monthly = []
    fx = sum(m for _, m in FL) + a["interest_mo"]
    for m in range(1, 13):
        mc = mn = mp = lf = 0
        for c in chans:
            if c["months"] > 0 and c["stores"] > 0 and m >= c["start"]:
                mc += c["contrib"] / c["months"]; mn += c["net"] / c["months"]; mp += c["packs"] / c["months"]
            if m == c["start"]: lf += c["slot_d"] + c["ff_d"] + c["onetime_d"]
        monthly.append({"m": m, "packs": mp, "net": mn, "contrib": mc, "launch": lf, "fixed": fx, "pretax": mc - lf - fx})
    cum = 0
    for x in monthly: cum += x["pretax"]; x["cum"] = cum
    # working capital at full run-rate (stock + money owed by stores - money owed to suppliers)
    W = a["wc"]; cogs_rr = net_rr = 0
    for r in rows:
        ch, s = a["channels"][r["ci"]], a["skus"][r["si"]]; pl = plan[r["ci"]]
        E_ = (s["price"] / s["ref_price"]) ** a["elasticity"] if a["elasticity"] != 0 else 1.0
        prr = (52 if pl["stores"] > 0 else 0) * pl["stores"] * pl["vel"][r["si"]] * a["vel_mult"] * E_
        cogs_rr += prr * r["landed"]; net_rr += prr * r["net"]
    P["cogs_rr"], P["net_rr"] = cogs_rr, net_rr
    P["wc_inv"], P["wc_ar"], P["wc_ap"] = W["inv_days"] / 365 * cogs_rr, W["ar_days"] / 365 * net_rr, W["ap_days"] / 365 * cogs_rr
    P["wc"] = P["wc_inv"] + P["wc_ar"] - P["wc_ap"]; P["wc_cost"] = P["wc"] * W["rate"]
    P["prelaunch"] = sum(x["cost"] for x in a["prelaunch"]); P["cushion"] = W["cushion_months"] * fx
    fixed_all = P["launch_d"] + P["fixed_d"] + P["interest_d"]
    P["be_vol_mult"] = fixed_all / P["contrib_d"] if P["contrib_d"] > 0 else None
    P["peak_loss"] = max(0, -min(x["cum"] for x in monthly))
    P["cash_need"] = P["peak_loss"] + max(0, P["wc"]) + P["prelaunch"] + P["cushion"]
    return {"pack": pk, "rows": rows, "chans": chans, "pl": P, "monthly": monthly}


def with_change(a, fn):
    b = copy.deepcopy(a); fn(b); return b


def pretax_at_price(a, si, price):
    return compute(with_change(a, lambda b: b["skus"][si].__setitem__("price", price)))["pl"]["pretax"]


def breakeven_price(a, si):
    lo, hi = 0.01, a["skus"][si]["price"] * 10
    if pretax_at_price(a, si, hi) < 0 or pretax_at_price(a, si, lo) > 0: return None
    for _ in range(80):
        mid = (lo + hi) / 2
        if pretax_at_price(a, si, mid) < 0: lo = mid
        else: hi = mid
    return (lo + hi) / 2


def _scale(lst, key, f):
    for x in lst: x[key] *= f


def lever_defs(a):
    L = [(f"Raise {s['name']} price 10%", lambda b, si=si: b["skus"][si].__setitem__("price", b["skus"][si]["price"] * 1.1)) for si, s in enumerate(a["skus"])]
    P = lambda b: b["piece"]
    def carrier(b):
        for k in ("sweet_kg", "flavor_pc", "conv_pc"): P(b)[k] *= 0.9
        for m in b["media"]:
            if m["base_pc"] is not None: m["base_pc"] *= 0.9
    L += [("Carrier cost -10%", carrier),
          ("Probiotic cost -10%", lambda b: P(b).__setitem__("probiotic_pc", P(b)["probiotic_pc"] * 0.9)),
          ("Vitamin C cost -10%", lambda b: P(b).__setitem__("vitc_kg", P(b)["vitc_kg"] * 0.9)),
          ("Coating / compression -10%", lambda b: _scale(b["media"], "process_pc", 0.9)),
          ("Individual seal -10%", lambda b: [P(b).__setitem__(k, P(b)[k] * 0.9) for k in ("wrap_pc", "seal_pc")]),
          ("Carton / bottle cost -10%", lambda b: (_scale(b["skus"], "carton", 0.9), _scale(b["skus"], "bottle", 0.9), _scale(b["skus"], "pouch", 0.9))),
          ("Checkout display cost -10%", lambda b: b["display"].__setitem__("cost", b["display"]["cost"] * 0.9)),
          ("QA and inbound freight -10%", lambda b: (_scale(b["skus"], "qa", 0.9), _scale(b["skus"], "inbound", 0.9))),
          ("Store margins -10%", lambda b: _scale(b["channels"], "rm", 0.9)),
          ("Distributor margins -10%", lambda b: _scale(b["channels"], "dm", 0.9)),
          ("Trade promotion -10%", lambda b: _scale(b["channels"], "trade", 0.9)),
          ("Returns and credits -10%", lambda b: _scale(b["channels"], "returns", 0.9)),
          ("Broker commissions -10%", lambda b: _scale(b["channels"], "broker", 0.9)),
          ("Sales rep commissions -10%", lambda b: _scale(b["channels"], "rep", 0.9)),
          ("Outbound freight -10%", lambda b: _scale(b["channels"], "freight", 0.9)),
          ("Ad / fulfilment per pack -10%", lambda b: _scale(b["channels"], "other", 0.9)),
          ("Slotting fees -10%", lambda b: _scale(b["channels"], "slot", 0.9)),
          ("Free fills -10%", lambda b: _scale(b["channels"], "freefill", 0.9)),
          ("One-time account fees -10%", lambda b: _scale(b["channels"], "onetime", 0.9)),
          ("Sales per store +10%", lambda b: b.__setitem__("vel_mult", b["vel_mult"] * 1.1)),
          ("Number of stores +10%", lambda b: _scale(b["routes"][b["route"]]["plan"], "stores", 1.1))]
    for i, st in enumerate(a["staff"]):
        L.append((f"Team: {st['role']} -10%", lambda b, i=i: b["staff"][i].__setitem__("mult", b["staff"][i].get("mult", 1) * 0.9)))
    for fi, f in enumerate(a["overhead"]):
        L.append((f"{f['name']} -10%", lambda b, fi=fi: b["overhead"][fi].__setitem__("monthly", b["overhead"][fi]["monthly"] * 0.9)))
    L.append(("Interest expense -10%", lambda b: b.__setitem__("interest_mo", b["interest_mo"] * 0.9)))
    return L


def levers(a):
    base = compute(a)["pl"]["pretax"]
    return [(n, compute(with_change(a, fn))["pl"]["pretax"] - base) for n, fn in lever_defs(a)]


def route_results(a):
    out = []
    for ri, r in enumerate(a["routes"]):
        res = compute(with_change(a, lambda b: b.__setitem__("route", ri)))["pl"]
        out.append({"name": r["name"], "netprofit": res["netprofit"], "pretax": res["pretax"], "net_d": res["net_d"], "contrib_d": res["contrib_d"], "packs": res["packs"]})
    return out


PRICE_MULTS = [round(0.5 + 0.05 * i, 2) for i in range(51)]
HEAT_PRICE = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0]
HEAT_VEL = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0]


def heatmap(a):
    si = a["focus_sku"]; p0 = a["skus"][si]["price"]
    return [[compute(with_change(a, lambda b: (b["skus"][si].__setitem__("price", p0 * pm), b.__setitem__("vel_mult", b["vel_mult"] * vm))))["pl"]["netprofit"]
             for vm in HEAT_VEL] for pm in HEAT_PRICE]


def curve_on_grid(a, si, prices):
    out = []
    for p in prices:
        pt = pretax_at_price(a, si, p); out.append((p, pt, pt - max(0, pt) * a["tax"]))
    return out


# ---------------- pack / carrier / probiotic-cost scenarios ----------------
FORMATS = [(0, 2), (1, 2), (1, 1), (1, 0), (2, 2), (2, 1), (2, 0)]  # (sku, pack format)


def unit_scenarios(a):
    out = []
    for mi in range(len(a["media"])):
        for si, pk in FORMATS:
            for pro in a["scenario_probiotic"]:
                s = a["skus"][si]; c = pack_cost(a, s, mi, pro, pk)
                ch = a["channels"][a["home_channel"][str(si)]]
                net = s["price"] * (1 - ch["rm"]) * (1 - ch["dm"]) * (1 - ch["trade"] - ch["returns"])
                keep = net - c["landed"] - net * (ch["broker"] + ch["rep"]) - ch["freight"] - ch["other"]
                out.append({"medium": mi, "sku": si, "pack": pk, "probiotic": pro, "landed": c["landed"], "per_day": c["landed"] / s["days"],
                            "ok": open_pack_ok(a, s, pk), "net": net, "gm": (net - c["landed"]) / net if net else 0, "keep": keep, "keep_day": keep / s["days"]})
    return out


# ---------------- Simulator sliders (shared with build_xlsx.py) ----------------
SIM_LEVERS = [
    ("G", "Prices"),
    ("d_price0", "Daily pack price change ($)", -0.75, 3.00, 0.01, "usd"),
    ("d_price1", "2-week pack price change ($)", -6.0, 15.0, 0.05, "usd"),
    ("d_price2", "30-day pack price change ($)", -10.0, 30.0, 0.25, "usd"),
    ("d_elast", "Price sensitivity (0 = volume holds)", -2.5, 0.0, 0.05, "num"),
    ("G", "Volume"),
    ("vel_pct", "Sales per store", -0.75, 3.00, 0.05, "pct"),
    ("stores_pct", "Number of stores", -0.75, 3.00, 0.05, "pct"),
    ("G", "Product cost"),
    ("d_pro", "Probiotic cost per piece ($; you make it: 3-7 cents)", -0.04, 0.06, 0.0025, "usd3"),
    ("d_sweet", "Sweetener price, hard candy only ($/kg)", -0.9, 15.0, 0.1, "usd"),
    ("candy_pct", "Carrier cost (candy or lozenge base)", -0.5, 1.0, 0.05, "pct"),
    ("proc_pct", "Coating / compression cost", -0.75, 1.0, 0.05, "pct"),
    ("d_vitc", "Vitamin C added (mg per piece)", 0, 200, 5, "num"),
    ("wrap_pct", "Individual seal (wrapper + sealing)", -0.75, 1.0, 0.05, "pct"),
    ("sec_pct", "Carton / bottle / pouch", -0.75, 1.0, 0.05, "pct"),
    ("disp_pct", "Checkout display box", -0.75, 1.0, 0.05, "pct"),
    ("G", "Channel terms (applied to every channel that has the cost)"),
    ("rm_pts", "Store margin (points)", -0.20, 0.15, 0.005, "pts"),
    ("dm_pts", "Distributor margin (points)", -0.20, 0.10, 0.005, "pts"),
    ("trade_pts", "Trade promotion (points)", -0.10, 0.10, 0.005, "pts"),
    ("broker_pts", "Broker commission (points)", -0.06, 0.06, 0.0025, "pts"),
    ("rep_pts", "Sales rep commission (points)", -0.03, 0.05, 0.0025, "pts"),
    ("freight_pct", "Outbound freight", -0.75, 2.0, 0.05, "pct"),
    ("other_pct", "Ads / fulfilment per pack (online)", -1.0, 1.0, 0.05, "pct"),
    ("G", "Launch fees and company costs"),
    ("slot_pct", "Slotting fees", -1.0, 3.0, 0.1, "pct"),
    ("ff_pct", "Free fills", -1.0, 3.0, 0.1, "pct"),
    ("salary_pct", "Team cost (salaries + benefits)", -0.75, 1.0, 0.05, "pct"),
    ("fixed_pct", "Overhead (office, insurance, travel etc.)", -0.75, 1.0, 0.05, "pct"),
]


def apply_sim(a, sim):
    b = copy.deepcopy(a); g = lambda k: sim.get(k, 0)
    for i in range(3):
        b["skus"][i]["price"] = max(0.01, b["skus"][i]["price"] + g(f"d_price{i}"))
        b["skus"][i]["carton"] *= 1 + g("sec_pct"); b["skus"][i]["bottle"] *= 1 + g("sec_pct"); b["skus"][i]["pouch"] *= 1 + g("sec_pct")
    b["elasticity"] += g("d_elast"); b["vel_mult"] *= 1 + g("vel_pct")
    for r in b["routes"]:
        for pl in r["plan"]: pl["stores"] *= 1 + g("stores_pct")
    p = b["piece"]
    p["probiotic_pc"] = max(0, p["probiotic_pc"] + g("d_pro"))
    p["sweet_kg"] = max(0, p["sweet_kg"] + g("d_sweet"))
    p["flavor_pc"] *= 1 + g("candy_pct"); p["conv_pc"] *= 1 + g("candy_pct")
    for m in b["media"]:
        if m["base_pc"] is not None: m["base_pc"] *= 1 + g("candy_pct")
        m["process_pc"] *= 1 + g("proc_pct")
    p["vitc_mg"] = max(0, p["vitc_mg"] + g("d_vitc"))
    p["wrap_pc"] *= 1 + g("wrap_pct"); p["seal_pc"] *= 1 + g("wrap_pct")
    b["display"]["cost"] *= 1 + g("disp_pct")
    for c in b["channels"]:
        c["rm"] = min(0.95, max(0, c["rm"] + g("rm_pts")))
        for k, s in (("dm", "dm_pts"), ("trade", "trade_pts"), ("broker", "broker_pts"), ("rep", "rep_pts")):
            c[k] = min(0.95, max(0, c[k] + g(s))) if c[k] > 0 else 0
        c["freight"] *= 1 + g("freight_pct"); c["other"] *= 1 + g("other_pct")
        c["slot"] *= 1 + g("slot_pct"); c["freefill"] *= 1 + g("ff_pct")
    for f in b["overhead"]: f["monthly"] *= 1 + g("fixed_pct")
    b["staff_mult"] = b.get("staff_mult", 1) * (1 + g("salary_pct"))
    return b
