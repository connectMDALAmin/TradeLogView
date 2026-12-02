// Test runner: bundles tests/*.test.ts with esbuild (Firebase stubbed) and runs them with Node's built-in test runner.
import { build } from 'esbuild';
import { readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';

const files = readdirSync('tests').filter((f) => f.endsWith('.test.ts')).map((f) => 'tests/' + f);
const out = '.test-out';
rmSync(out, { recursive: true, force: true });
const stub = './tests/stub-firebase.ts';
await build({
  entryPoints: files, bundle: true, platform: 'node', format: 'esm', outdir: out, outExtension: { '.js': '.mjs' }, logLevel: 'error',
  alias: { 'firebase/app': stub, 'firebase/auth': stub, 'firebase/firestore': stub, 'firebase/app-check': stub }, external: ['node:*'],
});
const r = spawnSync(process.execPath, ['--test', ...files.map((f) => `${out}/${basename(f, '.ts')}.mjs`)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
