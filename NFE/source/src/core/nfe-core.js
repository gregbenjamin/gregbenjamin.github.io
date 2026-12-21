// NFE 6.0 — Net Future Expectations scoring engine.
// Pure, deterministic, dependency-free ES module. Runs in browsers, Node and Electron.
// Equation numbers refer to the NFE 6.0 paper.

import { COMPONENTS, RISK_DIMENSIONS, PROFILES, resolveMetrics } from './profiles.js';

export const VERSION = '6.0.0';
export const NEUTRAL = 50; // prior component score when a metric is unobserved (Eq. 9)
export const DEFAULTS = Object.freeze({ p: 0.5, kappa: 0.5, eps: 1e-6 });

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sigmoid = (z) => 1 / (1 + Math.exp(-z));
export const logit = (q) => Math.log(q / (1 - q));
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

// ---------- Stage score (Eq. 2–3) ----------
export const STAGE = Object.freeze({
  weights: { revenue: 0.35, ageMonths: 0.15, totalFunding: 0.20, employees: 0.15, productMaturity: 0.15 },
  norms: { revenue: 100e6, ageMonths: 120, totalFunding: 50e6, employees: 500 },
  exps: { revenue: 0.5, ageMonths: 0.8, totalFunding: 0.6, employees: 0.8 },
});

export function stageScore(firm, profileId = 'saas') {
  const norms = { ...STAGE.norms, ...(PROFILES[profileId]?.stageNorms ?? {}) };
  const sub = {};
  for (const k of ['revenue', 'ageMonths', 'totalFunding', 'employees']) {
    const x = Math.max(0, Number(firm[k]) || 0);
    sub[k] = 100 * Math.min(1, Math.pow(x / norms[k], STAGE.exps[k]));
  }
  sub.productMaturity = 100 * clamp(Number(firm.productMaturity) || 0, 0, 1);
  let S = 0;
  for (const [k, w] of Object.entries(STAGE.weights)) S += w * sub[k];
  return { S: clamp(S, 0, 100), sub };
}

// ---------- Stage-adaptive weights (Eq. 4–5) ----------
export const RAW_LAMBDA = Object.freeze({
  innovation: (S) => 0.5 * Math.exp(-0.01 * S) + 0.1,
  market: (S) => 0.2 + 0.3 * (1 - Math.exp(-0.02 * S)),
  operational: (S) => 0.1 + 0.4 * Math.pow(S / 100, 1.5),
  financial: (S) => 0.05 + 0.45 * Math.pow(S / 100, 2),
  leadership: (S) => 0.15 + 0.05 * Math.sin((Math.PI * S) / 100),
});

export function stageWeights(S) {
  const s = clamp(S, 0, 100);
  const raw = Object.fromEntries(COMPONENTS.map((c) => [c, RAW_LAMBDA[c](s)]));
  const total = COMPONENTS.reduce((a, c) => a + raw[c], 0); // Λ(S) ≥ 1.1 > 0 (Proposition 2)
  return { raw, total, w: Object.fromEntries(COMPONENTS.map((c) => [c, raw[c] / total])) };
}

// ---------- Metric transform (Eq. 6) ----------
export function transform(x, m) {
  if (!isNum(x)) return null;
  const dir = m.dir ?? 1;
  switch (m.kind) {
    case 'rating':
      return dir > 0 ? clamp(x / 10, 0, 1) : clamp(1 - x / 10, 0, 1);
    case 'logistic':
      return sigmoid((dir * (x - m.mid)) / m.scale);
    case 'loglogistic':
      if (x <= 0) return dir > 0 ? 0 : 1; // e.g. burn multiple ≤ 0 means cash-generative
      return sigmoid((dir * (Math.log(x) - Math.log(m.mid))) / m.scale);
    case 'growth': {
      const g = Math.max(x, -99.9);
      return sigmoid((dir * (Math.log1p(g / 100) - Math.log1p(m.mid / 100))) / m.scale);
    }
    default:
      throw new Error(`Unknown metric kind: ${m.kind}`);
  }
}

