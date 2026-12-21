// One-command, self-validating build.
//   node scripts/build.mjs             tests → web build (dist/) → single-file HTML (dist/nfe6-standalone.html)
//   node scripts/build.mjs --paper     … plus regenerate paper tables, figures, DOCX and PDF
//   node scripts/build.mjs --desktop   … plus Electron installer for the current OS (release/)
// Any failing step stops the build.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const run = (cmd, label) => { console.log(`\n▶ ${label}`); execSync(cmd, { cwd: root, stdio: 'inherit' }); };

run('node scripts/gen-paper-tables.mjs', 'Generate paper values and regression locks');
run('node --test test/*.test.js', 'Run test suite');

const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'icons'), { recursive: true });
const { build } = await import('esbuild');
await build({ entryPoints: [join(root, 'src/web/app-entry.js')], bundle: true, format: 'iife', target: ['es2020'], minify: true, outfile: join(dist, 'app.js'), logLevel: 'error' });
cpSync(join(root, 'src/web/icons'), join(dist, 'icons'), { recursive: true });
for (const f of ['styles.css', 'manifest.webmanifest']) cpSync(join(root, 'src/web', f), join(dist, f));
const html = readFileSync(join(root, 'src/web/index.html'), 'utf8').replace('<script type="module" src="app.js"></script>', '<script defer src="app.js"></script>');
writeFileSync(join(dist, 'index.html'), html);
const hash = createHash('sha256').update(readFileSync(join(dist, 'app.js'))).update(readFileSync(join(dist, 'styles.css'))).digest('hex').slice(0, 10);
writeFileSync(join(dist, 'sw.js'), readFileSync(join(root, 'src/web/sw.js'), 'utf8').replace('__BUILD__', hash));
// Single-file, fully offline HTML (no service worker, no manifest).
const css = readFileSync(join(dist, 'styles.css'), 'utf8');
const js = readFileSync(join(dist, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
const icon = readFileSync(join(dist, 'icons/icon-192.png')).toString('base64');
const single = html.replace('<link rel="stylesheet" href="styles.css">', `<style>${css}</style>`)
  .replace('<script defer src="app.js"></script>', `<script>${js}</script>`)
  .replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/href="icons\/icon-192.png"/g, `href="data:image/png;base64,${icon}"`);
writeFileSync(join(dist, 'nfe6-standalone.html'), single);
console.log(`\n✔ Web build: dist/ (${readdirSync(dist).length} entries), dist/nfe6-standalone.html, cache ${hash}`);

if (args.has('--paper')) {
  run('python3 scripts/make-figures.py', 'Draw figures');
  run('node scripts/render-paper.mjs', 'Render paper (DOCX + PDF)');
}
if (args.has('--desktop')) run('npx electron-builder --publish never', 'Package desktop app');
console.log('\n✔ Build complete');
