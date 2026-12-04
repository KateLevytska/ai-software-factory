// The mechanical part of "as the mockup draws it" (FE-UI-05, DESIGN-SYSTEM; owner, 25.11): before a
// paid design review, the Factory compares the components of the design system a screen's approved
// mockup uses with the templates of the task, the shell and the shared components on main. What no
// template uses goes to the design reviewer first, so it names every difference in one round
// (run-11: an indicator not as ht-password-strength, a second calendar beside ht-date-range-field,
// named only in a later round). It does not decide alone: one screen is built by several tasks.

/** A component of the design system: a template of components.html. */
const TEMPLATE_NAME = /<template\b[^>]*\bdata-component\s*=\s*"([^"]+)"/gi;
/** A custom element of the product (`<ht-hotel-card`). */
const COMPONENT_TAG = /<([a-z][a-z0-9]*-[a-z0-9-]+)\b/g;
/** Where a task's own templates are: an Angular template or a component with an inline one. */
const TEMPLATE_FILE = /^frontend\/src\/.*\.(?:html|ts)$/;
const SPEC_FILE = /\.spec\.ts$/;

export interface ParityInput {
  /** components.html of the approved design system. */
  readonly components: string;
  /** Each screen of the task with its approved mockup's markup; screens without one are left out. */
  readonly screens: readonly { readonly name: string; readonly mockup: string }[];
  /** The task's own template files with their text. */
  readonly templates: readonly { readonly path: string; readonly text: string }[];
}

const listTags = (text: string): Set<string> =>
  new Set([...text.matchAll(COMPONENT_TAG)].map(match => match[1] ?? ''));

/** Whether a changed file can hold the markup of a screen. */
export const isTemplateFile = (path: string): boolean =>
  TEMPLATE_FILE.test(path) && !SPEC_FILE.test(path);

/** Each screen whose mockup uses design system components the task's templates never use. */
export function findMissingComponents(input: ParityInput): string[] {
  const system = new Set(
    [...input.components.matchAll(TEMPLATE_NAME)].map(match => match[1] ?? '')
  );
  const used = new Set(input.templates.flatMap(template => [...listTags(template.text)]));
  return input.screens.flatMap(screen => {
    const missing = [...listTags(screen.mockup)].filter(tag => system.has(tag) && !used.has(tag));
    return missing.length
      ? [
          `[FE-UI-05] ${screen.name}: the approved mockup uses ${missing.map(tag => `<${tag}>`).join(', ')}, which no template of the task uses — build the screen from these components of the design system, as the mockup draws it`,
        ]
      : [];
  });
}
