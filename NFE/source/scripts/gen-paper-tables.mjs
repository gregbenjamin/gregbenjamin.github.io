// Generates every number, table and figure-data file used in the NFE 6.0 paper from the engine.
// Usage: node scripts/gen-paper-tables.mjs   (writes paper/generated/*)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as N from '../src/core/nfe-core.js';
import { CASES, COLLINEARITY_FIRMS, PUBLIC_CASES } from '../src/core/cases.js';
import { evaluatePublic, impliedGrowth, dcf, scenarioView } from '../src/core/public.js';
import { COMPONENTS, COMPONENT_LABELS, METRICS, RISK_DIMENSIONS, PROFILES, resolveMetrics } from '../src/core/profiles.js';
import { auc, bootstrapAuc, brier, logisticFit, calibration, ece, netBenefit } from '../src/core/validate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'paper', 'generated');
mkdirSync(out, { recursive: true });

const V = {}; // placeholder values: {{key}} in the paper
const f = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');
const fs = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const SHORT = { innovation: 'Inn.', market: 'Mkt.', operational: 'Ops.', financial: 'Fin.', leadership: 'Lead.' };
const tables = {};
const SHORTCASE = { 'snowflake-fy2019': 'Snowflake FY2019', 'snowflake-fy2020': 'Snowflake FY2020', 'snowflake-fy2021': 'Snowflake FY2021', 'figma-fy2024': 'Figma FY2024',
  'theranos-face-value': 'Theranos A (face value)', 'theranos-red-flags': 'Theranos B (red flags)', 'theranos-ex-post': 'Theranos C (ex post)', 'ai-native-hypothetical': 'AI-native (hypothetical)' };
const W = (n, a = 'l') => (a === 'l' ? ':' + '-'.repeat(n) : '-'.repeat(n) + ':');
const table = (name, header, rows, align) => {
  const al = align ?? header.map((_, i) => (i === 0 ? ':--' : '--:'));
  tables[name] = [`| ${header.join(' | ')} |`, `|${al.join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
};

// ---------------------------------------------------------------- weights
const SS = [0, 25, 50, 75, 100];
table('weights', ['S', ...COMPONENTS.map((c) => `$\\lambda^*_{\\text{${SHORT[c]}}}$`), '$\\Lambda(S)$'],
  SS.map((S) => { const w = N.stageWeights(S); return [String(S), ...COMPONENTS.map((c) => f(w.w[c], 3)), f(w.total, 4)]; }));
V['Lambda0'] = f(N.stageWeights(0).total, 4);
V['Lambda100'] = f(N.stageWeights(100).total, 4);
const curve = [];
for (let S = 0; S <= 100; S += 1) { const w = N.stageWeights(S); curve.push({ S, ...w.w, total: w.total }); }
writeFileSync(join(out, 'weights_curve.json'), JSON.stringify(curve));
// argmax of normalized leadership weight
let best = { S: 0, v: 0 };
for (let S = 0; S <= 100; S += 0.1) { const v = N.stageWeights(S).w.leadership; if (v > best.v) best = { S, v }; }
V['leadPeakS'] = f(best.S, 1); V['leadPeakW'] = f(best.v, 3);

// ---------------------------------------------------------------- metric catalogue
table('metrics', ['Component', 'Metric', 'Transform', 'Anchor (u = 0.5)', 'Scale', 'Weight'],
  METRICS.map((m) => [COMPONENT_LABELS[m.component], m.label, m.kind === 'rating' ? 'rating/10' : m.kind + (m.dir < 0 ? ' (↓ better)' : ''),
    m.kind === 'rating' ? '5' : String(m.mid), m.kind === 'rating' ? '—' : String(m.scale), f(m.weight, 2)]),
  [W(16), W(26), W(12), W(9,'r'), W(6,'r'), W(6,'r')]);
const profRows = [];
for (const [id, p] of Object.entries(PROFILES)) {
  const o = Object.entries(p.overrides).map(([k, v]) => `${METRICS.find((m) => m.id === k).label}: ${Object.entries(v).map(([a, b]) => `${a} ${b}`).join(', ')}`);
  if (p.stageNorms) o.push(`Stage revenue normaliser $${p.stageNorms.revenue / 1e6}M`);
  profRows.push([`${p.label} (\`${id}\`)`, o.length ? o.join('; ') : 'Base anchors (no overrides)']);
}
table('profiles', ['Profile', 'Overrides relative to the SaaS anchors'], profRows, [W(18), W(60)]);
table('risk', ['Dimension', '$\\alpha_k$', 'Sub-factors'], RISK_DIMENSIONS.map((d) => [d.label, f(d.alpha, 2), d.factors.join('; ')]), [W(16), W(6,'r'), W(50)]);
V['alphaSum'] = f(RISK_DIMENSIONS.reduce((a, d) => a + d.alpha, 0), 2);
V['alphaSumBiz'] = f(RISK_DIMENSIONS.filter((d) => d.id !== 'governance').reduce((a, d) => a + d.alpha, 0), 2);

