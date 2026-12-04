// The owner's binding decisions on the brand card: her name, colours, scheme, look, fonts and own
// files. Each is written as a decision when she makes it and read back over any later result of the
// designer, which a rework may turn back (final audit: a rework returned the old primary and the
// approval wrote it, though her colour was saved). One format per decision: written and read here.
import {
  BrandFile,
  type BrandFonts,
  type BrandLook,
  type ProductDecision,
} from '../../../../packages/contracts/src/index.ts';
import { HARMONY_SCHEMES, type HarmonyScheme } from '../../../../packages/contracts/src/colour.ts';
import type { Brand } from '../runtime/provider.ts';
import { toBrandLook } from '../variables/brand-look.ts';

/** The brand as the owner chose it on the card: the designer's, with her look when she chose one. */
export interface ChosenBrand extends Brand {
  readonly look?: BrandLook;
}

/** A decision as it is saved: its id, the question and her answer. */
export interface BrandDecision {
  readonly questionId: string;
  readonly question: string;
  readonly answer: string;
}

/** The prefix of every decision on the brand: BRAND-primary, BRAND-logo … */
const DECISION_PREFIX = 'BRAND-';
/** The id of the owner's decision that renamed the product on the brand card. */
export const RENAME_DECISION_ID = `${DECISION_PREFIX}name`;
/** The id of the owner's decision that chose the brand's fonts on the card (DEF-DS-08). */
export const FONTS_DECISION_ID = `${DECISION_PREFIX}fonts`;
/** The id of the owner's decision that chose the palette's scheme on the card. */
export const SCHEME_DECISION_ID = `${DECISION_PREFIX}scheme`;
/** The id of the owner's decision that chose the product's look on the card (DEF-UI-04). */
export const LOOK_DECISION_ID = `${DECISION_PREFIX}look`;
/** The id of the owner's decision on one colour role: BRAND-primary. */
const colourDecisionId = (role: string): string => `${DECISION_PREFIX}${role}`;
/** The id of the owner's decision on one of her own files: BRAND-logo. */
const fileDecisionId = (kind: BrandFile): string => `${DECISION_PREFIX}${kind}`;

