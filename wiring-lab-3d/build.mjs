// Bundles source, CSS and three.js into one index.html that also works offline, opened straight from disk.
// Needs three and esbuild: run `npm install` here, or point LAB3D_NODE_MODULES at a folder that has both.
// node build.mjs            Vietnamese by default, for private study
// node build.mjs --public   language from the browser, with a link back to the lab overview
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), pub = process.argv.includes('--public');
const nm = [
  join(here, 'node_modules'), process.env.LAB3D_NODE_MODULES,
].find((p) => p && existsSync(join(p, 'three')) && existsSync(join(p, 'esbuild')));
if (!nm) { console.error('three and esbuild not found. Run: npm install'); process.exit(1); }
const esbuild = createRequire(join(nm, 'x.js'))('esbuild');
const r = await esbuild.build({ entryPoints: [join(here, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', nodePaths: [nm], write: false, legalComments: 'inline', charset: 'utf8', define: { LAB_DEFAULT_LANG: JSON.stringify(pub ? 'auto' : 'vi') } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), css = readFileSync(join(here, 'src/styles.css'), 'utf8');
const [drop, keep] = pub ? ['PRIVATE', 'PUBLIC'] : ['PUBLIC', 'PRIVATE'];
const html = readFileSync(join(here, 'src/template.html'), 'utf8')
  .replace(new RegExp(`[ \\t]*<!--${drop}-->[\\s\\S]*?<!--/${drop}-->\\r?\\n?`, 'g'), '').replace(new RegExp(`<!--/?${keep}-->\\r?\\n?`, 'g'), '')
  .replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync(join(here, 'index.html'), html); console.log(`index.html ${(html.length / 1024).toFixed(0)} KB (${pub ? 'public' : 'private'} build)`);