// ---------- Component scores: weighted power mean + coverage shrinkage (Eq. 7–9) ----------
export function powerMean(us, ws, p) {
  const W = ws.reduce((a, b) => a + b, 0);
  if (W <= 0) return null;
  if (p === 0) return Math.exp(us.reduce((a, u, i) => a + ws[i] * Math.log(Math.max(u, 1e-12)), 0) / W);
  return Math.pow(us.reduce((a, u, i) => a + ws[i] * Math.pow(u, p), 0) / W, 1 / p);
}

export function componentScores(values, profileId = 'saas', p = DEFAULTS.p) {
  const metrics = resolveMetrics(profileId);
  const out = {};
  for (const c of COMPONENTS) {
    const ms = metrics.filter((m) => m.component === c);
    const totalW = ms.reduce((a, m) => a + m.weight, 0);
    const obs = [];
    for (const m of ms) {
      const u = transform(values[m.id], m);
      if (u !== null) obs.push({ id: m.id, u, w: m.weight });
    }
    const coverage = obs.reduce((a, o) => a + o.w, 0) / totalW; // Q_i
    const raw = obs.length ? 100 * powerMean(obs.map((o) => o.u), obs.map((o) => o.w), p) : NEUTRAL;
    const shrunk = coverage * raw + (1 - coverage) * NEUTRAL; // C'_i
    out[c] = { raw, coverage, score: shrunk, metrics: obs };
  }
  return out;
}

// ---------- Risk: survival product (Eq. 10–11) ----------
export const DEFAULT_SEVERITY = 0; // an unassessed factor is treated as typical for peers (no excess risk)

export function riskFactor(risk = {}) {
  const dims = {};
  let logSurvival = 0;
  for (const d of RISK_DIMENSIONS) {
    const rs = (risk[d.id] ?? d.factors.map(() => DEFAULT_SEVERITY)).map((r) => clamp(Number(r) || 0, 0, 1));
    const logSafe = rs.reduce((a, r) => a + Math.log(Math.max(1 - r, 0)), 0) / rs.length;
    const R = 1 - Math.exp(logSafe); // geometric-mean safety complement
    dims[d.id] = R;
    logSurvival += d.alpha * Math.log(Math.max(1 - R, 0));
  }
  const survival = Math.exp(logSurvival); // −Infinity → 0 when any severity is 1
  return { RF: 1 - survival, survival, dims };
}

// ---------- Market adjustment in log-odds space (Eq. 12) ----------
export function marketShift(mkt = {}) {
  const f = ['marketIndex', 'sectorAttractiveness', 'timingRelevance', 'competitivePosition'].map((k) =>
    clamp(isNum(mkt[k]) ? mkt[k] : 0.5, 0, 1)
  );
  return 2 * Math.pow(f.reduce((a, b) => a * b, 1), 0.25) - 1; // m ∈ [−1, 1], 0 when all = 0.5
}

// ---------- Master equation (Eq. 13) ----------
export function combine({ weights, comps, survival, m, kappa = DEFAULTS.kappa, eps = DEFAULTS.eps }) {
  const B = COMPONENTS.reduce((a, c) => a + weights[c] * comps[c], 0);
  const Br = B * survival;
  const q = clamp(Br / 100, eps, 1 - eps);
  return { B, Br, nfe: 100 * sigmoid(logit(q) + kappa * m) };
}

// Rating bands. NFE = 50 is the reference point: every observed metric at its profile anchor,
// no excess risk and neutral market conditions (Proposition 4).
export const RATING_BANDS = Object.freeze([
  { min: 75, label: 'Exceptional' },
  { min: 60, label: 'Strong' },
  { min: 50, label: 'Sound' },
  { min: 40, label: 'Watch' },
  { min: 25, label: 'Weak' },
  { min: -Infinity, label: 'High risk' },
]);

export function rating(nfe) {
  return RATING_BANDS.find((b) => nfe >= b.min).label;
}

