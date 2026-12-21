// NFE 6.0 — metric catalog, industry profiles and risk taxonomy.
// Every anchor below is a prior, not an estimate. Recalibrate on your own data
// (see validate.js and Section 7 of the paper) before using scores for decisions.

export const COMPONENTS = ['innovation', 'market', 'operational', 'financial', 'leadership'];

export const COMPONENT_LABELS = {
  innovation: 'Innovation & Technology',
  market: 'Market Dynamics',
  operational: 'Operational Excellence',
  financial: 'Financial Health',
  leadership: 'Leadership & Governance',
};

// kind:
//   'logistic'    u = σ(dir·(x − mid)/scale)
//   'loglogistic' u = σ(dir·(ln x − ln mid)/scale), x > 0
//   'growth'      u = σ(dir·(ln(1+x/100) − ln(1+mid/100))/scale), x > −100
//   'rating'      u = x/10 (0–10 analyst rating), or 1 − x/10 when dir = −1
// noise: 'mult' (strictly positive quantity, lognormal error) or 'add' (signed, normal error)
export const METRICS = [
  // Innovation & Technology
  { id: 'rdIntensity', component: 'innovation', label: 'R&D spend (% of revenue)', unit: '%', kind: 'logistic', mid: 20, scale: 8, dir: 1, weight: 0.25, noise: 'add', noiseBase: 10,
    help: 'Research and development expense divided by revenue.' },
  { id: 'technicalMoat', component: 'innovation', label: 'Technical moat (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.30,
    help: 'How long a well-funded competitor would need to replicate the core technology. 10 = several years even with modern AI tooling.' },
  { id: 'aiLeverage', component: 'innovation', label: 'AI leverage (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.25,
    help: 'Does AI make this product more valuable or cheaper to deliver (high) rather than commoditize it (low)?' },
  { id: 'productVelocity', component: 'innovation', label: 'Product velocity (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.20,
    help: 'Cadence and quality of shipped product improvements over the last four quarters.' },

  // Market Dynamics
  { id: 'revenueGrowth', component: 'market', label: 'Revenue growth (YoY %)', unit: '%', kind: 'growth', mid: 40, scale: 0.35, dir: 1, weight: 0.30, noise: 'add', noiseBase: 10,
    help: 'Year-over-year revenue growth. Scored on ln(1+g) so 200% → 300% matters less than 0% → 100%.' },
  { id: 'nrr', component: 'market', label: 'Net revenue retention (%)', unit: '%', kind: 'logistic', mid: 110, scale: 10, dir: 1, weight: 0.25, noise: 'add', noiseBase: 10,
    help: 'Revenue this year from customers who existed a year ago, divided by their revenue a year ago.' },
  { id: 'grossChurn', component: 'market', label: 'Gross revenue churn (annual %)', unit: '%', kind: 'logistic', mid: 12, scale: 5, dir: -1, weight: 0.15, noise: 'add', noiseBase: 5,
    help: 'Annual revenue lost from cancellations and downgrades, before expansion.' },
  { id: 'competitivePosition', component: 'market', label: 'Competitive position (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.15,
    help: 'Share and momentum against named competitors.' },
  { id: 'aiResilience', component: 'market', label: 'Resilience to AI substitution (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.15,
    help: 'How hard it is for AI agents or foundation-model vendors to do the job this product is bought for. 10 = proprietary data, workflow lock-in or regulatory moat.' },

  // Operational Excellence
  { id: 'grossMargin', component: 'operational', label: 'Gross margin (%)', unit: '%', kind: 'logistic', mid: 70, scale: 8, dir: 1, weight: 0.30, noise: 'add', noiseBase: 5,
    help: 'Gross profit over revenue, including inference and hosting cost for AI products.' },
  { id: 'revenuePerEmployee', component: 'operational', label: 'Revenue per employee ($k)', unit: '$k', kind: 'loglogistic', mid: 250, scale: 0.5, dir: 1, weight: 0.20, noise: 'mult',
    help: 'Annual revenue divided by full-time employees, in thousands of dollars.' },
  { id: 'burnMultiple', component: 'operational', label: 'Burn multiple (x)', unit: 'x', kind: 'loglogistic', mid: 1.5, scale: 0.5, dir: -1, weight: 0.25, noise: 'mult',
    help: 'Net cash burn divided by net new ARR. Enter 0 or less if the company generates cash.' },
  { id: 'executionRating', component: 'operational', label: 'Execution record (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.25,
    help: 'Share of stated milestones hit on time over the last eight quarters.' },

  // Financial Health
  { id: 'runwayMonths', component: 'financial', label: 'Cash runway (months)', unit: 'months', kind: 'loglogistic', mid: 18, scale: 0.5, dir: 1, weight: 0.25, noise: 'mult',
    help: 'Cash divided by monthly net burn. Enter 120 if the company is cash-flow positive.' },
  { id: 'fcfMargin', component: 'financial', label: 'Free-cash-flow margin (%)', unit: '%', kind: 'logistic', mid: 0, scale: 15, dir: 1, weight: 0.30, noise: 'add', noiseBase: 10,
    help: 'Operating cash flow minus capital expenditure, over revenue.' },
  { id: 'ltvToCac', component: 'financial', label: 'LTV / CAC (x)', unit: 'x', kind: 'loglogistic', mid: 3, scale: 0.5, dir: 1, weight: 0.20, noise: 'mult',
    help: 'Lifetime gross-margin value of a customer over the cost to acquire one.' },
  { id: 'topCustomerShare', component: 'financial', label: 'Largest customer (% of revenue)', unit: '%', kind: 'logistic', mid: 15, scale: 6, dir: -1, weight: 0.10, noise: 'add', noiseBase: 5,
    help: 'Revenue share of the single largest customer.' },
  { id: 'debtToEquity', component: 'financial', label: 'Debt / equity (x)', unit: 'x', kind: 'logistic', mid: 1, scale: 0.4, dir: -1, weight: 0.15, noise: 'add', noiseBase: 0.3,
    help: 'Interest-bearing debt over book equity.' },

  // Leadership & Governance
  { id: 'founderTrack', component: 'leadership', label: 'Leadership track record (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.30,
    help: 'Prior outcomes and domain depth of the CEO and founders.' },
  { id: 'teamDepth', component: 'leadership', label: 'Team depth (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.25,
    help: 'Coverage of key functions by experienced leaders; bench strength.' },
  { id: 'governance', component: 'leadership', label: 'Governance quality (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.30,
    help: 'Independent board, audited financials, internal controls, willingness to submit claims to outside verification.' },
  { id: 'keyPersonResilience', component: 'leadership', label: 'Key-person resilience (0–10)', unit: 'rating', kind: 'rating', dir: 1, weight: 0.15,
    help: 'How well the company would function if its most important leader left.' },
];

