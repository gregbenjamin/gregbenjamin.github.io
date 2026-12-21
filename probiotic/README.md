# Probiotic oral-care candy: an investment we passed on

A dry-carrier probiotic for better oral health, planned under the brands Mintain, Peel Fresh and Breath Kick. This folder holds the pricing model, profit simulator and category study from our due diligence.

## Why we passed

The product idea was sound, and the probiotic itself was cheap (made in-house for 3–7 cents a piece). The economics were not. With a lean five-person San Francisco team, no sales route covered company costs at realistic volumes.

| | |
|---|---|
| Net loss, year one (checkout route) | about −$944K |
| Cash needed to launch | about $1.3M |
| Sales needed to break even, best route (oral-care aisle) | about 9.9× plan (about 12 packs per store per week vs 1.2) |
| Kept per $0.99 daily pack at checkout | about 7 cents |

- **Checkout impulse didn't work.** Store and distributor margins, trade spend, slotting and displays leave almost nothing on a $0.99 single: before any salaries, the whole route cleared about $700 in year one.
- **The oral-care aisle was better but not enough.** It keeps $3–$6 per 2-week or 30-day pack, but needs about ten times the planned volume.
- **Online never broke even.** Advertising and fulfilment cost more per pack than the product earns.
- **The team is about 80% of company costs.** That's about $65K of the $79K a month.

What would change the answer: licensing the strain to a partner with existing shelf space and a sales force, or a pilot showing sales far above plan.

## Files

| File | What it is |
|---|---|
| `Probiotic_Candy_Pricing_Model.xlsx` | Excel pricing model and profit simulator, with slider controls, a Dashboard tab, carrier and pack scenarios, a P&L and cash needed to launch |
| `Probiotic_Candy_Pricing_Model_GoogleSheets.xlsx` | The same model for Google Sheets (File → Import): type changes into the blue cells instead of dragging sliders |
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
