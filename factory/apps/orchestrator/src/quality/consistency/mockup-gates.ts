// designer, Screen design: the mockups are a clickable prototype (run-8: the owner could only look
// at them). A link or a form of a mockup leads to another mockup, a state on the same page (#…)
// or a file of the site — never to a route of the app, which the prototype does not have.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentResult } from '../../runtime/provider.ts';
import { FileChange } from '../../runtime/agent-values.ts';
import { judgeProblems, type GateVerdict } from '../gates/verdict.ts';

/** A page of the prototype; the runtime under `_factory/` is the Factory's. */
export const MOCKUP_FILE = /^frontend\/public\/mockups\/[^/]+\.html$/;
/** The design system: the templates of every component (screen-design → Design system). */
export const COMPONENTS_FILE = 'frontend/public/mockups/components.html';
/** Where a link or a form of a page goes. */
const TARGET = /\b(?:href|action)\s*=\s*"([^"]*)"/g;
/** A path on the same site; `//host` is another site. */
const SITE_PATH = /^\/(?!\/)/;
/** A file: its last segment has an extension (`/mockups/login.html`, `/styles.css`). */
const FILE_PATH = /\/[^/?#]*\.[a-z0-9]+(?:[?#].*)?$/i;

/** The app routes a mockup links to, each with the file that does it. */
function findRouteLinks(root: string, file: string): string[] {
  const path = join(root, file);
  if (!existsSync(path)) return [];
  const targets = [...readFileSync(path, 'utf8').matchAll(TARGET)].map(match => match[1] ?? '');
  const routes = targets.filter(target => SITE_PATH.test(target) && !FILE_PATH.test(target));
  return [...new Set(routes)].map(
    route =>
      `${file}: "${route}" is a route of the app; a mockup links to the mockup of that screen (/mockups/<screen>.html) or to # until it exists`
  );
}

/** The pages of the prototype a run changed and left in place. */
export const listChangedMockups = (result: Pick<AgentResult, 'changedFiles'>): string[] =>
  result.changedFiles
    .filter(change => MOCKUP_FILE.test(change.path) && change.change !== FileChange.Deleted)
    .map(change => change.path);

export function checkMockupLinks(
  result: Pick<AgentResult, 'screenDesign' | 'changedFiles'>,
  root: string | null
): GateVerdict {
  const mockups = listChangedMockups(result);
  if (!result.screenDesign || !root)
    return judgeProblems([], () => 'not a screen design with mockups to follow');
  const problems = mockups.flatMap(file => findRouteLinks(root, file));
  return judgeProblems(
    problems,
    () => `${mockups.length} mockup(s): every link leads to a mockup, a state or a file`
  );
}
