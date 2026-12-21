// NFE 6.0 calculator UI. Implements the model in Greg Benjamin's NFE 6.0 paper via the shared core.
import * as N from '../core/nfe-core.js';
import { COMPONENTS, COMPONENT_LABELS, PROFILES, RISK_DIMENSIONS, resolveMetrics } from '../core/profiles.js';
import { CASES, PUBLIC_CASES } from '../core/cases.js';
import { evaluatePublic, CREDIBILITY } from '../core/public.js';
import { validationReport, parseCsv } from '../core/validate.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');
const sgn = (x, d = 1) => (Math.abs(x) < 0.05 && d === 1 ? '0.0' : (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d));
const COLOR = { innovation: 'var(--c-inn)', market: 'var(--c-mkt)', operational: 'var(--c-ops)', financial: 'var(--c-fin)', leadership: 'var(--c-lead)' };
const SHORT = { innovation: 'Innovation', market: 'Market', operational: 'Operations', financial: 'Finance', leadership: 'Leadership' };
const BAND_COLOR = [[0, 25, '#8c2f39'], [25, 40, '#b8664a'], [40, 50, '#c9a24a'], [50, 60, '#8fae7c'], [60, 75, '#3f8c6f'], [75, 100, '#1f5c4b']];
const STORE = 'nfe6-state-v2';
const ALL = [...CASES, ...PUBLIC_CASES];
const clone = (o) => JSON.parse(JSON.stringify(o));

const blank = () => ({
  id: 'custom', name: 'Untitled company', profile: 'saas', asOf: new Date().toISOString().slice(0, 10),
  stage: { revenue: 20e6, ageMonths: 36, totalFunding: 20e6, employees: 80, productMaturity: 0.4 },
  metrics: {}, risk: Object.fromEntries(RISK_DIMENSIONS.map((d) => [d.id, [0, 0, 0]])),
  market: { marketIndex: 0.5, sectorAttractiveness: 0.5, timingRelevance: 0.5, competitivePosition: 0.5 },
  provenance: { default: 'reported', risk: 'estimated' }, controversies: [], notes: [],
  valuation: { ev: 100, fcf0: 5, wacc: 0.1, gT: 0.03, years: 10, eventLossPricedIn: true, scenarios: [{ name: 'Bull', p: 0.25, g: 0.15 }, { name: 'Base', p: 0.5, g: 0.07 }, { name: 'Bear', p: 0.25, g: -0.03 }] },
});
const normalise = (s) => {
  const b = blank();
  s.risk = { ...b.risk, ...(s.risk ?? {}) };
  s.market = { ...b.market, ...(s.market ?? {}) };
  s.provenance = { ...b.provenance, ...(s.provenance ?? {}) };
  s.controversies ??= []; s.valuation ??= b.valuation; s.metrics ??= {}; s.notes ??= [];
  return s;
};
let state = (() => { try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.stage) return normalise(s); } catch {} return normalise(clone(PUBLIC_CASES[0])); })();
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {} };

// ---------------------------------------------------------------- tabs
const tabs = [...document.querySelectorAll('.tabs button')];
tabs.forEach((b) => b.addEventListener('click', () => {
  tabs.forEach((x) => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${b.dataset.tab}`));
  if (b.dataset.tab === 'public') renderPublic();
}));

// ---------------------------------------------------------------- toolbar
const caseSel = $('#caseSelect');
caseSel.innerHTML = `<option value="">A blank company</option>` + ALL.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
caseSel.addEventListener('change', () => {
  const c = ALL.find((x) => x.id === caseSel.value);
  state = c ? normalise(clone(c)) : blank();
  buildForm(); update();
});
const profSel = $('#profileSelect');
profSel.innerHTML = Object.entries(PROFILES).map(([id, p]) => `<option value="${id}">${esc(p.label)}</option>`).join('');
profSel.addEventListener('change', () => { state.profile = profSel.value; buildForm(); update(); });
$('#resetBtn').addEventListener('click', () => { state = blank(); caseSel.value = ''; buildForm(); update(); });
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${(state.name || 'company').replace(/[^\w-]+/g, '_')}.nfe.json` });
  a.click(); URL.revokeObjectURL(a.href);
});
$('#importFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { state = normalise(JSON.parse(await f.text())); buildForm(); update(); }
  catch (err) { alert(`That file isn't an NFE company file (${err.message}). Save one with "Save file" first.`); }
});
document.querySelectorAll('.filebtn').forEach((l) => l.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); l.querySelector('input').click(); } }));

