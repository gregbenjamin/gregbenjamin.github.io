// NFE 6.0 — worked examples used in the paper and preloaded in the app.
// Financial inputs come from public filings cited in `sources`. Every 0–10 rating and every
// risk severity is the author's illustrative judgement, NOT data; the paper reports how much
// the score moves when those judgements change (Monte Carlo with provenance 'estimated').
// Market conditions are held neutral (m = 0) in all cases to avoid hindsight.

const R = (market, execution, financial, technical, regulatory, governance) => ({ market, execution, financial, technical, regulatory, governance });
const NEUTRAL_MARKET = { marketIndex: 0.5, sectorAttractiveness: 0.5, timingRelevance: 0.5, competitivePosition: 0.5 };

export const CASES = [
  {
    id: 'snowflake-fy2019',
    name: 'Snowflake — FY2019 (year to 31 Jan 2019)',
    profile: 'saas',
    asOf: '2019-01-31',
    stage: { revenue: 96.7e6, ageMonths: 78, totalFunding: 9.2e8, employees: 855, productMaturity: 0.6 },
    metrics: {
      nrr: 180, grossMargin: 46.5, revenuePerEmployee: 113, fcfMargin: -149, topCustomerShare: 17,
      technicalMoat: 8, aiLeverage: 5, productVelocity: 8, competitivePosition: 7, aiResilience: 6,
      executionRating: 7, founderTrack: 8, teamDepth: 7, governance: 7, keyPersonResilience: 7,
    },
    risk: R([0.1, 0.15, 0], [0.15, 0.1, 0.1], [0.3, 0.2, 0.1], [0.05, 0.05, 0.1], [0, 0, 0], [0, 0, 0]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'audited', revenuePerEmployee: 'reported', 'stage.totalFunding': 'estimated', 'stage.productMaturity': 'estimated', risk: 'estimated' },
    notes: [
      'Revenue, gross margin (44.9/96.7), NRR 180% and Capital One share (≈17%) from the S-1.',
      'FCF proxied by operating cash flow (−$144.0M); capital expenditure not deducted.',
      'Employees = 855, the S-1 operating-expense headcount (S&M 551, R&D 164, G&A 140); excludes cost-of-revenue staff, so revenue per employee is an upper bound.',
      'Revenue growth for FY2019 is not in the S-1 annual tables and is left unobserved (coverage shrinkage applies).',
      'Total funding is not stated in the S-1; any value above $50M saturates the stage sub-score.',
    ],
    sources: ['snowflake-s1'],
  },
  {
    id: 'snowflake-fy2020',
    name: 'Snowflake — FY2020 (year to 31 Jan 2020)',
    profile: 'saas',
    asOf: '2020-01-31',
    stage: { revenue: 264.7e6, ageMonths: 90, totalFunding: 1.4e9, employees: 1511, productMaturity: 0.7 },
    metrics: {
      revenueGrowth: 174, nrr: 169, grossMargin: 56.0, revenuePerEmployee: 175, burnMultiple: 1.05, rdIntensity: 39.7,
      fcfMargin: -66.7, runwayMonths: 31.1, topCustomerShare: 11,
      technicalMoat: 8, aiLeverage: 5, productVelocity: 8, competitivePosition: 8, aiResilience: 6,
      executionRating: 8, founderTrack: 8, teamDepth: 8, governance: 7, keyPersonResilience: 7,
    },
    risk: R([0.1, 0.15, 0], [0.1, 0.05, 0.1], [0.2, 0.1, 0.05], [0.05, 0.05, 0.1], [0, 0, 0], [0, 0, 0]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'audited', revenuePerEmployee: 'reported', burnMultiple: 'reported', 'stage.totalFunding': 'estimated', 'stage.productMaturity': 'estimated', risk: 'estimated' },
    notes: [
      'Revenue $264.7M (+174%), gross margin 148.2/264.7 = 56.0%, NRR 169%, R&D $105.2M, Capital One ≈11% (S-1).',
      'FCF proxied by operating cash flow (−$176.6M). Runway = $457.6M cash and investments ÷ ($176.6M/12).',
      'Burn multiple = $176.6M ÷ $168.0M revenue added (revenue used as an ARR proxy).',
      'Employees = 1,511 operating-expense headcount (S&M 989, R&D 311, G&A 211).',
    ],
    sources: ['snowflake-s1'],
  },
  {
    id: 'snowflake-fy2021',
    name: 'Snowflake — FY2021 (year to 31 Jan 2021, post-IPO)',
    profile: 'saas',
    asOf: '2021-01-31',
    stage: { revenue: 592.0e6, ageMonths: 102, totalFunding: 4.8e9, employees: 2000, productMaturity: 0.8 },
    metrics: {
      revenueGrowth: 124, nrr: 168, grossMargin: 65, burnMultiple: 0.26, fcfMargin: -14.5, runwayMonths: 120,
      technicalMoat: 8, aiLeverage: 5, productVelocity: 8, competitivePosition: 8, aiResilience: 6,
      executionRating: 8, founderTrack: 8, teamDepth: 8, governance: 8, keyPersonResilience: 8,
    },
    risk: R([0.1, 0.15, 0], [0.05, 0, 0.05], [0, 0.05, 0], [0.05, 0.05, 0.1], [0, 0, 0], [0, 0, 0]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'audited', 'stage.employees': 'estimated', 'stage.totalFunding': 'estimated', 'stage.productMaturity': 'estimated', risk: 'estimated' },
    notes: [
      'Revenue $592.0M (+124%), NRR 168%, FCF −$85.7M (−14%), product gross margin 65% GAAP (Q4 FY2021 release).',
      'Gross margin uses the product line (GAAP), the only margin verified for this paper.',
      'Runway capped at 120 months: IPO proceeds to the company were $3.25B before expenses (424B4) against −$85.7M FCF.',
      'Employee count not verified for this paper; any value ≥ 500 saturates the stage sub-score, and revenue per employee is left unobserved.',
    ],
    sources: ['snowflake-fy21', 'snowflake-424b4'],
  },
  {
    id: 'figma-fy2024',
    name: 'Figma — FY2024 (pre-IPO)',
    profile: 'saas',
    asOf: '2024-12-31',
    stage: { revenue: 749.0e6, ageMonths: 146, totalFunding: 3.3e8, employees: 1646, productMaturity: 0.9 },
    metrics: {
      revenueGrowth: 48, nrr: 134, grossMargin: 88, revenuePerEmployee: 455, burnMultiple: 0.28, fcfMargin: -9.1, runwayMonths: 120,
      technicalMoat: 8, aiLeverage: 6, productVelocity: 8, competitivePosition: 8, aiResilience: 5,
      executionRating: 8, founderTrack: 8, teamDepth: 8, governance: 8, keyPersonResilience: 7,
    },
    risk: R([0.05, 0.2, 0.3], [0.05, 0, 0.1], [0, 0, 0], [0, 0.05, 0.1], [0.05, 0.1, 0.05], [0, 0, 0.1]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'audited', revenuePerEmployee: 'reported', burnMultiple: 'reported', 'stage.totalFunding': 'estimated', 'stage.productMaturity': 'estimated', risk: 'estimated' },
    notes: [
      'Revenue $749.0M (+48%), NDR 134%, gross margin ≈88% (sum of 2024 quarterly gross profit / revenue), cash and marketable securities ≈$1.46B (S-1/A).',
      'GAAP free cash flow −$68.2M (−9.1%) reflects ≈$249M of Adobe-merger transaction costs and related taxes; adjusted FCF was $181.3M (24.2%). The GAAP figure is used.',
      'Revenue per employee uses 1,646 staff at 31 March 2025 (S-1/A), a slight date mismatch.',
      'The AI-substitution risk (0.4) reflects 2025–26 investor concern about generative design tools; it is a judgement, not data.',
    ],
    sources: ['figma-s1a'],
  },
  {
    id: 'theranos-face-value',
    name: 'Theranos — 2014, claims taken at face value',
    profile: 'general',
    asOf: '2014-12-31',
    stage: { revenue: 100e6, ageMonths: 138, totalFunding: 7.0e8, employees: 800, productMaturity: 0.7 },
    metrics: {
      revenueGrowth: 100, grossMargin: 60, rdIntensity: 25,
      technicalMoat: 9, aiLeverage: 5, productVelocity: 7, competitivePosition: 8, aiResilience: 8,
      executionRating: 7, runwayMonths: 60, founderTrack: 7, teamDepth: 6, governance: 6, keyPersonResilience: 3,
    },
    risk: R([0, 0.05, 0], [0.2, 0.2, 0.4], [0.1, 0.2, 0], [0.2, 0.1, 0], [0.3, 0.2, 0], [0.1, 0.1, 0.1]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'estimated', risk: 'estimated' },
    notes: [
      'Scenario A: the inputs an investor would have entered by accepting management claims (the SEC alleges Theranos told investors it would generate more than $100M revenue in 2014).',
      'All operating metrics here are hypothetical claims, not facts.',
    ],
    sources: ['sec-theranos'],
  },
  {
    id: 'theranos-red-flags',
    name: 'Theranos — 2014, observable red flags scored',
    profile: 'general',
    asOf: '2014-12-31',
    stage: { revenue: 100e6, ageMonths: 138, totalFunding: 7.0e8, employees: 800, productMaturity: 0.3 },
    metrics: {
      revenueGrowth: 100, grossMargin: 60, rdIntensity: 25,
      technicalMoat: 5, aiLeverage: 5, productVelocity: 4, competitivePosition: 5, aiResilience: 8,
      executionRating: 4, runwayMonths: 60, founderTrack: 4, teamDepth: 4, governance: 2, keyPersonResilience: 2,
    },
    risk: R([0, 0.05, 0], [0.4, 0.4, 0.6], [0.1, 0.2, 0], [0.5, 0.1, 0], [0.5, 0.2, 0], [0.8, 0.7, 0.6]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'estimated', risk: 'estimated' },
    notes: [
      'Scenario B: same revenue claims, but the analyst scores facts that were observable before 2015: no peer-reviewed validation of the core device, refusal of independent verification, a board without laboratory-medicine expertise, and founder voting control.',
      'This is the scenario that tests the framework ex ante; it uses no information revealed after 2015.',
    ],
    sources: ['sec-theranos'],
  },
  {
    id: 'theranos-ex-post',
    name: 'Theranos — 2014, facts established later (SEC 2018)',
    profile: 'general',
    asOf: '2014-12-31',
    stage: { revenue: 0.1e6, ageMonths: 138, totalFunding: 7.0e8, employees: 800, productMaturity: 0.1 },
    metrics: {
      technicalMoat: 1, aiLeverage: 5, productVelocity: 2, competitivePosition: 2, aiResilience: 8,
      executionRating: 1, founderTrack: 2, teamDepth: 3, governance: 0, keyPersonResilience: 1,
    },
    risk: R([0.2, 0.1, 0], [0.8, 0.9, 0.9], [0.6, 0.5, 0.6], [0.9, 0.2, 0], [0.9, 0.3, 0], [1.0, 0.9, 0.9]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'audited', risk: 'reported' },
    notes: [
      'Scenario C: revenue of "a little more than $100,000" in 2014 per the SEC; claims about the device and Department of Defense deployment were false.',
      'A governance severity of 1.0 ("claims not independently verified" proven false) triggers the veto property (Proposition 5): the risk-adjusted base is 0.',
      'This scenario is hindsight and is shown only to illustrate the veto; it is not evidence of predictive power.',
    ],
    sources: ['sec-theranos'],
  },
  {
    id: 'ai-native-hypothetical',
    name: 'Hypothetical AI-native application company (not a real firm)',
    profile: 'ai',
    asOf: '2026-12-31',
    stage: { revenue: 40e6, ageMonths: 30, totalFunding: 1.2e8, employees: 45, productMaturity: 0.5 },
    metrics: {
      revenueGrowth: 250, nrr: 125, grossChurn: 25, grossMargin: 52, revenuePerEmployee: 890, burnMultiple: 0.8, rdIntensity: 35,
      fcfMargin: -20, runwayMonths: 30, ltvToCac: 3.5, topCustomerShare: 8,
      technicalMoat: 4, aiLeverage: 9, productVelocity: 9, competitivePosition: 6, aiResilience: 3,
      executionRating: 7, founderTrack: 7, teamDepth: 5, governance: 6, keyPersonResilience: 4,
    },
    risk: R([0.3, 0.4, 0.5], [0.2, 0.1, 0.4], [0.1, 0.05, 0.1], [0.2, 0.2, 0.6], [0.1, 0.2, 0.3], [0.05, 0.1, 0]),
    market: NEUTRAL_MARKET,
    provenance: { default: 'reported', risk: 'estimated' },
    notes: [
      'Synthetic profile constructed to illustrate the AI-native pattern: very high revenue per employee and growth, lower gross margin (inference in COGS), high gross churn and a dependence on third-party foundation models.',
    ],
    sources: [],
  },
];