// ---------------------------------------------------------------- cases
const expected = {};
const caseRows = [];
const shapRows = [];
const mcRows = [];
const results = {};
for (const c of [...CASES, ...COLLINEARITY_FIRMS]) {
  const r = N.evaluate(c);
  results[c.id] = r;
  expected[c.id] = r.nfe;
  const mc = N.monteCarlo(c, { n: 2000, seed: 20270101 });
  const sh = N.shapley(r);
  const dec = N.decompose(r);
  const k = c.id;
  V[`${k}.S`] = f(r.stage.S); V[`${k}.B`] = f(r.base); V[`${k}.RF`] = f(r.risk.RF, 3); V[`${k}.nfe`] = f(r.nfe);
  V[`${k}.rating`] = r.rating; V[`${k}.p05`] = f(mc.p05); V[`${k}.p50`] = f(mc.p50); V[`${k}.p95`] = f(mc.p95);
  V[`${k}.riskDrag`] = f(dec.riskDrag);
  for (const comp of COMPONENTS) { V[`${k}.${comp}`] = f(r.components[comp].score); V[`${k}.${comp}.Q`] = f(r.components[comp].coverage, 2); V[`${k}.${comp}.raw`] = f(r.components[comp].raw); V[`${k}.w.${comp}`] = f(r.weights.w[comp], 3); V[`${k}.phi.${comp}`] = fs(sh.phi[comp]); }
  for (const d of RISK_DIMENSIONS) V[`${k}.R.${d.id}`] = f(r.risk.dims[d.id], 3);
  for (const [sk, sv] of Object.entries(r.stage.sub)) V[`${k}.sub.${sk}`] = f(sv);
  if (CASES.includes(c)) {
    caseRows.push([SHORTCASE[c.id], f(r.stage.S), ...COMPONENTS.map((cc) => `${f(r.components[cc].score)} (${f(r.components[cc].coverage, 2)})`), f(r.base), f(r.risk.RF, 3), `**${f(r.nfe)}**`, r.rating]);
    shapRows.push([SHORTCASE[c.id], ...COMPONENTS.map((cc) => fs(sh.phi[cc])), fs(-dec.riskDrag), f(r.nfe)]);
    mcRows.push([SHORTCASE[c.id], f(r.nfe), f(mc.p50), `[${f(mc.p05)}, ${f(mc.p95)}]`, f(mc.p95 - mc.p05)]);
  }
}
writeFileSync(join(out, 'expected.json'), JSON.stringify(expected, null, 2));
table('cases', ['Case', 'S', ...COMPONENTS.map((c) => `$C'_{\\text{${SHORT[c]}}}$ (Q)`), 'B', 'RF', 'NFE', 'Band'], caseRows,
  [W(22), W(5,'r'), ...Array(5).fill(W(8,'r')), W(5,'r'), W(6,'r'), W(6,'r'), W(9)]);
table('shapley', ['Case', ...COMPONENTS.map((c) => `$\\phi_{\\text{${SHORT[c]}}}$`), 'Risk', 'NFE'], shapRows, [W(24), ...Array(7).fill(W(6,'r'))]);
table('mc', ['Case', 'Point NFE', 'MC median', '90% interval', 'Width'], mcRows, [W(24), W(8,'r'), W(8,'r'), W(12,'r'), W(6,'r')]);

