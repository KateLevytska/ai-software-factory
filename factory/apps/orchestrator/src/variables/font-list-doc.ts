// The Factory's font list (fonts.yaml), written into the designer's skill brand-design from its one
// home: the designer chooses from the families the generator and the brand card know, and the text
// can never drift from the list (DEF-DS-08).
import { FontCategory } from '../../../../packages/contracts/src/index.ts';
import type { FontList } from './brand-fonts.ts';

export const FONTS_SKILL = 'factory/core/skills/brand-design/SKILL.md';
const START =
  '<!-- font-list:start (generated from factory/core/defaults/fonts.yaml; never edit by hand) -->';
const END = '<!-- font-list:end -->';
const BLOCK = /<!-- font-list:start[^>]*-->[\s\S]*?<!-- font-list:end -->/;

/** One line per category: `- `serif` (then `ui-serif, Georgia, serif`): Lora, …`. */
function describeCategory(list: FontList, category: FontCategory): string[] {
  const options = list.options.filter(option => option.category === category);
  const [first] = options;
  if (!first) return [];
  const fallback = first.stack.slice(first.stack.indexOf(',') + 1).trim();
  return [
    `- \`${category}\` (then \`${fallback}\`): ${options.map(option => option.family).join(', ')}`,
  ];
}

/** The block of the skill: the families by category, and the weights each is loaded in. */
export function renderFontListBlock(list: FontList): string {
  return [
    START,
    '',
    ...Object.values(FontCategory).flatMap(category => describeCategory(list, category)),
    '',
    `Each is loaded in the weights ${list.weights.join(', ')}.`,
    '',
    END,
  ].join('\n');
}

/** The skill with its block replaced; null when the skill has no block to replace. */
export function placeFontListBlock(skill: string, block: string): string | null {
  return BLOCK.test(skill) ? skill.replace(BLOCK, () => block) : null;
}
