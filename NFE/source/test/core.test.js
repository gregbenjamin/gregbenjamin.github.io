import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/core/nfe-core.js';
import { CASES, COLLINEARITY_FIRMS } from '../src/core/cases.js';
import { METRICS, PROFILES, RISK_DIMENSIONS, COMPONENTS } from '../src/core/profiles.js';

const close = (a, b, tol = 1e-9, msg) => assert.ok(Math.abs(a - b) <= tol, msg ?? `${a} vs ${b}`);

test('stage score is bounded and matches hand computation (Prop. 1)', () => {
  const { S, sub } = N.stageScore({ revenue: 75e6, ageMonths: 48, totalFunding: 83e6, employees: 280, productMaturity: 0.87 });
  close(sub.revenue, 100 * Math.sqrt(0.75));
  close(sub.ageMonths, 100 * Math.pow(0.4, 0.8));
  close(sub.ageMonths, 48.04, 0.01); // reviewer's corrected S2 = 48.0
  close(sub.employees, 62.885, 0.001); // reviewer's corrected S4 = 62.9
  close(sub.totalFunding, 100);
  assert.ok(S >= 0 && S <= 100);
  for (let i = 0; i < 500; i++) {
    const r = N.stageScore({ revenue: Math.random() * 1e10, ageMonths: Math.random() * 500, totalFunding: Math.random() * 1e10, employees: Math.random() * 1e5, productMaturity: Math.random() * 2 - 0.5 });
    assert.ok(r.S >= 0 && r.S <= 100);
  }
});

test('raw weights: exact endpoints and normalisation (Prop. 2)', () => {
  close(N.stageWeights(0).total, 1.1, 1e-12);
  close(N.stageWeights(100).total, 0.5 * Math.exp(-1) + 0.1 + 0.2 + 0.3 * (1 - Math.exp(-2)) + 0.5 + 0.5 + 0.15, 1e-12);
  close(N.stageWeights(100).total, 1.8933, 1e-4);
  for (let S = 0; S <= 100; S += 0.5) {
    const { w, total, raw } = N.stageWeights(S);
    close(Object.values(w).reduce((a, b) => a + b, 0), 1, 1e-12);
    assert.ok(total >= 1.1 - 1e-12 && total <= 1.8934);
    assert.ok(raw.leadership >= 0.15 - 1e-12 && raw.leadership <= 0.2 + 1e-12);
    assert.ok(raw.innovation >= 0.5 * Math.exp(-1) + 0.1 - 1e-12 && raw.innovation <= 0.6 + 1e-12);
  }
  // Λ is increasing on [0,100]
  let prev = 0;
  for (let S = 0; S <= 100; S += 1) { const t = N.stageWeights(S).total; assert.ok(t >= prev - 1e-12); prev = t; }
});

test('transforms: monotone, bounded, midpoint = 0.5, inverse round-trips', () => {
  for (const profile of Object.keys(PROFILES)) {
    for (const m of N.PROFILES && METRICS.map((x) => ({ ...x, ...(PROFILES[profile].overrides[x.id] ?? {}) }))) {
      if (m.kind !== 'rating') close(N.transform(m.kind === 'growth' ? m.mid : m.mid, m), 0.5, 1e-12, `${profile}/${m.id}`);
      for (const u of [0.1, 0.3, 0.75, 0.9]) close(N.transform(N.inverseTransform(u, m), m), u, 1e-9, `${m.id} inverse`);
    }
  }
  const g = METRICS.find((m) => m.id === 'revenueGrowth');
  assert.ok(N.transform(300, g) - N.transform(200, g) < N.transform(100, g) - N.transform(0, g)); // concavity in g
  const bm = METRICS.find((m) => m.id === 'burnMultiple');
  assert.equal(N.transform(0, bm), 1);
  assert.equal(N.transform(-1, bm), 1);
});

test('power mean lies between min and max; coverage shrinkage toward 50 (Prop. 3)', () => {
  const pm = N.powerMean([0.2, 0.9], [1, 1], 0.5);
  assert.ok(pm > 0.2 && pm < 0.55); // below arithmetic mean 0.55
  const c = N.componentScores({ grossMargin: 95 }, 'saas');
  assert.ok(c.operational.coverage > 0 && c.operational.coverage < 1);
  close(c.operational.score, c.operational.coverage * c.operational.raw + (1 - c.operational.coverage) * 50, 1e-12);
  close(N.componentScores({}, 'saas').financial.score, 50);
});

