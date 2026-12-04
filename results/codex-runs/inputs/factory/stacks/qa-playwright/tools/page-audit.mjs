#!/usr/bin/env node
// Page audit of the design review (run-6): screenshots of the screens a frontend task changed, in
// each theme at a phone and a desktop width, and the contrast of every visible text against what
// it lies on — a plain colour, or the pixels of a photo under a glass card. Runs with the
// Playwright of the QA sandbox (--qa), against the running product (--base). Prints one JSON report.
// A screen behind sign-in is photographed as the first role whose session keeps it open: once a
// screen sends a visitor away, the QA suite's "sessions" project signs one user of each role in
// (run-11, R-26: every screen of an area was photographed as the sign-in page).
//
// Usage: node page-audit.mjs --qa <qa root> --base <frontend url> --out <dir>
//          --screens '[{"name":"hotels","path":"/hotels"}]' [--themes light,dark] [--widths 375,1280]
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import {
  decodePng,
  describeRedirect,
  describeServedPage,
  findLuminanceRange,
  findRequiredContrast,
  formatColour,
  isRequestedPage,
  layColours,
  listRoleSessions,
  measureTextContrast,
} from './page-audit-core.mjs';

const DEFAULT_WIDTHS = '375,1280';
const VIEWPORT_HEIGHT = 900;
const WHITE = { red: 255, green: 255, blue: 255, alpha: 1 };
/** Findings kept per screenshot: the first ones show the pattern; the rest repeat it. */
const MAX_FINDINGS_PER_SHOT = 40;
/** Texts over a picture measured per screenshot (each costs a clip screenshot). */
const MAX_PICTURE_SAMPLES = 60;
const TEXT_PREVIEW_LENGTH = 60;
const THEME_CLASS = 'dark';
/**
 * A screen of a busy preview: right after a restart or a merge the dev server rebuilds while QA
 * suites run, and 30 s ran out for four reviews in a row (run-12, 19:54–20:00).
 */
const NAVIGATION_TIMEOUT_MS = 90_000;
/** How long the app may take to draw something after the network is idle, before one reload. */
const RENDER_TIMEOUT_MS = 20_000;
/** QA's Playwright project and folder that sign one user of each role in (skill qa-e2e-playwright). */
const SESSIONS_PROJECT = 'sessions';
/** Where that project saves each role's browser state, `<role>.json` (ignored by git). */
const SESSIONS_STATE_DIR = '.auth';
/** A few sign-ins through the product's own pages. */
const SESSIONS_TIMEOUT_MS = 180_000;

/**
 * Runs in the page: every visible element with its own text, its colour, size and weight, and the
 * colour layers behind it up to the first opaque one — or `overPicture` when a background image
 * (a photo, a gradient) lies behind it. Colours go through a canvas, so oklch() and color() read
 * as sRGB.
 */
function collectTexts(limits) {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const readColour = css => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    return { red, green, blue, alpha: alpha / 255 };
  };
  const ownText = element =>
    [...element.childNodes]
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim())
      .join(' ')
      .trim();
  // A box that cuts away what it holds: sr-only (1 px, overflow hidden, clip rect(0 0 0 0)).
  const CLIPPED_AWAY = /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/;
  const cutsAway = node => {
    const style = getComputedStyle(node);
    if (CLIPPED_AWAY.test(style.clip)) return true;
    const box = node.getBoundingClientRect();
    return style.overflow === 'hidden' && (box.width <= 1 || box.height <= 1);
  };
  const isShown = (element, rect) => {
    const style = getComputedStyle(element);
    if (style.visibility !== 'visible' || Number(style.opacity) === 0) return false;
    // Text for screen readers only (sr-only: 1 px, clipped) is not seen — nor the text inside it
    // (run-12, D-02: `<data>4</data>` in the sr-only label of ht-stars was measured on the scrim).
    for (let node = element; node; node = node.parentElement) if (cutsAway(node)) return false;
    return rect.width > 1 && rect.height > 1;
  };
  const findLayers = element => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none') return { layers, overPicture: true };
      const colour = readColour(style.backgroundColor);
      if (colour.alpha > 0) layers.push(colour);
      if (colour.alpha === 1) return { layers, overPicture: false };
    }
    return { layers, overPicture: false };
  };
  const texts = [];
  let index = 0;
  for (const element of document.body.querySelectorAll('*')) {
    const text = ownText(element);
    if (!text) continue;
    const rect = element.getBoundingClientRect();
    if (!isShown(element, rect)) continue;
    const style = getComputedStyle(element);
    const { layers, overPicture } = findLayers(element);
    element.setAttribute('data-page-audit', String(index));
    texts.push({
      index,
      text: text.slice(0, limits.textLength),
      colour: readColour(style.color),
      fontSize: Number.parseFloat(style.fontSize),
      fontWeight: Number.parseInt(style.fontWeight, 10),
      layers,
      overPicture,
      box: {
        x: rect.left + window.scrollX,
        y: rect.top + window.scrollY,
        width: rect.width,
        height: rect.height,
      },
    });
    index++;
  }
  return texts;
}

