"""Builds the single-workbook pricing model + simulator from assumptions.json.
Every result is a live formula. The Simulator sheet's sliders are native Excel form-control scroll bars."""
import json, os, re, shutil, sys, tempfile, zipfile
from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, ScatterChart, Reference, Series
from openpyxl.chart.series import SeriesLabel
from openpyxl.formatting.rule import ColorScaleRule, CellIsRule, FormulaRule
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter as CL
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import SIM_LEVERS, FORMATS, COMP_LABELS

TEAL, IVORY, GOLD, LOSS, GAIN = "073E3B", "FFF2D5", "FFB727", "B92F27", "0F6B64"
F_IN = Font(color="0B4FB3", bold=True); FILL_IN = PatternFill("solid", fgColor="FFF7DC")
F_H = Font(bold=True, color="FFFFFF"); FILL_H = PatternFill("solid", fgColor=TEAL)
FILL_G = PatternFill("solid", fgColor="E8F1EF"); FILL_IV = PatternFill("solid", fgColor=IVORY)
F_T = Font(bold=True, size=16, color=TEAL); F_B = Font(bold=True); F_NOTE = Font(italic=True, color="5B6B69")
USD0, USD2, USD3, PCT, NUM0, NUM2 = '"$"#,##0;[Red]-"$"#,##0', '"$"#,##0.00;[Red]-"$"#,##0.00', '"$"#,##0.000', '0.0%', '#,##0', '0.00'
KFMT = '"$"#,##0,"K";[Red]-"$"#,##0,"K"'
AXK = '"$"#,##0,"K";-"$"#,##0,"K"'
NCH, NSKU, NMED = 9, 3, 3
PRICE_MULTS = [round(0.5 + 0.05 * i, 2) for i in range(51)]
HP, HV = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0], [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0]
SIM_FMT = {"usd": '+"$"0.00;-"$"0.00;"$"0.00', "usd3": '+"$"0.000;-"$"0.000;"$"0.000', "pct": '+0%;-0%;0%', "pts": '+0.0%;-0.0%;0.0%', "num": '0.00'}
# ---- Inputs layout (same addresses on 'Live inputs')
R_SKU, R_REC, R_PRO, R_MED, R_DISP, R_CH, R_FX = 19, 24, 32, 39, 43, 46, 58
LEVER_NOW = {"d_price0": (f"C{R_SKU}", USD2), "d_price1": (f"C{R_SKU + 1}", USD2), "d_price2": (f"C{R_SKU + 2}", USD2), "d_elast": ("B10", NUM2),
             "d_sweet": (f"B{R_REC}", USD2), "d_vitc": (f"B{R_PRO + 1}", "0"), "d_pro": (f"B{R_PRO}", USD3)}


def hdr(ws, row, labels, col=1):
    for i, l in enumerate(labels):
        c = ws.cell(row, col + i, l); c.font = F_H; c.fill = FILL_H; c.alignment = Alignment(wrap_text=True, vertical="center")


def inp(c, v, fmt=None):
    c.value = v; c.font = F_IN; c.fill = FILL_IN
    if fmt: c.number_format = fmt


