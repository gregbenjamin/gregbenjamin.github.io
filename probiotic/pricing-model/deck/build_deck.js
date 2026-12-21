const pptxgen = require("pptxgenjs");
const D = JSON.parse(require("fs").readFileSync(process.argv[2] || "../dist/deck_data.json", "utf8"));
const OUT = process.argv[3] || "Probiotic_Category_Exploration.pptx";
const $ = (v, d = 2) => (v < 0 ? "-" : "") + "$" + Math.abs(v).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const K = (k) => D.keep[k], LD = (k) => D.landed[k];
const PRO = D.probiotic_range.map((p) => Math.round(p * 100) + "¢");
let applyTheme = async () => {};
for (const p of [process.env.PPTX_APPLY_THEME, "/root/.claude/skills/synced/43b9b139-1795-4072-ac4d-f4e82151f939_14d15916-65bd-4bdf-8307-b61eabb56d70/pptx/scripts/apply_theme.js"]) {
  try { if (p) { applyTheme = require(p).applyTheme; break; } } catch (e) {}
}

const THEME = {
  name: "Probiotic Category Exploration",
  headFontFace: "Georgia",
  bodyFontFace: "Open Sans",
  colors: {
    dk1: "1F2A26", lt1: "F7F4EB", dk2: "073E3B", lt2: "FFF2D5",
    accent1: "073E3B", accent2: "FFB727", accent3: "B92F27", accent4: "5B6B69", accent5: "0F6B64", accent6: "17251F",
    hlink: "0F6B64", folHlink: "5B6B69",
  },
};
const HEX = { ink: "1F2A26", paper: "F7F4EB", teal: "073E3B", ivory: "FFF2D5", gold: "FFB727", tomato: "B92F27", muted: "5B6B69", green: "0F6B64", dark: "17251F", line: "D9D3C3", hi: "D7EAE6", med: "FFF2D5", lo: "F4D9D6", grey: "A9B3AF" };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5, same as the original deck
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Where our probiotic plays best";
pres.author = "Yobie Benjamin";
const C = pres.SchemeColor;
const W = 13.333, M = 0.55;
const FOOT = "Category exploration   /   Where our probiotic plays best";

const eyebrow = (name, color) => ({ placeholder: { options: { name, type: "body", x: M, y: 0.42, w: 9, h: 0.3, fontSize: 11, bold: true, color, margin: 0, charSpacing: 1 }, text: "" } });
const titlePh = (color, y = 0.74, h = 0.95, size = 30) => ({ placeholder: { options: { name: "title", type: "title", x: M, y, w: W - 2 * M, h, fontSize: size, color, valign: "top", align: "left", margin: 0, fontFace: "Georgia" }, text: "" } });

pres.defineSlideMaster({
  title: "CONTENT", background: { color: C.background1 },
  objects: [eyebrow("eyebrow", C.text2), titlePh(C.text1),
    { text: { text: FOOT, options: { x: M, y: 7.0, w: 8, h: 0.25, fontSize: 10, color: C.accent4, margin: 0 } } }],
  slideNumber: { x: W - M - 0.6, y: 7.0, w: 0.6, h: 0.25, fontSize: 10, color: C.accent4, align: "right", margin: 0 },
});
pres.defineSlideMaster({
  title: "DARK", background: { color: C.accent6 },
  objects: [eyebrow("eyebrow", C.accent2), titlePh(C.background1, 0.74, 1.3, 34),
    { text: { text: FOOT, options: { x: M, y: 7.0, w: 8, h: 0.25, fontSize: 10, color: "A9B3AF", margin: 0 } } }],
  slideNumber: { x: W - M - 0.6, y: 7.0, w: 0.6, h: 0.25, fontSize: 10, color: "A9B3AF", align: "right", margin: 0 },
});
pres.defineSlideMaster({
  title: "COVER", background: { color: C.background1 },
  objects: [eyebrow("eyebrow", C.text2),
    { placeholder: { options: { name: "title", type: "title", x: M, y: 1.9, w: 5.4, h: 2.2, fontSize: 44, color: C.text1, valign: "top", align: "left", margin: 0, fontFace: "Georgia" }, text: "" } },
    { placeholder: { options: { name: "sub", type: "body", x: M, y: 4.3, w: 5.2, h: 1.0, fontSize: 18, color: C.accent4, valign: "top", margin: 0 }, text: "" } }],
});

function slide(master, section, eb, title) {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s.addText(eb, { placeholder: "eyebrow" });
  s.addText(title, { placeholder: "title" });
  return s;
}
const src = (s, t, dark = false) => s.addText(t, { x: M, y: 6.52, w: W - 2 * M, h: 0.4, fontSize: 10, color: dark ? "A9B3AF" : C.accent4, italic: true, margin: 0, valign: "bottom", isTextBox: true, objectName: "Sources" });
const txt = (s, t, o) => s.addText(t, Object.assign({ margin: 0, isTextBox: true, color: C.text1, fontSize: 15, valign: "top" }, o));
const card = (s, x, y, w, h, fill, name) => s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, objectName: name });
const axis = { catAxisLabelColor: HEX.ink, valAxisLabelColor: HEX.muted, catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt",
  catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, dataLabelFontSize: 11, dataLabelColor: HEX.ink, valGridLine: { color: HEX.line, size: 0.75 }, catGridLine: { style: "none" }, catAxisLabelPos: "low" };

// ---------------------------------------------------------------- 1 cover
pres.addSection({ title: "Answer" });
{
  const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Answer" });
  s.addText("CATEGORY EXPLORATION", { placeholder: "eyebrow" });
  s.addText("Where our probiotic plays best", { placeholder: "title" });
  s.addText("Market trends, categories and sales routes for a daily oral-care probiotic candy", { placeholder: "sub" });
  s.addImage({ path: "cover.jpg", x: 6.45, y: 0.95, w: 6.33, h: 4.22, objectName: "Pack artwork", altText: "Mintain, Peel Fresh and Breath Kick packs" });
  txt(s, "Builds on the checkout collection deck and the pricing model. November 2026.", { x: M, y: 6.6, w: 9, h: 0.3, fontSize: 12, italic: true, color: C.accent4 });
  s.addNotes("New deck exploring categories beyond checkout candy. The original checkout collection deck is unchanged.");
}

