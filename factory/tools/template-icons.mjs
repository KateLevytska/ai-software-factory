// The icons the stack's templates draw (tpl-*: the header's menu button, the password field's eye,
// the pager's chevrons) are files of the brand's icon folder before any task starts: FE-UI-07 asks a
// file for every icon a template names, and the designer's export writes only what the mockups name
// (run-11: an icon a template drew and no mockup named stayed an empty gap). A PrimeIcon comes from
// the stack's set in the brand's form (root #icon); a file the designer drew is never overwritten.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatBrandIcon } from '../factory/core/design/prototype/export-icons.mjs';

/** An icon a template names: `<__prefix__-icon name="…">` (the prefix is filled in on scaffold). */
const TEMPLATE_ICON = /<__prefix__-icon\b[^>]*?\sname="([a-z0-9-]+)"/g;
const TEMPLATE_FILE = '.tpl';

const listFiles = dir =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

/** The icon names every tpl-* skill of a stack draws, each once, sorted. */
export function listTemplateIcons(skillsDir) {
  const templates = readdirSync(skillsDir)
    .filter(name => name.startsWith('tpl-') && existsSync(join(skillsDir, name, 'templates')))
    .flatMap(name => listFiles(join(skillsDir, name, 'templates')))
    .filter(path => path.endsWith(TEMPLATE_FILE));
  const names = templates.flatMap(path =>
    [...readFileSync(path, 'utf8').matchAll(TEMPLATE_ICON)].map(match => match[1])
  );
  return [...new Set(names)].sort();
}

/** Writes the templates' icons the folder lacks; returns the written ones and those not in the set. */
export function writeTemplateIcons({ skillsDir, iconsDir, set }) {
  const absent = listTemplateIcons(skillsDir).filter(
    name => !existsSync(join(iconsDir, `${name}.svg`))
  );
  const written = absent.filter(name => name in set);
  mkdirSync(iconsDir, { recursive: true });
  for (const name of written)
    writeFileSync(join(iconsDir, `${name}.svg`), `${formatBrandIcon(set[name])}\n`);
  return { written, missing: absent.filter(name => !(name in set)) };
}
