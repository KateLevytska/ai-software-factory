// The Node the Factory runs on, chosen by the Factory itself (run-3, case 8 and 13):
// a person must not have to remember `nvm use 24` in every terminal. The orchestrator
// and init-workspace call ensureNode() first; on a Node that is too old they find a
// suitable one (nvm, fnm, volta, asdf, Homebrew, PATH) and restart themselves on it.
// Everything they start (gates, agents, Product preview, npm) gets the same Node
// first in PATH, so an agent, its self-check and the Factory's gates never disagree.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

/** Angular CLI 22 and the stacks: Node ^24.15.0 or >= 26 (25 is not supported). */
export const NODE_REQUIREMENT = '^24.15.0 || >=26.0.0';

/** "v24.15.0" → [24, 15, 0]; null for anything else. */
export function parseVersion(version) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(version).trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function satisfiesNode(version) {
  const v = parseVersion(version);
  if (!v) return false;
  const [major, minor] = v;
  return (major === 24 && minor >= 15) || major >= 26;
}

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Version managers keep one folder per version: their node binaries, newest first. */
function managed(root, binOf) {
  if (!root || !existsSync(root)) return [];
  let names = [];
  try {
    names = readdirSync(root);
  } catch {
    return [];
  }
  return names
    .map(name => ({ name, version: parseVersion(name) }))
    .filter(x => x.version)
    .sort((a, b) => compare(b.version, a.version))
    .map(x => ({ path: binOf(join(root, x.name)), version: `v${x.version.join('.')}` }));
}

/** Every node binary the Factory may use, with its version when the folder name tells it. */
export function nodeCandidates({ env = process.env, home = homedir() } = {}) {
  const fnmDirs = [
    env.FNM_DIR,
    join(home, '.local/share/fnm'),
    join(home, 'Library/Application Support/fnm'),
    join(home, '.fnm'),
  ];
  return [
    ...managed(join(env.NVM_DIR || join(home, '.nvm'), 'versions/node'), dir =>
      join(dir, 'bin/node')
    ),
    ...fnmDirs.flatMap(dir =>
      dir ? managed(join(dir, 'node-versions'), d => join(d, 'installation/bin/node')) : []
    ),
    ...managed(join(env.VOLTA_HOME || join(home, '.volta'), 'tools/image/node'), dir =>
      join(dir, 'bin/node')
    ),
    ...managed(join(env.ASDF_DATA_DIR || join(home, '.asdf'), 'installs/nodejs'), dir =>
      join(dir, 'bin/node')
    ),
    ...[
      '/opt/homebrew/opt/node@24/bin/node',
      '/usr/local/opt/node@24/bin/node',
      '/opt/homebrew/bin/node',
      '/usr/local/bin/node',
      '/usr/bin/node',
    ].map(path => ({ path, version: null })),
    ...String(env.PATH ?? '')
      .split(delimiter)
      .filter(Boolean)
      .map(dir => ({ path: join(dir, 'node'), version: null })),
  ];
}

const askVersion = path => {
  const out = spawnSync(path, ['-v'], { encoding: 'utf8', timeout: 5000 });
  return out.status === 0 ? out.stdout.trim() : null;
};

/** The newest suitable Node 24, else the newest suitable later one; null when there is none. */
export function findNode({
  env = process.env,
  home = homedir(),
  exists = existsSync,
  versionOf = askVersion,
} = {}) {
  const seen = new Set();
  const found = [];
  for (const candidate of nodeCandidates({ env, home })) {
    if (seen.has(candidate.path) || !exists(candidate.path)) continue;
    seen.add(candidate.path);
    const version = candidate.version ?? versionOf(candidate.path);
    if (version && satisfiesNode(version)) found.push({ path: candidate.path, version });
  }
  const rank = x => (parseVersion(x.version)[0] === 24 ? 0 : 1);
  found.sort(
    (a, b) => rank(a) - rank(b) || compare(parseVersion(b.version), parseVersion(a.version))
  );
  return found[0] ?? null;
}

/** PATH with this Node's folder first. */
export function pathWithNode(nodePath, path = process.env.PATH ?? '') {
  const bin = dirname(nodePath);
  return [bin, ...path.split(delimiter).filter(p => p && p !== bin)].join(delimiter);
}

/**
 * Runs the rest of the process on a suitable Node. On a suitable Node: puts it first in
 * PATH and returns. Otherwise restarts the same command on a found one and exits with
 * its code, or explains what to install and exits 1.
 */
export function ensureNode(label) {
  // FACTORY_NODE_CHECK=off: tests and machines that run the scripted demo on another Node.
  if (process.env.FACTORY_NODE_CHECK === 'off') return;
  if (satisfiesNode(process.version)) {
    process.env.PATH = pathWithNode(process.execPath);
    return;
  }
  const found = process.env.FACTORY_NODE_REEXEC === '1' ? null : findNode();
  if (!found) {
    process.stderr.write(
      `${label} needs Node ${NODE_REQUIREMENT}; this is ${process.version} and no suitable Node was found.\n` +
        `Install it once: nvm install 24 && nvm alias default 24 (or brew install node@24), then run the same command again.\n`
    );
    process.exit(1);
  }
  process.stdout.write(
    `${label}: Node ${process.version} is too old (needs ${NODE_REQUIREMENT}); running on Node ${found.version} (${found.path}).\n`
  );
  // The child gets Ctrl+C itself (same terminal): this process only waits for it to finish.
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {});
  const child = spawnSync(found.path, [...process.execArgv, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, FACTORY_NODE_REEXEC: '1', PATH: pathWithNode(found.path) },
  });
  process.exit(child.status ?? 1);
}