// ---------------------------------------------------------------- 2 answer
{
  const s = slide("CONTENT", "Answer", "THE SHORT ANSWER", "Lead in oral care; use checkout for trial, not profit");
  const stats = [
    ["+22%", "BioGaia adult-health sales, organic growth in 2025. Its oral probiotic Prodentis is one of the growth drivers.", "Oral probiotics are the growth pocket"],
    ["+0.6%", "US breath-freshener and mint sales, latest 52 weeks; units flat to down across gum and mints.", "Checkout grows on price, not shoppers"],
    [$(K("0-1-1")), `What we keep per 2-week pack in the oral-care aisle, vs ${$(K("0-0-2"))} per single daily pack at checkout.`, "A multi-day pack earns far more per sale"],
  ];
  stats.forEach(([big, body, head], i) => {
    const x = M + i * 4.13;
    card(s, x, 1.95, 3.85, 3.0, i === 2 ? HEX.ivory : "FFFFFF", `Stat card ${i + 1}`);
    txt(s, head, { x: x + 0.3, y: 2.15, w: 3.3, h: 0.35, fontSize: 13, bold: true, color: C.text2 });
    txt(s, big, { x: x + 0.3, y: 2.55, w: 3.3, h: 0.95, fontSize: 48, fontFace: "Georgia", color: i === 1 ? C.accent3 : C.accent5 });
    txt(s, body, { x: x + 0.3, y: 3.6, w: 3.3, h: 1.2, fontSize: 14 });
  });
  txt(s, [{ text: "Recommendation  ", options: { bold: true, color: C.text2 } },
    { text: "Make a 2-week pack (bottle with desiccant) the aisle product and a 30-day pack of sealed pieces the subscription product. Keep the single daily pack at checkout as a trial tool. Open dental-office and licensing conversations in parallel." }],
    { x: M, y: 5.25, w: W - 2 * M, h: 1.0, fontSize: 16 });
  src(s, "Sources: BioGaia year-end report 2025; Circana via Snack Food & Wholesale Bakery (52 wks to 18 May 2025); NCA via FoodNavigator (Jan 2026); per-sale figures from our pricing model.");
}

// ---------------------------------------------------------------- 3 what we sell
pres.addSection({ title: "Market" });
{
  const s = slide("CONTENT", "Market", "WHAT WE ARE REALLY SELLING", "Think Yakult for the mouth: a daily habit, not a treat");
  const rows = [
    ["Works through daily use", "A probiotic has to be taken every day. That wants a multi-day pack and a routine, not one impulse candy."],
    ["Needs a dry carrier and a minute in the mouth", "The freeze-dried probiotic wakes up in saliva. Hard candy or a pressed lozenge works; gummies, strips and liquids don't."],
    ["We make the probiotic", `${PRO[0]}–${PRO[PRO.length - 1]} a piece. A daily pack lands at about ${$(LD("0-0-2"))}; a 2-week bottle at about ${$(LD("0-1-1"))}.`],
    ["Sold as a supplement", "We claim better oral health. That puts us beside oral probiotics, not beside breath mints."],
  ];
  rows.forEach(([h, b], i) => {
    const y = 1.95 + i * 1.08;
    s.addShape(pres.shapes.OVAL, { x: M, y: y + 0.05, w: 0.5, h: 0.5, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: `Number ${i + 1}` });
    txt(s, String(i + 1), { x: M, y: y + 0.05, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: C.background1, align: "center", valign: "middle" });
    txt(s, h, { x: M + 0.75, y, w: 6.4, h: 0.35, fontSize: 16, bold: true, color: C.text2 });
    txt(s, b, { x: M + 0.75, y: y + 0.38, w: 6.4, h: 0.65, fontSize: 14 });
  });
  card(s, 8.15, 1.95, 4.63, 4.3, "FFFFFF", "Yakult comparison");
  txt(s, "Same playbook, different organ", { x: 8.45, y: 2.15, w: 4.1, h: 0.35, fontSize: 14, bold: true, color: C.text2 });
  const comp = [["", "Yakult", "Our candy"], ["Body area", "Gut", "Mouth"], ["Format", "80 ml daily shot", "Daily candy or lozenge"], ["Storage", "Chilled", "Shelf-stable"], ["Pack", "7-bottle pack", "Daily, 2-week, 30-day"], ["Claim style", "Supports digestion", "Better oral health"]];
  s.addTable(comp.map((r, ri) => r.map((c, ci) => ({ text: c, options: { bold: ri === 0 || ci === 0, color: ri === 0 ? HEX.teal : HEX.ink, fill: { color: ri === 0 ? HEX.ivory : "FFFFFF" } } }))),
    { x: 8.45, y: 2.65, w: 4.05, colW: [1.25, 1.35, 1.45], fontSize: 12, fontFace: "Open Sans", border: { type: "solid", pt: 0.5, color: HEX.line }, rowH: 0.42, margin: 0.06, objectName: "Yakult vs ours table" });
  src(s, "Sources: Luvbiotics via NutraIngredients (Jan 2026) on probiotics in mouthwash; BLIS ThroatGuard dosing (1–2 lozenges a day); piece costs from our pricing model.");
}