def build(a, path, sim=None, target="excel"):
    sim = sim or {}; GS = target == "gsheets"; spark_cells = []
    NS, NO, NPL = len(a["staff"]), len(a["overhead"]), len(a["prelaunch"]); NFX = NS + NO
    R_FXT = R_FX + NFX                      # company-cost total row
    R_TM = R_FXT + 3; R_ST = R_TM + 1       # team table
    R_LB = R_ST + NS + 2                    # labor load (4 rows)
    R_WC = R_LB + 6                         # working capital (5 rows)
    R_PL0 = R_WC + 7; R_PLT = R_PL0 + NPL   # pre-launch list and total
    wb = Workbook()

    def name(n, sheet, ref):
        wb.defined_names[n] = DefinedName(n, attr_text=f"'{sheet}'!{ref}")

    SIM = wb.active; SIM.title = "Simulator"
    DB = wb.create_sheet("Dashboard")
    SC = wb.create_sheet("Pack scenarios")
    I = wb.create_sheet("Inputs"); RP = wb.create_sheet("Route plans"); CP = wb.create_sheet("Competitors")
    LI = wb.create_sheet("Live inputs"); LR = wb.create_sheet("Live route plans")

    # ======================= Inputs (the plan) =======================
    I["A1"] = "Inputs: your plan, every assumption entered once"; I["A1"].font = F_T
    I["A2"] = "Blue cells are your plan. The Simulator's sliders adjust this plan without changing it; set a slider back to its neutral position to return here."; I["A2"].font = F_NOTE
    I["A4"] = "Route, view, product to price and carrier are chosen at the top of the Simulator sheet."; I["A4"].font = F_NOTE
    scal = [("Price sensitivity (0 = volume holds; -1 = +10% price, about -10% units)", a["elasticity"], NUM2), ("Sales per store vs plan (multiplier)", a["vel_mult"], NUM2),
            ("Income tax rate", a["tax"], PCT), ("Interest expense per month", a["interest_mo"], USD0), ("Calendar year", a["year"], "0"),
            ("Pieces per daily dose", a["dose_per_day"], "0"),
            ("Days the probiotic stays good once opened: plain pouch", a["fresh_plain_days"], "0"),
            ("Days it stays good: airtight bottle + desiccant, or each piece sealed", a["fresh_airtight_days"], "0")]
    for r, (l, v, f) in zip(range(10, 18), scal): I.cell(r, 1, l); inp(I.cell(r, 2), v, f)
    hdr(I, R_SKU - 1, ["Pack", "Days of use", "Shelf price", "Price the velocities assume", "Pack format: 2 = each piece sealed, 1 = airtight bottle + desiccant, 0 = plain pouch", "Uses checkout display (1/0)",
                       "Carton (format 2)", "Airtight bottle + desiccant (format 1)", "QA per pack", "Inbound freight per pack", "Pieces (calculated)", "Freshness check (calculated)", "Plain pouch (format 0)"])
    for si, s in enumerate(a["skus"]):
        r = R_SKU + si; inp(I.cell(r, 1), s["name"])
        for j, (k, f) in enumerate([("days", "0"), ("price", USD2), ("ref_price", USD2), ("pack", "0"), ("display", "0"), ("carton", USD3), ("bottle", USD3), ("qa", USD3), ("inbound", USD3)]):
            inp(I.cell(r, 2 + j), s[k], f)
        I.cell(r, 11, f"=B{r}*$B$15")
        I.cell(r, 12, f'=IF(B{r}<=IF(E{r}=0,$B$16,$B$17),"OK","Stale: pack lasts longer than the probiotic once opened")')
        inp(I.cell(r, 13), s["pouch"], USD3)
        dvp = DataValidation(type="whole", operator="between", formula1="0", formula2="2"); I.add_data_validation(dvp); dvp.add(f"E{r}")
    I.cell(R_REC - 1, 1, "Hard candy recipe (used when the carrier is hard candy)").font = F_B
    rec = [("sweet_kg", "Sweetener cost per kg (sugar-free isomalt, estimate; plain sugar would be about $0.96)", USD2), ("weight_g", "Finished candy weight, grams", NUM2),
           ("flavor_pc", "Flavor and other solids per piece", '"$"0.00000'), ("plant_yield", "Candy plant saleable yield", PCT),
           ("conv_pc", "Factory conversion per good piece (labor, line, energy, QC)", '"$"0.0000'), ("maker_margin", "Candy maker gross margin", PCT)]
    for i, (k, l, f) in enumerate(rec): I.cell(R_REC + i, 1, l); inp(I.cell(R_REC + i, 2), a["piece"][k], f)
    I.cell(R_PRO - 1, 1, "Probiotic, add-ins and individual seal").font = F_B
    pro = [("probiotic_pc", "Probiotic per piece: freeze-dried, made in-house with a little sugar (3-7 cents)", USD3), ("vitc_mg", "Vitamin C per piece, mg (use a buffered form)", "0"),
           ("vitc_kg", "Vitamin C cost per kg", USD2), ("wrap_pc", "Peel wrapper material and print per piece", '"$"0.0000'), ("seal_pc", "Wrapping and sealing per piece", '"$"0.0000')]
    for i, (k, l, f) in enumerate(pro): I.cell(R_PRO + i, 1, l); inp(I.cell(R_PRO + i, 2), a["piece"][k], f)
    hdr(I, R_MED - 1, ["Dry carrier", "Carrier cost per piece", "Coating / compression per piece", "Good-piece yield", "Minutes in the mouth", "Notes"])
    for mi, m in enumerate(a["media"]):
        r = R_MED + mi; inp(I.cell(r, 1), m["name"])
        if m["base_pc"] is None:
            I.cell(r, 2, f"=((B{R_REC + 1}/1000*B{R_REC}+B{R_REC + 2})/B{R_REC + 3}+B{R_REC + 4})/(1-B{R_REC + 5})").number_format = '"$"0.0000'
        else: inp(I.cell(r, 2), m["base_pc"], '"$"0.0000')
        inp(I.cell(r, 3), m["process_pc"], '"$"0.0000'); inp(I.cell(r, 4), m["good_yield"], PCT); inp(I.cell(r, 5), m["minutes"]); inp(I.cell(r, 6), m["note"])
    I.cell(R_DISP, 1, "Loaded checkout display box"); inp(I.cell(R_DISP, 2), a["display"]["cost"], USD2)
    I.cell(R_DISP + 1, 1, "Packs per display"); inp(I.cell(R_DISP + 1, 2), a["display"]["packs"], "0")
    hdr(I, R_CH - 1, ["Channel", "Store margin", "Distributor margin", "Trade promotion", "Returns and credits", "Outbound freight per pack", "Ads / fulfilment per pack",
                      "Broker commission", "Sales rep commission", "Slotting per store per item", "Free-fill packs per store per item", "One-time account fee"])
    ckeys = [("rm", PCT), ("dm", PCT), ("trade", PCT), ("returns", PCT), ("freight", USD3), ("other", USD2), ("broker", PCT), ("rep", PCT), ("slot", USD0), ("freefill", "0"), ("onetime", USD0)]
    for ci, ch in enumerate(a["channels"]):
        inp(I.cell(R_CH + ci, 1), ch["name"])
        for j, (k, f) in enumerate(ckeys): inp(I.cell(R_CH + ci, 2 + j), ch[k], f)
    hdr(I, R_FX - 1, ["Company costs (San Francisco, lean 5-person team)", "Per month"])
    for i in range(NS):
        I.cell(R_FX + i, 1, f'="Team: "&A{R_ST + i}'); I.cell(R_FX + i, 2, f"=E{R_ST + i}").number_format = USD0
    for j, o in enumerate(a["overhead"]): inp(I.cell(R_FX + NS + j, 1), o["name"]); inp(I.cell(R_FX + NS + j, 2), o["monthly"], USD0)
    I.cell(R_FXT, 1, "Total company costs per month").font = F_B; I[f"B{R_FXT}"] = f"=SUM(B{R_FX}:B{R_FXT - 1})"; I[f"B{R_FXT}"].number_format = USD0; I[f"B{R_FXT}"].font = F_B
    hdr(I, R_TM, ["Team (competitive San Francisco base pay; sales commissions are in channel terms)", "Headcount", "Base salary per year", "Base salary per month", "Fully loaded cost per month"])
    I.row_dimensions[R_TM].height = 32
    for i, st in enumerate(a["staff"]):
        r = R_ST + i; inp(I.cell(r, 1), st["role"]); inp(I.cell(r, 2), st["count"], "0"); inp(I.cell(r, 3), st["salary"], USD0)
        I.cell(r, 4, f"=C{r}/12").number_format = USD0
        I.cell(r, 5, f"=B{r}*(D{r}*(1+$B${R_LB}+$B${R_LB + 1}+$B${R_LB + 2})+$B${R_LB + 3})").number_format = USD0
    I.cell(R_ST + NS, 1, "Team total").font = F_B
    for c in (2, 3, 5): I.cell(R_ST + NS, c, f"=SUM{'PRODUCT' if c == 3 else ''}({CL(c)}{R_ST}:{CL(c)}{R_ST + NS - 1}{',B%d:B%d' % (R_ST, R_ST + NS - 1) if c == 3 else ''})").number_format = USD0 if c > 2 else "0"
    I.cell(R_LB - 1, 1, "Employer cost on top of salary").font = F_B
    L = a["labor"]
    for k, (lab, v, f) in enumerate([("Employer payroll taxes (Social Security, Medicare, federal and CA unemployment)", L["payroll_tax"], PCT),
                                      ("Workers' compensation insurance (office staff), % of pay", L["workers_comp"], PCT),
                                      ("Retirement plan match, % of pay", L["retirement"], PCT),
                                      ("Health, dental, vision: employer share per person per month", L["benefits_mo"], USD0)]):
        I.cell(R_LB + k, 1, lab); inp(I.cell(R_LB + k, 2), v, f)
    I.cell(R_WC - 1, 1, "Working capital and cash (drives 'Cash needed to launch')").font = F_B
    W = a["wc"]
    for k, (lab, v, f) in enumerate([("Stock on hand, days of product cost (incl. packaging minimum orders)", W["inv_days"], "0"),
                                      ("Days stores take to pay you", W["ar_days"], "0"), ("Days you take to pay suppliers", W["ap_days"], "0"),
                                      ("Cost of money per year (memo: what working capital costs to carry)", W["rate"], PCT),
                                      ("Cash cushion, months of company costs", W["cushion_months"], "0.0")]):
        I.cell(R_WC + k, 1, lab); inp(I.cell(R_WC + k, 2), v, f)
    hdr(I, R_PL0 - 1, ["One-time pre-launch costs", "Cost"])
    for k, x in enumerate(a["prelaunch"]): inp(I.cell(R_PL0 + k, 1), x["name"]); inp(I.cell(R_PL0 + k, 2), x["cost"], USD0)
    I.cell(R_PLT, 1, "Total pre-launch").font = F_B; I[f"B{R_PLT}"] = f"=SUM(B{R_PL0}:B{R_PLT - 1})"; I[f"B{R_PLT}"].number_format = USD0
    I.column_dimensions["A"].width = 92
    for c in range(2, 13): I.column_dimensions[CL(c)].width = 14
    I.column_dimensions["L"].width = 34; I.column_dimensions["F"].width = 16; I.column_dimensions["E"].width = 16
    for r in (R_SKU - 1, R_MED - 1, R_CH - 1): I.row_dimensions[r].height = 45
    I.freeze_panes = "B5"

    # ======================= Route plans =======================
    def route_sheet(ws, live):
        ws["A1"] = "Live volume plan (plan × the 'Number of stores' slider)" if live else "Volume plan for each sales route"; ws["A1"].font = F_T
        ws["A2"] = "Calculated — edit 'Route plans'." if live else "Stores, start month (1-12) and packs per store per week. Online counts as one 'store'. Choose the route on the Simulator."
        ws["A2"].font = F_NOTE
        hdr(ws, 5, ["Channel"], 1)
        for ri, route in enumerate(a["routes"]):
            c0 = 2 + 5 * ri
            if live: ws.cell(4, c0, f"='Route plans'!{CL(c0)}4")
            else: inp(ws.cell(4, c0), route["name"])
            ws.merge_cells(start_row=4, start_column=c0, end_row=4, end_column=c0 + 4)
            hdr(ws, 5, ["Stores", "Start month", "Daily / wk", "2-week / wk", "30-day / wk"], c0)
            if not live: ws.cell(6 + ri, 23, f"={CL(c0)}4")
            for ci, pl in enumerate(route["plan"]):
                r = 6 + ci
                if live:
                    ws.cell(r, c0, f"='Route plans'!{CL(c0)}{r}*(1+sim_stores_pct)").number_format = NUM0
                    for k in range(1, 5): ws.cell(r, c0 + k, f"='Route plans'!{CL(c0 + k)}{r}")
                else:
                    inp(ws.cell(r, c0), pl["stores"], NUM0); inp(ws.cell(r, c0 + 1), pl["start"], "0")
                    for si in range(NSKU): inp(ws.cell(r, c0 + 2 + si), pl["vel"][si], "0.0")
        for ci in range(NCH): ws.cell(6 + ci, 1, f"=Inputs!A{R_CH + ci}")
        ws.column_dimensions["A"].width = 26; ws.freeze_panes = "B6"
        if not live: ws.cell(5, 23, "Route names").font = F_B; ws.column_dimensions["W"].width = 36
    route_sheet(RP, False); route_sheet(LR, True)

    # ======================= Live inputs = plan + sliders =======================
    LI["A1"] = "Live inputs: your plan with the Simulator sliders applied (calculated, same layout as Inputs)"; LI["A1"].font = F_T
    for r in list(range(10, 18)) + list(range(R_SKU - 1, R_SKU + 3)) + list(range(R_REC - 1, R_REC + 6)) + list(range(R_PRO - 1, R_PRO + 5)) + \
            list(range(R_MED - 1, R_MED + NMED)) + [R_DISP, R_DISP + 1] + list(range(R_CH - 1, R_CH + NCH)) + list(range(R_FX - 1, R_PLT + 1)):
        for c in range(1, 14): LI.cell(r, c, f"=IF(ISBLANK(Inputs!{CL(c)}{r}),\"\",Inputs!{CL(c)}{r})")
    LI["B10"] = "=Inputs!B10+sim_d_elast"; LI["B11"] = "=Inputs!B11*(1+sim_vel_pct)"
    for si in range(NSKU):
        r = R_SKU + si; LI[f"C{r}"] = f"=MAX(0.01,Inputs!C{r}+sim_d_price{si})"
        LI[f"G{r}"] = f"=Inputs!G{r}*(1+sim_sec_pct)"; LI[f"H{r}"] = f"=Inputs!H{r}*(1+sim_sec_pct)"; LI[f"M{r}"] = f"=Inputs!M{r}*(1+sim_sec_pct)"
    LI[f"B{R_REC}"] = f"=MAX(0,Inputs!B{R_REC}+sim_d_sweet)"; LI[f"B{R_REC + 2}"] = f"=Inputs!B{R_REC + 2}*(1+sim_candy_pct)"; LI[f"B{R_REC + 4}"] = f"=Inputs!B{R_REC + 4}*(1+sim_candy_pct)"
    LI[f"B{R_PRO}"] = f"=MAX(0,Inputs!B{R_PRO}+sim_d_pro)"; LI[f"B{R_PRO + 1}"] = f"=MAX(0,Inputs!B{R_PRO + 1}+sim_d_vitc)"
    LI[f"B{R_PRO + 3}"] = f"=Inputs!B{R_PRO + 3}*(1+sim_wrap_pct)"; LI[f"B{R_PRO + 4}"] = f"=Inputs!B{R_PRO + 4}*(1+sim_wrap_pct)"
    for mi, m in enumerate(a["media"]):
        r = R_MED + mi
        LI[f"B{r}"] = (f"=((B{R_REC + 1}/1000*B{R_REC}+B{R_REC + 2})/B{R_REC + 3}+B{R_REC + 4})/(1-B{R_REC + 5})" if m["base_pc"] is None else f"=Inputs!B{r}*(1+sim_candy_pct)")
        LI[f"C{r}"] = f"=Inputs!C{r}*(1+sim_proc_pct)"
    LI[f"B{R_DISP}"] = f"=Inputs!B{R_DISP}*(1+sim_disp_pct)"
    for ci in range(NCH):
        r = R_CH + ci
        LI[f"B{r}"] = f"=MIN(0.95,MAX(0,Inputs!B{r}+sim_rm_pts))"
        for col, s in (("C", "dm_pts"), ("D", "trade_pts"), ("H", "broker_pts"), ("I", "rep_pts")):
            LI[f"{col}{r}"] = f"=IF(Inputs!{col}{r}>0,MIN(0.95,MAX(0,Inputs!{col}{r}+sim_{s})),0)"
        LI[f"F{r}"] = f"=Inputs!F{r}*(1+sim_freight_pct)"; LI[f"G{r}"] = f"=Inputs!G{r}*(1+sim_other_pct)"
        LI[f"J{r}"] = f"=Inputs!J{r}*(1+sim_slot_pct)"; LI[f"K{r}"] = f"=Inputs!K{r}*(1+sim_ff_pct)"
    for fi in range(NFX): LI[f"B{R_FX + fi}"] = f"=Inputs!B{R_FX + fi}*(1+sim_{'salary' if fi < NS else 'fixed'}_pct)"
    LI[f"B{R_FXT}"] = f"=SUM(B{R_FX}:B{R_FXT - 1})"
    LI.column_dimensions["A"].width = 92
    for c_ in range(2, 14): LI.column_dimensions[CL(c_)].width = I.column_dimensions[CL(c_)].width or 14
    for r_ in (R_SKU - 1, R_MED - 1, R_CH - 1, R_TM):
        LI.row_dimensions[r_].height = I.row_dimensions[r_].height or 45
        for c_ in range(1, 14): LI.cell(r_, c_).alignment = Alignment(wrap_text=True, vertical="center"); LI.cell(r_, c_).font = F_H; LI.cell(r_, c_).fill = FILL_H

    # ======================= model (built twice: plan and now) =======================
    def model(pre, S, RPS, tag):
        q = lambda s: f"'{s}'"; N = lambda n: pre + n
        for n, ref in [("elasticity", "$B$10"), ("vel_mult", "$B$11"), ("tax_rate", "$B$12"), ("interest_mo", "$B$13"), ("fixed_mo", f"$B${R_FXT}"), ("inv_days", f"$B${R_WC}"), ("ar_days", f"$B${R_WC + 1}"), ("ap_days", f"$B${R_WC + 2}"),
                       ("wc_rate", f"$B${R_WC + 3}"), ("cushion", f"$B${R_WC + 4}"), ("prelaunch", f"$B${R_PLT}"),
                       ("disp_cost", f"$B${R_DISP}"), ("disp_packs", f"$B${R_DISP + 1}"), ("probiotic_pc", f"$B${R_PRO}"), ("vitc_mg", f"$B${R_PRO + 1}"),
                       ("vitc_kg", f"$B${R_PRO + 2}"), ("wrap_pc", f"$B${R_PRO + 3}"), ("seal_pc", f"$B${R_PRO + 4}")]:
            name(N(n), S, ref)
        PC = wb.create_sheet(f"{tag}Pack cost"); UE = wb.create_sheet(f"{tag}Unit economics"); PL = wb.create_sheet(f"{tag}P&L")
        sP, sU = q(PC.title), q(UE.title)
        who = "your plan (Inputs)" if pre == "plan_" else "now: plan with the Simulator sliders applied"
        PC["A1"] = f"What one pack costs to make and land — {who}"; PC["A1"].font = F_T
        for i, (n, l, f) in enumerate([("base_pc", "Carrier per piece (chosen carrier)", f"=INDEX({q(S)}!$B${R_MED}:$B${R_MED + NMED - 1},medium_i)"),
                                       ("process_pc", "Coating / compression per piece", f"=INDEX({q(S)}!$C${R_MED}:$C${R_MED + NMED - 1},medium_i)"),
                                       ("yield", "Good-piece yield", f"=INDEX({q(S)}!$D${R_MED}:$D${R_MED + NMED - 1},medium_i)"),
                                       ("vitc_pc", "Vitamin C per piece", f"={N('vitc_mg')}/1000000*{N('vitc_kg')}"),
                                       ("wrapseal_pc", "Individual seal per piece", f"={N('wrap_pc')}+{N('seal_pc')}")]):
            PC.cell(4 + i, 1, l); PC.cell(4 + i, 2, f).number_format = PCT if n == "yield" else '"$"0.0000'; name(N(n), PC.title, f"$B${4 + i}")
        hdr(PC, 10, ["Pack", "Pieces"] + COMP_LABELS + ["Landed cost", "Share of shelf price"])
        gy = N("yield")
        for si in range(NSKU):
            r, ir = 11 + si, R_SKU + si
            vals = [f"={q(S)}!A{ir}", f"={q(S)}!K{ir}", f"=B{r}*{N('base_pc')}/{gy}", f"=B{r}*{N('probiotic_pc')}/{gy}", f"=B{r}*{N('vitc_pc')}/{gy}",
                    f"=B{r}*{N('process_pc')}/{gy}", f"=B{r}*{N('wrapseal_pc')}*({q(S)}!E{ir}=2)/{gy}", f"=CHOOSE({q(S)}!E{ir}+1,{q(S)}!M{ir},{q(S)}!H{ir},{q(S)}!G{ir})",
                    f"={q(S)}!F{ir}*{N('disp_cost')}/{N('disp_packs')}", f"={q(S)}!I{ir}+{q(S)}!J{ir}", f"=SUM(C{r}:J{r})", f"=IFERROR(K{r}/{q(S)}!C{ir},0)"]
            for c, v in enumerate(vals, 1): PC.cell(r, c, v).number_format = USD3 if 3 <= c <= 11 else (PCT if c == 12 else "General")
        PC.column_dimensions["A"].width = 40
        for c in range(2, 13): PC.column_dimensions[CL(c)].width = 13
        # unit economics
        UE["A1"] = f"Unit economics, every pack in every channel — {who}"; UE["A1"].font = F_T
        cols = ["Channel", "Pack", "Pack #", "Channel #", "Stores", "Start month", "Packs / store / wk", "Months selling", "Weeks selling", "Shelf price", "Price response factor",
                "Packs sold", "Brand invoice / pack", "Net to brand / pack", "Landed cost / pack", "Commissions / pack", "Freight / pack", "Ads / fulfilment / pack", "You keep / pack",
                "Brand invoices $", "Trade $", "Returns $", "Net sales $", "Landed cost $", "Broker $", "Rep $", "Freight $", "Ads / fulfilment $", "Contribution $",
                "Price-to-contribution factor", "Packs × factor", "Packs × variable cost", "Store-margin lever", "Distributor lever", "Trade lever", "Returns lever",
                "Contribution / month", "Net sales / month", "Packs / month", "Active (1/0)", "Free-fill packs", "Pieces sold", "Store takes / pack", "Distributor takes / pack",
                "Trade & returns / pack", "Free-fill cost", "Free-fill freight", "Effective start", "Packs per year at full run-rate"]
        hdr(UE, 5, cols); UE.row_dimensions[5].height = 60
        R0, R1 = 6, 5 + NCH * NSKU
        plan_rng = f"{q(RPS)}!$B$6:$U$14"
        for si in range(NSKU):
            for ci in range(NCH):
                r, ir, cr = R0 + si * NCH + ci, R_SKU + si, R_CH + ci
                rm, dm, tr, ret, frt, oth, br, rp, slot, ff, one = (f"{q(S)}!${c}${cr}" for c in "BCDEFGHIJKL")
                f = {1: f"={q(S)}!A{cr}", 2: f"={q(S)}!A{ir}", 3: si + 1, 4: ci + 1,
                     5: f"=INDEX({plan_rng},D{r},(route_i-1)*5+1)", 6: f"=INDEX({plan_rng},D{r},(route_i-1)*5+2)", 7: f"=INDEX({plan_rng},D{r},(route_i-1)*5+2+C{r})",
                     8: f"=IF(runrate=1,12,MAX(0,13-F{r}))", 9: f"=IF(E{r}>0,H{r}*52/12,0)", 10: f"={q(S)}!$C${ir}",
                     11: f"=IF({N('elasticity')}=0,1,(J{r}/{q(S)}!$D${ir})^{N('elasticity')})", 12: f"=E{r}*G{r}*{N('vel_mult')}*K{r}*I{r}",
                     13: f"=J{r}*(1-{rm})*(1-{dm})", 14: f"=M{r}*(1-{tr}-{ret})", 15: f"={sP}!$K${11 + si}", 16: f"=N{r}*({br}+{rp})",
                     17: f"={frt}", 18: f"={oth}", 19: f"=N{r}-O{r}-P{r}-Q{r}-R{r}",
                     20: f"=L{r}*M{r}", 21: f"=L{r}*M{r}*{tr}", 22: f"=L{r}*M{r}*{ret}", 23: f"=L{r}*N{r}", 24: f"=L{r}*O{r}", 25: f"=L{r}*N{r}*{br}",
                     26: f"=L{r}*N{r}*{rp}", 27: f"=L{r}*Q{r}", 28: f"=L{r}*R{r}", 29: f"=L{r}*S{r}",
                     30: f"=(1-{rm})*(1-{dm})*(1-{tr}-{ret})*(1-{br}-{rp})", 31: f"=L{r}*AD{r}", 32: f"=L{r}*(O{r}+Q{r}+R{r})",
                     33: f"=L{r}*J{r}*0.1*{rm}*(1-{dm})*(1-{tr}-{ret})*(1-{br}-{rp})", 34: f"=L{r}*J{r}*0.1*{dm}*(1-{rm})*(1-{tr}-{ret})*(1-{br}-{rp})",
                     35: f"=L{r}*M{r}*0.1*{tr}*(1-{br}-{rp})", 36: f"=L{r}*M{r}*0.1*{ret}*(1-{br}-{rp})",
                     37: f"=IF(H{r}>0,AC{r}/H{r},0)", 38: f"=IF(H{r}>0,W{r}/H{r},0)", 39: f"=IF(H{r}>0,L{r}/H{r},0)",
                     40: f"=IF(AND(E{r}>0,G{r}>0),1,0)", 41: f"=(1-runrate)*E{r}*{ff}*AN{r}", 42: f"=L{r}*{q(S)}!$K${ir}",
                     43: f"=J{r}*{rm}", 44: f"=J{r}*(1-{rm})*{dm}", 45: f"=M{r}*({tr}+{ret})", 46: f"=AO{r}*(O{r}+Q{r})", 47: f"=AO{r}*Q{r}", 48: f"=IF(runrate=1,1,F{r})", 49: f"=IF(E{r}>0,52,0)*E{r}*G{r}*{N('vel_mult')}*K{r}"}
                for c, v in f.items():
                    UE.cell(r, c, v).number_format = NUM0 if c in (12, 39, 41, 42, 49) else USD3 if c in (13, 14, 15, 16, 17, 18, 19, 43, 44, 45) else USD0 if (20 <= c <= 38 or c in (46, 47)) else USD2 if c == 10 else "General"
        rng = lambda col: f"{sU}!${col}${R0}:${col}${R1}"
        AF0 = R1 + 5
        UE.cell(AF0 - 2, 1, "Launch and account fees by channel").font = F_B
        hdr(UE, AF0 - 1, ["Channel", "Stores", "Start month", "Items stocked", "Slotting $", "Free fills $", "One-time fees $", "Free-fill freight $", "Fee month", "Months selling", "Packs", "Net sales $", "Contribution $"])
        for ci in range(NCH):
            r, cr = AF0 + ci, R_CH + ci
            vals = [f"={q(S)}!A{cr}", f"=INDEX({plan_rng},{ci + 1},(route_i-1)*5+1)", f"=INDEX({plan_rng},{ci + 1},(route_i-1)*5+2)",
                    f"=SUMIFS({rng('AN')},{rng('D')},{ci + 1})", f"=(1-runrate)*B{r}*{q(S)}!$J${cr}*D{r}", f"=SUMIFS({rng('AT')},{rng('D')},{ci + 1})",
                    f"=(1-runrate)*IF(B{r}>0,{q(S)}!$L${cr},0)", f"=SUMIFS({rng('AU')},{rng('D')},{ci + 1})", f"=IF(runrate=1,1,C{r})",
                    f"=IF(runrate=1,12,MAX(0,13-C{r}))", f"=SUMIFS({rng('L')},{rng('D')},{ci + 1})", f"=SUMIFS({rng('W')},{rng('D')},{ci + 1})", f"=SUMIFS({rng('AC')},{rng('D')},{ci + 1})"]
            for c, v in enumerate(vals, 1): UE.cell(r, c, v).number_format = USD0 if c in (5, 6, 7, 8, 12, 13) else NUM0 if c == 11 else "General"
        AF1 = AF0 + NCH - 1
        fee = lambda col: f"{sU}!${col}${AF0}:${col}${AF1}"
        SK0 = AF1 + 4
        UE.cell(SK0 - 2, 1, "Totals by pack").font = F_B
        hdr(UE, SK0 - 1, ["Pack", "Packs sold", "Free-fill packs", "Packs × factor", "Packs × variable cost", "Contribution $", "Shelf price"])
        for si in range(NSKU):
            r = SK0 + si
            vals = [f"={q(S)}!A{R_SKU + si}"] + [f"=SUMIFS({rng(c)},{rng('C')},{si + 1})" for c in ("L", "AO", "AE", "AF", "AC")] + [f"={q(S)}!C{R_SKU + si}"]
            for c, v in enumerate(vals, 1): UE.cell(r, c, v).number_format = NUM0 if c in (2, 3) else USD2 if c == 7 else USD0 if c > 1 else "General"
        SK1 = SK0 + NSKU - 1
        UE.column_dimensions["A"].width = 24; UE.column_dimensions["B"].width = 18; UE.freeze_panes = "C6"
        # P&L
        PL["A1"] = f"Company P&L — {who}"; PL["A1"].font = F_T
        PL["A2"] = '=IF(runrate=1,"Full year once every channel is selling, no launch fees","Year 1 ("&Inputs!B14&") including launch fees and ramp-up")&" — route: "&Simulator!B15&" — carrier: "&Simulator!B18'
        PL["A2"].font = F_NOTE
        hdr(PL, 4, ["Line", "Full year"])
        sk_packs = f"{sU}!$B${SK0}:$B${SK1}"
        lines = [("Packs sold", f"=SUM({rng('L')})", NUM0, False), ("Brand invoices", f"=SUM({rng('T')})", USD0, False),
                 ("Trade promotion", f"=-SUM({rng('U')})", USD0, False), ("Returns and credits", f"=-SUM({rng('V')})", USD0, False), ("NET SALES", "=B7+B8+B9", USD0, True)]
        for n, col in zip(COMP_LABELS, "CDEFGHIJ"): lines.append((f"  {n}", f"=-SUMPRODUCT({sk_packs},{sP}!${col}$11:${col}$13)", USD0, False))
        lines += [("LANDED PRODUCT COST", "=SUM(B11:B18)", USD0, True), ("GROSS PROFIT", "=B10+B19", USD0, True), ("Gross margin", "=IFERROR(B20/B10,0)", PCT, False),
                  ("Broker commissions", f"=-SUM({rng('Y')})", USD0, False), ("Rep commissions", f"=-SUM({rng('Z')})", USD0, False),
                  ("Outbound freight", f"=-SUM({rng('AA')})", USD0, False), ("Ads / fulfilment", f"=-SUM({rng('AB')})", USD0, False),
                  ("CONTRIBUTION", "=B20+SUM(B22:B25)", USD0, True), ("Slotting", f"=-SUM({fee('E')})", USD0, False), ("Free fills", f"=-SUM({fee('F')})", USD0, False),
                  ("One-time account fees", f"=-SUM({fee('G')})", USD0, False)]
        for fi in range(NFX): lines.append((f"=Inputs!A{R_FX + fi}", f"=-{q(S)}!B{R_FX + fi}*12", USD0, False))
        R_INT = 30 + NFX; R_PT, R_TAX, R_NET, R_NM = R_INT + 1, R_INT + 2, R_INT + 3, R_INT + 4
        lines += [("Interest", f"=-{N('interest_mo')}*12", USD0, False), ("PROFIT BEFORE TAX", f"=B26+SUM(B27:B{R_INT})", USD0, True),
                  ("Income tax", f"=-MAX(0,B{R_PT})*{N('tax_rate')}", USD0, False), ("NET PROFIT", f"=B{R_PT}+B{R_TAX}", USD0, True), ("Net margin", f"=IFERROR(B{R_NET}/B10,0)", PCT, False)]
        for i, (l, f, fmt, bold) in enumerate(lines):
            r = 6 + i; PL.cell(r, 1, l); c = PL.cell(r, 2, f); c.number_format = fmt
            if bold: PL.cell(r, 1).font = F_B; c.font = F_B
        for n, ref in [("pl_packs", "$B$6"), ("pl_netsales", "$B$10"), ("pl_gp", "$B$20"), ("pl_gm", "$B$21"), ("pl_contrib", "$B$26"), ("pl_pretax", f"$B${R_PT}"), ("pl_net", f"$B${R_NET}")]:
            name(N(n), PL.title, ref)
        MH = R_NM + 4
        PL.cell(MH - 1, 1, "Month by month (before tax)").font = F_B
        hdr(PL, MH, ["Line", "Full year", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])
        for i, l in enumerate(["Packs sold", "Net sales", "Contribution", "Launch and account fees", "Company costs and interest", "Profit before tax", "Running total"]):
            PL.cell(MH + 1 + i, 1, l).font = F_B if i >= 5 else Font()
        for m in range(1, 13):
            c = CL(2 + m); act = f"({rng('AV')}<={m})*({rng('E')}>0)"
            PL[f"{c}{MH + 1}"] = f"=SUMPRODUCT({act}*{rng('AM')})"; PL[f"{c}{MH + 2}"] = f"=SUMPRODUCT({act}*{rng('AL')})"; PL[f"{c}{MH + 3}"] = f"=SUMPRODUCT({act}*{rng('AK')})"
            PL[f"{c}{MH + 4}"] = f"=-SUMPRODUCT(({fee('I')}={m})*({fee('E')}+{fee('F')}+{fee('G')}))"
            PL[f"{c}{MH + 5}"] = f"=-({N('fixed_mo')}+{N('interest_mo')})"; PL[f"{c}{MH + 6}"] = f"={c}{MH + 3}+{c}{MH + 4}+{c}{MH + 5}"
            PL[f"{c}{MH + 7}"] = f"=SUM($C${MH + 6}:{c}{MH + 6})"
            for r in range(MH + 1, MH + 8): PL[f"{c}{r}"].number_format = NUM0 if r == MH + 1 else USD0
        for r in range(MH + 1, MH + 7): PL[f"B{r}"] = f"=SUM(C{r}:N{r})"; PL[f"B{r}"].number_format = NUM0 if r == MH + 1 else USD0
        PL.column_dimensions["A"].width = 56
        for c in range(2, 15): PL.column_dimensions[CL(c)].width = 12
        PL.conditional_formatting.add(f"B6:N{MH + 7}", CellIsRule(operator="lessThan", formula=["0"], font=Font(color=LOSS)))
        CB = MH + 10
        PL.cell(CB - 1, 1, "Cash needed to launch").font = Font(bold=True, size=13, color=TEAL)
        hdr(PL, CB, ["Line", "Amount"])
        aw, cost, net = rng("AW"), rng("O"), rng("N")
        cash = [("Deepest point of the running total (losses to fund)", f"=MAX(0,-MIN(C{MH + 7}:N{MH + 7}))"),
                ("Product cost per year at full run-rate", f"=SUMPRODUCT({aw},{cost})"), ("Net sales per year at full run-rate", f"=SUMPRODUCT({aw},{net})"),
                ("  Stock on hand", f"={N('inv_days')}/365*B{CB + 2}"), ("  Money owed by stores", f"={N('ar_days')}/365*B{CB + 3}"),
                ("  Less: money owed to suppliers", f"=-{N('ap_days')}/365*B{CB + 2}"), ("Working capital tied up", f"=SUM(B{CB + 4}:B{CB + 6})"),
                ("One-time pre-launch costs", f"={N('prelaunch')}"), ("Cash cushion (months of company costs)", f"={N('cushion')}*({N('fixed_mo')}+{N('interest_mo')})"),
                ("CASH NEEDED TO LAUNCH", f"=B{CB + 1}+MAX(0,B{CB + 7})+B{CB + 8}+B{CB + 9}"),
                ("Memo: yearly cost of carrying the working capital", f"=B{CB + 7}*{N('wc_rate')}")]
        for i, (l, f) in enumerate(cash):
            PL.cell(CB + 1 + i, 1, l); PL.cell(CB + 1 + i, 2, f).number_format = USD0
        for rr in (CB + 7, CB + 10): PL.cell(rr, 1).font = F_B; PL.cell(rr, 2).font = F_B
        name(N("cash_need"), PL.title, f"$B${CB + 10}"); name(N("wc"), PL.title, f"$B${CB + 7}")
        return dict(R_INT=R_INT, R_PT=R_PT, R_TAX=R_TAX, R_NET=R_NET, R_NM=R_NM, CB=CB, PC=PC, UE=UE, PL=PL, sP=sP, sU=sU, R0=R0, R1=R1, AF0=AF0, AF1=AF1, SK0=SK0, SK1=SK1, MH=MH, rng=rng, fee=fee, N=N, S=S)

    now = model("now_", "Live inputs", "Live route plans", "")
    LV = wb.create_sheet("Levers"); CV = wb.create_sheet("Price curve"); RC = wb.create_sheet("Route compare"); CD = wb.create_sheet("Chart data")
    plan = model("plan_", "Inputs", "Route plans", "Plan ")
    NT = wb.create_sheet("Notes")
    rng, fee, SK0, SK1, R0, R1 = now["rng"], now["fee"], now["SK0"], now["SK1"], now["R0"], now["R1"]
    sU, sP = now["sU"], now["sP"]

    # ======================= Price curve =======================
    CV["A1"] = "Company profit at every price for the chosen pack"; CV["A1"].font = F_T
    CV["A2"] = "Price grid = 50% to 300% of your plan price. Other packs, costs and fees held."; CV["A2"].font = F_NOTE
    hdr(CV, 3, ["", "Now", "Plan"])
    for r, (l, fn) in zip(range(4, 9), [("Pack", lambda m: f"=INDEX(Inputs!$A${R_SKU}:$A${R_SKU + 2},focus_i)"),
                                        ("Current price", lambda m: f"=INDEX({m['sU']}!$G${m['SK0']}:$G${m['SK1']},focus_i)"),
                                        ("Packs × factor", lambda m: f"=INDEX({m['sU']}!$D${m['SK0']}:$D${m['SK1']},focus_i)"),
                                        ("Packs × variable cost", lambda m: f"=INDEX({m['sU']}!$E${m['SK0']}:$E${m['SK1']},focus_i)"),
                                        ("Contribution of pack", lambda m: f"=INDEX({m['sU']}!$F${m['SK0']}:$F${m['SK1']},focus_i)")]):
        CV.cell(r, 1, l); CV.cell(r, 2, fn(now)).number_format = USD2; CV.cell(r, 3, fn(plan)).number_format = USD2
    CV["A9"] = "Break-even price"
    hdr(CV, 11, ["Price vs plan", "Shelf price", "Now: profit before tax", "Now: net profit", "Plan: profit before tax", "Plan: net profit", "Now crossing", "Plan crossing"])
    for i, m in enumerate(PRICE_MULTS):
        r = 12 + i
        CV.cell(r, 1, m).number_format = "0%"; CV.cell(r, 2, f"=$C$5*A{r}").number_format = USD2
        for col, pm, src in ((3, now, "B"), (5, plan, "C")):
            N = pm["N"]
            CV.cell(r, col, f"={N('pl_pretax')}-${src}$8+IF({N('elasticity')}=0,1,(B{r}/${src}$5)^{N('elasticity')})*(B{r}*${src}$6-${src}$7)").number_format = USD0
            CV.cell(r, col + 1, f"={CL(col)}{r}-MAX(0,{CL(col)}{r})*{N('tax_rate')}").number_format = USD0
        if i > 0:
            for col, base in ((7, "C"), (8, "E")):
                CV.cell(r, col, f'=IF(AND({base}{r - 1}<0,{base}{r}>=0),B{r - 1}+(0-{base}{r - 1})/({base}{r}-{base}{r - 1})*(B{r}-B{r - 1}),"")').number_format = USD2
    C1 = 12 + len(PRICE_MULTS) - 1
    for col, src, pm, cross in ((2, "B", now, "G"), (3, "C", plan, "H")):
        N = pm["N"]
        CV.cell(9, col, f'=IF({N("elasticity")}=0,IF({src}6<=0,"none",IF(OR({src}5-{N("pl_pretax")}/{src}6<0.01,{src}5-{N("pl_pretax")}/{src}6>{src}5*10),"none",{src}5-{N("pl_pretax")}/{src}6)),'
                        f'IF(COUNT({cross}13:{cross}{C1})=0,"outside chart range",MIN({cross}13:{cross}{C1})))').number_format = USD2
    name("now_be_price", "Price curve", "$B$9"); name("plan_be_price", "Price curve", "$C$9")
    CV.column_dimensions["A"].width = 26
    for c in "BCDEFGH": CV.column_dimensions[c].width = 15

    # ======================= Levers =======================
    LV["A1"] = "Where to make adjustments"; LV["A1"].font = F_T
    LV["A2"] = "Profit before tax gained per year by improving each lever 10% from where the Simulator is now. Price levers assume volume holds."; LV["A2"].font = F_NOTE
    hdr(LV, 4, ["Lever", "Profit gained", "", "Rank key", "", "Ranked", "Lever improves 10%", "Lever worsens 10%"])
    comp_tot = lambda col: f"SUMPRODUCT({sU}!$B${SK0}:$B${SK1}+{sU}!$C${SK0}:$C${SK1},{sP}!${col}$11:${col}$13)"
    lev = [(f"Raise {s['name']} price 10%", f"=0.1*{sU}!$G${SK0 + si}*{sU}!$D${SK0 + si}") for si, s in enumerate(a["skus"])]
    lev += [("Carrier cost -10%", f"=0.1*{comp_tot('C')}"), ("Probiotic cost -10%", f"=0.1*{comp_tot('D')}"), ("Vitamin C cost -10%", f"=0.1*{comp_tot('E')}"),
            ("Coating / compression -10%", f"=0.1*{comp_tot('F')}"), ("Individual seal -10%", f"=0.1*{comp_tot('G')}"), ("Carton / bottle cost -10%", f"=0.1*{comp_tot('H')}"),
            ("Checkout display cost -10%", f"=0.1*{comp_tot('I')}"), ("QA and inbound freight -10%", f"=0.1*{comp_tot('J')}"),
            ("Store margins -10%", f"=SUM({rng('AG')})"), ("Distributor margins -10%", f"=SUM({rng('AH')})"), ("Trade promotion -10%", f"=SUM({rng('AI')})"),
            ("Returns and credits -10%", f"=SUM({rng('AJ')})"), ("Broker commissions -10%", f"=0.1*SUM({rng('Y')})"), ("Sales rep commissions -10%", f"=0.1*SUM({rng('Z')})"),
            ("Outbound freight -10%", f"=0.1*(SUM({rng('AA')})+SUM({fee('H')}))"), ("Ad / fulfilment per pack -10%", f"=0.1*SUM({rng('AB')})"),
            ("Slotting fees -10%", f"=0.1*SUM({fee('E')})"), ("Free fills -10%", f"=0.1*SUM({fee('F')})"), ("One-time account fees -10%", f"=0.1*SUM({fee('G')})"),
            ("Sales per store +10%", "=0.1*now_pl_contrib"), ("Number of stores +10%", f"=0.1*(now_pl_contrib-SUM({fee('E')})-SUM({fee('F')}))")]
    for fi, nm_ in enumerate(["Team: " + st["role"] for st in a["staff"]] + [o["name"] for o in a["overhead"]]):
        lev.append((f"{nm_} -10%", f"=0.1*12*'Live inputs'!B{R_FX + fi}"))
    lev.append(("Interest expense -10%", "=0.1*12*now_interest_mo"))
    L0 = 5; L1 = L0 + len(lev) - 1
    for i, (l, f) in enumerate(lev):
        r = L0 + i; LV.cell(r, 1, l); LV.cell(r, 2, f).number_format = USD0; LV.cell(r, 4, f"=B{r}+ROW()*0.000001")
    for k in range(1, 16):
        r = L0 + k - 1
        LV.cell(r, 6, f"=INDEX($A${L0}:$A${L1},MATCH(LARGE($D${L0}:$D${L1},{k}),$D${L0}:$D${L1},0))")
        LV.cell(r, 7, f"=INDEX($B${L0}:$B${L1},MATCH(LARGE($D${L0}:$D${L1},{k}),$D${L0}:$D${L1},0))").number_format = USD0
        LV.cell(r, 8, f"=-G{r}").number_format = USD0
    LV.column_dimensions["A"].width = 56; LV.column_dimensions["D"].hidden = True; LV.column_dimensions["F"].width = 56; LV.column_dimensions["G"].width = 16; LV.column_dimensions["H"].width = 16
    from openpyxl.formatting.rule import DataBarRule
    LV.conditional_formatting.add(f"G{L0}:G{L0 + 14}", DataBarRule(start_type="num", start_value=0, end_type="max", color="7FCFC5"))
    LV.conditional_formatting.add(f"B{L0}:B{L1}", DataBarRule(start_type="num", start_value=0, end_type="max", color="A9D8D1"))

    # ======================= Route compare =======================
    RC["A1"] = "Should you stay at checkout? Every route side by side (now)"; RC["A1"].font = F_T
    RC["A2"] = "Same per-pack economics and company costs; volumes from 'Route plans'. New-route volumes are illustrative."; RC["A2"].font = F_NOTE
    hdr(RC, 4, ["Route", "Net profit, year 1", "Net profit, full year", "Net sales, year 1", "Net sales, full year", "Packs, full year", "",
                "Contribution Y1", "Contribution full yr", "Launch fees Y1", "Pretax Y1", "Pretax full yr"])
    H0 = 14
    hdr(RC, H0, ["Route #", "Channel #", "Pack #", "Stores", "Start", "Packs/store/wk", "Weeks Y1", "Packs Y1", "Packs full yr", "You keep / pack", "Net / pack",
                 "Contribution Y1", "Contribution full yr", "Net sales Y1", "Net sales full yr", "Active", "Free-fill cost"])
    hr = H0 + 1
    for ri in range(len(a["routes"])):
        for si in range(NSKU):
            for ci in range(NCH):
                r, c0, uer = hr, 2 + 5 * ri, R0 + si * NCH + ci
                vals = [ri + 1, ci + 1, si + 1, f"='Live route plans'!{CL(c0)}{6 + ci}", f"='Live route plans'!{CL(c0 + 1)}{6 + ci}", f"='Live route plans'!{CL(c0 + 2 + si)}{6 + ci}",
                        f"=IF(D{r}>0,MAX(0,13-E{r})*52/12,0)", f"=D{r}*F{r}*now_vel_mult*{sU}!K{uer}*G{r}", f"=IF(D{r}>0,52,0)*D{r}*F{r}*now_vel_mult*{sU}!K{uer}",
                        f"={sU}!S{uer}", f"={sU}!N{uer}", f"=H{r}*J{r}", f"=I{r}*J{r}", f"=H{r}*K{r}", f"=I{r}*K{r}",
                        f"=IF(AND(D{r}>0,F{r}>0),1,0)", f"=P{r}*D{r}*'Live inputs'!$K${R_CH + ci}*({sU}!O{uer}+{sU}!Q{uer})"]
                for c, v in enumerate(vals, 1): RC.cell(r, c, v)
                hr += 1
    HR1 = hr - 1
    hc = lambda col: f"${col}${H0 + 1}:${col}${HR1}"
    for ri in range(len(a["routes"])):
        r, c0 = 5 + ri, 2 + 5 * ri
        slot = "+".join(f"'Live route plans'!{CL(c0)}{6 + ci}*'Live inputs'!$J${R_CH + ci}*SUMIFS({hc('P')},{hc('A')},{ri + 1},{hc('B')},{ci + 1})" for ci in range(NCH))
        one = "+".join(f"IF('Live route plans'!{CL(c0)}{6 + ci}>0,'Live inputs'!$L${R_CH + ci},0)" for ci in range(NCH))
        RC.cell(r, 1, f"='Route plans'!{CL(c0)}4")
        RC.cell(r, 8, f"=SUMIFS({hc('L')},{hc('A')},{ri + 1})"); RC.cell(r, 9, f"=SUMIFS({hc('M')},{hc('A')},{ri + 1})")
        RC.cell(r, 10, f"={slot}+SUMIFS({hc('Q')},{hc('A')},{ri + 1})+{one}")
        RC.cell(r, 11, f"=H{r}-J{r}-now_fixed_mo*12-now_interest_mo*12"); RC.cell(r, 12, f"=I{r}-now_fixed_mo*12-now_interest_mo*12")
        RC.cell(r, 2, f"=K{r}-MAX(0,K{r})*now_tax_rate"); RC.cell(r, 3, f"=L{r}-MAX(0,L{r})*now_tax_rate")
        RC.cell(r, 4, f"=SUMIFS({hc('N')},{hc('A')},{ri + 1})"); RC.cell(r, 5, f"=SUMIFS({hc('O')},{hc('A')},{ri + 1})"); RC.cell(r, 6, f"=SUMIFS({hc('I')},{hc('A')},{ri + 1})")
        for c in range(2, 13): RC.cell(r, c).number_format = NUM0 if c == 6 else USD0
    RC.column_dimensions["A"].width = 46
    RC.conditional_formatting.add("B5:C8", ColorScaleRule(start_type="min", start_color="F4B6B0", mid_type="num", mid_value=0, mid_color="FFFFFF", end_type="max", end_color="7FCFC5"))

    # ======================= Competitors =======================
    CP["A1"] = "How your price compares with the category"; CP["A1"].font = F_T
    CP["A2"] = "Online shelf prices, Nov 2026. Your rows follow the Simulator (now)."; CP["A2"].font = F_NOTE
    hdr(CP, 4, ["Product", "Category", "Shelf price", "Pieces", "Price per piece", "Seller", "Source"])
    r = 5
    for c in sorted(a["competitors"], key=lambda c: c["price"] / c["pieces"]):
        CP.cell(r, 1, c["name"]); CP.cell(r, 2, a["lanes"][c["lane"]]); CP.cell(r, 3, c["price"]).number_format = USD2; CP.cell(r, 4, c["pieces"])
        CP.cell(r, 5, f"=C{r}/D{r}").number_format = USD3; CP.cell(r, 6, c["seller"]); CP.cell(r, 7, c["url"]); CP.cell(r, 7).hyperlink = c["url"]; r += 1
    for si in range(NSKU):
        CP.cell(r, 1, f'="YOU: "&\'Live inputs\'!A{R_SKU + si}'); CP.cell(r, 2, "Your product (now)"); CP.cell(r, 3, f"='Live inputs'!C{R_SKU + si}").number_format = USD2
        CP.cell(r, 4, f"='Live inputs'!K{R_SKU + si}"); CP.cell(r, 5, f"=C{r}/D{r}").number_format = USD3
        for c in range(1, 8): CP.cell(r, c).fill = PatternFill("solid", fgColor="FFE7A8")
        r += 1
    CP_LAST = r - 1
    CP.column_dimensions["A"].width = 38; CP.column_dimensions["B"].width = 38; CP.column_dimensions["F"].width = 28; CP.column_dimensions["G"].width = 60

    # ======================= Pack scenarios =======================
    L_ = "'Live inputs'"
    NP = len(a["scenario_probiotic"]); MIDP = NP // 2
    PKN = {2: "Each piece sealed", 1: "Airtight bottle + desiccant", 0: "Plain pouch"}
    SCORE_FILL = {5: "7FCFC5", 4: "C5E8E2", 3: "FFF2D5", 2: "F8D3CF", 1: "F09A92"}
    SC["A1"] = "Carriers and packs: which combination works best?"; SC["A1"].font = F_T
    SC["A2"] = ("Three dry carriers × three pack formats × three pack sizes. Money figures follow the Simulator's sliders; 'you keep' is per pack in the pack's home channel "
                "(daily pack: grocery checkout; 2-week and 30-day: oral-care aisle). Once opened, the probiotic stays good about 14 days in a plain pouch and 30 days "
                "in an airtight bottle with desiccant or with each piece sealed (Inputs B16:B17).")
    SC["A2"].font = F_NOTE; SC["A2"].alignment = Alignment(wrap_text=True, vertical="top"); SC.merge_cells("A2:E2"); SC.row_dimensions[2].height = 96
    # ---- detail table first (positions are computed, matrices reference it)
    nrow_detail = NMED * len(FORMATS) * NP
    CA0 = 4                                  # carrier comparison header
    CARD_ROWS = ["Time in the mouth", "Heat on the probiotic", "Moisture risk once opened", "How the probiotic is released",
                 "Shopper familiarity at checkout", "Fit with the oral-care aisle", "Contract makers available"]
    SKEYS = ["time", "heat", "moisture", "release", "familiar_checkout", "fits_aisle", "makers"]
    FR0 = CA0 + 5 + 1 + len(CARD_ROWS) + 4   # freshness table header
    MX0 = FR0 + 7                            # first matrix header
    MXH = len(FORMATS) + 3                   # rows per matrix block
    DT0 = MX0 + 3 * MXH + 3                  # detail header
    r = DT0 + 1; sc_rows = []; rowmap = {}
    SC.cell(DT0 - 1, 1, "Every combination (detail)").font = Font(bold=True, size=13, color=TEAL)
    hdr(SC, DT0, ["Carrier", "Pack", "Format", "Probiotic per piece", "Pieces", "Landed cost per pack", "Cost per day of use", "Fresh for the whole pack?", "Shelf price",
                  "Home channel", "Net to you per pack", "Gross margin", "You keep per pack", "You keep per day of use"])
    SC.row_dimensions[DT0].height = 45
    for mi in range(NMED):
        mr = R_MED + mi
        for si, pk in FORMATS:
            sr, ch = R_SKU + si, R_CH + a["home_channel"][str(si)]
            sec = {2: "G", 1: "H", 0: "M"}[pk]
            for pi, pro in enumerate(a["scenario_probiotic"]):
                rm, dm, tr, ret, frt, oth, br, rp = (f"{L_}!${c}${ch}" for c in "BCDEFGHI")
                land = (f"=E{r}*({L_}!$B${mr}+D{r}+now_vitc_pc+{L_}!$C${mr}+{1 if pk == 2 else 0}*now_wrapseal_pc)/{L_}!$D${mr}"
                        f"+{L_}!${sec}${sr}+{L_}!$F${sr}*now_disp_cost/now_disp_packs+{L_}!$I${sr}+{L_}!$J${sr}")
                vals = [f"={L_}!$A${mr}", f"={L_}!$A${sr}", PKN[pk], pro, f"={L_}!$K${sr}", land, f"=F{r}/{L_}!$B${sr}",
                        f'=IF({L_}!$B${sr}<={L_}!$B${16 if pk == 0 else 17},"OK","Stale")', f"={L_}!$C${sr}", f"={L_}!$A${ch}",
                        f"=I{r}*(1-{rm})*(1-{dm})*(1-{tr}-{ret})", f"=IFERROR((K{r}-F{r})/K{r},0)", f"=K{r}-F{r}-K{r}*({br}+{rp})-{frt}-{oth}", f"=M{r}/{L_}!$B${sr}"]
                for c, v in enumerate(vals, 1):
                    SC.cell(r, c, v).number_format = {4: USD3, 6: USD2, 7: USD3, 9: USD2, 11: USD2, 12: PCT, 13: USD2, 14: USD3}.get(c, "General")
                sc_rows.append(r); rowmap[(mi, si, pk, pi)] = r; r += 1
    SC_END = r - 1
    SC.conditional_formatting.add(f"H{DT0 + 1}:H{SC_END}", CellIsRule(operator="equal", formula=['"OK"'], fill=PatternFill("solid", fgColor="D7EFEA")))
    SC.conditional_formatting.add(f"H{DT0 + 1}:H{SC_END}", CellIsRule(operator="equal", formula=['"Stale"'], fill=PatternFill("solid", fgColor="F8D3CF"), font=Font(bold=True, color=LOSS)))
    SC.conditional_formatting.add(f"M{DT0 + 1}:N{SC_END}", ColorScaleRule(start_type="min", start_color="F4B6B0", mid_type="num", mid_value=0, mid_color="FFFFFF", end_type="max", end_color="7FCFC5"))
    # ---- 1. carrier comparison card
    SC.cell(CA0 - 1 if CA0 > 3 else CA0, 1).value = None
    hdr(SC, CA0, ["1. The three dry carriers, best version of each"] + [f"={L_}!$A${R_MED + mi}" for mi in range(NMED)])
    SC.row_dimensions[CA0].height = 48
    for c in range(2, 2 + NMED): SC.cell(CA0, c).alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
    ref = lambda mi, si, pk, col: f"={CL(col)}{rowmap[(mi, si, pk, MIDP)]}"
    money = [("Carrier cost per good piece", lambda mi: f"=({L_}!$B${R_MED + mi}+{L_}!$C${R_MED + mi})/{L_}!$D${R_MED + mi}", USD3),
             ("Landed cost: 2-week pack, airtight bottle", lambda mi: ref(mi, 1, 1, 6), USD2),
             ("You keep: 2-week pack, airtight bottle", lambda mi: ref(mi, 1, 1, 13), USD2),
             ("You keep: 30-day pack, airtight bottle", lambda mi: ref(mi, 2, 1, 13), USD2),
             ("You keep: 30-day pack, each piece sealed", lambda mi: ref(mi, 2, 2, 13), USD2)]
    for k, (lab, fn, fmt) in enumerate(money):
        rr = CA0 + 1 + k; SC.cell(rr, 1, lab).font = F_B
        for mi in range(NMED): c = SC.cell(rr, 2 + mi, fn(mi)); c.number_format = fmt; c.alignment = Alignment(horizontal="center"); c.font = Font(bold=True, size=12)
        SC.conditional_formatting.add(f"B{rr}:{CL(1 + NMED)}{rr}", ColorScaleRule(start_type="min", start_color="FFFFFF", end_type="max",
                                                                                   end_color="7FCFC5" if k >= 2 else "F8D3CF"))
    q0 = CA0 + 1 + len(money)
    SC.cell(q0, 1, "How each carrier does (green = strong, pink = weak; our judgment, to be tested)").font = Font(italic=True, color="5B6B69")
    for k, lab in enumerate(CARD_ROWS):
        rr = q0 + 1 + k; SC.cell(rr, 1, lab)
        for mi, m in enumerate(a["media"]):
            c = SC.cell(rr, 2 + mi, m["card"][k]); c.fill = PatternFill("solid", fgColor=SCORE_FILL[m["scores"][SKEYS[k]]])
            c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center"); c.font = Font(size=10)
        SC.row_dimensions[rr].height = 30
    rs = q0 + 1 + len(CARD_ROWS)
    SC.cell(rs, 1, "Score out of 35").font = F_B
    for mi, m in enumerate(a["media"]):
        c = SC.cell(rs, 2 + mi, sum(m["scores"].values())); c.font = Font(bold=True, size=13, color=TEAL); c.alignment = Alignment(horizontal="center")
    SC.conditional_formatting.add(f"B{rs}:{CL(1 + NMED)}{rs}", ColorScaleRule(start_type="min", start_color="FFF2D5", end_type="max", end_color="7FCFC5"))
    SC.cell(rs + 1, 1, "Best for").font = F_B
    for mi, m in enumerate(a["media"]):
        c = SC.cell(rs + 1, 2 + mi, m["best_for"]); c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center"); c.font = Font(bold=True, color=TEAL, size=10)
    SC.row_dimensions[rs + 1].height = 45
    # ---- 2. freshness rule
    hdr(SC, FR0, ["2. Freshness: is the pack used up before the probiotic fades?", "Good for (days once opened)", "Daily pack (1 day)", "2-week pack (14 days)", "30-day pack (30 days)"])
    SC.row_dimensions[FR0].height = 32
    for k, pk in enumerate((2, 1, 0)):
        rr = FR0 + 1 + k; SC.cell(rr, 1, PKN[pk]).font = F_B
        SC.cell(rr, 2, f"={L_}!$B${16 if pk == 0 else 17}").alignment = Alignment(horizontal="center")
        for j in range(NSKU):
            c = SC.cell(rr, 3 + j, f'=IF({L_}!$B${R_SKU + j}<=B{rr},"✓ fresh","✗ goes stale")'); c.alignment = Alignment(horizontal="center"); c.font = F_B
    fr = f"C{FR0 + 1}:E{FR0 + 3}"
    SC.conditional_formatting.add(fr, FormulaRule(formula=[f'LEFT(C{FR0 + 1},1)="✓"'], fill=PatternFill("solid", fgColor="C5E8E2"), font=Font(bold=True, color=GAIN)))
    SC.conditional_formatting.add(fr, FormulaRule(formula=[f'LEFT(C{FR0 + 1},1)="✗"'], fill=PatternFill("solid", fgColor="F8D3CF"), font=Font(bold=True, color=LOSS)))
    SC.cell(FR0 + 4, 1, "Stale combinations stay in the matrices below but are shaded pink and struck through.").font = F_NOTE
    # ---- 3-5. matrices: pack format (rows) × carrier (columns)
    def matrix(h0, title, col, fmt):
        hdr(SC, h0, [title] + [f"={L_}!$A${R_MED + mi}" for mi in range(NMED)] + ["Fresh?"])
        SC.row_dimensions[h0].height = 48
        for c in range(2, 3 + NMED): SC.cell(h0, c).alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        for k, (si, pk) in enumerate(FORMATS):
            rr = h0 + 1 + k; r0 = rowmap[(0, si, pk, MIDP)]
            SC.cell(rr, 1, f'=B{r0}&" · "&C{r0}&IF(H{r0}="OK",""," (stale)")')
            for mi in range(NMED):
                c = SC.cell(rr, 2 + mi, f"={CL(col)}{rowmap[(mi, si, pk, MIDP)]}"); c.number_format = fmt; c.alignment = Alignment(horizontal="center"); c.font = Font(size=12)
            c = SC.cell(rr, 2 + NMED, f'=IF(H{r0}="OK","✓","✗ stale")'); c.alignment = Alignment(horizontal="center")
        rng_ = f"B{h0 + 1}:{CL(1 + NMED)}{h0 + len(FORMATS)}"; fc = CL(2 + NMED)
        SC.conditional_formatting.add(rng_, FormulaRule(formula=[f'${fc}{h0 + 1}<>"✓"'], fill=PatternFill("solid", fgColor="F3E4E2"),
                                                         font=Font(strike=True, color="9A8F8D"), stopIfTrue=True))
        SC.conditional_formatting.add(rng_, ColorScaleRule(start_type="min", start_color="FFFFFF", end_type="max", end_color="7FCFC5" if col != 6 else "F4B6B0"))
        SC.conditional_formatting.add(f"{fc}{h0 + 1}:{fc}{h0 + len(FORMATS)}", FormulaRule(formula=[f'{fc}{h0 + 1}<>"✓"'], font=Font(bold=True, color=LOSS)))
        return h0
    pc = int(round(a["scenario_probiotic"][MIDP] * 100))
    MK0 = matrix(MX0, f"3. You keep per pack (probiotic {pc}¢ a piece)", 13, USD2)
    MD0 = matrix(MX0 + MXH, f"4. You keep per day of use (probiotic {pc}¢)", 14, USD3)
    ML0 = matrix(MX0 + 2 * MXH, f"5. Landed cost per pack (probiotic {pc}¢)", 6, USD2)
    for c, w in zip("ABCDEFGHIJKLMN", (52, 26, 28, 26, 14, 13, 12, 14, 11, 22, 13, 11, 13, 13)): SC.column_dimensions[c].width = w
    SC.freeze_panes = "B4"
    SC.page_setup.orientation = "landscape"; SC.sheet_properties.pageSetUpPr.fitToPage = True; SC.page_setup.fitToWidth = 1; SC.page_setup.fitToHeight = 0
    from openpyxl.chart.label import DataLabelList as _DLL

    def sc_chart(h0, title, fmt, anchor, h=10.5):
        ch = BarChart(); ch.type = "bar"; ch.title = title; ch.gapWidth = 40
        ch.add_data(Reference(SC, min_col=2, max_col=1 + NMED, min_row=h0, max_row=h0 + len(FORMATS)), titles_from_data=True)
        ch.set_categories(Reference(SC, min_col=1, min_row=h0 + 1, max_row=h0 + len(FORMATS)))
        ch.x_axis.scaling.orientation = "maxMin"; ch.x_axis.tickLblPos = "low"; ch.y_axis.number_format = fmt; ch.height = h; ch.width = 24
        for sr, col in zip(ch.series, (GOLD, TEAL, "7FCFC5")):
            sr.graphicalProperties.solidFill = col; sr.graphicalProperties.line.solidFill = col
            sr.dLbls = _DLL(); sr.dLbls.showVal = True; sr.dLbls.numFmt = fmt
            for k in ("showSerName", "showCatName", "showLegendKey", "showPercent"): setattr(sr.dLbls, k, False)
        ch.x_axis.delete = False; ch.y_axis.delete = False; ch.legend.position = "b"
        SC.add_chart(ch, anchor); return ch
    sc_chart(MK0, f"You keep per pack, by carrier (probiotic {pc}¢; '(stale)' = fails freshness)", '"$"0.00', "G3", 13)
    sc_chart(MD0, "You keep per day of use, by carrier", '"$"0.000', f"G{MX0 - 2}", 12)
    sc_chart(ML0, "Landed cost per pack, by carrier", '"$"0.00', f"G{MX0 + 2 * MXH - 4}", 12)
    PV0, PV1 = MK0, MK0 + len(FORMATS)

    # ======================= Chart data =======================
    CD["A1"] = "Helper ranges for the Simulator charts (calculated)"; CD["A1"].font = F_T
    W0 = 4
    hdr(CD, W0, ["Channel", "Store", "Distributor", "Trade & returns", "Commissions", "Freight & ads", "Product cost", "You keep"])
    # channels in the current route first (compacted), so the chart shows no empty "not in route" rows
    for ci in range(NCH):
        CD.cell(W0 + 1 + ci, 11, f'=IF(INDEX({sU}!$L${R0}:$L${R1},(focus_i-1)*{NCH}+{ci + 1})>0,{ci + 1},"")')
    CD.cell(W0, 11, "In route (channel #)")
    for k in range(NCH):
        r = W0 + 1 + k; ch_ = f"SMALL($K${W0 + 1}:$K${W0 + NCH},{k + 1})"; idx = f"(focus_i-1)*{NCH}+{ch_}"
        g = lambda col: f"=IFERROR(INDEX({sU}!${col}${R0}:${col}${R1},{idx}),0)"
        CD.cell(r, 1, f'=IFERROR(INDEX({sU}!$A${R0}:$A${R1},{idx}),"")')
        for c, col in zip(range(2, 9), ["AQ", "AR", "AS", "P", None, "O", "S"]):
            CD.cell(r, c, g(col) if col else f"=IFERROR(INDEX({sU}!$Q${R0}:$Q${R1},{idx})+INDEX({sU}!$R${R0}:$R${R1},{idx}),0)").number_format = USD2
    CD["A16"] = "Current-price marker"; CD["A17"] = "='Price curve'!B5"; CD["A18"] = "='Price curve'!B5"
    CD["B16"] = "y"; CD["B17"] = f"=MIN('Price curve'!D12:D{C1},'Price curve'!F12:F{C1})"; CD["B18"] = f"=MAX('Price curve'!D12:D{C1},'Price curve'!F12:F{C1})"
    CD["A20"] = "Month"; CD["B20"] = "Now: monthly"; CD["C20"] = "Now: running total"; CD["D20"] = "Plan: running total"
    for m in range(12):
        r = 21 + m; col = CL(3 + m)
        CD.cell(r, 1, ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m])
        CD.cell(r, 2, f"='P&L'!{col}{now['MH'] + 6}").number_format = USD0; CD.cell(r, 3, f"='P&L'!{col}{now['MH'] + 7}").number_format = USD0
        CD.cell(r, 4, f"='Plan P&L'!{col}{plan['MH'] + 7}").number_format = USD0
    CD["D16"] = "Break-even line x"; CD["E16"] = "y"
    for rr, src in ((17, "B17"), (18, "B18")):
        CD[f"D{rr}"] = '=IF(ISNUMBER(now_be_price),now_be_price,NA())'; CD[f"E{rr}"] = f"={src}"
    CD["F16"] = "Zero line x"; CD["G16"] = "y"
    CD["F17"] = "='Price curve'!B12"; CD["F18"] = f"='Price curve'!B{C1}"; CD["G17"] = 0; CD["G18"] = 0
    # waterfalls: category label carries the value; stacked series with invisible bases handle zero crossings
    WF_HDR = ["Category", "Total (1) / step (0)", "Value", "Start", "End", "Low", "High", "base+", "base-", "Helps", "Helps ", "Hurts", "Hurts ", "Total", "Total "]

    def waterfall(r0, title, items):
        CD.cell(r0 - 1, 1, title).font = F_B; hdr(CD, r0, WF_HDR)
        for i, (lab, kind, f) in enumerate(items):
            r = r0 + 1 + i
            CD.cell(r, 2, kind); CD.cell(r, 3, f).number_format = USD0
            CD.cell(r, 4, 0 if kind else f"=E{r - 1}"); CD.cell(r, 5, f"=C{r}" if kind else f"=D{r}+C{r}")
            CD.cell(r, 6, f"=MIN(D{r},E{r})"); CD.cell(r, 7, f"=MAX(D{r},E{r})")
            CD.cell(r, 1, f'="{lab}: "&TEXT(C{r},"{"$#,##0;-$#,##0" if kind else "+$#,##0;-$#,##0;$0"}")')
            pos, neg = f"(MAX(G{r},0)-MAX(F{r},0))", f"(MIN(F{r},0)-MIN(G{r},0))"
            vals = [f"=IF(B{r}=1,0,IF(F{r}>=0,F{r},0))", f"=IF(B{r}=1,0,IF(G{r}<=0,G{r},0))",
                    f"=IF(AND(B{r}=0,E{r}>=D{r}),{pos},0)", f"=IF(AND(B{r}=0,E{r}>=D{r}),{neg},0)",
                    f"=IF(AND(B{r}=0,E{r}<D{r}),{pos},0)", f"=IF(AND(B{r}=0,E{r}<D{r}),{neg},0)", f"=IF(B{r}=1,{pos},0)", f"=IF(B{r}=1,{neg},0)"]
            for c, v in enumerate(vals, 8): CD.cell(r, c, v).number_format = USD0
            CD.cell(r, 16, f"=MAX(C{r},0)").number_format = USD0; CD.cell(r, 17, f"=MIN(C{r},0)").number_format = USD0
        CD.cell(r0, 16, "Adds to profit"); CD.cell(r0, 17, "Takes from profit")
        return r0, r0 + len(items)
    g = lambda s, a_, b_=None: f"SUM('{s}'!B{a_}:B{b_})" if b_ else f"'{s}'!B{a_}"
    d = lambda a_, b_=None: f"={g('P&L', a_, b_)}-{g('Plan P&L', a_, b_)}"
    BR = waterfall(41, "What moved net profit: plan -> now", [
        ("Plan", 1, f"='Plan P&L'!B{now['R_NET']}"), ("Net sales", 0, d(10)), ("Product cost", 0, d(19)), ("Commissions, freight, ads", 0, d(22, 25)),
        ("Launch fees", 0, d(27, 29)), ("Company costs, interest", 0, d(30, now["R_INT"])), ("Income tax", 0, d(now["R_TAX"])), ("Now", 1, f"='P&L'!B{now['R_NET']}")])
    PW = waterfall(54, "Where the money goes: net sales -> net profit (now)", [
        ("Net sales", 1, "='P&L'!B10"), ("Product cost", 0, "='P&L'!B19"), ("Commissions, freight, ads", 0, "=SUM('P&L'!B22:B25)"),
        ("Launch fees", 0, "=SUM('P&L'!B27:B29)"), ("Company costs", 0, f"=SUM('P&L'!B30:B{now['R_INT'] - 1})"), ("Interest", 0, f"='P&L'!B{now['R_INT']}"),
        ("Income tax", 0, f"='P&L'!B{now['R_TAX']}"), ("Net profit", 1, f"='P&L'!B{now['R_NET']}")])
    CD.column_dimensions["A"].width = 52
    for c_ in "BCDEFGHIJKLMNO": CD.column_dimensions[c_].width = 20

    # ======================= Simulator =======================
    S = SIM
    S["A1"] = "Probiotic candy: price and profit simulator"; S["A1"].font = Font(bold=True, size=20, color=TEAL)
    S["A2"] = ("Drag a slider and every number and chart updates. 'Plan' is what you typed on Inputs; 'Now' is the plan with the sliders applied. "
               "To reset all sliders: copy column J and paste values into column I.") if not GS else (
               "Type a change into any blue 'Change' cell and every number and chart updates. 'Plan' is what you typed on Inputs; 'Now' is the plan with "
               "your changes applied. Set a change back to 0 to return to the plan.")
    S["A2"].font = F_NOTE
    S["A3"] = ('="Now: at "&TEXT(\'Price curve\'!B5,"$0.00")&" for the "&LOWER(\'Price curve\'!B4)&", the company "&IF(now_pl_net>=0,"earns ","loses ")&TEXT(ABS(now_pl_net),"$#,##0")'
               '&IF(runrate=1," in a full year"," in year 1")&". Break-even price: "&IF(ISNUMBER(now_be_price),TEXT(now_be_price,"$0.00"),now_be_price)'
               '&IF(now_pl_contrib>0,"; or "&TEXT((now_pl_contrib-now_pl_pretax)/now_pl_contrib,"0.0")&"× the planned sales.",".")')
    S["A3"].font = Font(bold=True, size=13, color=TEAL)
    hdr(S, 5, ["Result", "Plan", "Now", "", "Change", ""]); S.merge_cells("C5:D5"); S.merge_cells("E5:F5")
    kp = [("Net profit after tax", "pl_net", USD0, True), ("Net sales", "pl_netsales", USD0, True), ("Gross margin", "pl_gm", PCT, True),
          ("You keep per pack (pack chosen)", None, USD2, True), ("Break-even price", "be_price", USD2, False), ("Break-even volume (× planned sales)", "bev", '0.0"×"', False),
          ("Chosen pack: profit before company costs", "packc", USD0, True),
          ("Cash needed to launch (see P&L)", "cash_need", USD0, False)]
    for i, (l, nm, fmt, up) in enumerate(kp):
        r = 6 + i; S.cell(r, 1, l).font = F_B
        for col, m in ((2, plan), (3, now)):
            p = m["N"]("")
            if nm is None: f = f"=IFERROR(INDEX({m['sU']}!$F${m['SK0']}:$F${m['SK1']},focus_i)/INDEX({m['sU']}!$B${m['SK0']}:$B${m['SK1']},focus_i),\"—\")"
            elif nm == "packc": f = f"=INDEX({m['sU']}!$F${m['SK0']}:$F${m['SK1']},focus_i)"
            elif nm == "bev": f = f'=IF({p}pl_contrib>0,({p}pl_contrib-{p}pl_pretax)/{p}pl_contrib,"never")'
            else: f = f"={p}{nm}"
            S.cell(r, col, f).number_format = fmt
        S.cell(r, 3).font = Font(bold=True, size=15, color=TEAL); S.cell(r, 3).fill = FILL_IV; S.merge_cells(start_row=r, start_column=3, end_row=r, end_column=4)
        S.cell(r, 2).font = Font(size=11, color="5B6B69"); S.cell(r, 3).alignment = Alignment(horizontal="center", vertical="center")
        head = fmt.split(";")[0]
        S.cell(r, 5, f'=IFERROR(C{r}-B{r},"")').number_format = '▲ +0.0%;▼ -0.0%;"no change"' if fmt == PCT else f'▲ +{head};▼ -{head};"no change"'
        S.cell(r, 5).alignment = Alignment(horizontal="center", vertical="center")
        S.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
        S.conditional_formatting.add(f"E{r}", CellIsRule(operator="greaterThan" if up else "lessThan", formula=["0.0000001" if up else "-0.0000001"], font=Font(bold=True, color=GAIN)))
        S.conditional_formatting.add(f"E{r}", CellIsRule(operator="lessThan" if up else "greaterThan", formula=["-0.0000001" if up else "0.0000001"], font=Font(bold=True, color=LOSS)))
    S.conditional_formatting.add("B6:D6", CellIsRule(operator="lessThan", formula=["0"], font=Font(bold=True, color=LOSS)))
    hdr(S, 5, ["Profit by month (now)", ""], 7); S.merge_cells("G5:H5")
    S.merge_cells("G6:H8"); S["G9"] = "Running total (now)"; S["G9"].font = F_H; S["G9"].fill = FILL_H; S.merge_cells("G9:H9"); S.merge_cells("G10:H11")
    for rr in range(6, 12): S.row_dimensions[rr].height = 24
    sparks = [("'Chart data'!B21:B32", "G6", "column"), ("'Chart data'!C21:C32", "G10", "line")]
    if GS:
        S["G6"] = f'=SPARKLINE(\'Chart data\'!B21:B32,{{"charttype","column";"color","#{GAIN}";"negcolor","#{LOSS}"}})'
        S["G10"] = f'=SPARKLINE(\'Chart data\'!C21:C32,{{"charttype","line";"color","#{LOSS}";"linewidth",2}})'
        spark_cells += ["G6", "G10"]
    hdr(S, 14, ["Choose", "", "", "", "", "", "", ""])
    for r, (l, v) in zip((15, 16, 17, 18), [("Sales route", a["routes"][a["route"]]["name"]), ("Show", "Year 1" if a["basis"] == "year1" else "Full year"),
                                            ("Pack for price charts (profit counts all packs)", a["skus"][a["focus_sku"]]["name"]), ("Dry carrier", a["media"][a["medium"]]["name"])]):
        S.cell(r, 1, l).font = F_B; inp(S.cell(r, 2), v); S.merge_cells(start_row=r, start_column=2, end_row=r, end_column=8)
    S["I15"] = "=MATCH(B15,'Route plans'!$W$6:$W$9,0)"; S["I16"] = '=IF(B16="Full year",1,0)'
    S["I17"] = f"=MATCH(B17,Inputs!$A${R_SKU}:$A${R_SKU + 2},0)"; S["I18"] = f"=MATCH(B18,Inputs!$A${R_MED}:$A${R_MED + NMED - 1},0)"
    for n, ref in (("route_i", "$I$15"), ("runrate", "$I$16"), ("focus_i", "$I$17"), ("medium_i", "$I$18")): name(n, "Simulator", ref)
    for rr, f in (("B15", "='Route plans'!$W$6:$W$9"), ("B16", '"Year 1,Full year"'), ("B17", f"=Inputs!$A${R_SKU}:$A${R_SKU + 2}"), ("B18", f"=Inputs!$A${R_MED}:$A${R_MED + NMED - 1}")):
        dv = DataValidation(type="list", formula1=f, allow_blank=False); S.add_data_validation(dv); dv.add(rr)
    LH = 20
    hdr(S, LH, ["Lever", "Plan", "Slider", "", "", "", "Change", "Now", "Setting", "Neutral"] if not GS else
        ["Lever", "Plan", "Where the change sits in its range", "", "", "", "Change (type here)", "Now", "Lowest", "Highest"])
    sliders = []; r = LH + 1
    for lv in SIM_LEVERS:
        if lv[0] == "G":
            S.cell(r, 1, lv[1]).font = Font(bold=True, color=TEAL)
            for c in range(1, 11): S.cell(r, c).fill = FILL_G
            r += 1; continue
        key, label, mn, mx, st, kind = lv
        npos = round((mx - mn) / st); neutral = round((0 - mn) / st); pos = round((sim.get(key, 0) - mn) / st)
        S.cell(r, 1, label)
        if key in LEVER_NOW:
            ref, fmt = LEVER_NOW[key]
            S.cell(r, 2, f"=Inputs!{ref}").number_format = fmt; S.cell(r, 8, f"='Live inputs'!{ref}").number_format = fmt; S.cell(r, 8).font = F_B
        name(f"sim_{key}", "Simulator", f"$G${r}")
        if GS:
            val = round(mn + pos * st, 6)
            inp(S.cell(r, 7), val, SIM_FMT[kind]); S.cell(r, 7).alignment = Alignment(horizontal="center")
            for c_, v_ in ((9, mn), (10, mx)): S.cell(r, c_, v_).number_format = SIM_FMT[kind]; S.cell(r, c_).font = Font(color="8A9A98")
            dv = DataValidation(type="decimal", operator="between", formula1=str(mn), formula2=str(mx), showErrorMessage=True,
                                errorTitle="Out of range", error=f"Enter a value between {mn} and {mx}."); S.add_data_validation(dv); dv.add(f"G{r}")
            S.merge_cells(start_row=r, start_column=3, end_row=r, end_column=6)
            S.cell(r, 3, f'=SPARKLINE(G{r}-I{r},{{"charttype","bar";"max",J{r}-I{r};"color1","#{TEAL}"}})'); spark_cells.append(f"C{r}")
        else:
            g = S.cell(r, 7, f"={mn}+I{r}*{st}"); g.number_format = SIM_FMT[kind]; g.font = Font(bold=True, color=TEAL)
            inp(S.cell(r, 9), pos, "0"); S.cell(r, 10, neutral).font = Font(color="8A9A98")
            dv = DataValidation(type="whole", operator="between", formula1="0", formula2=str(npos)); S.add_data_validation(dv); dv.add(f"I{r}")
        sliders.append(dict(row=r, max=npos, val=pos, link=f"$I${r}")); r += 1
    LEV_END = r - 1
    HM0 = LEV_END + 3
    S.cell(HM0 - 1, 1, "Net profit now: price of the chosen pack (rows) × sales per store (columns)").font = Font(bold=True, size=13, color=TEAL)
    S.cell(HM0, 1, "Price \\ sales per store").font = F_B
    for j, v in enumerate(HV): c = S.cell(HM0, 2 + j, v); c.number_format = '0.00"×"'; c.font = F_B
    for i, pmul in enumerate(HP):
        rr = HM0 + 1 + i; S.cell(rr, 1, f"='Price curve'!$B$5*{pmul}").number_format = USD2
        for j in range(len(HV)):
            c = CL(2 + j)
            pt = (f"({c}${HM0}*(now_pl_contrib-'Price curve'!$B$8)+{c}${HM0}*IF(now_elasticity=0,1,{pmul}^now_elasticity)*($A{rr}*'Price curve'!$B$6-'Price curve'!$B$7)"
                  f"+(now_pl_pretax-now_pl_contrib))")
            S.cell(rr, 2 + j, f"={pt}-MAX(0,{pt})*now_tax_rate").number_format = KFMT
    HM1 = HM0 + len(HP)
    S.conditional_formatting.add(f"B{HM0 + 1}:H{HM1}", ColorScaleRule(start_type="min", start_color="F4B6B0", mid_type="num", mid_value=0, mid_color="FFFFFF", end_type="max", end_color="7FCFC5"))
    P0 = HM1 + 3
    S.cell(P0 - 1, 1, "Company P&L: plan vs now").font = Font(bold=True, size=13, color=TEAL)
    hdr(S, P0, ["Line", "Plan", "Now", "", "Change", ""]); S.merge_cells(start_row=P0, start_column=3, end_row=P0, end_column=4); S.merge_cells(start_row=P0, start_column=5, end_row=P0, end_column=6)
    for i in range(now["R_NM"] - 5):
        r, src = P0 + 1 + i, 6 + i
        S.cell(r, 1, f"='P&L'!A{src}"); S.cell(r, 2, f"='Plan P&L'!B{src}"); S.cell(r, 3, f"='P&L'!B{src}"); S.cell(r, 5, f"=C{r}-B{r}")
        fmt = PCT if src in (21, now["R_NM"]) else NUM0 if src == 6 else USD0
        for c in (2, 3): S.cell(r, c).number_format = fmt
        S.cell(r, 5).number_format = '+0.0%;-0.0%;"—"' if fmt == PCT else ('+#,##0;-#,##0;"—"' if fmt == NUM0 else '+"$"#,##0;-"$"#,##0;"—"')
        S.merge_cells(start_row=r, start_column=3, end_row=r, end_column=4); S.merge_cells(start_row=r, start_column=5, end_row=r, end_column=6)
        if src in (10, 19, 20, 26, now["R_PT"], now["R_NET"]):
            for c in (1, 2, 3, 5): S.cell(r, c).font = F_B
    S.conditional_formatting.add(f"B{P0 + 1}:C{P0 + now['R_NM'] - 5}", CellIsRule(operator="lessThan", formula=["0"], font=Font(color=LOSS)))
    for k, w in {"A": 54, "B": 12, "C": 8, "D": 8, "E": 8, "F": 8, "G": 11, "H": 12, "I": 8, "J": 8, "K": 2}.items(): S.column_dimensions[k].width = w
    for c in ("I", "J"):
        for rr in range(LH, LEV_END + 1): S[f"{c}{rr}"].alignment = Alignment(horizontal="center")
    S.sheet_view.zoomScale = 90  # no frozen panes: charts that cross a frozen edge get clipped in Excel
    for rr_, h_ in ((2, 30), (3, 36), (4, 18)):
        S.merge_cells(f"A{rr_}:J{rr_}"); S[f"A{rr_}"].alignment = Alignment(wrap_text=True, vertical="center")
    S.page_setup.orientation = "landscape"; S.sheet_properties.pageSetUpPr.fitToPage = True; S.page_setup.fitToWidth = 1; S.page_setup.fitToHeight = 0

    # ---- row heights fixed so chart placement and slider anchors are predictable
    ROWS_END = P0 + 40
    heights = {rr: (26 if rr == 1 else 30 if rr == 2 else 36 if rr == 3 else 24 if 6 <= rr <= 13 else 21 if LH <= rr <= LEV_END else 18) for rr in range(1, ROWS_END + 1)}
    for rr, h in heights.items(): S.row_dimensions[rr].height = h
    tops, y = {}, 0.0
    for rr in range(1, ROWS_END + 1): tops[rr] = y; y += heights[rr]

    def row_at(ypt):
        for rr in range(1, ROWS_END + 1):
            if tops[rr] >= ypt - 0.5: return rr
        return ROWS_END
    from openpyxl.chart.label import DataLabelList
    from openpyxl.chart.shapes import GraphicalProperties
    from openpyxl.drawing.line import LineProperties

    def polish(ch, legend="b"):
        for ax in (ch.x_axis, ch.y_axis):
            ax.delete = False
            try:
                if ax.majorGridlines is not None: ax.majorGridlines.spPr = GraphicalProperties(ln=LineProperties(solidFill="E3E8E6"))
            except Exception: pass
        if legend is None: ch.legend = None
        else: ch.legend.position = legend

    def style(ch, cols):
        for sr, col in zip(ch.series, cols):
            if col is None:
                sr.graphicalProperties.noFill = True; sr.graphicalProperties.line.noFill = True; continue
            if isinstance(ch, (LineChart, ScatterChart)):
                sr.graphicalProperties.line.solidFill = col; sr.graphicalProperties.line.width = 32000; sr.smooth = False
                try: sr.marker.symbol = "none"
                except Exception: pass
            else: sr.graphicalProperties.solidFill = col; sr.graphicalProperties.line.solidFill = col

    def labels(sr, fmt, pos=None):
        sr.dLbls = DataLabelList(); sr.dLbls.showVal = True; sr.dLbls.numFmt = fmt
        for k in ("showSerName", "showCatName", "showLegendKey", "showPercent"): setattr(sr.dLbls, k, False)
        if pos: sr.dLbls.position = pos
    CW, GAP = 20, 12  # chart width cm, vertical gap pt
    col_y = {"L": 4.0, "W": 4.0}

    DB["B1"] = "Dashboard: the company and the product at a glance (follows the Simulator sliders and choices)"; DB["B1"].font = Font(bold=True, size=18, color=TEAL)
    DB["B2"] = '="Route: "&Simulator!B15&"   ·   "&Simulator!B16&"   ·   Carrier: "&Simulator!B18&"   ·   Net profit after tax: "&TEXT(now_pl_net,"$#,##0;-$#,##0")&"   ·   Cash needed to launch: "&TEXT(now_cash_need,"$#,##0")'
    DB["B2"].font = Font(bold=True, size=12, color="44514F")
    DB.sheet_view.showGridLines = False; DB.sheet_view.zoomScale = 90
    for rr in range(1, 140): DB.row_dimensions[rr].height = 20
    for cc in range(1, 30): DB.column_dimensions[CL(cc)].width = 9
    DB.column_dimensions["A"].width = 2
    import math
    _r1 = 5 + math.ceil(10 * 28.35 / 20) + 2; _r2 = _r1 + math.ceil(14.5 * 28.35 / 20) + 2
    DB_ROW_TOP = {0: 5, 1: _r1, 2: _r2}
    DB.page_setup.orientation = "landscape"; DB.sheet_properties.pageSetUpPr.fitToPage = True; DB.page_setup.fitToWidth = 1; DB.page_setup.fitToHeight = 1
    DB_COL = {0: "B", 1: "P"}
    SECT = {0: "The company", 1: "Products and packs", 2: "Channels and competitors"}
    for k, rr in DB_ROW_TOP.items(): DB.cell(rr - 1, 2, SECT[k]).font = Font(bold=True, size=13, color=TEAL)

    def place_db(ch, slot, h_cm):
        i, j = slot; ch.width = 21; ch.height = h_cm; DB.add_chart(ch, f"{DB_COL[j]}{DB_ROW_TOP[i]}")

    def place(ch, col, h_cm):
        ch.width = CW; ch.height = h_cm; r = row_at(col_y[col]); S.add_chart(ch, f"{col}{r}")
        col_y[col] = tops[r] + h_cm * 28.35 + GAP

    def waterfall_chart(rng, title):
        if GS:  # Google Sheets drops invisible stacked bases, so draw each step as a signed bar instead
            r0, r1 = rng; ch = BarChart(); ch.type = "bar"; ch.grouping = "clustered"; ch.overlap = 100; ch.gapWidth = 45; ch.title = title
            ch.add_data(Reference(CD, min_col=16, max_col=17, min_row=r0, max_row=r1), titles_from_data=True)
            ch.set_categories(Reference(CD, min_col=1, min_row=r0 + 1, max_row=r1)); ch.x_axis.scaling.orientation = "maxMin"; ch.x_axis.tickLblPos = "low"
            style(ch, [GAIN, LOSS]); polish(ch); ch.y_axis.number_format = AXK
            return ch
        r0, r1 = rng; ch = BarChart(); ch.type = "bar"; ch.grouping = "stacked"; ch.overlap = 100; ch.gapWidth = 45; ch.title = title
        ch.add_data(Reference(CD, min_col=8, max_col=15, min_row=r0, max_row=r1), titles_from_data=True)
        ch.set_categories(Reference(CD, min_col=1, min_row=r0 + 1, max_row=r1)); ch.x_axis.scaling.orientation = "maxMin"; ch.x_axis.tickLblPos = "low"
        style(ch, [None, None, "2FA36B", "2FA36B", LOSS, LOSS, TEAL, TEAL]); polish(ch, None); ch.y_axis.number_format = AXK
        return ch
    # column L (right next to the sliders): what the sliders did, price, levers, months
    place(waterfall_chart(BR, "What your slider changes did to net profit (plan → now; green helps, red hurts)"), "L", 9.5)
    c2 = ScatterChart(); c2.title = "Net profit at every price of the chosen pack — break-even where the line crosses $0"; c2.style = 13
    xs = Reference(CV, min_col=2, min_row=12, max_row=C1)
    for col, nm in ((4, "Now"), (6, "Plan")): c2.series.append(Series(Reference(CV, min_col=col, min_row=12, max_row=C1), xs, title=nm))
    c2.series.append(Series(Reference(CD, min_col=2, min_row=17, max_row=18), Reference(CD, min_col=1, min_row=17, max_row=18), title="Price now"))
    c2.series.append(Series(Reference(CD, min_col=5, min_row=17, max_row=18), Reference(CD, min_col=4, min_row=17, max_row=18), title="Break-even now"))
    c2.series.append(Series(Reference(CD, min_col=7, min_row=17, max_row=18), Reference(CD, min_col=6, min_row=17, max_row=18), title="$0"))
    style(c2, [GAIN, "A9B8B5", GOLD, LOSS, "17251F"]); c2.series[1].graphicalProperties.line.dashStyle = "dash"; c2.series[3].graphicalProperties.line.dashStyle = "sysDash"
    c2.series[4].graphicalProperties.line.width = 9525
    c2.x_axis.number_format = '"$"0.00'; c2.y_axis.number_format = AXK; c2.x_axis.tickLblPos = "low"
    polish(c2); place(c2, "L", 10)
    c3 = BarChart(); c3.type = "bar"; c3.overlap = 100; c3.gapWidth = 35; c3.title = "Where to push: profit swing if each lever moves 10% (top 15, now)"
    c3.add_data(Reference(LV, min_col=7, max_col=8, min_row=4, max_row=L0 + 14), titles_from_data=True); c3.set_categories(Reference(LV, min_col=6, min_row=L0, max_row=L0 + 14))
    c3.x_axis.scaling.orientation = "maxMin"; c3.x_axis.tickLblPos = "low"; style(c3, [GAIN, LOSS]); labels(c3.series[0], '"+$"#,##0;-"$"#,##0', "outEnd")
    polish(c3); c3.y_axis.number_format = AXK; place(c3, "L", 12.5)
    c5 = BarChart(); c5.title = "Month by month: profit before tax (bars) and running total (lines)"; c5.gapWidth = 40
    c5.add_data(Reference(CD, min_col=2, min_row=20, max_row=32), titles_from_data=True); c5.set_categories(Reference(CD, min_col=1, min_row=21, max_row=32))
    style(c5, [GAIN]); c5.x_axis.tickLblPos = "low"
    ln = LineChart(); ln.add_data(Reference(CD, min_col=3, max_col=4, min_row=20, max_row=32), titles_from_data=True); style(ln, [GOLD, "A9B8B5"])
    ln.series[1].graphicalProperties.line.dashStyle = "dash"; c5 += ln; polish(c5); c5.y_axis.number_format = AXK; place(c5, "L", 9.5)
    c4 = BarChart(); c4.type = "bar"; c4.title = "Should you stay at checkout? Net profit by sales route (now)"; c4.gapWidth = 60
    c4.add_data(Reference(RC, min_col=2, max_col=3, min_row=4, max_row=8), titles_from_data=True); c4.set_categories(Reference(RC, min_col=1, min_row=5, max_row=8))
    c4.x_axis.scaling.orientation = "maxMin"; c4.x_axis.tickLblPos = "low"; style(c4, [LOSS, GAIN])
    for sr in c4.series: labels(sr, KFMT, "outEnd")
    polish(c4); c4.y_axis.number_format = AXK; place_db(c4, (0, 1), 10)
    # column W: the company P&L picture, packs and carriers, cost build-up, category
    place_db(waterfall_chart(PW, "Where the money goes: net sales → net profit (now)"), (0, 0), 10)
    c7 = BarChart(); c7.type = "bar"; c7.title = "Carriers × packs: you keep per pack ('(stale)' fails freshness)"; c7.gapWidth = 40
    c7.add_data(Reference(SC, min_col=2, max_col=1 + NMED, min_row=PV0, max_row=PV1), titles_from_data=True); c7.set_categories(Reference(SC, min_col=1, min_row=PV0 + 1, max_row=PV1))
    c7.x_axis.scaling.orientation = "maxMin"; c7.x_axis.tickLblPos = "low"; style(c7, [GOLD, TEAL, "7FCFC5"])
    for sr in c7.series: labels(sr, '"$"0.00', "outEnd")
    polish(c7); c7.y_axis.number_format = '"$"0.00'; place_db(c7, (1, 0), 14.5)
    c1 = BarChart(); c1.type = "bar"; c1.grouping = "stacked"; c1.overlap = 100; c1.gapWidth = 40; c1.title = "Where each shelf dollar goes, by channel (chosen pack, now)"
    c1.add_data(Reference(CD, min_col=2, max_col=8, min_row=W0, max_row=W0 + NCH), titles_from_data=True)
    c1.set_categories(Reference(CD, min_col=1, min_row=W0 + 1, max_row=W0 + NCH)); c1.x_axis.scaling.orientation = "maxMin"; c1.x_axis.tickLblPos = "low"
    style(c1, ["8A5A00", "C98A10", "7C8C8A", "5A4E8C", "9A6F5B", "2B3A39", GAIN]); labels(c1.series[6], '"$"0.00;-"$"0.00;;', "ctr")
    polish(c1); c1.y_axis.number_format = '"$"0.00'; place_db(c1, (2, 0), 12)
    c6 = BarChart(); c6.type = "bar"; c6.grouping = "stacked"; c6.overlap = 100; c6.gapWidth = 50; c6.title = "What one pack costs to land (chosen carrier, now)"
    c6.add_data(Reference(now["PC"], min_col=3, max_col=10, min_row=10, max_row=13), titles_from_data=True)
    c6.set_categories(Reference(now["PC"], min_col=1, min_row=11, max_row=13)); c6.x_axis.scaling.orientation = "maxMin"
    style(c6, ["2B3A39", GAIN, "C98A10", "7C8C8A", "5A4E8C", "9A6F5B", "8A5A00", "A9B8B5"]); polish(c6); c6.y_axis.number_format = '"$"0.00'; place_db(c6, (1, 1), 14.5)
    c8 = BarChart(); c8.type = "bar"; c8.title = "Price per piece vs the category (YOU rows follow the sliders)"; c8.gapWidth = 30
    c8.add_data(Reference(CP, min_col=5, min_row=4, max_row=CP_LAST), titles_from_data=True); c8.set_categories(Reference(CP, min_col=1, min_row=5, max_row=CP_LAST))
    c8.x_axis.scaling.orientation = "maxMin"; style(c8, ["7C8C8A"]); labels(c8.series[0], '"$"0.00', "outEnd")
    polish(c8, None); c8.y_axis.number_format = '"$"0.00'; place_db(c8, (2, 1), 15)

    notes = ["How to use",
             "1. Simulator sheet: drag any slider. Every result, chart and the P&L update. 'Plan' = Inputs as typed; 'Now' = plan with sliders applied.",
             "2. Choose the sales route, Year 1 vs full year, the pack to price and the dry carrier at the top of the Simulator (cells B15-B18).",
             "3. Pack scenarios sheet: three dry carriers (hard candy, pressed lozenge, compressed gum) compared side by side; every carrier × pack size × format (sealed pieces, airtight bottle + desiccant, plain pouch) × probiotic cost, with freshness check, landed cost and what you keep.",
             "4. To change the plan itself, type on Inputs (packs, carriers, costs, channel terms, company costs) and Route plans (stores and sales per store).",
             "5. Reset sliders: copy Simulator column J (Neutral) and paste values into column I. You can also type a slider setting into column I.",
             "", "What is assumed",
             "Packs: daily (one day's dose), 2-week and 30-day. Dose = pieces per day on Inputs (default 1). The probiotic lasts about 30 days once a pack is opened.",
             "Freshness rule: once opened, the probiotic stays good about 14 days in a plain pouch and 30 days in an airtight bottle with desiccant or with each piece sealed (Inputs B16:B17).",
             "Dry carriers: sugar-free hard candy (probiotic + a little sugar coated on after cooking), a pressed xylitol lozenge and compressed chewing gum (both pressed cold). All stay in the mouth well over a minute.",
             "Carrier base costs (isomalt candy, xylitol lozenge, compressed gum), pouch, bottle and carton costs are estimates: replace with quotes. Probiotic is made in-house at 3-7 cents a piece.",
             "Company costs: a lean 5-person San Francisco team (2 management, marketing, sales, supply chain/operations) at competitive base pay, plus employer taxes, workers' comp, 401(k) match and health benefits; overhead lines (office, insurance, software, legal, travel...) on Inputs.",
             "Cash needed to launch = deepest point of the running total + working capital (stock + receivables - payables at full run-rate) + one-time pre-launch costs + a cash cushion. See the bottom of the P&L sheet.",
             "Channel terms and checkout terms come from your original workbook. New-route volumes are illustrative.",
             "Price sensitivity 0 means volume holds when price changes. Point sliders change only channels that already have that cost.",
             "", "Rebuild", "Generated by build.py from assumptions.json. Edit assumptions.json and run: python3 build.py (rebuilds the workbook and the deck, and re-checks every formula)."]
    for i, n in enumerate(notes): NT.cell(1 + i, 1, n).font = F_B if n in ("How to use", "What is assumed", "Rebuild") else Font()
    NT.column_dimensions["A"].width = 160
    for ws in wb.worksheets: ws.sheet_view.showGridLines = ws.title not in ("Simulator", "Pack scenarios")
    for t in ("Live inputs", "Live route plans", "Chart data"): wb[t].sheet_properties.tabColor = "A9B8B5"; wb[t].sheet_state = "hidden"
    wb["Dashboard"].sheet_properties.tabColor = GOLD
    for t in ("Plan Pack cost", "Plan Unit economics", "Plan P&L"): wb[t].sheet_properties.tabColor = "D9D9D9"
    wb["Simulator"].sheet_properties.tabColor = GOLD; wb["Pack scenarios"].sheet_properties.tabColor = GOLD
    wb["Inputs"].sheet_properties.tabColor = "0B4FB3"; wb["Route plans"].sheet_properties.tabColor = "0B4FB3"
    if not GS: S["A4"] = '=IF(IFERROR(INFO("recalc"),"Automatic")="Manual","⚠ Excel is set to MANUAL calculation, so numbers will not update. Fix: Formulas > Calculation Options > Automatic (or press F9).","")'
    if not GS: S["A4"].font = Font(bold=True, color=LOSS, size=12)
    if GS: gs_text(wb)
    finish_charts(wb)
    inline_names(wb)
    wb.calculation.fullCalcOnLoad = True; wb.calculation.calcMode = "auto"; wb.calculation.fullPrecision = True
    wb.save(path)
    if not GS:
        add_scrollbars(path, sliders)
        add_sparklines(path, sparks)
    return dict(spark_cells=spark_cells, R_PT=now["R_PT"], R_NET=now["R_NET"], CB=now["CB"], MH=now["MH"], L0=L0, L1=L1, sliders=sliders, HM0=HM0, P0=P0, sc_rows=sc_rows, BR=BR, PW=PW, PV0=PV0)


