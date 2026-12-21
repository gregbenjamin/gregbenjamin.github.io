# Probiotic oral-care candy: pricing model and category study

A dry-carrier probiotic for better oral health. The brands are Mintain, Peel Fresh and Breath Kick.

## Files

| File | What it is |
|---|---|
| `Probiotic_Candy_Pricing_Model.xlsx` | Excel pricing model and profit simulator, with slider controls, a Dashboard tab, carrier and pack scenarios, a P&L and cash needed to launch |
| `Probiotic_Category_Exploration.pptx` | 18-slide deck on where the probiotic plays best: checkout, the oral-care aisle, online and dental offices |
| `pricing-model/` | Source code that rebuilds both files from one assumptions file and checks every number |

## What the model covers

- **Packs:** daily, 2-week and 30-day.
- **Pack formats:**
  - each piece sealed (stays fresh 30 days once opened);
  - airtight bottle with desiccant (30 days);
  - plain pouch (14 days).
- **Dry carriers**, each stays in the mouth more than a minute:
  - sugar-free hard candy, probiotic coated on after cooking;
  - pressed xylitol lozenge, no heat;
  - compressed chewing gum, no heat.
- **Probiotic:** made in-house at 3–7 cents a piece.
- **Sales routes:** checkout impulse, oral-care aisle, online, and a hybrid of these plus dental offices.
- **Company costs:** a lean 5-person San Francisco team (two co-founders, marketing, sales, supply chain and operations), fully loaded with taxes and benefits. Overhead covers office, insurance, software, legal and travel.
- **Cash needed to launch:** deepest operating loss + working capital + pre-launch costs + a 3-month cash cushion.

## Rebuild

```
cd pricing-model
python3 build.py
```

This needs Python 3 with openpyxl and LibreOffice for the recalculation check. Node.js with pptxgenjs is needed for the deck.

Edit `assumptions.json` to change any input. `build.py` does three things:
1. Rebuilds the workbook.
2. Recalculates it in LibreOffice and checks the workbook's numbers against the Python reference calculation (`engine.py`) across several scenarios.
3. Regenerates the deck from the same numbers.

The carrier base costs, packaging costs, overhead and pre-launch costs are estimates. Replace them with quotes.
