// No secret leaves the machine in a commit (security audit 25.11): every file a task's branch changes
// is read for private keys and the tokens of known services before its gates run, as conflict markers
// are. The product's own examples (.env.example with dev-only values) carry no such shape.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

/** The shapes of secrets, each with what the refusal names. */
const SECRET_SHAPES: readonly (readonly [RegExp, string])[] = [
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP |ENCRYPTED )?PRIVATE KEY-----/, 'a private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'a GitHub token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}\b/, 'an Anthropic API key'],
  [/\bsk-[A-Za-z0-9]{32,}\b/, 'an API key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}\b/, 'a Slack token'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google API key'],
];
/** Files that hold the machine's secrets by their name. */
const SECRET_FILES =
  /^(?:\.env|\.env\.(?!example$)[\w.-]+|id_(?:rsa|ed25519|ecdsa)|\.npmrc|\.netrc|credentials\.json)$/;
/** Larger files are build output or pictures, not configuration. */
const MAX_SCANNED_BYTES = 1_048_576;

/** Each changed file that holds a secret, with what it holds. */
export function findSecrets(root: string, files: readonly string[]): string[] {
  return files.flatMap(file => {
    if (SECRET_FILES.test(basename(file))) return [`${file} (a file of secrets by its name)`];
    const path = join(root, file);
    if (!existsSync(path) || !statSync(path).isFile() || statSync(path).size > MAX_SCANNED_BYTES)
      return [];
    const text = readFileSync(path, 'utf8');
    const found = SECRET_SHAPES.find(([shape]) => shape.test(text));
    return found ? [`${file} (${found[1]})`] : [];
  });
}
