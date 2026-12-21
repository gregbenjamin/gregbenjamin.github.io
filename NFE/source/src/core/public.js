// NFE 6.0 — public-company layer (Section 9 of the paper).
//  (i)  Controversy overlay: discrete, dated, evidence-graded events that raise risk severities.
//  (ii) Market-implied expectations: reverse DCF, scenario expected return and break-even bear probability.
// The quality score (NFE) and the valuation view are reported side by side and never blended:
// an excellent business can be a poor investment at the wrong price, and vice versa.

import { RISK_DIMENSIONS } from './profiles.js';
import { evaluate, monteCarlo } from './nfe-core.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Evidence grade → credibility c ∈ (0, 1]: how likely the reported facts are true.
export const CREDIBILITY = Object.freeze({
  adjudicated: 1.0,   // court judgement, regulator's final order, restatement
  admitted: 0.9,      // the company's own filing or statement confirms the facts
  charged: 0.75,      // formal charge, complaint or subpoena by a public authority
  corroborated: 0.6,  // two or more independent credible outlets with named sources
  reported: 0.4,      // single credible outlet
  rumor: 0.15,        // unsourced or social-media claim
});

// Event hazard (Eq. 21): h = c · p · s · e · d(t)
//   c credibility, p probability of adverse resolution given the facts, s severity if adverse
//   (fraction of the affected value lost), e exposure (share of enterprise value affected),
//   d(t) = 2^(−age / halfLife) for RESOLVED events, 1 for open events.
export function eventHazard(ev, asOf) {
  const c = typeof ev.evidence === 'number' ? ev.evidence : CREDIBILITY[ev.evidence] ?? 0.4;
  const ageMonths = asOf && ev.date ? Math.max(0, (Date.parse(asOf) - Date.parse(ev.date)) / (30.44 * 864e5)) : 0;
  const decay = ev.status === 'resolved' ? Math.pow(2, -ageMonths / (ev.halfLifeMonths ?? 12)) : 1;
  const h = clamp(c, 0, 1) * clamp(ev.p, 0, 1) * clamp(ev.severity, 0, 1) * clamp(ev.exposure ?? 1, 0, 1) * decay;
  return { h, c, decay, ageMonths };
}

// Overlay: each event loads onto one risk dimension. The dimension's composite severity is raised by
// R'_k = 1 − (1 − R_k) · Π_j∈k (1 − h_j)   (Eq. 22), which preserves boundedness, monotonicity and the veto.
export function controversyOverlay(events = [], asOf) {
  const scored = events.map((ev) => ({ ...ev, ...eventHazard(ev, asOf) }));
  const byDim = Object.fromEntries(RISK_DIMENSIONS.map((d) => [d.id, 0]));
  const surv = Object.fromEntries(RISK_DIMENSIONS.map((d) => [d.id, 1]));
  for (const e of scored) {
    if (!(e.dimension in surv)) throw new Error(`Unknown risk dimension: ${e.dimension}`);
    surv[e.dimension] *= 1 - e.h;
  }
  for (const d of RISK_DIMENSIONS) byDim[d.id] = 1 - surv[d.id];
  // Probability-weighted fraction of enterprise value impaired if the events were independent (Eq. 23).
  const evi = 1 - scored.reduce((a, e) => a * (1 - e.h), 1);
  return { events: scored, byDim, survival: surv, evi };
}

// Evaluate with the overlay: the overlay is expressed as an extra sub-factor per dimension so that
// geometric-mean aggregation and Shapley/Monte Carlo machinery are unchanged. Because R_k is built
// from a geometric mean of three sub-factors, the extra factor is entered as the severity x such that
// the dimension's composite becomes exactly R'_k from Eq. 22.
export function withOverlay(firm, asOf = firm.asOf) {
  const ov = controversyOverlay(firm.controversies ?? [], asOf);
  const risk = {};
  for (const d of RISK_DIMENSIONS) {
    const base = (firm.risk?.[d.id] ?? d.factors.map(() => 0)).map((r) => clamp(r, 0, 1));
    const n = base.length;
    const safeBase = base.reduce((a, r) => a * (1 - r), 1); // Π(1−r)
    const target = (1 - ov.byDim[d.id]); // multiplicative safety from events
    // geometric mean over n+1 factors must equal (safeBase^(1/n)) * target:
    // (safeBase · (1−x))^(1/(n+1)) = safeBase^(1/n) · target  ⇒  1−x = safeBase^((n+1)/n − 1) · target^(n+1)
    const oneMinusX = Math.pow(safeBase, 1 / n) * Math.pow(target, n + 1);
    risk[d.id] = ov.byDim[d.id] > 0 ? [...base, clamp(1 - oneMinusX, 0, 1)] : base;
  }
  return { firm: { ...firm, risk }, overlay: ov };
}