// ---------------------------------------------------------------- form
const PROV = [['audited', 'A', 'Audited filing'], ['reported', 'R', 'Reported by the company or a credible source'], ['estimated', 'E', 'Your estimate']];
const provOf = (key) => state.provenance[key] ?? state.provenance.default ?? 'reported';
const provCtl = (key) => `<span class="prov" role="group" aria-label="Source">${PROV.map(([v, l, t]) => `<button type="button" data-prov="${key}" data-v="${v}" title="${t}" aria-pressed="${provOf(key) === v}">${l}</button>`).join('')}</span>`;
const MONEY = new Set(['revenue', 'totalFunding']);
const UNIT = { '%': '%', '$k': '$k', x: '×', months: 'mo' };

function buildForm() {
  profSel.value = state.profile in PROFILES ? state.profile : 'saas';
  const st = state.stage;
  const stageFields = [
    ['revenue', 'Annual revenue', '$M', 'Trailing twelve months, in millions.'], ['ageMonths', 'Age', 'months', 'Since incorporation.'],
    ['totalFunding', 'Equity raised', '$M', 'Total, all rounds, in millions.'], ['employees', 'Employees', '', 'Full-time.'],
    ['productMaturity', 'Product maturity', '0–1', '0 = prototype, 1 = mature platform.'],
  ];
  $('#stageInputs').innerHTML = stageFields.map(([k, l, u, n]) => `<div class="f"><label for="st-${k}">${l}</label>
    <div class="row"><input id="st-${k}" type="number" step="any" data-stage="${k}" value="${MONEY.has(k) ? +(st[k] / 1e6).toPrecision(8) : st[k] ?? ''}"><span class="unit">${u}</span>${provCtl(`stage.${k}`)}</div><span class="note">${n}</span></div>`).join('');
  const ms = resolveMetrics(state.profile);
  $('#metricGroups').innerHTML = COMPONENTS.map((c) => `<div class="group"><h4><span class="swatch" style="background:${COLOR[c]}"></span>${COMPONENT_LABELS[c]}</h4><div class="fields">${ms.filter((m) => m.component === c).map((m) => {
    const v = state.metrics[m.id];
    if (m.kind === 'rating') {
      return `<div class="f rating"><label for="m-${m.id}" title="${esc(m.help)}">${esc(m.label.replace(' (0–10)', ''))}</label>
        <div class="row"><input id="m-${m.id}" type="range" min="0" max="10" step="0.5" data-metric="${m.id}" value="${v ?? 5}" ${v === undefined ? 'data-unset="1"' : ''}><span class="val">${v === undefined ? '—' : fmt(v, 1)}</span>${provCtl(m.id)}</div>
        <span class="note">${esc(m.help)} ${v === undefined ? '<b>Not rated.</b>' : ''}</span></div>`;
    }
    const label = m.label.replace(/ \((%|\$k|x|months|YoY %|annual %|% of revenue)\)$/, '');
    return `<div class="f"><label for="m-${m.id}" title="${esc(m.help)}">${esc(label)}</label>
      <div class="row"><input id="m-${m.id}" type="number" step="any" data-metric="${m.id}" value="${v ?? ''}" placeholder="not known"><span class="unit">${UNIT[m.unit] ?? ''}</span>${provCtl(m.id)}</div>
      <span class="note">Typical peer: ${m.mid}${m.unit === '%' ? '%' : m.unit === '$k' ? 'k' : m.unit === 'x' ? '×' : ' ' + m.unit}${m.dir < 0 ? ', lower is better' : ''}.</span></div>`;
  }).join('')}</div></div>`).join('');
  $('#riskInputs').innerHTML = RISK_DIMENSIONS.map((d) => `<div class="risk"><div class="dim">${d.label}<small>weight ${d.alpha}${d.id === 'governance' ? ', full' : ''}</small></div>${d.factors.map((f, j) => `
    <label>${esc(f)}<span><input type="range" min="0" max="1" step="0.05" data-risk="${d.id}" data-j="${j}" value="${state.risk[d.id][j] ?? 0}" aria-label="${esc(d.label + ': ' + f)}"><output>${fmt(state.risk[d.id][j] ?? 0, 2)}</output></span></label>`).join('')}</div>`).join('');
  const mk = [['marketIndex', 'Overall market'], ['sectorAttractiveness', 'Sector'], ['timingRelevance', 'Timing'], ['competitivePosition', 'Relative position']];
  $('#marketInputs').innerHTML = mk.map(([k, l]) => `<div class="f"><label>${l} <output>${fmt(state.market[k], 2)}</output></label><input type="range" min="0" max="1" step="0.05" data-market="${k}" value="${state.market[k]}" aria-label="${l}"></div>`).join('');
}