// ---------------------------------------------------------------- 4 market map
{
  const s = slide("CONTENT", "Market", "MARKET MAP", "Growth sits in oral probiotics; checkout gum and mints are flat");
  const cats = ["Oral-health probiotics (global, forecast)", "Probiotic supplements (global, forecast)", "US oral care (forecast)", "US dietary supplements (2025 actual)", "US breath fresheners & mints (latest year)", "US gum (latest year)"];
  const vals = [11.0, 9.5, 5.7, 5.5, 0.6, -0.4];
  s.addChart(pres.charts.BAR, [{ name: "Annual growth", labels: cats, values: vals }], Object.assign({
    x: M, y: 1.85, w: 7.6, h: 4.55, barDir: "bar", catAxisOrientation: "maxMin", showValue: true, dataLabelFormatCode: '+0.0"%";-0.0"%"', dataLabelPosition: "outEnd",
    chartColors: [HEX.green, HEX.green, HEX.teal, HEX.teal, HEX.tomato, HEX.tomato], valAxisHidden: true, showLegend: false, valAxisMinVal: -3, valAxisMaxVal: 13,
    showTitle: true, title: "Annual growth rate, %", titleFontSize: 12, titleColor: HEX.muted, titleFontFace: "+mn-lt", objectName: "Growth by category chart",
  }, axis));
  const sizes = [["$0.96B", "oral-health probiotics, 2025"], ["$8.9B", "US oral care, 2025"], ["$72.9B", "US supplements, 2025"], ["$1.3B", "US breath fresheners & mints"]];
  txt(s, "Size of each pool", { x: 8.55, y: 1.9, w: 4.2, h: 0.35, fontSize: 14, bold: true, color: C.text2 });
  sizes.forEach(([n, l], i) => {
    txt(s, n, { x: 8.55, y: 2.35 + i * 0.82, w: 1.6, h: 0.5, fontSize: 24, fontFace: "Georgia", color: C.accent5 });
    txt(s, l, { x: 10.2, y: 2.45 + i * 0.82, w: 2.6, h: 0.6, fontSize: 13 });
  });
  card(s, 8.55, 5.7, 4.23, 0.75, HEX.ivory, "Caveat");
  txt(s, "Oral-probiotic market estimates run from $0.2B to $3.9B depending on definition. Trust the growth, not the size.", { x: 8.7, y: 5.75, w: 3.95, h: 0.65, fontSize: 11 });
  src(s, "Sources: GMI (oral-health probiotics, 11.0% CAGR 2026–35); MarketsandMarkets (probiotic supplements 9.5% CAGR 2026–31; US oral care 5.7% CAGR 2025–30); NBJ via Nutraceuticals World (US supplements +5.5%); Circana (mints +0.6%, gum −0.4%).");
  s.addNotes("Growth measures differ: the probiotic and oral-care figures are research-firm forecasts; supplements, mints and gum are actual latest-year changes. Oral probiotic size range: DataM $226.9M (supplements only, 2023) to Stratistics $3.9B (all oral probiotic products, 2026).");
}