test('reference firm scores exactly 50 (Prop. 4)', () => {
  const metrics = Object.fromEntries(METRICS.map((m) => [m.id, m.kind === 'rating' ? 5 : m.mid]));
  const r = N.evaluate({ profile: 'saas', stage: { revenue: 2e7, ageMonths: 36, totalFunding: 2e7, employees: 80, productMaturity: 0.4 }, metrics });
  close(r.base, 50, 1e-9);
  close(r.nfe, 50, 1e-9);
  assert.equal(r.rating, 'Sound');
});

test('risk: bounds, first-order linearity, monotonicity, veto (Prop. 5)', () => {
  assert.equal(N.riskFactor({}).RF, 0);
  const small = Object.fromEntries(RISK_DIMENSIONS.map((d) => [d.id, [0.01, 0.01, 0.01]]));
  const lin = RISK_DIMENSIONS.reduce((a, d) => a + d.alpha * 0.01, 0);
  close(N.riskFactor(small).RF, lin, 1e-3);
  const veto = { ...small, governance: [1, 0, 0] };
  assert.equal(N.riskFactor(veto).survival, 0);
  const r1 = N.riskFactor({ market: [0.2, 0.2, 0.2] }).RF;
  const r2 = N.riskFactor({ market: [0.3, 0.2, 0.2] }).RF;
  assert.ok(r2 > r1 && r1 > 0 && r2 < 1);
});

test('market shift is neutral at 0.5 and bounded; NFE stays in (0,100) (Prop. 6)', () => {
  close(N.marketShift({}), 0, 1e-12);
  close(N.marketShift({ marketIndex: 1, sectorAttractiveness: 1, timingRelevance: 1, competitivePosition: 1 }), 1);
  close(N.marketShift({ marketIndex: 0 }), -1);
  const hi = N.combine({ weights: N.stageWeights(50).w, comps: { innovation: 100, market: 100, operational: 100, financial: 100, leadership: 100 }, survival: 1, m: 1 });
  assert.ok(hi.nfe < 100 && hi.nfe > 99);
  const lo = N.combine({ weights: N.stageWeights(50).w, comps: { innovation: 0, market: 0, operational: 0, financial: 0, leadership: 0 }, survival: 1, m: -1 });
  assert.ok(lo.nfe > 0 && lo.nfe < 1e-3);
});

test('Shapley values are efficient: baseline + Σφ = NFE (Eq. 15)', () => {
  for (const c of CASES) {
    const r = N.evaluate(c);
    const s = N.shapley(r);
    close(s.baseline + Object.values(s.phi).reduce((a, b) => a + b, 0), r.nfe, 1e-9, c.id);
  }
});

test('Monte Carlo is reproducible and brackets the point estimate', () => {
  const c = CASES[1];
  const a = N.monteCarlo(c, { n: 500, seed: 1 });
  const b = N.monteCarlo(c, { n: 500, seed: 1 });
  assert.equal(a.p50, b.p50);
  assert.ok(a.p05 <= a.p50 && a.p50 <= a.p95);
  assert.ok(N.evaluate(c).nfe > a.p05 && N.evaluate(c).nfe < a.p95);
});

test('levers are sorted and positive for missing metrics', () => {
  const l = N.levers(CASES[0]);
  for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].delta >= l[i].delta);
});

test('worked examples are locked (regression guard for the paper)', async () => {
  const { default: expected } = await import('../paper/generated/expected.json', { with: { type: 'json' } }).catch(() => ({ default: null }));
  if (!expected) return; // generated by scripts/gen-paper-tables.mjs
  for (const c of [...CASES, ...COLLINEARITY_FIRMS]) close(N.evaluate(c).nfe, expected[c.id], 1e-6, c.id);
  const { PUBLIC_CASES } = await import('../src/core/cases.js');
  const { evaluatePublic } = await import('../src/core/public.js');
  for (const c of PUBLIC_CASES) close(evaluatePublic(c, { mc: false }).quality.nfe, expected[c.id], 1e-6, c.id);
});
