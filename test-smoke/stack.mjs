// Isolated backend stack for the frontend smoke test. Same isolation model as backend/test/run-tests.mjs:
// scrubbed env, NODE_ENV=test (never loads .env), temp cache/backup dirs, temporary mongod, guard preloaded.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// the backend folder next to this frontend folder (override with BACKEND_DIR)
const B = (process.env.BACKEND_DIR || fileURLToPath(new URL('../../backend/', import.meta.url))).replace(/\\/g, '/').replace(/\/?$/, '/');
const OUT = process.argv[2]; // credentials json written here once ready

if (process.argv[3] !== 'child') {
  const { MongoMemoryReplSet } = await import(pathToFileURL(B + 'node_modules/mongodb-memory-server/index.js').href);
  process.env.MONGOMS_RUNTIME_DOWNLOAD = 'false';
  const runId = crypto.randomBytes(6).toString('hex');
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), `pos-test-${runId}-`));
  for (const d of ['data', 'backups', 'mongo']) fs.mkdirSync(path.join(runDir, d));
  // order cancellation is one database transaction, which needs a replica set: a single-node replica set on loopback
  const mongod = await MongoMemoryReplSet.create({ replSet: { count: 1, dbName: 'platform_master', ip: '127.0.0.1' }, instanceOpts: [{ ip: '127.0.0.1', dbPath: path.join(runDir, 'mongo') }] });
  const hex = (n) => crypto.randomBytes(n).toString('hex');
  const env = {};
  for (const k of ['PATH', 'Path', 'SystemRoot', 'windir', 'ComSpec', 'PATHEXT', 'TEMP', 'TMP']) if (process.env[k] !== undefined) env[k] = process.env[k];
  Object.assign(env, {
    NODE_ENV: 'test', POS_TEST_RUN_ID: runId, POS_TEST_MONGO_URI: mongod.getUri('platform_master'), POS_TEST_DB_PATH: path.join(runDir, 'mongo'),
    POS_TEST_APP_PORTS: '5005', POS_DATA_DIR: path.join(runDir, 'data'), POS_BACKUP_DIR: path.join(runDir, 'backups'), JWT_SECRET: hex(32),
    ADMIN_EMAIL: 'smoke.admin@example.test', ADMIN_INITIAL_PASSWORD: `Adm!${hex(8)}`, POS_TEST_SUPER_ADMIN_EMAIL: 'smoke.super@example.test',
    POS_TEST_SUPER_ADMIN_PASSWORD: `Sup!${hex(8)}`, MANAGER_PIN: '4821', RESEND_API_KEY: '', EMAIL_FROM: '', STACK_OUT: OUT,
  });
  const child = spawn(process.execPath, [process.argv[1], OUT, 'child'], { env, stdio: 'inherit' });
  const stop = async () => { child.kill(); await mongod.stop({ doCleanup: true, force: true }).catch(() => {}); fs.rmSync(runDir, { recursive: true, force: true }); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop); child.on('exit', stop);
  await new Promise(() => {});
} else {
  await import(pathToFileURL(B + 'test/support/isolation.mjs').href);
  const { prepareIsolatedRun, seedLegacyFixtures } = await import(pathToFileURL(B + 'test/support/harness.mjs').href);
  const { LEGACY_PASSWORDS } = await import(pathToFileURL(B + 'test/support/fixtures.mjs').href);
  await prepareIsolatedRun();
  const { httpServer } = await import(pathToFileURL(B + 'src/server.js').href);
  await new Promise((r) => httpServer.listen(5005, r));
  const base = 'http://localhost:5005/api';
  await seedLegacyFixtures(base);
  const post = async (p, body, t) => (await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(body) })).status;
  const adm = await (await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_INITIAL_PASSWORD }) })).json();
  const pw = 'Smoke#Pass7731';
  const made = {};
  for (const role of ['waiter', 'kitchen']) made[role] = await post('/users', { name: `Smoke ${role}`, email: `smoke.${role}@example.test`, password: pw, role }, adm.token);
  fs.writeFileSync(process.env.STACK_OUT, JSON.stringify({
    ready: true, madeUsers: made, superAdmin: [process.env.POS_TEST_SUPER_ADMIN_EMAIL, process.env.POS_TEST_SUPER_ADMIN_PASSWORD],
    users: {
      admin: [process.env.ADMIN_EMAIL, process.env.ADMIN_INITIAL_PASSWORD],
      manager: ['manager@nexpos.com', LEGACY_PASSWORDS.manager],
      cashier: ['cashier@nexpos.com', LEGACY_PASSWORDS.cashier],
      waiter: ['smoke.waiter@example.test', pw],
      kitchen: ['smoke.kitchen@example.test', pw],
    },
  }));
  console.log('SMOKE STACK READY on :5005');
}