// ---------------------------------------------------------------- 5 microbiome trend
{
  const s = slide("CONTENT", "Market", "TREND 1", "Oral care is turning into a microbiome category");
  const items = [
    ["New brands are built on the oral microbiome", "Evenmouth launched a toothpaste with the probiotic S. dentisani; Boka added probiotic toothpastes; UK brand Luvbiotics is built around probiotic oral care."],
    ["Shoppers are learning about it on social", "#TeethTok has passed 1.1 billion views, and dental probiotics are being framed as the next supplement trend after gut and skin."],
    ["The big category needs news", "Oral care sales growth slowed in 2025, but 99% of US adults use the category. Retailers like Target are adding newer, wellness-led brands."],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.95 + i * 1.4;
    s.addShape(pres.shapes.OVAL, { x: M, y: y + 0.02, w: 0.32, h: 0.32, fill: { color: C.accent2 }, line: { color: C.accent2 }, objectName: `Marker ${i + 1}` });
    txt(s, h, { x: M + 0.55, y, w: 6.9, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
    txt(s, b, { x: M + 0.55, y: y + 0.45, w: 6.9, h: 0.85, fontSize: 14 });
  });
  card(s, 8.15, 1.95, 4.63, 4.15, HEX.teal, "Implication card");
  txt(s, "What it means for us", { x: 8.45, y: 2.2, w: 4.0, h: 0.4, fontSize: 14, bold: true, color: C.accent2 });
  txt(s, "Oral-care buyers are looking for microbiome news. We arrive with something toothpaste and mouthwash can't easily do: a live probiotic that stays in the mouth for minutes, in a format people already enjoy.", { x: 8.45, y: 2.75, w: 4.0, h: 3.0, fontSize: 17, fontFace: "Georgia", color: C.background1 });
  src(s, "Sources: Trend Hunter and Beauty Independent (Evenmouth, 2026); Trend Hunter (Boka); NutraIngredients (Luvbiotics, Jan 2026); Cosmetics Business (#TeethTok); Mintel US Oral Care 2025; Euromonitor Oral Care in the US.");
}

// ---------------------------------------------------------------- 6 checkout trend
{
  const s = slide("CONTENT", "Market", "TREND 2", "At checkout, dollars are up but shoppers are not");
  const stats = [["+0.6%", "US breath fresheners and mints, $1.3B, latest 52 weeks"], ["−5.9%", "Convenience-store candy units, year to Feb 2025 (dollars −2.2%)"], ["−0.4%", "US gum, $3.4B, latest 52 weeks"], ["$1 → $2–3", "Where impulse items now sit, slowing unit sales"]];
  stats.forEach(([n, l], i) => {
    const x = M + i * 3.1;
    card(s, x, 1.95, 2.85, 2.35, "FFFFFF", `Checkout stat ${i + 1}`);
    txt(s, n, { x: x + 0.25, y: 2.15, w: 2.4, h: 0.85, fontSize: i === 3 ? 30 : 40, fontFace: "Georgia", color: i === 0 ? C.accent4 : C.accent3 });
    txt(s, l, { x: x + 0.25, y: 3.1, w: 2.4, h: 1.1, fontSize: 13 });
  });
  txt(s, [{ text: "Gum and mint dollar growth since 2020 has come from price, not more people buying: ", options: { bold: true, color: C.text2 } },
    { text: "the industry association says units are flat to down and inflation drove the gains. Our checkout daily pack would compete for a shrinking number of impulse purchases, at a price point that's already slowing them." }],
    { x: M, y: 4.6, w: 7.4, h: 1.6, fontSize: 15 });
  s.addImage({ path: "counter.jpg", x: 8.4, y: 4.5, w: 3.0, h: 2.0, objectName: "Counter display", altText: "Checkout counter display from the original deck" });
  txt(s, "Our coffee-counter concept still has a role: trial.", { x: 11.55, y: 4.6, w: 1.23, h: 1.8, fontSize: 12, italic: true, color: C.accent4 });
  src(s, "Sources: Circana via Snack Food & Wholesale Bakery (mints, gum; 52 wks to 18 May 2025); Circana via Food Dive (c-store candy); NCA via FoodNavigator and ConfectioneryNews (Jan 2026); Supermarket News (impulse price points).");
}

// ---------------------------------------------------------------- 7 oral probiotic growth
{
  const s = slide("CONTENT", "Market", "TREND 3", "The companies selling oral probiotics are growing fastest");
  const cats = ["BioGaia, USA sales", "BioGaia, adult health (incl. Prodentis)", "BLIS (oral probiotic strains), FY26 revenue", "BioGaia, total company", "US dietary supplements", "US breath fresheners & mints", "US gum"];
  const vals = [30, 22, 16, 14, 5.5, 0.6, -0.4];
  s.addChart(pres.charts.BAR, [{ name: "Growth", labels: cats, values: vals }], Object.assign({
    x: M, y: 1.85, w: 7.8, h: 4.6, barDir: "bar", catAxisOrientation: "maxMin", showValue: true, dataLabelFormatCode: '+0.0"%";-0.0"%"', dataLabelPosition: "outEnd",
    chartColors: [HEX.green, HEX.green, HEX.green, HEX.green, HEX.teal, HEX.tomato, HEX.tomato], valAxisHidden: true, showLegend: false, valAxisMinVal: -6, valAxisMaxVal: 36,
    showTitle: true, title: "Sales growth, latest year, %", titleFontSize: 12, titleColor: HEX.muted, titleFontFace: "+mn-lt", objectName: "Oral probiotic growth chart",
  }, axis));
  const pts = [["BioGaia", "Record US sales of SEK 316M in 2025. Launched Prodentis Fresh Breath in September 2025; markets Prodentis as the #1 hygienist-recommended oral probiotic."],
    ["BLIS Technologies", "Revenue NZ$14.7M in FY26. Its US licensee Probi now also holds pet-nutrition rights to the oral strains."],
    ["Ingredient makers", "Symrise launched an oral-health probiotic ingredient: big suppliers see the demand."]];
  pts.forEach(([h, b], i) => {
    txt(s, h, { x: 8.75, y: 1.95 + i * 1.45, w: 4.03, h: 0.35, fontSize: 14, bold: true, color: C.text2 });
    txt(s, b, { x: 8.75, y: 2.32 + i * 1.45, w: 4.03, h: 1.05, fontSize: 12 });
  });
  src(s, "Sources: BioGaia year-end report 2025 (organic growth) and Q3 2025 report; Walmart listing (hygienist claim); NZX: BLIS FY26 results; MarketsandMarkets (Symrise); NBJ; Circana. BLIS growth in NZ$.");
}

// ---------------------------------------------------------------- 8 price ladder
{
  const s = slide("CONTENT", "Market", "PRICE LADDER", "Per piece, our packs are priced like BioGaia, not Tic Tac");
  const items = [["Tic Tac Freshmint 100", 0.030], ["Mentos CleanBreath 30", 0.053], ["Life Savers 5 Flavors bag", 0.069], ["HALLS Mentho-Lyptus 30 bag", 0.083], ["TheraBreath Dry Mouth 100", 0.090],
    ["Fisherman's Friend 38", 0.102], ["Spry xylitol mints", 0.115], ["Extra Spearmint 15", 0.133], ["ACT Soothing Mint 36", 0.189], ["HALLS 9-drop stick", 0.277],
    ["Swanson Oral Probiotic 30", 0.483], ["Life Extension Oral Health 30", 0.525], ["NatureWise Oral Probiotics 50", 0.600], ["BioGaia Prodentis 30", 0.666],
    [`OUR 30-DAY at ${$(D.prices[2])}`, D.prices[2] / D.days[2]], ["ProBiora dental mints 30", 0.765],  [`OUR 2-WEEK at ${$(D.prices[1])}`, D.prices[1] / D.days[1]], [`OUR DAILY PACK at ${$(D.prices[0])}`, D.prices[0] / D.days[0]], ["Emergen-C, per packet", 1.580], ["ProDentim 30 (online)", 2.300], ["5-hour ENERGY shot", 3.290]];
  items.sort((a, b) => a[1] - b[1]);
  const colors = items.map(([n]) => (n.startsWith("OUR") ? HEX.gold : n.match(/Probiotic|Prodentis|ProBiora|ProDentim|Oral Health/) ? HEX.green : n.match(/Emergen|5-hour/) ? HEX.teal : HEX.grey));
  s.addChart(pres.charts.BAR, [{ name: "Price per piece", labels: items.map((x) => x[0]), values: items.map((x) => x[1]) }], Object.assign({
    x: M, y: 1.8, w: 8.4, h: 4.75, barDir: "bar", catAxisOrientation: "maxMin", showValue: true, dataLabelFormatCode: '"$"0.00', dataLabelPosition: "outEnd",
    chartColors: colors, valAxisMinVal: 0, valAxisMaxVal: 3.8, valAxisHidden: true, showLegend: false, barGapWidthPct: 40,
    catAxisLabelFontSize: 10, dataLabelFontSize: 10, objectName: "Price per piece chart",
  }, axis));
  const legend = [[HEX.grey, "Breath mints, candy, oral-care lozenges"], [HEX.green, "Oral probiotics"], [HEX.teal, "Functional checkout items"], [HEX.gold, "Our product"]];
  legend.forEach(([c, l], i) => {
    s.addShape(pres.shapes.RECTANGLE, { x: 9.3, y: 2.0 + i * 0.42, w: 0.22, h: 0.22, fill: { color: c }, line: { color: c }, objectName: `Legend ${i + 1}` });
    txt(s, l, { x: 9.65, y: 1.97 + i * 0.42, w: 3.2, h: 0.3, fontSize: 12 });
  });
  txt(s, `Per piece, every pack is already supplement-priced. Next to $0.03–$0.28 candy it looks expensive. Next to oral probiotics it looks normal: the 30-day pack at ${$(D.prices[2])} is ${$(D.prices[2] / D.days[2])} a piece, level with BioGaia.`, { x: 9.3, y: 3.95, w: 3.48, h: 2.4, fontSize: 14 });
  src(s, "Sources: online shelf prices, Nov 2026 (Target, Walmart, Kroger and others, listed in the pricing model's Competitors sheet). ProDentim price as reported by third parties.");
}

// ---------------------------------------------------------------- 9 scorecard
pres.addSection({ title: "Options" });
{
  const s = slide("CONTENT", "Options", "WHERE COULD IT PLAY?", "Nine places to sell it, scored against what the product needs");
  const H = "High", Md = "Medium", L = "Low";
  const head = ["Category or route", "Category growth", "Supports our price", "Fits daily use", "Cost to enter", "Money per sale", "Role"];
  const rows = [
    ["Checkout candy and mints", L, L, L, Md, L, "Trial only"],
    ["Oral-care aisle, 2-week / 30-day", H, H, H, Md, H, "Lead"],
    ["Supplement aisle (probiotics)", H, H, H, Md, H, "Second shelf"],
    ["Online and subscription", H, H, H, Md, Md, "Support"],
    ["Dental offices", Md, H, H, Md, Md, "Credibility"],
    ["Kids' oral care", Md, H, H, Md, H, "Line extension"],
    ["Functional gum", Md, Md, Md, L, Md, "License it"],
    ["Ingredient licensing", H, H, H, H, Md, "Second engine"],
    ["Pet oral care", Md, Md, Md, L, Md, "Later, via licence"],
  ];
  // "Cost to enter": High = cheap to enter (good). Shown with the same colour logic: High is good.
  const fill = (v) => (v === H ? HEX.hi : v === Md ? HEX.med : v === L ? HEX.lo : "FFFFFF");
  const label = (v, ci) => (ci === 4 ? (v === H ? "Low cost" : v === Md ? "Medium" : "High cost") : v);
  const data = [head.map((h) => ({ text: h, options: { bold: true, color: "FFFFFF", fill: { color: HEX.teal }, fontSize: 12 } }))].concat(
    rows.map((r) => r.map((c, ci) => ({ text: ci >= 1 && ci <= 5 ? label(c, ci) : c, options: {
      bold: ci === 0 || ci === 6, fill: { color: ci >= 1 && ci <= 5 ? fill(c) : "FFFFFF" }, color: ci === 6 && (c === "Lead" || c === "Second engine") ? HEX.green : HEX.ink, align: ci >= 1 && ci <= 5 ? "center" : "left" } }))));
  s.addTable(data, { x: M, y: 1.85, w: W - 2 * M, colW: [3.1, 1.45, 1.55, 1.35, 1.4, 1.45, 1.933], fontSize: 12, fontFace: "Open Sans", rowH: 0.38,
    border: { type: "solid", pt: 0.75, color: HEX.paper }, valign: "middle", margin: 0.06, objectName: "Category scorecard" });
  txt(s, "Green is favourable for us, pink unfavourable. Scores are our judgment from the research and the pricing model, to be tested with buyers.", { x: M, y: 6.2, w: W - 2 * M, h: 0.3, fontSize: 11, color: C.accent4, italic: true });
  src(s, "Inputs: growth rates on slides 4–7; price ladder on slide 8; entry costs and money per sale from the pricing model (slotting, trade, ads per pack).");
}

// ---------------------------------------------------------------- 10 economics by route
{
  const s = slide("CONTENT", "Options", "THE ECONOMICS", "The oral-care aisle comes closest to covering company costs");
  const routes = ["Checkout impulse (daily packs)", "Oral-care aisle (2-week + 30-day)", "Online / Amazon", "Hybrid: checkout + aisle + online + dental"];
  const lo = Math.min(...D.routes_y1, ...D.routes_full), hi = Math.max(...D.routes_y1, ...D.routes_full);
  s.addChart(pres.charts.BAR, [
    { name: "Year 1, with launch costs", labels: routes, values: D.routes_y1 },
    { name: "Full year once launched", labels: routes, values: D.routes_full }],
    Object.assign({ x: M, y: 1.85, w: 7.8, h: 4.55, barDir: "bar", barGrouping: "clustered", catAxisOrientation: "maxMin", showValue: true, dataLabelFormatCode: '"$"#,##0"K";-"$"#,##0"K"',
      dataLabelPosition: "outEnd", chartColors: [HEX.grey, HEX.green], valAxisHidden: true, showLegend: true, legendPos: "b", legendFontSize: 11, legendFontFace: "+mn-lt", legendColor: HEX.ink,
      valAxisMinVal: Math.floor((lo - 40) / 50) * 50, valAxisMaxVal: Math.max(50, Math.ceil((hi + 30) / 50) * 50), showTitle: true, title: "Company net profit by sales route, $K", titleFontSize: 12, titleColor: HEX.muted, titleFontFace: "+mn-lt", objectName: "Route profit chart" }, axis));
  const k = [[$(K("0-0-2")), "kept per daily pack at grocery checkout"], [$(K("0-1-1")), "kept per 2-week bottle in the oral-care aisle"], [$(K("0-2-2")), "kept per 30-day pack of sealed pieces in the aisle"]];
  k.forEach(([n, l], i) => {
    txt(s, n, { x: 8.75, y: 1.95 + i * 1.12, w: 4.0, h: 0.55, fontSize: 28, fontFace: "Georgia", color: i === 1 ? C.accent5 : C.text1 });
    txt(s, l, { x: 8.75, y: 2.5 + i * 1.12, w: 4.0, h: 0.4, fontSize: 13 });
  });
  card(s, 8.75, 5.35, 4.03, 1.05, HEX.ivory, "Volume caveat");
  txt(s, `The aisle breaks even at about ${D.aisle_be_vel.toFixed(1)} packs per store per week across ${D.aisle_stores} stores (plan: ${D.aisle_plan_vel.toFixed(1)}). New-route volumes are assumptions: get real figures from buyers.`, { x: 8.9, y: 5.42, w: 3.75, h: 0.95, fontSize: 12 });
  src(s, "Source: Probiotic_Candy_Pricing_Model.xlsx (same company costs in every route; checkout terms from your plan; aisle 40% store margin, 15% trade, $100 slotting per store per item; hard candy, probiotic at 5¢ a piece).");
}

// ---------------------------------------------------------------- 10b carrier
pres.addSection({ title: "Product" });
{
  const s = slide("CONTENT", "Product", "THE CARRIER", "Three dry carriers pass; the pressed lozenge scores best on cost and fit");
  const P = "Pass", F = "Fail", Q = "Test";
  const head = ["Carrier (best version)", "Dry enough for freeze-dried probiotic", "In the mouth a minute or more", "Probiotic avoids heat", "Carrier cost per piece", "Verdict"];
  const rows = [
    ["Sugar-free hard candy (isomalt), probiotic coated on after cooking", "Yes, if sealed (the coat pulls in moisture)", "Yes, about 5–8 minutes", "Yes, added after cooking", $(D.carrier_cost[0], 3), `${P}: ${D.carrier_score[0]}/35`],
    ["Pressed xylitol lozenge, compressed cold", "Yes, kept dry with seal or desiccant", "Yes, about 5 minutes (like BLIS K12)", "Yes, no heat at all", $(D.carrier_cost[1], 3), `${P}: ${D.carrier_score[1]}/35`],
    ["Compressed chewing gum, pressed cold", "Yes, kept dry with seal or desiccant", "Yes, 10–20 minutes chewed", "Yes, no heat at all", $(D.carrier_cost[2], 3), `${P}: ${D.carrier_score[2]}/35`],
    ["Fast-melt tablet", "Yes", "No, seconds", "Yes", "—", F],
    ["Gummy or chewable", "No, too moist", "Partly", "No, cooked and moist", "—", F],
    ["Strip, spray or liquid", "No", "No", "—", "—", F],
  ];
  const vfill = (v) => (v.startsWith(P) ? HEX.hi : v === Q ? HEX.med : HEX.lo);
  const data = [head.map((h) => ({ text: h, options: { bold: true, color: "FFFFFF", fill: { color: HEX.teal }, fontSize: 12 } }))].concat(
    rows.map((r) => r.map((c, ci) => ({ text: c, options: { bold: ci === 0 || ci === 5, fill: { color: ci === 5 ? vfill(c) : "FFFFFF" }, align: ci === 4 || ci === 5 ? "center" : "left" } }))));
  s.addTable(data, { x: M, y: 1.85, w: W - 2 * M, colW: [3.3, 2.35, 2.05, 1.85, 1.25, 1.433], fontSize: 11, fontFace: "Open Sans", rowH: 0.42,
    border: { type: "solid", pt: 0.75, color: HEX.paper }, valign: "middle", margin: 0.06, objectName: "Carrier table" });
  card(s, M, 5.75, W - 2 * M, 0.72, HEX.ivory, "Carrier note");
  txt(s, [{ text: "Pick by test, not by paper  ", options: { bold: true, color: C.text2 } },
    { text: "Make all three: check live counts after 30 and 90 days, time in the mouth and taste. The lozenge is cheapest, never sees heat and releases evenly; candy is the most familiar; gum stays in the mouth longest." }],
    { x: M + 0.2, y: 5.8, w: W - 2 * M - 0.4, h: 0.62, fontSize: 12 });
  src(s, "Carrier cost per good piece includes coating or compression, before probiotic, seal and pack. All three base costs are estimates: replace with quotes. Scores (out of 35) are our judgment across seven factors, in the model's 'Pack scenarios' sheet. BLIS K12 lozenges (NOW Foods) are pressed with xylitol and sucked for about 5 minutes.");
}

// ---------------------------------------------------------------- 10c pack size
{
  const s = slide("CONTENT", "Product", "PACK SIZE", "An airtight bottle with desiccant earns the most; a plain pouch only works for 2 weeks");
  const keys = D.fmt_keys;
  s.addChart(pres.charts.BAR, [
    { name: "Hard candy", labels: D.fmt_labels, values: keys.map((k) => +K("0-" + k).toFixed(2)) },
    { name: "Pressed lozenge", labels: D.fmt_labels, values: keys.map((k) => +K("1-" + k).toFixed(2)) },
    { name: "Compressed gum", labels: D.fmt_labels, values: keys.map((k) => +K("2-" + k).toFixed(2)) }],
    Object.assign({ x: M, y: 1.85, w: 7.8, h: 4.6, barDir: "bar", barGrouping: "clustered", catAxisOrientation: "maxMin", showValue: true, dataLabelFormatCode: '"$"0.00', dataLabelFontSize: 9, catAxisLabelFontSize: 10, barGapWidthPct: 35,
      dataLabelPosition: "outEnd", chartColors: [HEX.gold, HEX.teal, "7FCFC5"], valAxisHidden: true, showLegend: true, legendPos: "b", legendFontSize: 11, legendFontFace: "+mn-lt", legendColor: HEX.ink,
      valAxisMinVal: 0, showTitle: true, title: `What we keep per pack in its home channel, probiotic at ${PRO[1]} a piece`, titleFontSize: 12, titleColor: HEX.muted, titleFontFace: "+mn-lt", objectName: "Keep per pack chart" }, axis));
  const bad = D.fmt_labels.filter((l, i) => !D.fmt_ok[i]);
  const pts = [
    ["Freshness decides the format", `Once opened, the probiotic lasts about ${D.fresh_plain} days in a plain pouch and ${D.fresh_airtight} days in an airtight bottle with desiccant or with each piece sealed. A 30-day pouch goes stale.`],
    ["Probiotic cost bites in big packs", `${PRO[0]} vs ${PRO[PRO.length - 1]} a piece moves what we keep on a sealed 30-day hard-candy pack from ${$(D.keep_lo_hi_30[0])} to ${$(D.keep_lo_hi_30[1])}.`],
    ["The daily pack is a sampler", `It keeps ${$(K("0-0-2"))} at checkout. It works as trial, not as profit.`]];
  pts.forEach(([h, b], i) => {
    txt(s, h, { x: 8.75, y: 1.95 + i * 1.45, w: 4.03, h: 0.35, fontSize: 14, bold: true, color: i === 0 ? C.accent3 : C.text2 });
    txt(s, b, { x: 8.75, y: 2.32 + i * 1.45, w: 4.03, h: 1.05, fontSize: 12 });
  });
  src(s, "Source: pricing model, 'Pack scenarios' sheet. Daily pack in grocery checkout; 2-week and 30-day in the oral-care aisle. One piece a day; shelf prices " + D.prices.map((p) => $(p)).join(" / ") + ".");
}

// ---------------------------------------------------------------- 11 aisle deep dive
pres.addSection({ title: "Plays" });
{
  const s = slide("CONTENT", "Plays", "PLAY 1: LEAD", "The oral-care aisle: a 2-week pack and a 30-day pack beside BioGaia");
  const cols = [
    ["The product", [`2-week bottle with desiccant, 14 pieces: about ${$(LD("0-1-1"))} landed (pressed lozenge ${$(LD("1-1-1"))})`, `30-day airtight bottle with desiccant: about ${$(LD("0-2-1"))} landed (lozenge ${$(LD("1-2-1"))})`, "Sugar-free base (isomalt or xylitol) to match the aisle"]],
    ["The shelf", ["Drug and mass oral care, next to BioGaia Prodentis, ProBiora and TheraBreath", "Second placement in the probiotic supplement set", `${$(D.prices[1])} and ${$(D.prices[2])}: ${$(D.prices[2] / D.days[2])}–${$(D.prices[1] / D.days[1])} a piece, like the leaders`]],
    ["What must be true", [`About ${D.aisle_be_vel.toFixed(1)} packs per store per week to break even across ${D.aisle_stores} stores`, "Repeat buying: a 2-week pack lives on reorders", "A clear daily ritual: \"one after coffee, one after lunch\""]],
  ];
  cols.forEach(([h, items], i) => {
    const x = M + i * 4.13;
    card(s, x, 1.95, 3.85, 4.3, i === 2 ? HEX.ivory : "FFFFFF", `Column ${i + 1}`);
    txt(s, h, { x: x + 0.3, y: 2.15, w: 3.3, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
    txt(s, items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1, paraSpaceAfter: 10 } })), { x: x + 0.3, y: 2.7, w: 3.3, h: 3.4, fontSize: 14 });
  });
  src(s, "Sources: pricing model (landed cost, break-even); Walmart listings for BioGaia, ProBiora and TheraBreath; Spry (xylitol mints) at Target. Sugar-free cost: use the sweetener slider in the model once quotes arrive.");
}

