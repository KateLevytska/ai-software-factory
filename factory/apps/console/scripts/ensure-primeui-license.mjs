// On a fresh clone the git-ignored key file is missing: create it from the example
// (empty key) so the app still builds; PrimeNG then shows its license banner.
import { copyFileSync, existsSync } from 'node:fs';

const target = 'src/environments/primeui-license.ts';
if (!existsSync(target)) copyFileSync('src/environments/primeui-license.example.ts', target);
