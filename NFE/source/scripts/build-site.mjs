// Assembles the public website: landing page + app/ + paper downloads → site/
//   node scripts/build-site.mjs [--no-paper]   (run scripts/build.mjs [--paper] first)
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'site');
rmSync(site, { recursive: true, force: true });
mkdirSync(join(site, 'paper'), { recursive: true });
cpSync(join(root, 'dist'), join(site, 'app'), { recursive: true });
const V = JSON.parse(readFileSync(join(root, 'paper/generated/values.json'), 'utf8'));
const pdf = 'NFE_6.0_Greg_Benjamin.pdf', docx = 'NFE_6.0_Greg_Benjamin.docx';
const dpdf = 'NFE_6.0_Discussion_Document_Greg_Benjamin.pdf', ddocx = 'NFE_6.0_Discussion_Document_Greg_Benjamin.docx';
const havePaper = !process.argv.includes('--no-paper') && existsSync(join(root, 'paper/build', pdf));
if (havePaper) for (const f of [pdf, docx, dpdf, ddocx].filter((x) => existsSync(join(root, 'paper/build', x)))) cpSync(join(root, 'paper/build', f), join(site, 'paper', f));
if (existsSync(join(root, 'nfe6-source.zip'))) cpSync(join(root, 'nfe6-source.zip'), join(site, 'nfe6-source.zip'));
writeFileSync(join(site, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>NFE 6.0 — Net Future Expectations</title>
<meta name="description" content="A stage-adaptive, uncertainty-aware framework for assessing private and public companies in the AI era.">
<link rel="icon" href="app/icons/icon-192.png">
<style>
:root{--bg:#F7F4EB;--ink:#17251F;--accent:#073E3B;--muted:#5d6a63;--line:#ddd6c4;--card:#fffdf7}
@media (prefers-color-scheme:dark){:root{--bg:#121a17;--ink:#e8ece9;--accent:#8fd1c6;--muted:#9fb0a8;--line:#2b3833;--card:#18221e}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:56px 20px}
h1{font-family:Georgia,serif;color:var(--accent);font-size:34px;line-height:1.2;margin:0 0 8px}
.sub{color:var(--muted);margin:0 0 28px}
a{color:var(--accent);font-weight:600}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:28px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px}
.card h2{font-size:16px;margin:0 0 6px}.card p{margin:0 0 10px;color:var(--muted);font-size:14px}
.btn{display:inline-block;background:var(--accent);color:var(--bg);padding:8px 14px;border-radius:8px;text-decoration:none;margin:2px 6px 2px 0}
.fig{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:22px 0}.fig div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px}
.fig b{display:block;font-size:24px;font-family:Georgia,serif}.fig span{font-size:12px;color:var(--muted)}
@media (max-width:560px){.fig{grid-template-columns:1fr}}
.small{font-size:13px;color:var(--muted)}
.warn{border:1px solid #d9b875;background:#f3e3c2;color:#3d2a07;border-radius:10px;padding:12px 14px;margin:8px 0 24px;font-size:14px}
@media (prefers-color-scheme:dark){.warn{background:#3a2e14;color:#f1dfb6;border-color:#6b5420}}
.h2{font-family:Georgia,serif;font-size:20px;color:var(--accent);margin:24px 0 6px}
code{font-size:12px}
</style></head><body><main>
<p class="small"><a href="../">← Projects</a></p>
<h1>Net Future Expectations (NFE) 6.0</h1>
<p class="sub">A stage-adaptive, uncertainty-aware framework for assessing private and public companies in the AI era.</p>
<p>NFE summarises a company's fundamental quality on a 0–100 scale, where 50 is a typical peer. Five components are weighted by the company's stage of development, risk enters as a bounded survival product, and every score comes with a Monte Carlo interval and an exact Shapley explanation. For listed companies, NFE reports quality before and after an evidence-graded controversy overlay, alongside the growth the share price already implies.</p>
<div class="warn" style="margin-top:18px"><b>For test and research purposes only.</b> Not investment, credit or financial advice.</div>
<div class="fig">
  <div><b>${V['nv.ex']}</b><span>NVIDIA, Dec 2026: financials and structural risks only (${V['nv.bandEx']})</span></div>
  <div><b>${V['nv.q']}</b><span>With the 2026 governance, control and export-control events overlaid (${V['nv.band']})</span></div>
  <div><b>${V['nv.ig']}%</b><span>Annual FCF growth for ten years implied by the price (10% discount rate)</span></div>
</div>
<div class="cards">
  <div class="card"><h2>Calculator</h2><p>Implements the paper's model exactly. Runs in any browser, installs on phones and tablets, and works offline. Nothing leaves your device.</p><a class="btn" href="app/">Open the calculator</a><a href="app/nfe6-standalone.html" download>Single-file version</a></div>
  ${havePaper ? `<div class="card"><h2>Paper</h2><p>Greg Benjamin, B.A. Economics, San José State University. First version June 2024; version 6.0, December 2026.</p><a class="btn" href="paper/${pdf}">PDF</a><a class="btn" href="paper/${docx}">Word</a></div>
  <div class="card"><h2>Discussion Document</h2><p>The same ideas without equations: what NFE measures, how to read a score, and five companies through its lens. By Greg Benjamin.</p><a class="btn" href="paper/${dpdf}">PDF</a><a class="btn" href="paper/${ddocx}">Word</a></div>` : ''}
  <div class="card"><h2>Desktop app</h2><p>The same calculator as an installable app for Windows, macOS and Linux. Works offline.</p>
    <a class="btn" href="https://github.com/gregbenjamin/gregbenjamin.github.io/releases/latest/download/NFE-6.0-win-x64.exe">Windows</a><a class="btn" href="https://github.com/gregbenjamin/gregbenjamin.github.io/releases/latest/download/NFE-6.0-mac-arm64.dmg">Mac (Apple silicon)</a><a class="btn" href="https://github.com/gregbenjamin/gregbenjamin.github.io/releases/latest/download/NFE-6.0-mac-x64.dmg">Mac (Intel)</a><a class="btn" href="https://github.com/gregbenjamin/gregbenjamin.github.io/releases/latest/download/NFE-6.0-linux-x86_64.AppImage">Linux</a>
    <p style="margin-top:10px">${existsSync(join(site, 'nfe6-source.zip')) ? '<a href="nfe6-source.zip">Download source</a> or ' : ''}<a href="https://github.com/gregbenjamin/gregbenjamin.github.io/tree/main/NFE/source">browse it on GitHub</a>.</p></div>
</div>
<div class="warn"><b>For test and research purposes only.</b> NFE is not investment, credit or financial advice, not a valuation and not a share-price forecast. Its peer anchors have not been validated on outcome data, and scores for real companies depend on judgements entered by the user. Do not use it as the basis for any financial decision.</div>
<h2 class="h2">Installing the desktop app</h2>
<p class="small">The installers are not code-signed, so your computer will warn you the first time. <b>Windows:</b> if SmartScreen appears, choose <i>More info</i>, then <i>Run anyway</i>; the installer then shows the research-use terms. <b>Mac:</b> open the .dmg and drag NFE 6.0 to Applications. The first time, right-click the app and choose <i>Open</i>, then <i>Open</i> again (or go to System Settings, Privacy &amp; Security, and choose <i>Open Anyway</i>). If macOS says the app "is damaged and can't be opened", that is the warning for unsigned downloads, not real damage: open Terminal and run <code>xattr -cr "/Applications/NFE 6.0.app"</code>, then open the app again. <b>Linux:</b> make the file executable (<code>chmod +x NFE-6.0-linux-x86_64.AppImage</code>) and run it. On first launch the app asks you to acknowledge that it is for test and research only. On phones, open the calculator in the browser and choose <i>Add to Home Screen</i> or <i>Install app</i>.</p>
<p class="small">The calculator implements the framework in Greg Benjamin's paper and was built by Yobie Benjamin and Greg Benjamin. The default anchors are priors that have not yet been validated on outcome data. NFE is decision support, not a valuation, a share-price forecast or investment advice.</p>
</main></body></html>
`);
console.log('site/ assembled' + (havePaper ? ' with paper' : ''));