export function evaluate(firm, opts = {}) {
  const profileId = firm.profile ?? 'saas';
  const p = opts.p ?? DEFAULTS.p;
  const kappa = opts.kappa ?? DEFAULTS.kappa;
  const stage = stageScore(firm.stage ?? {}, profileId);
  const weights = stageWeights(stage.S);
  const components = componentScores(firm.metrics ?? {}, profileId, p);
  const comps = Object.fromEntries(COMPONENTS.map((c) => [c, components[c].score]));
  const risk = riskFactor(firm.risk);
  const m = marketShift(firm.market);
  const core = combine({ weights: weights.w, comps, survival: risk.survival, m, kappa });
  return {
    version: VERSION,
    profile: profileId,
    nfe: core.nfe,
    rating: rating(core.nfe),
    base: core.B,
    riskAdjusted: core.Br,
    stage,
    weights,
    components,
    risk,
    marketShift: m,
    kappa,
  };
}

// ---------- Exact Shapley attribution over the five components (Eq. 15) ----------
export function shapley(result) {
  const n = COMPONENTS.length;
  const fact = [1, 1, 2, 6, 24, 120];
  const val = (mask) => {
    const comps = Object.fromEntries(COMPONENTS.map((c, i) => [c, mask & (1 << i) ? result.components[c].score : NEUTRAL]));
    return combine({ weights: result.weights.w, comps, survival: result.risk.survival, m: result.marketShift, kappa: result.kappa }).nfe;
  };
  const v = new Array(1 << n).fill(0).map((_, mask) => val(mask));
  const phi = {};
  COMPONENTS.forEach((c, i) => {
    let s = 0;
    for (let mask = 0; mask < 1 << n; mask++) {
      if (mask & (1 << i)) continue;
      const k = popcount(mask);
      s += ((fact[k] * fact[n - k - 1]) / fact[n]) * (v[mask | (1 << i)] - v[mask]);
    }
    phi[c] = s;
  });
  return { baseline: v[0], phi, total: v[(1 << n) - 1] };
}
const popcount = (x) => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };

// Effect of risk and market on the final score, holding components fixed.
export function decompose(result) {
  const comps = Object.fromEntries(COMPONENTS.map((c) => [c, result.components[c].score]));
  const w = result.weights.w;
  const noRisk = combine({ weights: w, comps, survival: 1, m: result.marketShift, kappa: result.kappa }).nfe;
  const noMarket = combine({ weights: w, comps, survival: result.risk.survival, m: 0, kappa: result.kappa }).nfe;
  return { riskDrag: noRisk - result.nfe, marketEffect: result.nfe - noMarket };
}

// Levers: score change if each observed metric moved to the 75th-percentile anchor (u = 0.75),
// or if each missing metric were supplied at that level.
export function levers(firm, opts = {}) {
  const base = evaluate(firm, opts).nfe;
  const metrics = resolveMetrics(firm.profile ?? 'saas');
  const out = [];
  for (const m of metrics) {
    const target = inverseTransform(0.75, m);
    const cur = firm.metrics?.[m.id];
    const curU = transform(cur, m);
    if (curU !== null && curU >= 0.75) continue;
    const next = evaluate({ ...firm, metrics: { ...firm.metrics, [m.id]: target } }, opts).nfe;
    out.push({ id: m.id, label: m.label, component: m.component, from: cur ?? null, to: target, delta: next - base, missing: curU === null });
  }
  return out.sort((a, b) => b.delta - a.delta);
}

export function inverseTransform(u, m) {
  const dir = m.dir ?? 1;
  const z = logit(clamp(u, 1e-9, 1 - 1e-9));
  switch (m.kind) {
    case 'rating': return dir > 0 ? 10 * u : 10 * (1 - u);
    case 'logistic': return m.mid + (dir * z * m.scale);
    case 'loglogistic': return Math.exp(Math.log(m.mid) + dir * z * m.scale);
    case 'growth': return 100 * (Math.exp(Math.log1p(m.mid / 100) + dir * z * m.scale) - 1);
    default: throw new Error(`Unknown metric kind: ${m.kind}`);
  }
}