// ---------------------------------------------------------------- 12 second engines
{
  const s = slide("CONTENT", "Plays", "PLAY 2: SECOND ENGINES", "Three second engines: licensing, dental offices, pets");
  const cols = [
    ["License the strain", "BLIS earns most of its revenue business-to-business: 68% in the first half of FY26, through ingredients and royalties, including Probi in the US. A proprietary oral probiotic can go into other brands' lozenges, mints and gum.", "Lowest capital, highest margin"],
    ["Win the dental chair", "BioGaia markets Prodentis as the #1 hygienist-recommended oral probiotic. Hygienist associations now run training on oral probiotics. A recommendation from the chair earns trust and repeat sales.", "Credibility that retail buyers notice"],
    ["Pets, later", "Pet oral care was about $3.0B in 2025, and oral probiotic tablets are forecast to grow faster than the category (7.4% vs 6.5% a year). Probi just added pet rights to its BLIS licence. Needs pet-specific work.", "An adjacency to license, not build"],
  ];
  cols.forEach(([h, b, tag], i) => {
    const x = M + i * 4.13;
    card(s, x, 1.95, 3.85, 4.35, "FFFFFF", `Engine ${i + 1}`);
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 2.15, w: 0.45, h: 0.45, fill: { color: [C.accent5, C.accent1, C.accent2][i] }, line: { color: [C.accent5, C.accent1, C.accent2][i] }, objectName: `Engine marker ${i + 1}` });
    txt(s, h, { x: x + 0.9, y: 2.2, w: 2.8, h: 0.4, fontSize: 17, bold: true, color: C.text2 });
    txt(s, b, { x: x + 0.3, y: 2.85, w: 3.3, h: 2.6, fontSize: 13 });
    txt(s, tag, { x: x + 0.3, y: 5.6, w: 3.3, h: 0.5, fontSize: 13, italic: true, color: C.accent5 });
  });
  src(s, "Sources: NZX: BLIS 1H FY26 and FY26 results; Walmart listing (BioGaia hygienist claim); Canadian Dental Hygienists Association webinar; Mordor Intelligence (pet oral care $2.98B 2025; probiotic tablets 7.4% vs market 6.46% CAGR, 2026–31).");
}