$('#sheet').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.stage) state.stage[t.dataset.stage] = t.value === '' ? 0 : Number(t.value) * (MONEY.has(t.dataset.stage) ? 1e6 : 1);
  else if (t.dataset.metric) {
    const v = t.value === '' ? NaN : Number(t.value);
    if (!Number.isFinite(v)) delete state.metrics[t.dataset.metric]; else state.metrics[t.dataset.metric] = v;
    if (t.type === 'range') { t.removeAttribute('data-unset'); t.parentElement.querySelector('.val').textContent = fmt(v, 1); }
  } else if (t.dataset.risk) { state.risk[t.dataset.risk][+t.dataset.j] = +t.value; t.nextElementSibling.textContent = fmt(+t.value, 2); }
  else if (t.dataset.market) { state.market[t.dataset.market] = +t.value; t.parentElement.querySelector('output').textContent = fmt(+t.value, 2); }
  else return;
  schedule();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-prov]'); if (!b) return;
  state.provenance[b.dataset.prov] = b.dataset.v;
  b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  schedule();
});

let timer = null;
const schedule = () => { clearTimeout(timer); timer = setTimeout(update, 120); };

// ---------------------------------------------------------------- shared pieces
function ruler(nfe, lo, hi) {
  return `<div class="ruler" role="img" aria-label="Score ${fmt(nfe)}, likely range ${fmt(lo)} to ${fmt(hi)}">
    ${BAND_COLOR.map(([a, b, c]) => `<span class="seg" style="left:${a}%;width:${b - a}%;background:${c}"></span>`).join('')}
    <span class="ci" style="left:${lo}%;width:${Math.max(0.6, hi - lo)}%"></span><span class="pt" style="left:${nfe}%"></span>
    ${[0, 25, 50, 75, 100].map((t) => `<span class="tick" style="left:${t}%">${t}</span>`).join('')}</div>`;
}

// Waterfall from the typical-peer baseline (50) to the final score.
function waterfall(steps, total) {
  const xs = [50]; let cur = 50;
  for (const s of steps) { cur += s.v; xs.push(cur); }
  const lo = Math.max(0, Math.min(...xs, total) - 5), hi = Math.min(100, Math.max(...xs, total) + 5);
  const X = (v) => ((v - lo) / (hi - lo)) * 100;
  let at = 50;
  const row = (label, a, b, cls, num, total = false) => `<span class="lab ${total ? 'total' : ''}">${label}</span><span class="track"><span class="axis" style="left:${X(50)}%"></span><span class="wbar ${cls}" style="left:${X(Math.min(a, b))}%;width:${Math.max(cls === 'base' ? 1.2 : 0.6, Math.abs(X(b) - X(a)))}%"></span></span><span class="num ${total ? 'total' : ''} ${cls === 'up' ? 'pos' : cls === 'dn' ? 'neg' : ''}">${num}</span>`;
  let html = row('Typical peer', 50, 50, 'base', '50.0', true);
  for (const s of steps) { const a = at; at += s.v; html += row(esc(s.label), a, at, s.v >= 0 ? 'up' : 'dn', sgn(s.v)); }
  html += row('This company', total, total, 'base', fmt(total), true);
  return `<div class="wf">${html}</div>`;
}