GS_TEXT = [("5. Reset sliders: copy Simulator column J (Neutral) and paste values into column I. You can also type a slider setting into column I.",
            "5. Reset: set every blue 'Change' cell on the Simulator back to 0."),
           ("1. Simulator sheet: drag any slider.", "1. Simulator sheet: type a change into any blue 'Change' cell."),
           ("slider changes", "changes"), ("the Simulator's sliders", "the Simulator's changes"), ("Simulator sliders", "Simulator changes"),
           ("the sliders", "your changes"), ("sliders", "changes"), ("slider", "change")]


def gs_text(wb):
    """Google Sheets has no form-control sliders: reword the instructions for typed-in changes."""
    def fix(t):
        for o, n in GS_TEXT: t = t.replace(o, n)
        return t
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for c in row:
                if isinstance(c.value, str): c.value = fix(c.value)
        for ch in ws._charts:
            if ch.title is not None and ch.title.tx is not None and ch.title.tx.rich is not None:
                for para in ch.title.tx.rich.p:
                    for run in (para.r or []): run.t = fix(run.t)


from openpyxl.chart.text import RichText
from openpyxl.drawing.text import Paragraph, ParagraphProperties, CharacterProperties


def _tp(sz, b=False, color="4A5A58"):
    cp = CharacterProperties(sz=sz, b=b, solidFill=color)
    return RichText(p=[Paragraph(pPr=ParagraphProperties(defRPr=cp), endParaRPr=CharacterProperties(sz=sz, b=b, solidFill=color))])


