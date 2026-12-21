// NFE 6.0 — validation statistics for scored outcomes (Section 6 of the paper).
// Inputs: scores s_i (higher = better expected outcome) and binary outcomes y_i ∈ {0,1},
// where y = 1 denotes the adverse event (e.g. failure / down-round / write-off) unless noted.

import { mulberry32, quantile } from './nfe-core.js';

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// AUC via the Mann–Whitney U statistic with mid-ranks for ties.
// Returns P(score of a positive > score of a negative) + 0.5·P(tie).
export function auc(scores, y) {
  const n = scores.length;
  const idx = [...Array(n).keys()].sort((a, b) => scores[a] - scores[b]);
  const ranks = new Array(n);
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && scores[idx[j + 1]] === scores[idx[i]]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k]] = r;
    i = j + 1;
  }
  let n1 = 0;
  let rankSum = 0;
  for (let i = 0; i < n; i++) if (y[i] === 1) { n1++; rankSum += ranks[i]; }
  const n0 = n - n1;
  if (n1 === 0 || n0 === 0) return NaN;
  return (rankSum - (n1 * (n1 + 1)) / 2) / (n1 * n0);
}

export function bootstrapAuc(scores, y, { B = 1000, seed = 7, level = 0.95 } = {}) {
  const rng = mulberry32(seed);
  const n = scores.length;
  const vals = [];
  for (let b = 0; b < B; b++) {
    const s = new Array(n);
    const t = new Array(n);
    for (let i = 0; i < n; i++) { const k = Math.floor(rng() * n); s[i] = scores[k]; t[i] = y[k]; }
    const a = auc(s, t);
    if (Number.isFinite(a)) vals.push(a);
  }
  vals.sort((a, b) => a - b);
  const alpha = (1 - level) / 2;
  return { auc: auc(scores, y), lo: quantile(vals, alpha), hi: quantile(vals, 1 - alpha), B: vals.length };
}

export const brier = (p, y) => mean(p.map((pi, i) => (pi - y[i]) ** 2));

// Logistic regression y ~ a + b·x by Newton–Raphson (IRLS). Returns {a, b, converged, iter}.
export function logisticFit(x, y, { maxIter = 50, tol = 1e-10 } = {}) {
  let a = 0;
  let b = 0;
  for (let it = 1; it <= maxIter; it++) {
    let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
    for (let i = 0; i < x.length; i++) {
      const p = 1 / (1 + Math.exp(-(a + b * x[i])));
      const w = Math.max(p * (1 - p), 1e-12);
      g0 += y[i] - p; g1 += (y[i] - p) * x[i];
      h00 += w; h01 += w * x[i]; h11 += w * x[i] * x[i];
    }
    const det = h00 * h11 - h01 * h01;
    if (Math.abs(det) < 1e-14) return { a, b, converged: false, iter: it };
    const da = (h11 * g0 - h01 * g1) / det;
    const db = (h00 * g1 - h01 * g0) / det;
    a += da; b += db;
    if (Math.abs(da) + Math.abs(db) < tol) return { a, b, converged: true, iter: it };
  }
  return { a, b, converged: false, iter: maxIter };
}

const lg = (p) => Math.log(Math.min(Math.max(p, 1e-9), 1 - 1e-9) / (1 - Math.min(Math.max(p, 1e-9), 1 - 1e-9)));

// Calibration slope and intercept (logistic recalibration on the logit of the predicted risk).
// Ideal: slope 1, intercept 0.
export function calibration(p, y) {
  const fit = logisticFit(p.map(lg), y);
  return { slope: fit.b, intercept: fit.a, converged: fit.converged };
}

// Expected calibration error with equal-width bins.
export function ece(p, y, bins = 10) {
  const groups = Array.from({ length: bins }, () => ({ n: 0, sp: 0, sy: 0 }));
  p.forEach((pi, i) => {
    const k = Math.min(bins - 1, Math.floor(pi * bins));
    groups[k].n++; groups[k].sp += pi; groups[k].sy += y[i];
  });
  const table = groups.map((g, k) => ({ bin: k, n: g.n, meanPred: g.n ? g.sp / g.n : null, obsRate: g.n ? g.sy / g.n : null }));
  const e = groups.reduce((acc, g) => acc + (g.n ? (g.n / p.length) * Math.abs(g.sp / g.n - g.sy / g.n) : 0), 0);
  return { ece: e, table };
}

// Net benefit at threshold probability pt (decision-curve analysis, Vickers & Elkin 2006).
export function netBenefit(p, y, pt) {
  const n = p.length;
  let tp = 0, fp = 0;
  p.forEach((pi, i) => { if (pi >= pt) { if (y[i] === 1) tp++; else fp++; } });
  return tp / n - (fp / n) * (pt / (1 - pt));
}

// Full report. The NFE score is mapped to an adverse-outcome probability by logistic
// recalibration fitted on the same data (in-sample; use a hold-out set for honest estimates).
export function validationReport(nfe, y, opts = {}) {
  if (nfe.length !== y.length) throw new Error('scores and outcomes differ in length');
  const yy = y.map((v) => (v ? 1 : 0));
  const risk = nfe.map((s) => -s); // higher NFE should mean lower adverse risk
  const a = bootstrapAuc(risk, yy, opts);
  const fit = logisticFit(nfe, yy);
  const p = nfe.map((s) => 1 / (1 + Math.exp(-(fit.a + fit.b * s))));
  const prevalence = mean(yy);
  return {
    n: yy.length,
    events: yy.reduce((s, v) => s + v, 0),
    prevalence,
    auc: a,
    mapping: fit,
    brier: brier(p, yy),
    brierNull: brier(p.map(() => prevalence), yy),
    calibration: calibration(p, yy),
    ece: ece(p, yy),
    netBenefit: [0.1, 0.2, 0.3, 0.5].map((pt) => ({ pt, model: netBenefit(p, yy, pt), treatAll: prevalence - (1 - prevalence) * (pt / (1 - pt)) })),
    inSample: true,
  };
}

// Minimal CSV parser (RFC 4180 quotes) for the app's "Validate" tab.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}