// Firms used in the multicollinearity discussion (Section 8.2). Only operational and financial
// inputs are needed; everything else is left unobserved.
export const COLLINEARITY_FIRMS = [
  {
    id: 'datadog-fy2024',
    name: 'Datadog — FY2024',
    profile: 'saas',
    stage: { revenue: 2684.3e6, ageMonths: 180, totalFunding: 1.5e8, employees: 6500, productMaturity: 0.9 },
    metrics: { revenueGrowth: 26, nrr: 118, grossMargin: 81, revenuePerEmployee: 413, burnMultiple: 0, fcfMargin: 29, runwayMonths: 120 },
    notes: ['Revenue $2,684.3M (+26%), GAAP gross margin 81%, GAAP operating margin 2%, FCF $775.1M (29%) (Q4 FY2024 release); ≈6,500 employees (10-K); trailing-12-month NRR "high 110s" (Q4 2024 call), entered as 118.'],
    sources: ['datadog-q4-2024', 'datadog-10k-2024', 'datadog-call-q4-2024'],
  },
  {
    id: 'freshworks-fy2024',
    name: 'Freshworks — FY2024',
    profile: 'saas',
    stage: { revenue: 720.4e6, ageMonths: 170, totalFunding: 4.8e8, employees: 4400, productMaturity: 0.85 },
    metrics: { revenueGrowth: 21, nrr: 103, grossMargin: 84.3, revenuePerEmployee: 164, burnMultiple: 0, fcfMargin: 21.3, runwayMonths: 120 },
    notes: ['Revenue $720.4M (+21%), GAAP gross margin 84.3%, GAAP operating margin −19.2%, adjusted FCF $153.3M (21.3%), Q4 net dollar retention 103% (FY2024 release); ≈4,400 employees (10-K).'],
    sources: ['freshworks-q4-2024', 'freshworks-10k-2024'],
  },
];