// ---------------------------------------------------------------- 13 candy role
{
  const s = slide("CONTENT", "Plays", "PLAY 3: KEEP THE CANDY", "Checkout becomes the front door to the daily habit");
  const steps = [["Try", `Single daily pack at checkout, ${$(D.prices[0])}, by the coffee register`, HEX.gold], ["Adopt", "2-week pack in the oral-care aisle", HEX.green], ["Stay", "30-day sealed pack by subscription and dental-office reorders", HEX.teal]];
  steps.forEach(([h, b, c], i) => {
    const x = M + i * 4.13;
    s.addShape(pres.shapes.CHEVRON, { x, y: 2.0, w: 3.95, h: 1.15, fill: { color: c }, line: { color: c }, objectName: `Step ${h}` });
    txt(s, h, { x: x + 0.55, y: 2.0, w: 2.9, h: 1.15, fontSize: 26, fontFace: "Georgia", color: i === 0 ? C.text1 : C.background1, valign: "middle" });
    txt(s, b, { x, y: 3.35, w: 3.75, h: 0.9, fontSize: 15 });
  });
  s.addImage({ path: "mintain.jpg", x: M, y: 4.45, w: 2.9, h: 1.93, objectName: "Mintain pack", altText: "Mintain single-candy pack from the original deck" });
  txt(s, [{ text: "What changes on the pack  ", options: { bold: true, color: C.text2 } },
    { text: "Keep the brand you pick from the counter test. Add \"daily oral probiotic\" and a prompt on the single pack (\"Liked it? Get the 2-week pack\"). Judge the checkout pilot by trial and the move up to the 2-week pack, not by its own profit." }],
    { x: 3.75, y: 4.5, w: 9.03, h: 1.8, fontSize: 15 });
  src(s, "Builds on the retail pilot in the checkout collection deck: rotate Mintain, Peel Fresh and Breath Kick through comparable checkout periods.");
}