/** The root element a running single-page app marks (Angular sets ng-version on it). */
const APP_ROOT_SELECTOR = '[ng-version]';

/** Runs in the page: the single-page app answered, not a static page. */
function isApplicationPage(selector) {
  return Boolean(document.querySelector(selector));
}

/** Runs in the page: the app drew something — text or a picture — not an empty root. */
function hasRenderedContent(selector) {
  const root = document.querySelector(selector);
  return Boolean(root && (root.innerText.trim() || root.querySelector('img, svg, canvas')));
}

/**
 * Waits until the app drew the screen; reloads once when it did not (a lazy chunk the rebuilding
 * dev server did not serve leaves an empty page: run-12, F-05 375 px shot of one colour, which the
 * designer could only call a blocker and the task went back to the developer).
 */
async function waitForRendered(page) {
  const drawn = () =>
    page
      .waitForFunction(hasRenderedContent, APP_ROOT_SELECTOR, { timeout: RENDER_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
  if (await drawn()) return;
  await page.reload({ waitUntil: 'networkidle', timeout: NAVIGATION_TIMEOUT_MS });
  if (await drawn()) return;
  throw new Error(
    `the app drew nothing in ${RENDER_TIMEOUT_MS / 1000} s, also after a reload (a busy preview, not the screen's design)`
  );
}

/** Hides or shows one text, so its clip shows only what lies behind it. */
function hideText(target) {
  const element = document.querySelector(`[data-page-audit="${target.index}"]`);
  if (!element) return;
  if (target.hidden) {
    element.style.setProperty('color', 'transparent', 'important');
    element.style.setProperty('text-shadow', 'none', 'important');
  } else {
    element.style.removeProperty('color');
    element.style.removeProperty('text-shadow');
  }
}

/** What a text over a picture reads against: its clip without the text. */
async function measurePictureBackdrop(page, text) {
  await page.evaluate(hideText, { index: text.index, hidden: true });
  const clip = await page.screenshot({ clip: text.box, fullPage: true });
  await page.evaluate(hideText, { index: text.index, hidden: false });
  return findLuminanceRange(decodePng(clip));
}

async function measureShot(page) {
  const texts = await page.evaluate(collectTexts, { textLength: TEXT_PREVIEW_LENGTH });
  const findings = [];
  let pictures = 0;
  for (const text of texts) {
    if (findings.length >= MAX_FINDINGS_PER_SHOT) break;
    const required = findRequiredContrast(text.fontSize, text.fontWeight);
    let backdrop;
    let background;
    if (text.overPicture) {
      if (pictures++ >= MAX_PICTURE_SAMPLES) continue;
      // A text outside the page (an off-canvas menu) has no clip to read: it is not seen either.
      backdrop = await measurePictureBackdrop(page, text).catch(() => null);
      if (!backdrop) continue;
      background = 'a picture (photo or gradient)';
    } else {
      const colour = layColours(text.layers, WHITE);
      backdrop = { colour };
      background = formatColour(colour);
    }
    const foreground = layColours([text.colour], backdrop.colour ?? WHITE);
    const ratio = measureTextContrast(foreground, backdrop);
    if (ratio < required)
      findings.push({
        text: text.text,
        foreground: formatColour(foreground),
        background,
        ratio,
        required,
      });
  }
  return findings;
}

/**
 * Signs QA's role users in with the QA suite's own "sessions" project, against the same product:
 * the states it saves, none while the suite has no such project. A failed sign-in is the problem
 * reported; the screens behind it then name where they sent the browser.
 */
async function signInRoles(qa, base) {
  if (!existsSync(join(qa, SESSIONS_PROJECT))) return { sessions: [], problem: null };
  const cli = createRequire(join(qa, 'package.json')).resolve('@playwright/test/cli');
  try {
    await promisify(execFile)(
      process.execPath,
      [cli, 'test', `--project=${SESSIONS_PROJECT}`, '--reporter=line'],
      { cwd: qa, env: { ...process.env, BASE_URL: base }, timeout: SESSIONS_TIMEOUT_MS }
    );
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    return {
      sessions: [],
      problem: `role sessions: ${output.split('\n').at(-1) || error.message}`,
    };
  }
  const directory = join(qa, SESSIONS_STATE_DIR);
  const states = existsSync(directory) ? readdirSync(directory) : [];
  return { sessions: listRoleSessions(directory, states), problem: null };
}

/** The screen in a fresh browser, signed in with the session's state when one is given. */
async function openScreen(browser, { screen, width, base, session }) {
  const context = await browser.newContext({
    viewport: { width, height: VIEWPORT_HEIGHT },
    ...(session ? { storageState: session.file } : {}),
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(new URL(screen.path, base).href, {
      waitUntil: 'networkidle',
      timeout: NAVIGATION_TIMEOUT_MS,
    });
    const problem = describeServedPage({
      path: screen.path,
      status: response?.status() ?? null,
      appServed: await page.evaluate(isApplicationPage, APP_ROOT_SELECTOR),
    });
    if (problem) throw new Error(problem);
    return page;
  } catch (error) {
    await context.close();
    throw error;
  }
}

/**
 * Who sees the screen as itself: a visitor first (DEF-SEC-04: a signed-in person is sent away
 * from the sign-in pages), then each role QA signed in: `{ session }`, no session for a visitor.
 */
async function findViewer(browser, { screen, width, base, readSessions }) {
  const requested = new URL(screen.path, base).href;
  const visit = async session => {
    const page = await openScreen(browser, { screen, width, base, session });
    const landed = page.url();
    await page.context().close();
    return { landed, asked: isRequestedPage(requested, landed) };
  };
  const visitor = await visit(null);
  if (visitor.asked) return { session: null };
  const sessions = await readSessions();
  for (const session of sessions) if ((await visit(session)).asked) return { session };
  throw new Error(
    describeRedirect({
      path: screen.path,
      landed: visitor.landed,
      roles: sessions.map(session => session.role),
    })
  );
}

async function auditScreen(browser, request) {
  const { screen, theme, width, base, out, session } = request;
  const page = await openScreen(browser, { screen, width, base, session });
  try {
    await page.evaluate(
      ({ dark, themeClass }) => document.documentElement.classList.toggle(themeClass, dark),
      { dark: theme === 'dark', themeClass: THEME_CLASS }
    );
    await page.waitForLoadState('networkidle');
    await waitForRendered(page);
    const file = join(out, `${screen.name}-${theme}-${width}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const contrast = await measureShot(page);
    return { shot: { screen: screen.name, theme, width, file }, contrast };
  } finally {
    await page.context().close();
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      qa: { type: 'string' },
      base: { type: 'string' },
      out: { type: 'string' },
      screens: { type: 'string' },
      themes: { type: 'string', default: 'light' },
      widths: { type: 'string', default: DEFAULT_WIDTHS },
    },
  });
  const screens = JSON.parse(values.screens ?? '[]');
  const themes = values.themes.split(',');
  const widths = values.widths.split(',').map(Number);
  mkdirSync(values.out, { recursive: true });
  const { chromium } = createRequire(join(values.qa, 'package.json'))('@playwright/test');
  const report = { shots: [], contrast: [], errors: [] };
  // The roles are signed in once, when the first screen sends a visitor away.
  let signedIn;
  const readSessions = () =>
    (signedIn ??= signInRoles(values.qa, values.base).then(({ sessions, problem }) => {
      if (problem) report.errors.push(problem);
      return sessions;
    }));
  const browser = await chromium.launch();
  try {
    for (const screen of screens) {
      const viewer = await findViewer(browser, {
        screen,
        width: widths[0],
        base: values.base,
        readSessions,
      }).catch(error => {
        report.errors.push(`${screen.name}: ${error.message.split('\n')[0]}`);
        return null;
      });
      if (!viewer) continue;
      for (const theme of themes)
        for (const width of widths)
          try {
            const result = await auditScreen(browser, {
              screen,
              theme,
              width,
              base: values.base,
              out: values.out,
              session: viewer.session,
            });
            report.shots.push(result.shot);
            report.contrast.push(
              ...result.contrast.map(finding => ({ ...result.shot, ...finding, file: undefined }))
            );
          } catch (error) {
            report.errors.push(
              `${screen.name} ${theme} ${width}px: ${error.message.split('\n')[0]}`
            );
          }
    }
  } finally {
    await browser.close();
  }
  process.stdout.write(`${JSON.stringify(report)}\n`);
}

await main();