/** What follows the new value in an answer that changed the designer's value. */
const CHANGED_FROM = ' (the product owner changed ';
/** `Brand colour "primary"`: the question of a colour's decision, with the role it names. */
const COLOUR_QUESTION = /^Brand colour "([^"]+)"$/;
/** `#1f4e79 (the product owner …`: the colour of a colour's answer. */
const ANSWERED_COLOUR = /^#[0-9a-f]{6}\b/i;
/** `heading Lora, body Inter (…`: the families of a fonts' answer. */
const CHOSEN_FONTS = /^heading (.+?), body (.+?)(?: \(|;|$)/;
/** `corners square, background blur 4px, field labels hidden (…`: the look of a look's answer. */
const CHOSEN_LOOK = /^corners (\S+), background blur (\d+(?:\.\d+)?)px, field labels ([^\s;(]+)/;
/** `frontend/public/brand/logo.png, provided by …`: the path of an own file's answer. */
const OWN_FILE_PATH = /^frontend\/public\/[\w./-]+(?=,)/;

/** A rename's answer, as the designer reads it back and the approval reads the name from it. */
export const describeRenameAnswer = (name: string, before: string): string =>
  `${name}${CHANGED_FROM}it from ${before}); every screen shows it`;

/** Her fonts' answer, as the designer reads it back and the approval reads the fonts from it. */
export const describeFontsAnswer = (fonts: BrandFonts, before: BrandFonts): string =>
  `heading ${fonts.heading}, body ${fonts.body}${CHANGED_FROM}them from ${before.heading} / ${before.body}); the theme uses them`;

/** Her scheme's decision: the palette follows it. */
export const describeSchemeDecision = (scheme: HarmonyScheme, before: string): BrandDecision => ({
  questionId: SCHEME_DECISION_ID,
  question: "The palette's colour scheme",
  answer: `${scheme}${CHANGED_FROM}it from ${before}); the palette follows it`,
});

/** Her colour of one role; `before` is the colour the card showed. */
export const describeColourDecision = (
  role: string,
  value: string,
  before: string | undefined
): BrandDecision => ({
  questionId: colourDecisionId(role),
  question: `Brand colour "${role}"`,
  answer: `${value.toLowerCase()}${before ? `${CHANGED_FROM}it from ${before})` : ''}; the theme uses it`,
});

/** Her look: the corners, the blur of a page's background photo and the fields' labels. */
export const describeLookDecision = (look: BrandLook): BrandDecision => ({
  questionId: LOOK_DECISION_ID,
  question: "The product's look",
  answer: `corners ${look.corners}, background blur ${look.backdropBlurPx}px, field labels ${look.fieldLabels} (the product owner chose it on the card); the theme uses it`,
});

/** Her own file in place of the designer's (a logo, a favicon, a page's photo). */
export const describeOwnFileDecision = (kind: BrandFile, path: string): BrandDecision => ({
  questionId: fileDecisionId(kind),
  question: `Brand ${kind}`,
  answer: `${path}, provided by the product owner; use it instead of the designer's ${kind}`,
});

/** The new name of a rename's answer. */
const readRenamedName = (answer: string): string => answer.split(CHANGED_FROM)[0]?.trim() ?? '';

/** The fonts of a fonts' answer; none when it names none. */
function readChosenFonts(answer: string): BrandFonts | null {
  const [, heading, body] = CHOSEN_FONTS.exec(answer) ?? [];
  return heading && body ? { heading, body } : null;
}

/** The scheme of a scheme's answer; none when it names none of the list. */
const readChosenScheme = (answer: string): HarmonyScheme | undefined =>
  HARMONY_SCHEMES.find(scheme => answer.startsWith(`${scheme}${CHANGED_FROM}`));

/** The look of a look's answer; none when it names none. */
function readChosenLook(answer: string): BrandLook | null {
  const [, corners, blur, fieldLabels] = CHOSEN_LOOK.exec(answer) ?? [];
  return corners && blur && fieldLabels
    ? toBrandLook({ corners, backdropBlurPx: Number(blur), fieldLabels })
    : null;
}

/** Her own file in the brand: the logo, the favicon or the photo of the slot it fills. */
function applyOwnFile(brand: ChosenBrand, kind: BrandFile, path: string): ChosenBrand {
  if (kind === BrandFile.Logo || kind === BrandFile.Favicon) return { ...brand, [kind]: path };
  const photos = brand.photos?.map(photo =>
    String(photo.use) === String(kind) ? { ...photo, file: path } : photo
  );
  return photos ? { ...brand, photos } : brand;
}

/** The colour role a decision chose, with the colour; none for another decision. */
function readChosenColour(decision: ProductDecision): { role: string; colour: string } | null {
  const role = COLOUR_QUESTION.exec(decision.question)?.[1];
  const colour = ANSWERED_COLOUR.exec(decision.answer)?.[0];
  return role && colour && decision.questionId === colourDecisionId(role)
    ? { role, colour: colour.toLowerCase() }
    : null;
}

/** The own file a decision put in place, with its kind; none for another decision. */
function readOwnFile(decision: ProductDecision): { kind: BrandFile; path: string } | null {
  const kind = Object.values(BrandFile).find(
    other => decision.questionId === fileDecisionId(other)
  );
  const path = OWN_FILE_PATH.exec(decision.answer)?.[0];
  return kind && path ? { kind, path } : null;
}

/** Her decisions of one kind, each applied to the brand by what its answer reads. */
const APPLY_BY_ID: Readonly<Record<string, (brand: ChosenBrand, answer: string) => ChosenBrand>> = {
  [RENAME_DECISION_ID]: (brand, answer) => ({
    ...brand,
    name: readRenamedName(answer) || brand.name,
  }),
  [FONTS_DECISION_ID]: (brand, answer) => ({
    ...brand,
    fonts: readChosenFonts(answer) ?? brand.fonts,
  }),
  [SCHEME_DECISION_ID]: (brand, answer) => {
    const scheme = readChosenScheme(answer);
    return scheme ? { ...brand, harmony: { ...brand.harmony, scheme } } : brand;
  },
  [LOOK_DECISION_ID]: (brand, answer) => {
    const look = readChosenLook(answer);
    return look ? { ...brand, look } : brand;
  },
};

/** Whether a decision is one of her choices on the brand this module reads back. */
export function isBrandChoice(decision: ProductDecision): boolean {
  return (
    decision.questionId in APPLY_BY_ID ||
    readChosenColour(decision) !== null ||
    readOwnFile(decision) !== null
  );
}

/** One of her choices on the brand in place: a name, fonts, a scheme, a look, a colour or a file. */
export function applyBrandChoice(brand: ChosenBrand, decision: ProductDecision): ChosenBrand {
  const apply = APPLY_BY_ID[decision.questionId];
  if (apply) return apply(brand, decision.answer);
  const colour = readChosenColour(decision);
  if (colour) return { ...brand, palette: { ...brand.palette, [colour.role]: colour.colour } };
  const file = readOwnFile(decision);
  return file ? applyOwnFile(brand, file.kind, file.path) : brand;
}
