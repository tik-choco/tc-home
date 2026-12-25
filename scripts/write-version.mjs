// Records what a build was made from, as dist/version.json: the commit and the
// mistseed version that was installed, with the mistlib / mistlib-web versions
// it brought in. Run after
// `vite build`. With --print it only prints the record (used by the canary).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);

function installedVersion(name) {
  try {
    const manifest = new URL(`node_modules/${name}/package.json`, root);
    return JSON.parse(readFileSync(manifest, 'utf8')).version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fileURLToPath(root), encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export function buildRecord() {
  return {
    commit: commit(),
    mistseed: installedVersion('@tik-choco/mistseed'),
    mistlib: installedVersion('@tik-choco/mistlib'),
    mistlibWeb: installedVersion('@tik-choco/mistlib-web'),
    node: process.version,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const record = buildRecord();
  if (process.argv.includes('--print')) {
    console.log(JSON.stringify(record, null, 2));
  } else {
    const dist = new URL('dist/', root);
    mkdirSync(dist, { recursive: true });
    writeFileSync(new URL('version.json', dist), `${JSON.stringify(record, null, 2)}\n`);
    console.log(`dist/version.json: ${JSON.stringify(record)}`);
  }
}
