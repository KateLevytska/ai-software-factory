// The Factory's root folder (the repository with factory/, apps/, packages/).
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FACTORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
