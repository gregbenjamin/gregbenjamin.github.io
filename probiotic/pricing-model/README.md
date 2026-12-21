# Probiotic candy pricing model and category deck

One command rebuilds everything and checks it:

    python3 build.py

What it does:
1. Builds `dist/Probiotic_Candy_Pricing_Model.xlsx` from `assumptions.json`. The workbook has live formulas, sliders, charts and sparklines.
   It also builds `dist/Probiotic_Candy_Pricing_Model_GoogleSheets.xlsx`, the same model for Google Sheets. In that version you type changes into blue cells instead of dragging sliders, and in-cell bars show where each change sits in its range.
2. Recalculates both workbooks in LibreOffice and checks the key numbers against `engine.py` across several slider scenarios:
   - P&L and month-by-month results
   - price curve and break-even
   - levers and heatmap
   - routes
   - pack scenarios and waterfalls
   - working capital and cash needed to launch
3. Writes `dist/deck_data.json` and rebuilds `dist/Probiotic_Category_Exploration.pptx`. This step needs Node.js and pptxgenjs. To apply the deck's theme colors, set `PPTX_APPLY_THEME` to the path of an `apply_theme.js` script; without it the deck uses PowerPoint's default theme colors. Every number in the deck comes from the same engine.

What the model covers:

- **Packs:** daily, 2-week and 30-day.
- **Pack formats:**
  - each piece sealed;
  - airtight bottle with desiccant;
  - plain pouch.
- **Freshness once opened:** 30 days for sealed pieces or an airtight bottle; 14 days for a plain pouch.
- **Dry carriers:**
  - sugar-free hard candy, probiotic coated on after cooking;
  - pressed xylitol lozenge;
  - compressed chewing gum.
- **Probiotic:** made in-house at 3–7 cents a piece.
- **Company costs:** a lean 5-person San Francisco team, fully loaded, plus overhead.

Files:

| File | What it does |
|---|---|
| `assumptions.json` | All inputs |
| `engine.py` | Reference calculation |
| `build_xlsx.py` | Builds the workbook |
| `deck/build_deck.js` | Builds the deck |
| `build.py` | Runs and checks everything |
