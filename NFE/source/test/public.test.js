import test from 'node:test';
import assert from 'node:assert/strict';
import { eventHazard, controversyOverlay, withOverlay, dcf, impliedGrowth, scenarioView, concentration, evaluatePublic, CREDIBILITY } from '../src/core/public.js';
import { riskFactor, evaluate } from '../src/core/nfe-core.js';
import { PUBLIC_CASES } from '../src/core/cases.js';

const close = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);

test('event hazard = c·p·s·e, decays only when resolved', () => {
  const ev = { evidence: 'admitted', p: 0.5, severity: 0.2, exposure: 0.5, date: '2025-01-01', status: 'open' };
  close(eventHazard(ev, '2026-01-01').h, 0.9 * 0.5 * 0.2 * 0.5);
  const res = { ...ev, status: 'resolved', halfLifeMonths: 12 };
  close(eventHazard(res, '2026-01-01').h, 0.045 * Math.pow(2, -365 / 30.44 / 12), 1e-9);
  assert.ok(CREDIBILITY.adjudicated > CREDIBILITY.admitted && CREDIBILITY.admitted > CREDIBILITY.reported && CREDIBILITY.reported > CREDIBILITY.rumor);
});

test('overlay composes exactly: R\'_k = 1 − (1 − R_k)(1 − H_k)', () => {
  const firm = { risk: { governance: [0.1, 0.2, 0.05] }, controversies: [
    { dimension: 'governance', evidence: 1, p: 1, severity: 0.3, exposure: 1, status: 'open' },
    { dimension: 'governance', evidence: 1, p: 0.5, severity: 0.2, exposure: 1, status: 'open' }] };
  const base = riskFactor(firm.risk).dims.governance;
  const { firm: adj, overlay } = withOverlay(firm);
  close(overlay.byDim.governance, 1 - 0.7 * 0.9);
  close(riskFactor(adj.risk).dims.governance, 1 - (1 - base) * 0.7 * 0.9, 1e-12);
  // dimensions without events are untouched
  assert.deepEqual(adj.risk.market, [0, 0, 0]);
});

test('overlay can only lower the score, and a certain existential event vetoes', () => {
  const c = PUBLIC_CASES[0];
  const r = evaluatePublic(c, { mc: false });
  assert.ok(r.quality.nfe < r.qualityExControversy);
  const veto = { ...c, controversies: [{ dimension: 'governance', evidence: 'adjudicated', p: 1, severity: 1, exposure: 1, status: 'open' }] };
  close(evaluatePublic(veto, { mc: false }).quality.risk.survival, 0);
});

test('DCF: closed form for g = gT, monotone in g; implied growth inverts it', () => {
  const v = dcf({ fcf0: 100, g: 0.03, years: 10, wacc: 0.1, gT: 0.03 });
  close(v, (100 * 1.03) / (0.1 - 0.03), 1e-6); // Gordon growth
  assert.ok(dcf({ fcf0: 100, g: 0.1 }) > dcf({ fcf0: 100, g: 0.05 }));
  const ev = dcf({ fcf0: 50, g: 0.12, years: 10, wacc: 0.09, gT: 0.025 });
  close(impliedGrowth({ ev, fcf0: 50, years: 10, wacc: 0.09, gT: 0.025 }), 0.12, 1e-9);
  assert.equal(impliedGrowth({ ev: 100, fcf0: -1 }), null);
});

test('scenario view: expected value and break-even probability are consistent', () => {
  const sc = [{ name: 'up', p: 0.3, g: 0.15 }, { name: 'mid', p: 0.4, g: 0.05 }, { name: 'down', p: 0.3, g: -0.1 }];
  const ev = 1500;
  const v = scenarioView({ ev, fcf0: 100, scenarios: sc });
  close(v.expectedValue, v.rows.reduce((a, r) => a + r.p * r.value, 0));
  // at the break-even worst-case probability, expected value equals ev
  const q = v.breakEvenWorst;
  const others = v.rows.filter((r) => r.name !== 'down');
  const om = others.reduce((a, r) => a + r.p * r.value, 0) / others.reduce((a, r) => a + r.p, 0);
  close(q * v.rows.find((r) => r.name === 'down').value + (1 - q) * om, ev, 1e-6);
  assert.throws(() => scenarioView({ ev, fcf0: 100, scenarios: [{ name: 'x', p: 0.5, g: 0 }] }));
});

test('concentration HHI lower bound', () => {
  const c = concentration([14, 11, 11]);
  close(c.hhiLowerBound, 0.0438, 1e-12);
  close(c.topShare, 0.36, 1e-12);
});

test('ex-controversy quality equals the core engine on the same inputs', () => {
  const c = PUBLIC_CASES[0];
  close(evaluatePublic(c, { mc: false }).qualityExControversy, evaluate(c).nfe, 1e-12);
});
