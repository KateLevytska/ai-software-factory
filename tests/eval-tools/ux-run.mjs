// Keyboard reachability, visible focus and responsive layout of a running product (Playwright, system Chrome).
// usage: node ux-run.mjs <name> <out dir> <playwright-core dir> <url>...
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [name, out, pwDir, ...urls] = process.argv.slice(2);
const { chromium } = createRequire(join(pwDir, 'package.json'))('./index.js');
const VIEWPORTS = { mobile: { width: 360, height: 780 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 800 } };
mkdirSync(out, { recursive: true });
let browser; try { browser = await chromium.launch({ channel: 'chrome' }); } catch { browser = await chromium.launch(); }
const pageName = u => { const p = new URL(u).pathname; return p === '/' ? 'home' : p.split('/').filter(Boolean).length > 1 ? 'hotel' : p.split('/').filter(Boolean)[0]; };
const result = { name, pages: {} };
for (const url of urls) {
  const pn = pageName(url); const r = result.pages[pn] = { url, layout: {}, keyboard: null };
  // 1. responsive layout at three widths
  for (const [vp, size] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({ viewport: size, locale: 'uk-UA' }); const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }); await page.waitForTimeout(1000);
      r.layout[vp] = await page.evaluate(() => {
        const W = window.innerWidth; const vis = el => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
        const els = [...document.body.querySelectorAll('*')].filter(vis);
        const overflowing = els.filter(el => el.getBoundingClientRect().right > W + 1 && getComputedStyle(el).position !== 'fixed').length;
        const smallText = els.filter(el => el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12).length;
        const targets = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')].filter(vis);
        const smallTargets = targets.filter(el => { const b = el.getBoundingClientRect(); return b.width < 24 || b.height < 24; }).length;
        return { horizontalScroll: document.documentElement.scrollWidth > W + 1, overflowingElements: overflowing, textBelow12px: smallText, interactive: targets.length, targetsBelow24px: smallTargets };
      });
      await page.screenshot({ path: join(out, `${name}-${pn}-${vp}.png`), fullPage: false });
    } catch (error) { r.layout[vp] = { error: error.message.split('\n')[0] }; }
    await context.close();
  }
  // 2. keyboard: Tab through the page, record focus stops, visible focus indication, and whether form fields and the primary action are reachable
  const context = await browser.newContext({ viewport: VIEWPORTS.desktop, locale: 'uk-UA' }); const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }); await page.waitForTimeout(1000);
    const stops = []; const seen = new Set();
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const s = await page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null;
        const cs = getComputedStyle(el); const key = el.tagName + '|' + (el.id || '') + '|' + (el.getAttribute('name') || '') + '|' + (el.textContent || '').trim().slice(0, 30);
        // visible focus: an outline, a box-shadow or a focus-visible ring class/style different from the unfocused state
        const focusedLook = cs.outlineStyle + cs.outlineWidth + cs.boxShadow + cs.borderColor + cs.backgroundColor;
        el.blur(); const bs = getComputedStyle(el); const blurredLook = bs.outlineStyle + bs.outlineWidth + bs.boxShadow + bs.borderColor + bs.backgroundColor; el.focus();
        return { key, tag: el.tagName.toLowerCase(), type: el.getAttribute('type'), role: el.getAttribute('role'), label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 40), visibleFocus: focusedLook !== blurredLook || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) };
      });
      if (!s) continue; if (seen.has(s.key)) break; seen.add(s.key); stops.push(s);
    }
    const skipLink = await page.evaluate(() => !![...document.querySelectorAll('a[href^="#"]')].find(a => /skip|перейти|до вмісту|контент|main/i.test(a.textContent + a.getAttribute('aria-label'))));
    const landmarks = await page.evaluate(() => ({ main: !!document.querySelector('main,[role=main]'), nav: !!document.querySelector('nav,[role=navigation]'), h1: document.querySelectorAll('h1').length }));
    r.keyboard = { stops: stops.length, withoutVisibleFocus: stops.filter(s => !s.visibleFocus).length, reachesEmail: stops.some(s => s.type === 'email' || /email|пошт/i.test(s.label)), reachesPassword: stops.some(s => s.type === 'password'), reachesSubmit: stops.some(s => (s.tag === 'button' && (s.type === 'submit' || !s.type)) || s.role === 'button'), skipLink, ...landmarks, sequence: stops.map(s => `${s.tag}${s.type ? ':' + s.type : ''}${s.label ? ' ' + s.label : ''}`) };
  } catch (error) { r.keyboard = { error: error.message.split('\n')[0] }; }
  await context.close();
  const k = r.keyboard; console.log(`   ux ${pn}: focus stops ${k.stops ?? '-'}, without visible focus ${k.withoutVisibleFocus ?? '-'}; mobile overflow ${r.layout.mobile?.overflowingElements ?? '-'}, hscroll ${r.layout.mobile?.horizontalScroll ?? '-'}, small targets ${r.layout.mobile?.targetsBelow24px ?? '-'}/${r.layout.mobile?.interactive ?? '-'}`);
}
await browser.close();
writeFileSync(join(out, `${name}.json`), JSON.stringify(result, null, 1));
