// axe-core 4 (eval-tools/axe.min.js) on the pages of a running product, desktop and mobile viewports.
// usage: node axe-run.mjs <name> <out dir> <playwright-core dir> <url>...
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const [name, out, pwDir, ...urls] = process.argv.slice(2);
const { chromium } = createRequire(join(pwDir, 'package.json'))('./index.js');
const AXE = join(dirname(fileURLToPath(import.meta.url)), 'axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
mkdirSync(out, { recursive: true });
let browser;
try { browser = await chromium.launch({ channel: 'chrome' }); } catch { browser = await chromium.launch(); }
for (const [vp, size] of Object.entries(VIEWPORTS)) {
  const context = await browser.newContext({ viewport: size, locale: 'uk-UA' });
  for (const url of urls) {
    const page = await context.newPage();
    const pageName = new URL(url).pathname.replace(/^\/$/, '/home').split('/').filter(Boolean)[0] === 'hotels' && new URL(url).pathname.split('/').length > 2 ? 'hotel' : (new URL(url).pathname === '/' ? 'home' : new URL(url).pathname.split('/').filter(Boolean)[0]);
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForTimeout(1500);
      await page.addScriptTag({ path: AXE });
      const result = await page.evaluate(tags => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] }), TAGS);
      writeFileSync(join(out, `${name}-${pageName}-${vp}.json`), JSON.stringify({ url, viewport: vp, violations: result.violations, incomplete: result.incomplete }, null, 1));
      console.log(`   axe ${vp} ${pageName}: ${result.violations.length} rules violated, ${result.violations.reduce((n, v) => n + v.nodes.length, 0)} elements`);
    } catch (error) { console.log(`   axe ${vp} ${url}: failed — ${error.message.split('\n')[0]}`); }
    await page.close();
  }
  await context.close();
}
await browser.close();
