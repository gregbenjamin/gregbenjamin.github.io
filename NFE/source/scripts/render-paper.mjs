// Substitutes engine-generated values and tables into paper/nfe6.md → paper/build/nfe6.resolved.md,
// then builds DOCX (native Word equations) and PDF (XeLaTeX) with pandoc. Fails on any unresolved placeholder.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = join(root, 'paper');
const gen = join(P, 'generated');
const build = join(P, 'build');
mkdirSync(build, { recursive: true });
const V = JSON.parse(readFileSync(join(gen, 'values.json'), 'utf8'));
const DOCS = [['nfe6.md', 'NFE_6.0_Greg_Benjamin'], ['nfe6-discussion.md', 'NFE_6.0_Discussion_Document_Greg_Benjamin']];
for (const [src, name] of DOCS) render(src, name);

function render(src, name) {
let md = readFileSync(join(P, src), 'utf8');
const missing = new Set();
md = md.replace(/\{\{table:([\w-]+)\}\}/g, (_, k) => {
  const f = join(gen, `table_${k}.md`);
  if (!existsSync(f)) { missing.add(`table:${k}`); return ''; }
  return readFileSync(f, 'utf8').trim();
});
md = md.replace(/\{\{([\w.-]+)\}\}/g, (_, k) => (k in V ? V[k] : (missing.add(k), `??${k}??`)));
// Escape currency dollar signs so pandoc does not read them as TeX math delimiters.
md = md.replace(/\$(?=\d[\d.,]*(?:\s*(?:million|billion|trillion)|[kMBT]\b|\s+(?:of|for|per|against|in|to|and|or)\b|[,;)]|\s+[a-z]|\.\s|\s*$))/gm, '\\$').replace(/\(\$k\)/g, '(\\$k)');
if (missing.size) { console.error('Unresolved placeholders:', [...missing].join(', ')); process.exit(1); }
const out = join(build, src.replace('.md', '.resolved.md'));
writeFileSync(out, md);
const args = (fmt) => [out, '--from', 'markdown+tex_math_dollars+pipe_tables+implicit_figures+autolink_bare_uris', '--resource-path', P, '--standalone'];
execFileSync('pandoc', [...args(), '--reference-doc', join(P, 'reference.docx'), '-o', join(build, `${name}.docx`)], { stdio: 'inherit' });
execFileSync('pandoc', [...args(), '--pdf-engine', 'xelatex', '--include-in-header', join(P, 'header.tex'),
  '-V', 'geometry:margin=1in', '-V', 'fontsize=11pt', '-V', 'mainfont=TeX Gyre Termes', '-V', 'linestretch=1.15',
  '-V', 'colorlinks=true', '-V', 'linkcolor=black', '-V', 'urlcolor=blue!50!black', '-o', join(build, `${name}.pdf`)], { stdio: 'inherit' });
console.log(`render-paper: ${name}.docx and ${name}.pdf in paper/build/`);
}
