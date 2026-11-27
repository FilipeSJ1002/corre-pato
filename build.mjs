// Gera dist/ para o deploy: um JS e um CSS minificados + index.html.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, rm, copyFile, readdir } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
// limpa o build anterior, mas mantém o vínculo com o projeto do Vercel (dist/.vercel)
for (const f of await readdir('dist')) if (f !== '.vercel') await rm(`dist/${f}`, { recursive: true, force: true });
await build({
  entryPoints: { app: 'public/js/app.js', 'truco-engine': 'public/lib/truco.js', 'truco-ui': 'public/js/truco-view.js', 'poker-engine': 'public/lib/poker.js' },
  bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2020', outdir: 'dist', chunkNames: 'c-[hash]', legalComments: 'none',
});
const css = (await readFile('public/css/app.css', 'utf8')) + '\n' + (await readFile('public/css/truco.css', 'utf8'));
await build({ stdin: { contents: css, loader: 'css' }, minify: true, outfile: 'dist/app.css', logLevel: 'error' });
const v = Date.now().toString(36);
let html = await readFile('public/index.html', 'utf8');
html = html.replace('<link rel="stylesheet" href="/css/app.css">\n<link rel="stylesheet" href="/css/truco.css">', `<link rel="stylesheet" href="/app.css?v=${v}">`)
  .replace('<script type="module" src="/js/app.js"></script>', `<script type="module" src="/app.js?v=${v}"></script>`);
if (!html.includes('/app.css?v=') || !html.includes('/app.js?v=')) throw new Error('index.html não foi reescrito');
await writeFile('dist/index.html', html);
await copyFile('public/favicon.svg', 'dist/favicon.svg');
console.log('dist pronto');
