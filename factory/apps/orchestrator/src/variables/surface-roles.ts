// Every role of a surface reads on that surface (the 30.11 audit, A2): a role the designer did not
// name on a surface keeps the page's colour only where it reads there as well as on the page; else
// it is derived from the surface's own colours — a secondary text and a border are its text faded
// toward its background as far as their contrast floor allows, a link, an error and the filled action
// are the page's hue made readable on it. A dark scrim never shows the page's grey or blue (run-12:
// text-secondary 2.14:1, link 1.13:1 on the scrim).
import {
  ColourRole,
  findReadableShade,
  measureContrast,
  mixColours,
  readRequiredContrast,
  SURFACE_COLOUR_ROLES,
} from '../../../../packages/contracts/src/colour.ts';

/** A surface's background and the colour of each role on it, as hex. */
export type SurfaceColours = Readonly<Record<string, string>>;

export const BACKGROUND = 'background';
const WHITE = '#ffffff';
const BLACK = '#000000';
/** How finely a faded tone moves from the surface's text toward its background. */
const FADE_STEPS = 20;
/** The roles of the surface's actions: its own, else its filled action's colour, else its text. */
const ACTION_ROLES: ReadonlySet<ColourRole> = new Set([
  ColourRole.Focus,
  ColourRole.OutlinedAction,
]);

/** What a role is measured against on a surface: the filled action for its label, else the surface. */
export function findBackdrop(colours: SurfaceColours, role: string): string | undefined {
  return role === ColourRole.TextInverse
    ? (colours[ColourRole.Primary] ?? colours[BACKGROUND])
    : colours[BACKGROUND];
}

/** What the completion of one surface knows: its own colours, the page's, the roles chosen so far. */
interface Completion {
  readonly own: SurfaceColours;
  readonly page: SurfaceColours;
  readonly chosen: SurfaceColours;
}

/** The colour a surface's action takes when it names none for the role: its filled action, else its text. */
const readOwnAction = (own: SurfaceColours): string | undefined =>
  own[ColourRole.Primary] ?? own[ColourRole.Text];

const readPageColour = (page: SurfaceColours, role: ColourRole): string | undefined =>
  page[role] ?? (ACTION_ROLES.has(role) ? readOwnAction(page) : undefined);

/** The page's colour of a role, where it reads on the surface as well as on the page (or meets its floor). */
function keepPageColour(role: ColourRole, { page, chosen }: Completion): string | undefined {
  const colour = readPageColour(page, role);
  const here = findBackdrop(chosen, role);
  const there = findBackdrop(page, role);
  if (!colour || !here || !there) return undefined;
  const floor = Math.min(readRequiredContrast(role), measureContrast(colour, there));
  return measureContrast(colour, here) >= floor ? colour : undefined;
}

/** Of some colours, the first that reaches a contrast on a backdrop, else the one that comes nearest. */
function pickReadable(colours: readonly string[], backdrop: string, required: number): string {
  const passing = colours.find(colour => measureContrast(colour, backdrop) >= required);
  if (passing) return passing;
  return colours.reduce((best, colour) =>
    measureContrast(colour, backdrop) > measureContrast(best, backdrop) ? colour : best
  );
}

/** The surface's text faded toward its background, as far as the role's floor allows. */
function fadeText(role: ColourRole, { chosen }: Completion): string {
  const text = chosen[ColourRole.Text] ?? BLACK;
  const background = chosen[BACKGROUND] ?? WHITE;
  const required = readRequiredContrast(role);
  const shares = Array.from({ length: FADE_STEPS - 1 }, (_, step) => 1 - (step + 1) / FADE_STEPS);
  const faded = shares
    .map(share => mixColours(text, background, share))
    .find(colour => measureContrast(colour, background) >= required);
  return faded ?? text;
}

/** The page's hue of a role made readable on the surface; its text when no shade of it is. */
function shadePageColour(role: ColourRole, { page, chosen }: Completion): string {
  const text = chosen[ColourRole.Text] ?? BLACK;
  const background = chosen[BACKGROUND] ?? WHITE;
  const colour = readPageColour(page, role) ?? text;
  return findReadableShade(colour, background, readRequiredContrast(role)) ?? text;
}

/** The surface's filled action made readable as an edge or a ring of its own. */
function shadeAction(role: ColourRole, { chosen }: Completion): string {
  const text = chosen[ColourRole.Text] ?? BLACK;
  const action = chosen[ColourRole.Primary] ?? text;
  const background = chosen[BACKGROUND] ?? WHITE;
  return findReadableShade(action, background, readRequiredContrast(role)) ?? text;
}

/** A dark surface's text is white, a light one's black: whichever reads best. */
const deriveText = (_role: ColourRole, { chosen }: Completion): string =>
  pickReadable([BLACK, WHITE], chosen[BACKGROUND] ?? WHITE, Number.POSITIVE_INFINITY);

/** The label on the filled action: the surface's background, else white or black. */
function deriveLabel(role: ColourRole, { chosen }: Completion): string {
  const background = chosen[BACKGROUND] ?? WHITE;
  const action = chosen[ColourRole.Primary] ?? background;
  return pickReadable([background, WHITE, BLACK], action, readRequiredContrast(role));
}

type Derive = (role: ColourRole, completion: Completion) => string;

/** How each role is derived on a surface when neither the surface nor the page gives a readable one. */
const DERIVE_ROLE: Readonly<Record<ColourRole, Derive>> = {
  [ColourRole.Text]: deriveText,
  [ColourRole.TextSecondary]: fadeText,
  [ColourRole.Border]: fadeText,
  [ColourRole.Icon]: fadeText,
  [ColourRole.Link]: shadePageColour,
  [ColourRole.Danger]: shadePageColour,
  [ColourRole.Primary]: shadePageColour,
  [ColourRole.TextInverse]: deriveLabel,
  [ColourRole.Focus]: shadeAction,
  [ColourRole.OutlinedAction]: shadeAction,
};

function chooseColour(role: ColourRole, completion: Completion): string {
  const { own } = completion;
  return (
    own[role] ??
    (ACTION_ROLES.has(role) ? readOwnAction(own) : undefined) ??
    keepPageColour(role, completion) ??
    DERIVE_ROLE[role](role, completion)
  );
}

/**
 * A surface with every role its utility sets: its own colours, else the page's where they read on it,
 * else derived from its own. `background` is what the surface lies on when it names none.
 */
export function completeSurface(
  own: SurfaceColours,
  page: SurfaceColours,
  background: string | undefined
): SurfaceColours {
  const measuredOn = own[BACKGROUND] ?? background;
  const start: SurfaceColours = measuredOn ? { [BACKGROUND]: measuredOn } : {};
  const chosen = SURFACE_COLOUR_ROLES.reduce<SurfaceColours>(
    (colours, role) => ({ ...colours, [role]: chooseColour(role, { own, page, chosen: colours }) }),
    start
  );
  const { [BACKGROUND]: _measuredOn, ...roles } = chosen;
  return own[BACKGROUND] ? chosen : roles;
}
