# Probiotic candy pricing model + category deck

One command rebuilds everything and checks it:

    python3 build.py

What it does:
1. Builds `dist/Probiotic_Candy_Pricing_Model.xlsx` from `assumptions.json`. The workbook has live formulas, sliders, charts and sparklines.
2. Recalculates the workbook in LibreOffice and checks every key number against `engine.py` for five slider scenarios:
   - P&L, months, price curve, break-even, levers, heatmap, routes, pack scenarios and the waterfalls.
3. Writes `dist/deck_data.json` and rebuilds `dist/Probiotic_Category_Exploration.pptx` (needs node + pptxgenjs). Every number in the deck comes from the same engine.

Packs: daily, 2-week and 30-day; sealed pieces or bottle + desiccant. Carriers: hard candy coated after cooking, or pressed lozenge.
Probiotic made in-house at 3-7 cents a piece. Freshness rule: an opened, unsealed pack must be finished 7 days before the ~30-day open-pack life.

Files: assumptions.json (all inputs) · engine.py (reference math) · build_xlsx.py (workbook) · deck/build_deck.js (deck) · build.py (runs and checks it all).