export const findCase = (id) => CASES.find((c) => c.id === id);

// ---------------------------------------------------------------- public-company case (Section 9)
// NVIDIA as of 18 December 2026. Financial facts: Q3 FY2027 release (17 Nov 2026), Form 10-Q for the
// quarter ended 25 Oct 2026, NT 10-Q (4 Dec 2026), 8-K (23 Nov 2026), FY2026 release (25 Feb 2026).
// Every rating, base-risk severity and controversy parameter (p, s, e) is the authors' judgement.
export const PUBLIC_CASES = [
  {
    id: 'nvidia-2026-12',
    name: 'NVIDIA — 18 December 2026',
    profile: 'semis',
    asOf: '2026-12-18',
    stage: { revenue: 361.8e9, ageMonths: 404, totalFunding: 1e9, employees: 36000, productMaturity: 0.95 },
    metrics: {
      revenueGrowth: 98.7, grossMargin: 74.8, fcfMargin: 38.7, burnMultiple: 0, runwayMonths: 120, debtToEquity: 0.12, topCustomerShare: 14,
      technicalMoat: 9, aiLeverage: 10, productVelocity: 9, competitivePosition: 9, aiResilience: 9,
      executionRating: 9, founderTrack: 9, teamDepth: 7, governance: 7, keyPersonResilience: 4,
    },
    // Ratings and base severities describe the firm ABSENT the dated controversies listed below
    // (no double counting): structural founder dependence, customer concentration, AI-capex cyclicality,
    // custom-silicon competition, foundry dependence and the export-control regime are base risks;
    // the 2026 investigation, control weaknesses and litigation enter only through the overlay.
    risk: R([0.3, 0.3, 0.05], [0.1, 0.05, 0.4], [0.05, 0.3, 0], [0.05, 0.1, 0.2], [0.2, 0.3, 0.1], [0, 0.05, 0]),
    market: NEUTRAL_MARKET,
    customerSharesPct: [14, 11, 11],
    provenance: { default: 'audited', 'stage.employees': 'estimated', 'stage.productMaturity': 'estimated', risk: 'estimated' },
    controversies: [
      { id: 'ceo-investigation', title: 'Independent board investigation of the CEO’s relationship with a former Megaspeed executive; CEO resigned 11 Nov and was reinstated 22 Nov 2026', dimension: 'governance', evidence: 'admitted', p: 0.35, severity: 0.25, exposure: 1, date: '2026-11-08', status: 'open' },
      { id: 'material-weakness', title: 'Material weaknesses in internal control (tone at the top; unreported relationships); FY2026 ICFR opinion no longer to be relied on; late 10-Q (NT 10-Q)', dimension: 'governance', evidence: 'admitted', p: 0.6, severity: 0.1, exposure: 1, date: '2026-12-04', status: 'open' },
      { id: 'export-control', title: 'Possible export-control violations (Taiwan deliveries to one customer); DOJ and Commerce criminal probe of Megaspeed; fines "reasonably possible and could be material"', dimension: 'regulatory', evidence: 'admitted', p: 0.5, severity: 0.08, exposure: 1, date: '2026-12-04', status: 'open' },
      { id: 'securities-litigation', title: 'Securities class action (Lynn v. NVIDIA, Section 11) and multiple derivative suits; SEC and DOJ investigating related matters', dimension: 'financial', evidence: 'charged', p: 0.5, severity: 0.03, exposure: 1, date: '2026-11-15', status: 'open' },
      { id: 'china-h200', title: 'Company stopped H200 shipments to China (Nov 2026); China was $11.05B (9.5%) of Q3 revenue; Q4 outlook assumes no China data-center compute revenue', dimension: 'market', evidence: 'admitted', p: 0.8, severity: 0.6, exposure: 0.095, date: '2026-11-17', status: 'open' },
      { id: 'board-independence', title: 'Critics question board independence after reinstatement following government intervention', dimension: 'governance', evidence: 'corroborated', p: 0.4, severity: 0.1, exposure: 1, date: '2026-11-24', status: 'open' },
      { id: 'ecosystem-financing', title: 'Ecosystem financing exposure: $114B equity investments, $20B further commitments, $390B supply and capacity commitments, guarantee for a customer affiliate', dimension: 'financial', evidence: 'admitted', p: 0.25, severity: 0.15, exposure: 0.4, date: '2026-10-25', status: 'open' },
    ],
    valuation: {
      // Enterprise value (USD bn): market cap 3,400 − cash 29.1 − marketable debt securities 24.4
      // − marketable equity securities 44.2 + long-term debt 32.4 = 3,334.7.
      ev: 3334.7,
      // FCF run-rate: nine-month FY2027 FCF $113.7B × 4/3.
      fcf0: 151.6,
      wacc: 0.10, gT: 0.03, years: 10,
      eventLossPricedIn: true,
      // Illustrative scenarios (authors' assumptions, not forecasts): 10-year FCF CAGR.
      scenarios: [
        { name: 'Bull: AI build-out continues', p: 0.25, g: 0.18 },
        { name: 'Base: growth normalises', p: 0.5, g: 0.08 },
        { name: 'Bear: capex digestion and share loss', p: 0.25, g: -0.05 },
      ],
    },
    notes: [
      'TTM revenue $361.8B = nine months FY2027 $293.7B + Q4 FY2026 $68.1B. Growth 98.7% = nine-month FY2027 vs nine-month FY2026 ($147.8B).',
      'Gross margin 74.8% GAAP (Q3 FY2027). FCF margin 38.7% = $113.7B / $293.7B (nine months). Debt/equity = $32.4B / $266.7B.',
      'Largest direct customer 14% of Q3 revenue; three customers at 14%, 11%, 11%.',
      'Market capitalisation $3.40T at the 18 Dec 2026 close ($141.22).',
      'Employee count not verified for this paper; any value ≥ 500 saturates the stage sub-score.',
    ],
    sources: ['nvda-q3fy27', 'nvda-10q-q3fy27', 'nvda-nt10q', 'nvda-8k-nov23', 'nvda-fy26', 'ap-nvda-scandal', 'nvda-mktcap'],
  },
];