function dragBars(items) {
  const rows = items.sort((a, b) => a.v - b.v);
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.v)));
  return `<div class="wf">${rows.map((x) => `<span class="lab" title="${esc(x.label)}">${esc(x.label)}</span><span class="track"><span class="wbar dn" style="left:0;width:${Math.max(0.6, (100 * Math.abs(x.v)) / max)}%"></span></span><span class="num neg">${sgn(x.v)}</span>`).join('')}</div>`;
}

function sentenceFor(r, mc) {
  const top = COMPONENTS.map((c) => [c, r.components[c].score]).sort((a, b) => b[1] - a[1]);
  const weak = top[top.length - 1];
  const parts = [];
  parts.push(`Strongest on ${COMPONENT_LABELS[top[0][0]].toLowerCase()}, weakest on ${COMPONENT_LABELS[weak[0]].toLowerCase()}.`);
  if (r.risk.RF > 0.25) parts.push(`Excess risks remove about ${fmt(100 * r.risk.RF, 0)}% of the base score.`);
  const w = mc.p95 - mc.p05;
  parts.push(w > 8 ? 'The range is wide because several inputs are estimates.' : 'The inputs are firm enough for a narrow range.');
  return parts.join(' ');
}

// ---------------------------------------------------------------- assess results
function update() {
  save();
  const r = N.evaluate(state);
  const mc = N.monteCarlo(state, { n: 1000 });
  const sh = N.shapley(r);
  const dec = N.decompose(r);
  const lev = N.levers(state).slice(0, 5);
  const steps = [
    ...COMPONENTS.map((c) => ({ label: COMPONENT_LABELS[c], v: sh.phi[c] })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)),
    { label: 'Excess risks', v: -dec.riskDrag },
    ...(Math.abs(dec.marketEffect) > 0.05 ? [{ label: 'Market conditions', v: dec.marketEffect }] : []),
  ];
  $('#results').innerHTML = `
    <p class="who">${esc(state.name)}${state.asOf ? `, as of ${esc(state.asOf)}` : ''}</p>
    <div class="headline"><span class="score">${fmt(r.nfe)}</span><span class="band">${r.rating}</span></div>
    <p class="sentence">Likely range ${fmt(mc.p05)} to ${fmt(mc.p95)}. ${sentenceFor(r, mc)}</p>
    ${ruler(r.nfe, mc.p05, mc.p95)}
    <h3>From a typical peer to this company</h3>
    ${waterfall(steps, r.nfe)}
    <h3>Components</h3>
    <table class="grid comp"><tr><th>Component</th><th>Score</th><th>Weight</th><th>Data</th></tr>
      ${COMPONENTS.map((c) => `<tr><td><span class="minibar" style="width:${Math.max(4, r.components[c].score * 0.6)}px;background:${COLOR[c]}"></span>${SHORT[c]}</td><td>${fmt(r.components[c].score)}</td><td>${fmt(100 * r.weights.w[c], 0)}%</td><td>${fmt(100 * r.components[c].coverage, 0)}%</td></tr>`).join('')}</table>
    <div class="facts"><div><b>${fmt(r.stage.S)}</b><span>Stage, of 100</span></div><div><b>${fmt(r.base)}</b><span>Before risks</span></div><div><b>${fmt(100 * r.risk.RF, 0)}%</b><span>Removed by risks</span></div></div>
    <h3>What would move the score most</h3>
    <table class="grid"><tr><th>If this reached a strong peer's level</th><th>Now</th><th>Target</th><th>Gain</th></tr>
      ${lev.map((l) => `<tr><td>${esc(l.label.replace(/ \(.*\)$/, ''))}</td><td>${l.from === null ? 'unknown' : fmt(l.from, 1)}</td><td>${fmt(l.to, 1)}</td><td class="pos">${sgn(l.delta, 1)}</td></tr>`).join('')}</table>
    <details class="more"><summary>Risk by dimension</summary>
      <table class="grid"><tr><th>Dimension</th><th>Excess severity</th><th>Weight</th></tr>${RISK_DIMENSIONS.map((d) => `<tr><td>${d.label}</td><td>${fmt(r.risk.dims[d.id], 3)}</td><td>${d.alpha}</td></tr>`).join('')}</table></details>
    ${state.notes?.length ? `<details class="more"><summary>Sources and notes for this example</summary><ul class="fine">${state.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}
    <p class="fine">Decision support, not a valuation or investment advice. Peer anchors are unvalidated priors from the NFE 6.0 paper.</p>`;
  if ($('#tab-public').classList.contains('active')) renderPublic();
}

// ---------------------------------------------------------------- listed-company view
function eventRow(ev, i, h) {
  const dims = RISK_DIMENSIONS.map((d) => `<option value="${d.id}" ${ev.dimension === d.id ? 'selected' : ''}>${d.label}</option>`).join('');
  const EVL = { adjudicated: 'Ruled on by a court or regulator', admitted: 'Confirmed by the company', charged: 'Formally charged', corroborated: 'Several credible reports', reported: 'One credible report', rumor: 'Rumour' };
  const evs = Object.keys(CREDIBILITY).map((k) => `<option value="${k}" ${ev.evidence === k ? 'selected' : ''}>${EVL[k]}</option>`).join('');
  return `<div class="event" data-ev="${i}">
    <label class="wide">What happened<input type="text" data-evf="title" value="${esc(ev.title)}"></label>
    <label>Risk it raises<select data-evf="dimension">${dims}</select></label>
    <label>Evidence<select data-evf="evidence">${evs}</select></label>
    <label>Chance it ends badly<input type="number" min="0" max="1" step="0.05" data-evf="p" value="${ev.p}"></label>
    <label>Value lost if so<input type="number" min="0" max="1" step="0.05" data-evf="severity" value="${ev.severity}"></label>
    <label>Share of business<input type="number" min="0" max="1" step="0.01" data-evf="exposure" value="${ev.exposure ?? 1}"></label>
    <label>Status<select data-evf="status"><option value="open" ${ev.status !== 'resolved' ? 'selected' : ''}>Open</option><option value="resolved" ${ev.status === 'resolved' ? 'selected' : ''}>Resolved</option></select></label>
    <div class="hz"><span>Hazard ${fmt(h, 3)}</span><span class="meter"><i style="width:${Math.min(100, h * 500)}%"></i></span><button type="button" class="quiet rm" data-del="${i}">Remove</button></div></div>`;
}

function buildPublicForm(r) {
  const hs = r?.overlay.events.map((e) => e.h) ?? [];
  $('#eventList').innerHTML = state.controversies.map((ev, i) => eventRow(ev, i, hs[i] ?? 0)).join('') || '<p class="help">No controversies recorded. Add one for each dated event, such as an investigation, a restatement or a lawsuit.</p>';
  const v = state.valuation;
  const vf = [['ev', 'Enterprise value', 'bn'], ['fcf0', 'Free cash flow, run-rate', 'bn'], ['wacc', 'Discount rate', 'e.g. 0.10'], ['gT', 'Growth after year 10', 'e.g. 0.03'], ['years', 'Forecast years', '']];
  $('#valInputs').innerHTML = vf.map(([k, l, u]) => `<div class="f"><label for="v-${k}">${l}</label><div class="row"><input id="v-${k}" type="number" step="any" data-val="${k}" value="${v[k]}"><span class="unit">${u}</span></div></div>`).join('') +
    `<div class="f"><label><input type="checkbox" data-val="eventLossPricedIn" ${v.eventLossPricedIn ? 'checked' : ''}> The price already reflects the controversies</label></div>`;
  $('#scenInputs').innerHTML = `<h3>Your scenarios</h3><table class="grid"><tr><th>Scenario</th><th>Probability</th><th>Yearly FCF growth</th></tr>${v.scenarios.map((s, i) => `<tr><td><input type="text" data-sc="${i}" data-scf="name" value="${esc(s.name)}" aria-label="Scenario name"></td><td><input type="number" step="0.05" data-sc="${i}" data-scf="p" value="${s.p}" aria-label="Probability"></td><td><input type="number" step="0.01" data-sc="${i}" data-scf="g" value="${s.g}" aria-label="Growth"></td></tr>`).join('')}</table>`;
}

$('#tab-public').addEventListener('input', (e) => {
  const t = e.target;
  const row = t.closest('[data-ev]');
  if (row && t.dataset.evf) { const ev = state.controversies[+row.dataset.ev]; ev[t.dataset.evf] = t.type === 'number' ? Number(t.value) : t.value; }
  else if (t.dataset.val) state.valuation[t.dataset.val] = t.type === 'checkbox' ? t.checked : Number(t.value);
  else if (t.dataset.sc) { const s = state.valuation.scenarios[+t.dataset.sc]; s[t.dataset.scf] = t.dataset.scf === 'name' ? t.value : Number(t.value); }
  else return;
  save(); clearTimeout(timer); timer = setTimeout(() => renderPublic(false), 150);
});
$('#tab-public').addEventListener('click', (e) => {
  if (e.target.dataset.del !== undefined) { state.controversies.splice(+e.target.dataset.del, 1); save(); renderPublic(); }
});
$('#addEvent').addEventListener('click', () => {
  state.controversies.push({ id: `event-${Date.now()}`, title: 'Describe the event', dimension: 'governance', evidence: 'reported', p: 0.3, severity: 0.1, exposure: 1, date: new Date().toISOString().slice(0, 10), status: 'open' });
  save(); renderPublic();
});

function renderPublic(rebuild = true) {
  let r, err = '';
  try { r = evaluatePublic(state, { n: 1000 }); } catch (e) { err = e.message; }
  if (rebuild) buildPublicForm(r);
  if (!r) { $('#publicResults').innerHTML = `<p class="neg">${esc(err)}. Check that scenario probabilities add up to 1.</p>`; $('#publicHead').innerHTML = ''; return; }
  // refresh hazard meters without rebuilding inputs
  if (!rebuild) document.querySelectorAll('#eventList .event').forEach((el, i) => { const h = r.overlay.events[i]?.h ?? 0; el.querySelector('.hz span').textContent = `Hazard ${fmt(h, 3)}`; el.querySelector('.meter i').style.width = `${Math.min(100, h * 500)}%`; });
  const v = r.valuation;
  $('#publicHead').innerHTML = `<div class="trio">
    <div><span class="lbl">Fundamentals alone</span><b>${fmt(r.qualityExControversy)}</b><p>${N.rating(r.qualityExControversy)}. Financials, ratings and structural risks.</p></div>
    <div><span class="lbl">After controversies</span><b>${fmt(r.quality.nfe)}</b><p>${r.quality.rating}, likely range ${fmt(r.mc.p05)} to ${fmt(r.mc.p95)}. Down ${fmt(r.controversyDrag)} points.</p></div>
    <div><span class="lbl">What the price assumes</span><b>${v?.impliedGrowth == null ? '—' : fmt(100 * v.impliedGrowth) + '%'}</b><p>Yearly free-cash-flow growth for ${state.valuation.years} years at a ${fmt(100 * state.valuation.wacc, 0)}% discount rate.</p></div></div>`;
  $('#publicResults').innerHTML = `
    <h3 style="margin-top:0">Where the controversy drag comes from</h3>
    ${dragBars(r.overlay.events.map((e, i) => {
      const without = evaluatePublic({ ...state, controversies: state.controversies.filter((_, j) => j !== i) }, { mc: false }).quality.nfe;
      return { label: e.title.split(/[;(]/)[0], v: r.quality.nfe - without };
    }))}
    <p class="fine" style="margin-top:6px">Each bar is how many points the score loses because of that event, with the others held in place.</p>
    ${v ? `<h3>Your scenarios against today's price</h3>
    <table class="grid"><tr><th>Scenario</th><th>Chance</th><th>Value</th><th>vs today</th></tr>${v.rows.map((x) => `<tr><td>${esc(x.name)}</td><td>${fmt(100 * x.p, 0)}%</td><td>${fmt(x.value, 0)}</td><td class="${x.ret >= 0 ? 'pos' : 'neg'}">${sgn(100 * x.ret)}%</td></tr>`).join('')}</table>
    <div class="facts"><div><b>${sgn(100 * v.expectedReturn)}%</b><span>Expected, all scenarios</span></div>
      <div><b>${v.breakEvenWorst == null ? '—' : fmt(100 * v.breakEvenWorst, 0) + '%'}</b><span>Bear chance at which the price is fair</span></div>
      <div><b>${fmt(100 * r.overlay.evi, 0)}%</b><span>Expected value at risk from events</span></div></div>` : ''}
    <p class="fine">Event parameters and scenarios are your judgements. Change one at a time to see which of them drives the answer.</p>`;
}

// ---------------------------------------------------------------- validate
let csvRows = null;
$('#csvFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  csvRows = parseCsv(await f.text());
  const hdr = csvRows[0] ?? [];
  const opts = hdr.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('');
  $('#scoreCol').innerHTML = opts; $('#outcomeCol').innerHTML = opts;
  const guess = (re) => hdr.findIndex((h) => re.test(h));
  if (guess(/nfe|score/i) >= 0) $('#scoreCol').value = guess(/nfe|score/i);
  if (guess(/fail|default|outcome|adverse|event|^y$/i) >= 0) $('#outcomeCol').value = guess(/fail|default|outcome|adverse|event|^y$/i);
});
function showValidation(scores, ys, label) {
  const rep = validationReport(scores, ys, { B: 1000 });
  const verdict = rep.auc.lo > 0.5 ? 'NFE separates good and bad outcomes better than chance on this data.' : 'On this data NFE does not reliably separate good and bad outcomes.';
  $('#validateOut').innerHTML = `<div class="sheet">
    <h3>${esc(label)}</h3><p class="sentence">${rep.n} companies, ${rep.events} bad outcomes (${fmt(100 * rep.prevalence)}%). ${verdict} ${rep.inSample ? 'These are in-sample figures.' : ''}</p>
    <table class="grid"><tr><th>Measure</th><th>Result</th><th>What good looks like</th></tr>
      <tr><td>AUC, with 95% range</td><td>${fmt(rep.auc.auc, 3)} (${fmt(rep.auc.lo, 3)} to ${fmt(rep.auc.hi, 3)})</td><td>Above 0.5; 0.7+ is useful</td></tr>
      <tr><td>Brier score</td><td>${fmt(rep.brier, 3)}</td><td>Below ${fmt(rep.brierNull, 3)} (guessing the average)</td></tr>
      <tr><td>Calibration slope</td><td>${fmt(rep.calibration.slope, 2)}</td><td>Close to 1</td></tr>
      <tr><td>Calibration intercept</td><td>${fmt(rep.calibration.intercept, 2)}</td><td>Close to 0</td></tr>
      <tr><td>Expected calibration error</td><td>${fmt(rep.ece.ece, 3)}</td><td>Close to 0</td></tr>
      ${rep.netBenefit.map((x) => `<tr><td>Net benefit, acting at ${fmt(100 * x.pt, 0)}% risk</td><td>${fmt(x.model, 3)}</td><td>Above ${fmt(x.treatAll, 3)} (act on everyone)</td></tr>`).join('')}
    </table>
    <p class="fine">Fitted probability of a bad outcome: 1 / (1 + e<sup>−(${fmt(rep.mapping.a, 3)} ${rep.mapping.b < 0 ? '−' : '+'} ${fmt(Math.abs(rep.mapping.b), 4)} × NFE)</sup>).</p></div>`;
}
$('#runValidate').addEventListener('click', () => {
  if (!csvRows) { alert('Choose a CSV file first. It needs a column of NFE scores and a column of 0/1 outcomes.'); return; }
  const si = +$('#scoreCol').value, oi = +$('#outcomeCol').value;
  const rows = csvRows.slice(1).filter((r) => Number.isFinite(+r[si]) && r[oi] !== undefined && r[oi] !== '');
  try { showValidation(rows.map((r) => +r[si]), rows.map((r) => (+r[oi] ? 1 : 0)), 'Your data'); } catch (e) { alert(`The test could not run: ${e.message}`); }
});
$('#demoValidate').addEventListener('click', () => {
  const rng = N.mulberry32(7); const z = () => Math.sqrt(-2 * Math.log(rng() || 1e-12)) * Math.cos(2 * Math.PI * rng());
  const s = [], y = [];
  for (let i = 0; i < 800; i++) { const q = z(); s.push(50 + 12 * (0.7 * q + 0.7 * z())); y.push(rng() < 1 / (1 + Math.exp(1 + 1.3 * q)) ? 1 : 0); }
  showValidation(s, y, 'Simulated data (shows how the test works, proves nothing)');
});

// ---------------------------------------------------------------- boot
buildForm();
update();
caseSel.value = ALL.some((c) => c.id === state.id) ? state.id : '';
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