def finish_charts(wb):
    """Excel-specific polish: solid fill for negative bars, value axis at the bottom of reversed bar charts,
    legends outside the plot, plain (non-red) axis number formats."""
    for ws in wb.worksheets:
        for ch in ws._charts:
            parts = [ch] + list(getattr(ch, "_charts", [])[1:])
            for c in parts:
                if isinstance(c, BarChart):
                    for sr in c.series: sr.invertIfNegative = False
                    if c.type == "bar" and c.x_axis.scaling.orientation == "maxMin": c.y_axis.crosses = "max"
                for ax in (c.x_axis, c.y_axis):
                    if getattr(ax, "number_format", None) == KFMT: ax.number_format = AXK
            if ch.legend is not None: ch.legend.overlay = False; ch.legend.txPr = _tp(900)
            if ch.title is not None:
                ch.title.overlay = False
                for para in ch.title.tx.rich.p:
                    para.pPr = ParagraphProperties(defRPr=CharacterProperties(sz=1200, b=True, solidFill="1F2A28"))
                    for run in (para.r or []): run.rPr = CharacterProperties(sz=1200, b=True, solidFill="1F2A28")
            for c in parts:
                for ax in (c.x_axis, c.y_axis): ax.txPr = _tp(900)
                for sr in c.series:
                    if sr.dLbls is not None: sr.dLbls.txPr = _tp(800, color="1F2A28")