// ---------------------------------------------------------------- 14 next 90 days
pres.addSection({ title: "Next steps" });
{
  const s = slide("CONTENT", "Next steps", "NEXT 90 DAYS", "Five tests before committing to a category");
  const steps = [["Weeks 1–4", "Buyer and broker calls", "Get real sales per store per week for oral probiotics in drug and mass."],
    ["Weeks 1–6", "Pick the carrier", "Make coated candy and pressed lozenges; test survival, dissolve time and taste. Quote bottles and seals."],
    ["Weeks 4–10", "Side-by-side pilot", "Same stores: checkout daily pack vs aisle 2-week pack. Track units and repeat."],
    ["Weeks 4–12", "Seed 10 dental offices", "Measure hygienist recommendations and reorders."],
    ["Weeks 6–12", "Two licensing talks", "With an ingredient distributor and an oral-care brand."]];
  s.addShape(pres.shapes.LINE, { x: M + 0.25, y: 2.45, w: W - 2 * M - 0.5, h: 0, line: { color: HEX.line, width: 2 }, objectName: "Timeline line" });
  steps.forEach(([when, h, b], i) => {
    const x = M + i * 2.5;
    s.addShape(pres.shapes.OVAL, { x: x + 0.1, y: 2.3, w: 0.3, h: 0.3, fill: { color: C.accent5 }, line: { color: C.accent5 }, objectName: `Milestone ${i + 1}` });
    txt(s, when, { x, y: 1.85, w: 2.3, h: 0.3, fontSize: 12, bold: true, color: C.accent4 });
    txt(s, h, { x, y: 2.85, w: 2.3, h: 0.7, fontSize: 16, bold: true, color: C.text2 });
    txt(s, b, { x, y: 3.6, w: 2.3, h: 1.4, fontSize: 13 });
  });
  card(s, M, 5.35, W - 2 * M, 0.95, HEX.ivory, "Decision rule");
  txt(s, [{ text: "Decision rule  ", options: { bold: true, color: C.text2 } }, { text: `Commit to the aisle if the pilot shows about ${D.aisle_be_vel.toFixed(1)} or more packs per store per week and real repeat buying. Otherwise lead online and in dental offices, and license the strain.` }],
    { x: M + 0.25, y: 5.45, w: W - 2 * M - 0.5, h: 0.8, fontSize: 15 });
  src(s, "Break-even velocity from the pricing model; rerun the model's 'Route plans' with pilot figures.");
}

