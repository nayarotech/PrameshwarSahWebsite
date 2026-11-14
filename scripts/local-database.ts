import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
if (process.env.NODE_ENV === 'production')
  throw new Error('Local database helper is development-only.');
mkdirSync('.local', { recursive: true });
if (!existsSync('.env')) {
  const password = randomBytes(24).toString('hex');
  writeFileSync(
    '.env',
    `DATABASE_URL=postgresql://prameshwar:${password}@127.0.0.1:55439/prameshwar?schema=public\nSITE_URL=http://127.0.0.1:3000\nSTORAGE_DRIVER=local\nRATE_LIMIT_SECRET=${randomBytes(32).toString('hex')}\nCRON_SECRET=${randomBytes(32).toString('hex')}\n`,
    { mode: 0o600 },
  );
  const { config } = await import('dotenv');
  config();
}
const url = new URL(process.env.DATABASE_URL!);
if (url.hostname !== '127.0.0.1' || url.port !== '55439')
  throw new Error('Refusing to manage a non-local database.');
const databaseDir = resolve('.local/postgres');
const pg = new EmbeddedPostgres({
  databaseDir,
  user: url.username,
  password: url.password,
  port: 55439,
  persistent: true,
  authMethod: 'scram-sha-256',
  autoRehydrateSymlinks: true,
  postgresFlags: ['-h', '127.0.0.1', '-k', resolve('.local')],
  onLog: () => {},
  onError: console.error,
});
if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
const found = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', ['prameshwar']);
await client.end();
if (!found.rowCount) await pg.createDatabase('prameshwar');
console.log(
  'Persistent local PostgreSQL ready at 127.0.0.1:55439. Ctrl+C stops it without deleting data.',
);
process.send?.({ type: 'database-ready' });
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await pg.stop();
    process.exit(0);
  });
await new Promise(() => {});
