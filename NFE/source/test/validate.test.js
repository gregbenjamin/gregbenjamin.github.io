import test from 'node:test';
import assert from 'node:assert/strict';
import { auc, bootstrapAuc, brier, logisticFit, calibration, ece, netBenefit, validationReport, parseCsv } from '../src/core/validate.js';

test('AUC: perfect, inverted, ties, hand example', () => {
  assert.equal(auc([1, 2, 3, 4], [0, 0, 1, 1]), 1);
  assert.equal(auc([4, 3, 2, 1], [0, 0, 1, 1]), 0);
  assert.equal(auc([1, 1, 1, 1], [0, 1, 0, 1]), 0.5);
  // pairs (pos,neg): (2,1)>,(2,3)<,(4,1)>,(4,3)> → 3/4
  assert.equal(auc([1, 2, 3, 4], [0, 1, 0, 1]), 0.75);
});

test('bootstrap CI contains the point AUC', () => {
  const s = Array.from({ length: 200 }, (_, i) => i + (i % 7) * 10);
  const y = s.map((v, i) => (i % 3 === 0 ? 1 : 0));
  const r = bootstrapAuc(s, y, { B: 300 });
  assert.ok(r.lo <= r.auc && r.auc <= r.hi);
});

test('logistic fit recovers known coefficients', () => {
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const x = [], y = [];
  for (let i = 0; i < 20000; i++) { const xi = rnd() * 6 - 3; x.push(xi); y.push(rnd() < 1 / (1 + Math.exp(-(-0.5 + 1.5 * xi))) ? 1 : 0); }
  const f = logisticFit(x, y);
  assert.ok(f.converged);
  assert.ok(Math.abs(f.a + 0.5) < 0.08 && Math.abs(f.b - 1.5) < 0.1, JSON.stringify(f));
  const cal = calibration(x.map((xi) => 1 / (1 + Math.exp(-(-0.5 + 1.5 * xi)))), y);
  assert.ok(Math.abs(cal.slope - 1) < 0.08 && Math.abs(cal.intercept) < 0.08);
});

test('Brier, ECE and net benefit basics', () => {
  assert.equal(brier([1, 0], [1, 0]), 0);
  assert.equal(brier([0.5, 0.5], [1, 0]), 0.25);
  assert.ok(Math.abs(ece([0.05, 0.95], [0, 1]).ece - 0.05) < 1e-12);
  assert.ok(Math.abs(netBenefit([0.9, 0.1], [1, 0], 0.5) - 0.5) < 1e-12);
});

test('validation report and CSV parsing', () => {
  const rows = parseCsv('nfe,failed\n"80",0\n70,0\n40,1\r\n30,1\n55,0\n45,1\n');
  assert.equal(rows.length, 7);
  const nfe = rows.slice(1).map((r) => +r[0]);
  const y = rows.slice(1).map((r) => +r[1]);
  const rep = validationReport(nfe, y, { B: 200 });
  assert.equal(rep.auc.auc, 1);
  assert.equal(rep.n, 6);
});