// ---------------------------------------------------------------- valuation
// Two-stage DCF of free cash flow: N years at growth g, then perpetual growth gT, discount rate r.
export function dcf({ fcf0, g, years = 10, wacc = 0.1, gT = 0.03 }) {
  if (wacc <= gT) throw new Error('wacc must exceed terminal growth');
  let pv = 0;
  let f = fcf0;
  for (let t = 1; t <= years; t++) { f *= 1 + g; pv += f / Math.pow(1 + wacc, t); }
  const tv = (f * (1 + gT)) / (wacc - gT);
  return pv + tv / Math.pow(1 + wacc, years);
}

// Growth rate g* such that dcf(g*) = ev (bisection; dcf is strictly increasing in g for fcf0 > 0).
export function impliedGrowth({ ev, fcf0, years = 10, wacc = 0.1, gT = 0.03, lo = -0.5, hi = 1.5 }) {
  if (!(fcf0 > 0)) return null;
  const f = (g) => dcf({ fcf0, g, years, wacc, gT }) - ev;
  if (f(lo) > 0 || f(hi) < 0) return null;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}

// Scenario analysis. Each scenario {name, p, g}; probabilities must sum to 1.
// Event losses are applied as an expected haircut (1 − EVI) to every scenario value unless
// `eventLossPricedIn` is true (the market is assumed to have discounted them already).
export function scenarioView({ ev, fcf0, scenarios, years = 10, wacc = 0.1, gT = 0.03, evi = 0, eventLossPricedIn = false }) {
  const ps = scenarios.reduce((a, s) => a + s.p, 0);
  if (Math.abs(ps - 1) > 1e-9) throw new Error(`scenario probabilities sum to ${ps}`);
  const hair = eventLossPricedIn ? 1 : 1 - evi;
  const rows = scenarios.map((s) => {
    const v = dcf({ fcf0, g: s.g, years, wacc, gT }) * hair;
    return { ...s, value: v, ret: v / ev - 1 };
  });
  const expected = rows.reduce((a, r) => a + r.p * r.value, 0);
  // Break-even: probability q on the worst scenario (taking mass proportionally from the others)
  // at which expected value equals the current enterprise value.
  const worst = rows.reduce((a, r) => (r.value < a.value ? r : a));
  const others = rows.filter((r) => r !== worst);
  const otherMass = others.reduce((a, r) => a + r.p, 0);
  const otherMean = otherMass > 0 ? others.reduce((a, r) => a + r.p * r.value, 0) / otherMass : worst.value;
  let breakEvenWorst = null;
  if (otherMean !== worst.value) {
    const q = (otherMean - ev) / (otherMean - worst.value);
    breakEvenWorst = q;
  }
  return {
    rows,
    expectedValue: expected,
    expectedReturn: expected / ev - 1,
    impliedGrowth: impliedGrowth({ ev, fcf0, years, wacc, gT }),
    breakEvenWorst,
    worst: worst.name,
    assumptions: { years, wacc, gT, evi, eventLossPricedIn },
  };
}

// Customer concentration: Herfindahl–Hirschman index over disclosed customer shares (in %),
// with the undisclosed remainder treated as perfectly fragmented (lower bound on true HHI).
export function concentration(sharesPct = []) {
  const s = sharesPct.map((x) => x / 100);
  return { hhiLowerBound: s.reduce((a, x) => a + x * x, 0), topShare: s.reduce((a, x) => a + x, 0) };
}

// Full public-company evaluation.
export function evaluatePublic(firm, opts = {}) {
  const asOf = opts.asOf ?? firm.asOf;
  const ex = evaluate(firm, opts);
  const { firm: adj, overlay } = withOverlay(firm, asOf);
  const quality = evaluate(adj, opts);
  const mc = opts.mc === false ? null : monteCarlo(adj, { n: opts.n ?? 2000, seed: opts.seed ?? 20270101 });
  const val = firm.valuation ? scenarioView({ ...firm.valuation, evi: overlay.evi }) : null;
  return {
    qualityExControversy: ex.nfe,
    quality,
    controversyDrag: ex.nfe - quality.nfe,
    overlay,
    mc,
    valuation: val,
    concentration: firm.customerSharesPct ? concentration(firm.customerSharesPct) : null,
  };
}