// Snowflake FY2020 risk worked numbers
{
  const c = CASES.find((x) => x.id === 'snowflake-fy2020');
  const r = results[c.id];
  V['sf20.logitBr'] = f(N.logit(r.base * r.risk.survival / 100), 4);
  V['sf20.Br'] = f(r.base * r.risk.survival, 2);
  V['sf20.surv'] = f(r.risk.survival, 4);
  V['sf20.Bexact'] = f(r.base, 2);
  const lev = N.levers(c).slice(0, 3);
  table('levers_sf20', ['Metric', 'Current', 'Target (u = 0.75)', 'ΔNFE'], lev.map((l) => [l.label, l.from === null ? 'not reported' : f(l.from, 1), f(l.to, 1), fs(l.delta, 2)]), [':--', '--:', '--:', '--:']);
  const sens = N.sensitivities(r);
  for (const comp of COMPONENTS) V[`sf20.dNFE.${comp}`] = f(sens[comp], 3);
}
// Figma per-component detail: operational inputs → u values
{
  const c = CASES.find((x) => x.id === 'figma-fy2024');
  const ms = resolveMetrics('saas');
  for (const id of ['grossMargin', 'revenuePerEmployee', 'burnMultiple', 'executionRating', 'revenueGrowth', 'nrr', 'fcfMargin', 'runwayMonths']) V[`figma.u.${id}`] = f(N.transform(c.metrics[id], ms.find((m) => m.id === id)), 3);
}

// ---------------------------------------------------------------- v5 errata (recomputed)
{
  const s1 = 100 * Math.sqrt(75 / 100), s2 = 100 * Math.pow(48 / 120, 0.8), s3 = 100, s4 = 100 * Math.pow(180 / 500, 0.8), s5 = 87;
  const S = 0.35 * s1 + 0.15 * s2 + 0.2 * s3 + 0.15 * s4 + 0.15 * s5;
  Object.assign(V, { 'v5.s1': f(s1), 'v5.s2': f(s2), 'v5.s4': f(s4), 'v5.S': f(S) });
  const raw = Object.fromEntries(COMPONENTS.map((c) => [c, N.RAW_LAMBDA[c](74.4)]));
  V['v5.lam5'] = f(raw.leadership, 3);
  V['v5.Lam'] = f(Object.values(raw).reduce((a, b) => a + b, 0), 3);
  const w = N.stageWeights(S).w;
  const comps = { innovation: 91, market: 88, operational: 86, financial: 78, leadership: 89 };
  const wsum = COMPONENTS.reduce((a, c) => a + w[c] * comps[c] * 0.95, 0);
  V['v5.wsum'] = f(wsum); V['v5.nfe'] = f(0.88 * 1.05 * wsum);
  const wsumPaper = COMPONENTS.reduce((a, c) => a + N.stageWeights(74.4).w[c] * comps[c] * 0.95, 0);
  V['v5.wsumAt744'] = f(wsumPaper);
  V['v5.nfeAt744'] = f(0.88 * 1.05 * wsumPaper);
  // reviewer's alternative (280 employees)
  V['v5.s4alt'] = f(100 * Math.pow(280 / 500, 0.8));
  // v5 market adjustment can push score above 100
  V['v5.maxNFE'] = f(1.5 * 100, 0);
}

