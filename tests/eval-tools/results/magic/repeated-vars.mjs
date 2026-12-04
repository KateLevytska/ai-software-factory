// BE-CQ-17 / FE-CQ-19 of the factory ("a value of the product's variables written into code again")
// applied to a product whose variables live in its own product.variables.yaml (mode A has no
// generated product.config.ts, so the factory's check silently skips it).
// usage: node repeated-vars.mjs <product root> [--config <path to product.config.ts>]
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import yaml from 'js-yaml';
const [root, flag, cfgPath] = process.argv.slice(2);
const { findRepeatedVariables } = await import(join(process.env.HOME, 'mnt/experiment-runs-03/ad-1/product/.factory/core/checks/product-variables.mjs'));
const walk = (d, out = []) => { if (!existsSync(d)) return out; for (const n of readdirSync(d)) { if (['node_modules','dist','coverage','.angular'].includes(n)) continue; const f = join(d, n); statSync(f).isDirectory() ? walk(f, out) : n.endsWith('.ts') && out.push(f); } return out; };
const VIRTUAL = '__virtual__/product.config.ts';
const configText = flag === '--config' ? readFileSync(cfgPath, 'utf8')
  : `export const PRODUCT_CONFIG = ${JSON.stringify(yaml.load(readFileSync(join(root, 'product.variables.yaml'), 'utf8')))} as const;`;
let total = 0;
for (const layer of ['backend/src', 'frontend/src/app']) {
  const files = walk(join(root, layer)).filter(f => !/product\.config\.ts$/.test(f));
  const found = findRepeatedVariables({ files: [VIRTUAL, ...files], read: f => (f === VIRTUAL ? configText : readFileSync(f, 'utf8')) });
  total += found.length;
  console.log(`${layer}: ${found.length}`);
  for (const x of found) console.log('   ', relative(root, x.file) + ':' + x.line, '|', x.message.slice(0, 130));
}
console.log('total', total);
