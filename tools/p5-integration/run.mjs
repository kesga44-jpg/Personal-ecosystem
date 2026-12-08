import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cli = path.join(root, 'node_modules/supabase/dist/supabase.js');
const projectId = `pe-p5-${randomBytes(12).toString('hex')}`;
const workdir = mkdtempSync(path.join(os.tmpdir(), 'pe-p5-integration-'));
const exclude = 'realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor,mailpit';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, ...options });
  if (result.error) throw result.error;
  return result;
}

function checked(result, operation) {
  if (result.status !== 0) {
    throw new Error(`${operation} mislukt (exit ${result.status ?? 'onbekend'}); uitvoer onderdrukt vanwege lokale sleutels.`);
  }
  return result;
}

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

const runCli = (args) => run(process.execPath, [cli, ...args, '--workdir', workdir]);
let started = false;
let failure;
try {
  const containers = checked(run('docker', ['ps', '-a', '--filter', `name=${projectId}`, '--format', '{{.Names}}']), 'Docker-containers controleren');
  const volumes = checked(run('docker', ['volume', 'ls', '--filter', `name=${projectId}`, '--format', '{{.Name}}']), 'Docker-volumes controleren');
  if (containers.stdout.trim() || volumes.stdout.trim()) throw new Error('Testproject bestaat al; afgebroken zonder opruimen.');

  const ports = new Set();
  while (ports.size < 3) ports.add(await unusedPort());
  const [apiPort, dbPort, shadowPort] = ports;
  let config = readFileSync(path.join(root, 'supabase/config.toml'), 'utf8')
    .replace('project_id = "pe-p6-auth-tests"', `project_id = "${projectId}"`)
    .replace('schemas = ["public", "graphql_public"]', 'schemas = ["public", "graphql_public", "pe"]')
    .replace('port = 54321', `port = ${apiPort}`)
    .replace('port = 54322', `port = ${dbPort}`)
    .replace('shadow_port = 54320', `shadow_port = ${shadowPort}`)
    .replace('max_rows = 1000', 'max_rows = 2')
    .replace('[db.migrations]\n# This local auth fixture intentionally has no application migrations.\nenabled = false',
      '[db.migrations]\nenabled = true');
  if (!config.includes(`project_id = "${projectId}"`) || !config.includes('[db.migrations]\nenabled = true') ||
      !config.includes('schemas = ["public", "graphql_public", "pe"]') || !config.includes('max_rows = 2')) {
    throw new Error('De tijdelijke Supabase-configuratie kon niet veilig worden opgebouwd.');
  }
  mkdirSync(path.join(workdir, 'supabase/migrations'), { recursive: true });
  writeFileSync(path.join(workdir, 'supabase/config.toml'), config);
  writeFileSync(path.join(workdir, 'supabase/migrations/20260101000000_pe.sql'),
    readFileSync(path.join(root, 'db/pe/001_pe_schema.sql')));

  started = true;
  checked(runCli(['start', '--exclude', exclude]), 'Lokale Supabase-stack starten');
  const status = JSON.parse(checked(runCli(['status', '--output', 'json']), 'Lokale Supabase-status lezen').stdout);
  const apiUrl = status.API_URL;
  const key = status.ANON_KEY ?? status.PUBLISHABLE_KEY;
  if (typeof apiUrl !== 'string' || typeof key !== 'string') throw new Error('Lokale API-configuratie ontbreekt.');
  const result = run(process.execPath, ['--test', path.join(root, 'tools/p5-integration/integration.test.mjs')], {
    stdio: 'inherit',
    env: { ...process.env, P5_LOCAL_URL: apiUrl, P5_LOCAL_PUBLISHABLE_KEY: key }
  });
  if (result.status !== 0) throw new Error('Lokale P-5-integratietest mislukt.');
  const syncTest = run(process.execPath, [
    path.join(root, 'node_modules/vitest/vitest.mjs'), 'run',
    'apps/ecosystem/src/vault/local-supabase.integration.test.ts'
  ], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, P5_LOCAL_URL: apiUrl, P5_LOCAL_PUBLISHABLE_KEY: key }
  });
  if (syncTest.status !== 0) throw new Error('Lokale P-6-syncintegratietest mislukt.');
} catch (error) {
  failure = error;
} finally {
  if (started) {
    try {
      checked(runCli(['stop', '--project-id', projectId, '--no-backup']), 'Eigen tijdelijke Supabase-stack opruimen');
    } catch (error) {
      failure = failure ? new AggregateError([failure, error], 'Test en opruimen mislukt.') : error;
      console.error(`Tijdelijk project voor handmatige controle: ${projectId}`);
    }
  }
  rmSync(workdir, { recursive: true, force: true });
}
if (failure) {
  console.error(failure instanceof AggregateError ? failure.errors.map((error) => error.message).join('\n') : failure.message);
  process.exitCode = 1;
}