// ---------- Monte Carlo uncertainty (Section 5.1) ----------
export const PROVENANCE = Object.freeze({
  audited: { cv: 0.03, rating: 0.5, risk: 0.03 },
  reported: { cv: 0.10, rating: 1.0, risk: 0.07 },
  estimated: { cv: 0.25, rating: 1.5, risk: 0.12 },
});

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng) {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export function perturb(firm, rng) {
  const prov = firm.provenance ?? {};
  const level = (id, fallback = 'reported') => PROVENANCE[prov[id] ?? prov.default ?? fallback];
  const metrics = {};
  for (const m of resolveMetrics(firm.profile ?? 'saas')) {
    const x = firm.metrics?.[m.id];
    if (!isNum(x)) continue;
    const L = level(m.id);
    if (m.kind === 'rating') metrics[m.id] = clamp(x + L.rating * normal(rng), 0, 10);
    else if (m.noise === 'mult' && x > 0) metrics[m.id] = x * Math.exp(L.cv * normal(rng) - (L.cv * L.cv) / 2);
    else metrics[m.id] = x + L.cv * Math.max(Math.abs(x), m.noiseBase ?? 1) * normal(rng);
  }
  const stage = { ...firm.stage };
  for (const k of ['revenue', 'ageMonths', 'totalFunding', 'employees']) {
    const x = Number(stage[k]) || 0;
    const L = level(`stage.${k}`);
    stage[k] = x * Math.exp(L.cv * normal(rng) - (L.cv * L.cv) / 2);
  }
  stage.productMaturity = clamp((Number(stage.productMaturity) || 0) + 0.4 * level('stage.productMaturity', 'estimated').cv * normal(rng), 0, 1);
  // Risk severities are perturbed on the log-odds scale so that the median is preserved and
  // values stay inside (0, 1); a severity of exactly 0 or 1 is treated as certain.
  // The log-odds s.d. is chosen so that, at r = 0.5, the implied s.d. on r equals PROVENANCE.risk.
  const risk = {};
  const sdLogit = 4 * PROVENANCE[prov.risk ?? 'estimated'].risk;
  for (const d of RISK_DIMENSIONS) {
    risk[d.id] = (firm.risk?.[d.id] ?? d.factors.map(() => DEFAULT_SEVERITY)).map((r) => {
      const x = clamp(Number(r) || 0, 0, 1);
      return x <= 0 || x >= 1 ? x : sigmoid(logit(x) + sdLogit * normal(rng));
    });
  }
  return { ...firm, stage, metrics, risk };
}

export function quantile(sorted, q) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function monteCarlo(firm, { n = 2000, seed = 20270101, ...opts } = {}) {
  const rng = mulberry32(seed);
  const xs = new Float64Array(n);
  for (let i = 0; i < n; i++) xs[i] = evaluate(perturb(firm, rng), opts).nfe;
  const sorted = Array.from(xs).sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, seed, mean, sd, p05: quantile(sorted, 0.05), p50: quantile(sorted, 0.5), p95: quantile(sorted, 0.95), samples: sorted };
}

// Local elasticity of NFE with respect to each component score (central difference).
export function sensitivities(result, h = 1) {
  const comps = Object.fromEntries(COMPONENTS.map((c) => [c, result.components[c].score]));
  const f = (cs) => combine({ weights: result.weights.w, comps: cs, survival: result.risk.survival, m: result.marketShift, kappa: result.kappa }).nfe;
  const out = {};
  for (const c of COMPONENTS) {
    const up = f({ ...comps, [c]: Math.min(100, comps[c] + h) });
    const dn = f({ ...comps, [c]: Math.max(0, comps[c] - h) });
    out[c] = (up - dn) / (2 * h);
  }
  return out;
}

export { COMPONENTS, RISK_DIMENSIONS, PROFILES };