// ---------------------------------------------------------------- multicollinearity
{
  const d = results['datadog-fy2024'], fr = results['freshworks-fy2024'];
  table('collinear_firms', ['Firm (FY2024)', 'Gross margin', 'Revenue / employee', 'FCF margin', 'NRR', "$C'_{\\text{Ops.}}$", "$C'_{\\text{Fin.}}$"],
    COLLINEARITY_FIRMS.map((c) => { const r = results[c.id]; return [c.name, `${c.metrics.grossMargin}%`, `$${c.metrics.revenuePerEmployee}k`, `${c.metrics.fcfMargin}%`, `${c.metrics.nrr}%`, f(r.components.operational.score), f(r.components.financial.score)]; }),
    [W(14), W(7,'r'), W(8,'r'), W(7,'r'), W(5,'r'), W(6,'r'), W(6,'r')]);
  V['ddog.ops'] = f(d.components.operational.score); V['ddog.fin'] = f(d.components.financial.score);
  V['frsh.ops'] = f(fr.components.operational.score); V['frsh.fin'] = f(fr.components.financial.score);

  // Synthetic population with a shared latent "efficiency" factor.
  const rng = N.mulberry32(42);
  const z = () => { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
  const sim = (rho) => {
    const ops = [], fin = [];
    for (let i = 0; i < 5000; i++) {
      const e = z(); // latent efficiency
      const mix = (s) => rho * e + Math.sqrt(1 - rho * rho) * z() * s;
      const m = {
        grossMargin: 70 + 8 * mix(1), revenuePerEmployee: 250 * Math.exp(0.5 * mix(1)), burnMultiple: 1.5 * Math.exp(-0.5 * mix(1)), executionRating: Math.min(10, Math.max(0, 5 + 2 * mix(1))),
        runwayMonths: 18 * Math.exp(0.5 * mix(1)), fcfMargin: 15 * mix(1), ltvToCac: 3 * Math.exp(0.5 * mix(1)), topCustomerShare: 15 + 6 * z(), debtToEquity: Math.max(0, 1 + 0.4 * z()),
      };
      const cs = N.componentScores(m, 'saas');
      ops.push(cs.operational.score); fin.push(cs.financial.score);
    }
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const mo = mean(ops), mf = mean(fin);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < ops.length; i++) { sxy += (ops[i] - mo) * (fin[i] - mf); sxx += (ops[i] - mo) ** 2; syy += (fin[i] - mf) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  };
  const rows = [];
  for (const rho of [0, 0.3, 0.5, 0.7]) {
    const r = sim(rho);
    rows.push([f(rho, 1), f(r, 3), f(r * r, 3), f(1 / (1 - r * r), 2)]);
    V[`coll.r.${rho}`] = f(r, 3);
  }
  table('collinear_sim', ['Loading $\\rho$ of each metric on the latent factor', "corr($C'_{\\text{Ops.}}$, $C'_{\\text{Fin.}}$)", '$R^2$', 'VIF'], rows);
  // effective weight on the shared factor at S = 80
  const w = N.stageWeights(80).w;
  V['coll.wsum80'] = f(w.operational + w.financial, 3);
}

// ---------------------------------------------------------------- synthetic validation demonstration
{
  // Generative model (Appendix D): latent quality q ~ N(0,1); observed metrics are noisy functions of q;
  // adverse outcome Y ~ Bernoulli(σ(−1.2 − 1.4 q + 0.8·shock)), where shock is unobservable.
  const rng = N.mulberry32(2027);
  const z = () => { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
  const nfe = [], growthOnly = [], y = [];
  const n = 3000;
  for (let i = 0; i < n; i++) {
    const q = z();
    const noisy = (s) => 0.6 * q + 0.8 * z() * s;
    const firm = {
      profile: 'saas',
      stage: { revenue: 30e6 * Math.exp(z()), ageMonths: 60 * Math.exp(0.4 * z()), totalFunding: 60e6 * Math.exp(z()), employees: 150 * Math.exp(0.6 * z()), productMaturity: Math.min(1, Math.max(0, 0.5 + 0.2 * z())) },
      metrics: {
        revenueGrowth: 100 * (Math.exp(Math.log1p(0.4) + 0.35 * noisy(1)) - 1), nrr: 110 + 10 * noisy(1), grossMargin: 70 + 8 * noisy(1), revenuePerEmployee: 250 * Math.exp(0.5 * noisy(1)),
        burnMultiple: 1.5 * Math.exp(-0.5 * noisy(1)), runwayMonths: 18 * Math.exp(0.5 * noisy(1)), fcfMargin: 15 * noisy(1),
        technicalMoat: Math.min(10, Math.max(0, 5 + 2 * noisy(1))), founderTrack: Math.min(10, Math.max(0, 5 + 2 * noisy(1))), governance: Math.min(10, Math.max(0, 5 + 2 * noisy(1))),
      },
    };
    nfe.push(N.evaluate(firm).nfe);
    growthOnly.push(firm.metrics.revenueGrowth);
    y.push(rng() < 1 / (1 + Math.exp(-(-1.2 - 1.4 * q + 0.8 * z()))) ? 1 : 0);
  }
  // temporal-style split: first 2/3 to fit the probability map, last 1/3 to evaluate
  const cut = 2000;
  const tr = { s: nfe.slice(0, cut), y: y.slice(0, cut) }, te = { s: nfe.slice(cut), y: y.slice(cut) };
  const map = logisticFit(tr.s, tr.y);
  const p = te.s.map((s) => 1 / (1 + Math.exp(-(map.a + map.b * s))));
  const a = bootstrapAuc(te.s.map((s) => -s), te.y, { B: 1000, seed: 11 });
  const g = bootstrapAuc(growthOnly.slice(cut).map((s) => -s), te.y, { B: 1000, seed: 11 });
  const prev = te.y.reduce((s, v) => s + v, 0) / te.y.length;
  const cal = calibration(p, te.y);
  Object.assign(V, {
    'sim.n': String(n), 'sim.ntest': String(n - cut), 'sim.prev': f(100 * prev, 1),
    'sim.auc': f(a.auc, 3), 'sim.aucLo': f(a.lo, 3), 'sim.aucHi': f(a.hi, 3),
    'sim.gauc': f(g.auc, 3), 'sim.gaucLo': f(g.lo, 3), 'sim.gaucHi': f(g.hi, 3),
    'sim.brier': f(brier(p, te.y), 3), 'sim.brierNull': f(brier(p.map(() => prev), te.y), 3),
    'sim.slope': f(cal.slope, 2), 'sim.int': f(cal.intercept, 2), 'sim.ece': f(ece(p, te.y).ece, 3),
    'sim.nb20': f(netBenefit(p, te.y, 0.2), 3), 'sim.nbAll20': f(prev - (1 - prev) * 0.25, 3),
  });
}

// ---------------------------------------------------------------- ablations on the case set
{
  const variants = {
    'NFE 6.0 (default)': (c) => N.evaluate(c).nfe,
    'Arithmetic mean within components (p = 1)': (c) => N.evaluate(c, { p: 1 }).nfe,
    'Geometric mean within components (p → 0)': (c) => N.evaluate(c, { p: 0 }).nfe,
    'Equal component weights': (c) => {
      const r = N.evaluate(c);
      const comps = Object.fromEntries(COMPONENTS.map((k) => [k, r.components[k].score]));
      return N.combine({ weights: Object.fromEntries(COMPONENTS.map((k) => [k, 0.2])), comps, survival: r.risk.survival, m: r.marketShift }).nfe;
    },
    'No coverage shrinkage': (c) => {
      const r = N.evaluate(c);
      const comps = Object.fromEntries(COMPONENTS.map((k) => [k, r.components[k].raw]));
      return N.combine({ weights: r.weights.w, comps, survival: r.risk.survival, m: r.marketShift }).nfe;
    },
    'v5-style linear risk ($RF=\\sum\\alpha_k R_k$, capped at 1)': (c) => {
      const r = N.evaluate(c);
      const lin = Math.min(1, RISK_DIMENSIONS.reduce((a, d) => a + d.alpha * r.risk.dims[d.id], 0) / RISK_DIMENSIONS.reduce((a, d) => a + d.alpha, 0));
      const comps = Object.fromEntries(COMPONENTS.map((k) => [k, r.components[k].score]));
      return N.combine({ weights: r.weights.w, comps, survival: 1 - lin, m: r.marketShift }).nfe;
    },
  };
  const ids = ['snowflake-fy2020', 'figma-fy2024', 'theranos-face-value', 'theranos-red-flags', 'ai-native-hypothetical'];
  const short = { 'snowflake-fy2020': 'Snowflake FY20', 'figma-fy2024': 'Figma FY24', 'theranos-face-value': 'Theranos A', 'theranos-red-flags': 'Theranos B', 'ai-native-hypothetical': 'AI-native (hyp.)' };
  table('ablation', ['Variant', ...ids.map((i) => short[i])], Object.entries(variants).map(([name, fn]) => [name, ...ids.map((i) => f(fn(CASES.find((c) => c.id === i))))]),
    [W(26), ...ids.map(() => W(9,'r'))]);
}


// ---------------------------------------------------------------- public-company case: NVIDIA
{
  const c = PUBLIC_CASES[0];
  const r = evaluatePublic(c, { n: 2000 });
  expected[c.id] = r.quality.nfe;
  expected[c.id + ':ex'] = r.qualityExControversy;
  const k = 'nv';
  Object.assign(V, {
    'nv.ex': f(r.qualityExControversy), 'nv.q': f(r.quality.nfe), 'nv.drag': f(r.controversyDrag), 'nv.band': r.quality.rating,
    'nv.bandEx': N.rating(r.qualityExControversy), 'nv.p05': f(r.mc.p05), 'nv.p50': f(r.mc.p50), 'nv.p95': f(r.mc.p95),
    'nv.S': f(r.quality.stage.S), 'nv.B': f(r.quality.base), 'nv.RF': f(r.quality.risk.RF, 3), 'nv.RFex': f(N.evaluate(c).risk.RF, 3),
    'nv.evi': f(100 * r.overlay.evi, 1), 'nv.hhi': f(r.concentration.hhiLowerBound, 4), 'nv.top3': f(100 * r.concentration.topShare, 0),
    'nv.Hgov': f(r.overlay.byDim.governance, 3), 'nv.Rgov': f(r.quality.risk.dims.governance, 3), 'nv.RgovEx': f(N.evaluate(c).risk.dims.governance, 3),
  });
  for (const comp of COMPONENTS) V[`nv.${comp}`] = f(r.quality.components[comp].score);
  table('nv_components', ['Component', "$C'_i$", 'Coverage $Q_i$', "$\\lambda^*_i(S)$"], COMPONENTS.map((cc) => [COMPONENT_LABELS[cc], f(r.quality.components[cc].score), f(r.quality.components[cc].coverage, 2), f(r.quality.weights.w[cc], 3)]), [':--', '--:', '--:', '--:']);
  table('nv_events', ['Event (as disclosed or reported)', 'Dim.', 'Evidence (c)', 'p', 's', 'e', 'h'],
    r.overlay.events.map((e) => [e.title, e.dimension, `${e.evidence} (${f(e.c, 2)})`, f(e.p, 2), f(e.severity, 2), f(e.exposure, 3), f(e.h, 4)]),
    [W(40), W(8), W(11), W(4,'r'), W(4,'r'), W(5,'r'), W(6,'r')]);
  // tornado: each event's hazard halved / doubled (capped)
  const torn = [];
  for (const e of c.controversies) {
    const run = (mult) => evaluatePublic({ ...c, controversies: c.controversies.map((x) => (x.id === e.id ? { ...x, p: Math.min(1, x.p * mult) } : x)) }, { mc: false }).quality.nfe;
    torn.push([e.id, run(0.5), run(Math.min(2, 1 / e.p))]);
  }
  table('nv_tornado', ['Event', 'NFE if p halved', 'NFE if p doubled (max 1)', 'Range'], torn.map(([id, lo, hi]) => [id, f(lo), f(hi), f(lo - hi)]));
  const allZero = evaluatePublic({ ...c, controversies: c.controversies.map((x) => ({ ...x, p: 1 })) }, { mc: false }).quality.nfe;
  V['nv.allCertain'] = f(allZero);
  // valuation
  const v = r.valuation, a = c.valuation;
  Object.assign(V, { 'nv.ev': f(a.ev, 1), 'nv.fcf0': f(a.fcf0, 1), 'nv.ig': f(100 * v.impliedGrowth, 1), 'nv.er': fs(100 * v.expectedReturn, 1), 'nv.be': f(100 * v.breakEvenWorst, 0),
    'nv.pfcf': f(a.ev / a.fcf0, 1) });
  table('nv_scen', ['Scenario (illustrative)', 'Probability', '10-yr FCF CAGR', 'DCF value ($bn)', 'vs. current EV'],
    v.rows.map((x) => [x.name, f(x.p, 2), `${x.g < 0 ? '−' : ''}${f(Math.abs(100 * x.g), 0)}%`, f(x.value, 0), `${fs(100 * x.ret, 1)}%`]), [W(30), W(8,'r'), W(9,'r'), W(9,'r'), W(9,'r')]);
  const evh = scenarioView({ ...a, eventLossPricedIn: false, evi: r.overlay.evi });
  V['nv.erHair'] = fs(100 * evh.expectedReturn, 1);
  const grid = [0.08, 0.09, 0.10, 0.11, 0.12].map((w) => [`${f(100 * w, 0)}%`, ...[0.02, 0.03, 0.04].map((gT) => `${f(100 * impliedGrowth({ ev: a.ev, fcf0: a.fcf0, wacc: w, gT, years: 10 }), 1)}%`)]);
  table('nv_grid', ['Discount rate', '$g_T$ = 2%', '$g_T$ = 3%', '$g_T$ = 4%'], grid);
  V['nv.igQ3'] = f(100 * impliedGrowth({ ev: a.ev, fcf0: 43.8 * 4, wacc: 0.1, gT: 0.03 }), 1);
}

// ---------------------------------------------------------------- write
writeFileSync(join(out, 'expected.json'), JSON.stringify(expected, null, 2));
writeFileSync(join(out, 'values.json'), JSON.stringify(V, null, 2));
for (const [k, v] of Object.entries(tables)) writeFileSync(join(out, `table_${k}.md`), v + '\n');
console.log(`gen-paper-tables: ${Object.keys(V).length} values, ${Object.keys(tables).length} tables → paper/generated/`);