// ---------------------------------------------------------------- 15 closing
{
  const s = slide("DARK", "Next steps", "RECOMMENDATION", "Sell a daily oral-care habit, not an impulse candy");
  const lines = [["Lead", "2-week pack (bottle with desiccant) in the oral-care aisle, with a second home in the probiotic supplement set"], ["Support", "30-day sealed pack by subscription; dental offices for credibility and reorders"],
    ["Trial", "Single daily pack at checkout, judged by how many move up to the 2-week pack"], ["Engine", "License the strain to oral-care, gum and, later, pet brands"]];
  lines.forEach(([h, b], i) => {
    const y = 2.5 + i * 0.85;
    s.addShape(pres.shapes.LINE, { x: M, y: y - 0.12, w: 9.5, h: 0, line: { color: "33463F", width: 1 }, objectName: `Rule ${i + 1}` });
    txt(s, h, { x: M, y, w: 1.6, h: 0.5, fontSize: 16, bold: true, color: C.accent2 });
    txt(s, b, { x: M + 1.8, y, w: 7.7, h: 0.6, fontSize: 15, color: C.background1 });
  });
  txt(s, "All claims stay at \"better oral health\".", { x: M, y: 6.05, w: 9, h: 0.4, fontSize: 13, italic: true, color: "A9B3AF" });
}

// ---------------------------------------------------------------- 16 sources
{
  const s = slide("CONTENT", "Next steps", "APPENDIX", "Sources");
  const L = ["BioGaia AB, year-end report Jan–Dec 2025 (Cision, Feb 2026) and Q3 2025 report", "BLIS Technologies, NZX announcements: FY25 and FY26 results, 1H FY26 results",
    "Circana via Snack Food & Wholesale Bakery, State of the Industry 2025: mints and gum (52 weeks to 18 May 2025)", "National Confectioners Association via FoodNavigator / ConfectioneryNews (Jan 2026); Food Dive (c-store candy, 2025)",
    "Supermarket News, 'Candy aisle is turning bold and experimental' (impulse price points)", "GMI, Probiotics for Oral Health Market (Oct 2026); DataM and Stratistics MRC oral probiotic estimates",
    "MarketsandMarkets: probiotic supplements market; US oral care market", "Nutrition Business Journal via Nutraceuticals World and New Hope (US supplements 2025; TikTok Shop growth)",
    "Mintel, US Oral Care Market Report 2025; Euromonitor, Oral Care in the US", "Beauty Independent, Trend Hunter, NutraIngredients, Cosmetics Business (oral microbiome brands and #TeethTok)",
    "Mordor Intelligence, Pet Oral Care Products Market (2025)", "Retail listings, Nov 2026: Target, Walmart, Kroger, Fred Meyer and others (prices per piece)",
    "Probiotic_Candy_Pricing_Model.xlsx (route economics, landed costs, break-even)"];
  txt(s, L.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < L.length - 1, paraSpaceAfter: 4 } })), { x: M, y: 1.85, w: W - 2 * M, h: 4.9, fontSize: 13 });
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written");
})();
