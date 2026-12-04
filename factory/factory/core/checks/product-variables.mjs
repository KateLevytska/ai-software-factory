// CQ: a value the product's variables hold, written into code again (owner's decision, 23.11: one
// source of truth, no hard-coded values; FE-CQ-19, BE-CQ-17). The generated PRODUCT_CONFIG
// (product.config.ts) has every limit, length, page size, currency and name; a setting of a
// feature that names the same thing or repeats its value is a second home that drifts (run-8:
// the currency EUR in the backend's defaults while the owner chose UAH, a photo limit of 5 MB
// while the Factory's was 2 MB).

/**
 * Names too common to mean one variable: they are matched by name and value together.
 * `scheme` names a URL's, an HTTP authorization's and the brand's colour scheme alike (run-12: the
 * OpenAPI `securitySchemes.bearer.scheme: 'bearer'` was refused as a copy of brand.scheme).
 */
const GENERIC_NAMES = new Set(
  `pattern maxlength minlength minutes start step floor small medium large warning error control
  card badge formats letters separators hotels desk staff name prefix version scheme`.split(/\s+/)
);
/** Units say how a value is measured, not what it is: \`pulseStepMs\` is not the loader's \`delayMs\`. */
const UNIT_WORDS = new Set(['m', 'px', 'rem', 'byte', 'percent', 'second']); // words as splitWords leaves them: ms → m
/** Values too common to mean one variable on their own. */
const MIN_NUMBER = 2;
const MIN_TEXT_LENGTH = 3;
/** `name: value` or `name = value` with a number or a string literal. */
const SETTING =
  /(?:^|[\s{,(])([A-Za-z_$][\w$]*)\s*[:=]\s*(-?\d[\d_]*(?:\.\d+)?|'[^'\n]*'|"[^"\n]*")(?=\s*[,;}\n)])/g;
/**
 * A reference to a theme token (`var(--color-canvas)`): the generated token block is the value's
 * one home, so naming the token is reading the variable, not a second home (run-11: the PrimeNG
 * preset's `background: 'var(--color-canvas)'` was refused as a copy of brand.colors.background).
 */
const TOKEN_REFERENCE = /^var\(--[\w-]+\)$/;
const PRODUCT_CONFIG_FILE = /(?:^|\/)product\.config\.ts$/;
/**
 * An enum's body: its members are the keys of a closed set (BE-CQ-01, FE-CQ-01), not settings
 * (run-12, B-10: `Amenity.Wifi = 'wifi'` of the contract was refused as a copy of the icon name
 * brand.icons.amenity-wifi.primeIcon, which only happens to be 'wifi').
 */
const ENUM_BODY = /\benum\s+[A-Za-z_$][\w$]*\s*\{[^}]*\}/g;
const SKIPPED_FILE = /\.(spec|test)\.ts$|\.enum\.ts$/;

const splitWords = name =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(word => word.replace(/s$/, ''));

/** Every leaf of the config: its path, its last name, its value. */
function listLeaves(value, path = []) {
  if (value === null || typeof value !== 'object') return [{ path, value }];
  if (Array.isArray(value)) return [{ path, value: null }];
  return Object.entries(value).flatMap(([key, inner]) => listLeaves(inner, [...path, key]));
}

/** The generated config's values: the file is an object literal after `PRODUCT_CONFIG =`. */
export function readProductConfig(text) {
  const literal = /export const PRODUCT_CONFIG = ([\s\S]*?) as const;/.exec(text)?.[1];
  if (!literal) return [];
  const config = new Function(`return (${literal});`)();
  return listLeaves(config).filter(leaf => leaf.path.length && leaf.value !== null);
}

const parseLiteral = literal =>
  /^['"]/.test(literal) ? literal.slice(1, -1) : Number(literal.replaceAll('_', ''));

const isDistinctive = value =>
  typeof value === 'number' ? Math.abs(value) >= MIN_NUMBER : value.length >= MIN_TEXT_LENGTH;

/** The variable a setting repeats: the same distinctive name, or the same value and a shared word. */
function findVariable(name, value, leaves) {
  const own = name.toLowerCase();
  const words = new Set(splitWords(name));
  return (
    leaves.find(leaf => !GENERIC_NAMES.has(own) && leaf.path.at(-1).toLowerCase() === own) ??
    leaves.find(
      leaf =>
        isDistinctive(value) &&
        leaf.value === value &&
        leaf.path.flatMap(splitWords).some(word => words.has(word) && !UNIT_WORDS.has(word))
    ) ??
    null
  );
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/**
 * Settings that repeat a product variable. `files`: the layer's source files; `configFile`: the
 * generated config among them (none yet: nothing to compare with).
 */
export function findRepeatedVariables({ files, read }) {
  const configFile = files.find(file => PRODUCT_CONFIG_FILE.test(file));
  if (!configFile) return [];
  const leaves = readProductConfig(read(configFile));
  return files
    .filter(file => file !== configFile && file.endsWith('.ts') && !SKIPPED_FILE.test(file))
    .flatMap(file => {
      const text = read(file);
      const enums = [...text.matchAll(ENUM_BODY)].map(body => [
        body.index,
        body.index + body[0].length,
      ]);
      const inEnum = index => enums.some(([start, end]) => index >= start && index < end);
      return [...text.matchAll(SETTING)].flatMap(match => {
        if (inEnum(match.index)) return [];
        const [, name, literal] = match;
        const value = parseLiteral(literal);
        if (typeof value === 'string' && TOKEN_REFERENCE.test(value)) return [];
        const leaf = findVariable(name, value, leaves);
        if (!leaf) return [];
        return [
          {
            file,
            line: lineOf(text, match.index),
            message: `${name} = ${literal} repeats the product's variable PRODUCT_CONFIG.${leaf.path.join('.')} (${JSON.stringify(leaf.value)}); import it from product.config.ts instead of writing a value of its own (DEF-VAR-01)`,
          },
        ];
      });
    });
}