// Industry profiles override metric anchors (mid/scale/weight) and stage normalizers.
export const PROFILES = {
  saas: { label: 'Software / SaaS', overrides: {} },
  ai: {
    label: 'AI-native software',
    overrides: {
      grossMargin: { mid: 55 }, // inference cost sits in COGS
      revenueGrowth: { mid: 80 },
      revenuePerEmployee: { mid: 500 },
      rdIntensity: { mid: 30 },
    },
  },
  fintech: {
    label: 'Fintech / payments',
    overrides: {
      grossMargin: { mid: 50, scale: 10 },
      revenueGrowth: { mid: 30 },
      nrr: { mid: 105 },
      rdIntensity: { mid: 15 },
    },
  },
  semis: {
    label: 'Semiconductors / AI infrastructure (large cap)',
    overrides: {
      grossMargin: { mid: 55, scale: 8 },
      revenueGrowth: { mid: 15, scale: 0.3 },
      rdIntensity: { mid: 18, scale: 6 },
      revenuePerEmployee: { mid: 600 },
      fcfMargin: { mid: 15, scale: 12 },
      topCustomerShare: { mid: 10, scale: 4 },
    },
    stageNorms: { revenue: 1e9 },
  },
  general: {
    label: 'General company',
    overrides: {
      grossMargin: { mid: 40, scale: 10 },
      revenueGrowth: { mid: 15, scale: 0.25 },
      nrr: { mid: 100, scale: 8 },
      rdIntensity: { mid: 5, scale: 3 },
      revenuePerEmployee: { mid: 300 },
    },
    stageNorms: { revenue: 500e6 },
  },
};

// Risk taxonomy: six dimensions × three sub-factors. Each severity r ∈ [0, 1] measures risk IN EXCESS of a
// typical peer at the same stage: 0 = no more than typical, 1 = existential / certain to materialise.
// alpha_k is the transmission elasticity of dimension k (see Definition 6 in the paper).
export const RISK_DIMENSIONS = [
  { id: 'market', label: 'Market', alpha: 0.2, factors: ['Demand volatility', 'Competitive intensity', 'AI substitution threat'] },
  { id: 'execution', label: 'Execution', alpha: 0.2, factors: ['Plan complexity', 'Delivery-record gap', 'Key-person dependency'] },
  { id: 'financial', label: 'Financial', alpha: 0.25, factors: ['Refinancing need', 'Revenue concentration', 'Liquidity'] },
  { id: 'technical', label: 'Technical', alpha: 0.15, factors: ['Technical debt', 'Security exposure', 'Model / platform dependency'] },
  { id: 'regulatory', label: 'Regulatory', alpha: 0.1, factors: ['Compliance gaps', 'Regulatory change', 'AI governance obligations'] },
  { id: 'governance', label: 'Governance & integrity', alpha: 1.0, factors: ['Claims not independently verified', 'Weak board oversight', 'Control or related-party concerns'] },
];

export function resolveMetrics(profileId = 'saas') {
  const profile = PROFILES[profileId] ?? PROFILES.saas;
  return METRICS.map((m) => ({ ...m, ...(profile.overrides[m.id] ?? {}) }));
}