def inline_names(wb):
    """Replace every defined name with its direct cell reference, then drop the names.
    Direct references recalculate the same in Excel (Mac and Windows), Numbers, Google Sheets and LibreOffice."""
    resolved = {n: dn.attr_text for n, dn in wb.defined_names.items()}
    pat = re.compile(r"(?<![A-Za-z0-9_.!'$])(" + "|".join(sorted(map(re.escape, resolved), key=len, reverse=True)) + r")(?![A-Za-z0-9_(])")
    def sub(f):
        parts = f.split('"')
        for i in range(0, len(parts), 2): parts[i] = pat.sub(lambda m: resolved[m.group(1)], parts[i])
        return '"'.join(parts)
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for c in row:
                if isinstance(c.value, str) and c.value.startswith("="): c.value = sub(c.value)
        for dv in ws.data_validations.dataValidation:
            if dv.formula1: dv.formula1 = sub(dv.formula1)
    for n in list(wb.defined_names.keys()): del wb.defined_names[n]


def add_scrollbars(path, sliders):
    """Inject form-control scroll bars (VML + x14 controls + ctrlProps) into the Simulator sheet (sheet1)."""
    zin = zipfile.ZipFile(path); files = {n: zin.read(n) for n in zin.namelist()}; zin.close()
    sheet, rels = "xl/worksheets/sheet1.xml", "xl/worksheets/_rels/sheet1.xml.rels"
    rel_xml = files.get(rels, b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>').decode()
    nxt = max([int(x) for x in re.findall(r'Id="rId(\d+)"', rel_xml)] + [0]) + 1
    vml_id = f"rId{nxt}"; nxt += 1
    new_rels = [f'<Relationship Id="{vml_id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/vmlDrawing" Target="../drawings/vmlDrawingSim.vml"/>']
    shapes, controls, ct = [], [], []
    EMU_ROW = 21 * 12700  # lever rows are 21pt
    for i, s in enumerate(sliders):
        sid = 1025 + i; rid = f"rId{nxt}"; nxt += 1; row0 = s["row"] - 1; page = max(1, s["max"] // 10)
        new_rels.append(f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/ctrlProp" Target="../ctrlProps/ctrlPropSim{i + 1}.xml"/>')
        files[f"xl/ctrlProps/ctrlPropSim{i + 1}.xml"] = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
            f'<formControlPr xmlns="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" objectType="Scroll" dx="22" fmlaLink="{s["link"]}" horiz="1" '
            f'max="{s["max"]}" min="0" inc="1" page="{page}" val="{s["val"]}"/>').encode()
        ct.append(f'<Override PartName="/xl/ctrlProps/ctrlPropSim{i + 1}.xml" ContentType="application/vnd.ms-excel.controlproperties+xml"/>')
        shapes.append(f'<v:shape id="_x0000_s{sid}" type="#_x0000_t201" style="position:absolute;margin-left:0;margin-top:0;width:160pt;height:15pt;z-index:{i + 1}" '
            'filled="f" fillcolor="window [65]" stroked="f" strokecolor="windowText [64]" o:insetmode="auto"><v:path shadowok="t" strokeok="t" fillok="t"/>'
            '<o:lock v:ext="edit" rotation="t"/><x:ClientData ObjectType="Scroll">'
            f'<x:Anchor>2, 4, {row0}, 3, 6, 0, {row0}, 18</x:Anchor><x:PrintObject>False</x:PrintObject><x:AutoFill>False</x:AutoFill>'
            f'<x:FmlaLink>{s["link"]}</x:FmlaLink><x:Val>{s["val"]}</x:Val><x:Min>0</x:Min><x:Max>{s["max"]}</x:Max><x:Inc>1</x:Inc>'
            f'<x:Page>{page}</x:Page><x:Horiz/><x:Dx>22</x:Dx></x:ClientData></v:shape>')
        controls.append('<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice Requires="x14">'
            f'<control shapeId="{sid}" r:id="{rid}" name="Scroll Bar {i + 1}"><controlPr defaultSize="0" autoPict="0"><anchor moveWithCells="1">'
            f'<from><xdr:col>2</xdr:col><xdr:colOff>50800</xdr:colOff><xdr:row>{row0}</xdr:row><xdr:rowOff>38100</xdr:rowOff></from>'
            f'<to><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>{row0}</xdr:row><xdr:rowOff>{EMU_ROW - 38100}</xdr:rowOff></to>'
            '</anchor></controlPr></control></mc:Choice></mc:AlternateContent>')
    files["xl/drawings/vmlDrawingSim.vml"] = ('<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">'
        '<o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="1"/></o:shapelayout>'
        '<v:shapetype id="_x0000_t201" coordsize="21600,21600" o:spt="201" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/>'
        '<v:path shadowok="f" o:extrusionok="f" strokeok="f" fillok="f" o:connecttype="rect"/><o:lock v:ext="edit" shapetype="t"/></v:shapetype>' + "".join(shapes) + "</xml>").encode()
    files[rels] = rel_xml.replace("</Relationships>", "".join(new_rels) + "</Relationships>").encode()
    ctx = files["[Content_Types].xml"].decode()
    if 'Extension="vml"' not in ctx:
        ctx = ctx.replace("<Default ", '<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/><Default ', 1)
    files["[Content_Types].xml"] = ctx.replace("</Types>", "".join(ct) + "</Types>").encode()
    sx = files[sheet].decode()
    root = re.search(r"<worksheet[^>]*>", sx).group(0); new_root = root
    for pfx, uri in (("r", "http://schemas.openxmlformats.org/officeDocument/2006/relationships"), ("mc", "http://schemas.openxmlformats.org/markup-compatibility/2006"),
                     ("x14", "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"), ("xdr", "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing")):
        if f"xmlns:{pfx}=" not in new_root: new_root = new_root[:-1] + f' xmlns:{pfx}="{uri}">'
    sx = sx.replace(root, new_root, 1)
    block = (f'<legacyDrawing r:id="{vml_id}"/><mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><mc:Choice Requires="x14"><controls>'
             + "".join(controls) + "</controls></mc:Choice></mc:AlternateContent>")
    m = re.search(r"<drawing [^>]*/>", sx); assert m, "Simulator sheet has no drawing element"
    files[sheet] = (sx[:m.end()] + block + sx[m.end():]).encode()
    out = path + ".tmp"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for n in ["[Content_Types].xml"] + [k for k in files if k != "[Content_Types].xml"]: z.writestr(n, files[n])
    shutil.move(out, path)


def add_sparklines(path, sparks):
    """Inject Excel 2010 sparklines (x14 extLst) into the Simulator sheet."""
    zin = zipfile.ZipFile(path); files = {n: zin.read(n) for n in zin.namelist()}; zin.close()
    sheet = "xl/worksheets/sheet1.xml"; sx = files[sheet].decode()
    groups = ""
    for ref, cell, kind in sparks:
        typ = ' type="column"' if kind == "column" else ""
        groups += (f'<x14:sparklineGroup{typ} displayEmptyCellsAs="gap" negative="1" markers="{0 if kind == "column" else 1}" lineWeight="2.25">'
                   f'<x14:colorSeries rgb="FF{GAIN}"/><x14:colorNegative rgb="FF{LOSS}"/><x14:colorAxis rgb="FF000000"/><x14:colorMarkers rgb="FF{GOLD}"/>'
                   f'<x14:colorFirst rgb="FF{TEAL}"/><x14:colorLast rgb="FF{TEAL}"/><x14:colorHigh rgb="FF{TEAL}"/><x14:colorLow rgb="FF{LOSS}"/>'
                   f'<x14:sparklines><x14:sparkline><xm:f>{ref}</xm:f><xm:sqref>{cell}</xm:sqref></x14:sparkline></x14:sparklines></x14:sparklineGroup>')
    ext = ('<ext xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" uri="{05C60535-1F16-4fd2-B633-F4F36F0B64E0}">'
           '<x14:sparklineGroups xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' + groups + "</x14:sparklineGroups></ext>")
    if "<extLst>" in sx: sx = sx.replace("</extLst>", ext + "</extLst>", 1)
    else: sx = sx.replace("</worksheet>", "<extLst>" + ext + "</extLst></worksheet>", 1)
    files[sheet] = sx.encode()
    out = path + ".tmp"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for n in ["[Content_Types].xml"] + [k for k in files if k != "[Content_Types].xml"]: z.writestr(n, files[n])
    shutil.move(out, path)


if __name__ == "__main__":
    a = json.load(open(sys.argv[1])); print(build(a, sys.argv[2]))
