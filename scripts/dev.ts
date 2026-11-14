import nextEnv from '@next/env';
import { config as loadDotenv } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { resolve } from 'node:path';

// Development orchestration only: production continues to use `next start`.
if (process.env.NODE_ENV === 'production') throw new Error('Use npm start for production.');
nextEnv.loadEnvConfig(process.cwd(), true);

const children = new Set<ChildProcess>();
let stopping = false;
function start(args: string[], ipc = false) {
  const child = spawn(process.execPath, args, {
    stdio: ipc ? ['inherit', 'inherit', 'inherit', 'ipc'] : 'inherit',
    env: process.env,
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}
function exited(child: ChildProcess): Promise<number> {
  if (child.exitCode !== null) return Promise.resolve(child.exitCode);
  if (child.signalCode !== null) return Promise.resolve(1);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? (stopping ? 0 : 1)));
  });
}
async function run(args: string[]) {
  if (stopping) throw new Error('Startup cancelled.');
  const code = await exited(start(args));
  if (code !== 0 || stopping) throw new Error('Development setup stopped before completion.');
}
function listening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const finish = (ready: boolean) => {
      socket.destroy();
      resolve(ready);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}
async function startDatabase() {
  console.log('Starting project-local PostgreSQL…');
  const child = start(['--import', 'tsx', resolve('scripts/local-database.ts')], true);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => finish(new Error('Local PostgreSQL did not start within 30 seconds.')),
      30_000,
    );
    const onExit = () =>
      finish(new Error('Local PostgreSQL could not start. Check the database output above.'));
    const onMessage = (message: unknown) => {
      if (
        message &&
        typeof message === 'object' &&
        'type' in message &&
        message.type === 'database-ready'
      )
        finish();
    };
    function finish(error?: Error) {
      clearTimeout(timer);
      child.off('message', onMessage);
      child.off('exit', onExit);
      child.off('error', finish);
      if (error) reject(error);
      else resolve();
    }
    child.on('message', onMessage);
    child.once('exit', onExit);
    child.once('error', finish);
  });
  // The local helper may have just created .env with random credentials.
  loadDotenv({ quiet: true });
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill('SIGTERM');
  });
}

try {
  let databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    if (existsSync('.env'))
      throw new Error('DATABASE_URL is missing. Configure it in .env before starting development.');
    await startDatabase();
    databaseUrl = process.env.DATABASE_URL;
  }
  if (!databaseUrl) throw new Error('DATABASE_URL is missing.');
  const url = new URL(databaseUrl);
  const managedLocal =
    url.hostname === '127.0.0.1' && url.port === '55439' && url.pathname === '/prameshwar';
  if (managedLocal && ![...children].length) {
    if (await listening(55439)) console.log('Reusing PostgreSQL at 127.0.0.1:55439.');
    else await startDatabase();
  }
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    throw new Error(
      managedLocal
        ? 'PostgreSQL is not accessible with the configured credentials. Check DATABASE_URL; existing data has not been changed.'
        : 'Cannot connect to the configured database. Start that server or check DATABASE_URL. Custom databases are not started or migrated automatically.',
    );
  } finally {
    await db.$disconnect();
  }
  if (managedLocal) {
    await run([resolve('node_modules/prisma/build/index.js'), 'generate']);
    await run([resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy']);
    await run(['--import', 'tsx', resolve('prisma/seed.ts')]);
  }
  if (!stopping)
    process.exitCode = await exited(
      start([
        resolve('node_modules/next/dist/bin/next'),
        'dev',
        '--hostname',
        '127.0.0.1',
        ...process.argv.slice(2),
      ]),
    );
} catch (error) {
  if (!stopping) {
    console.error(error instanceof Error ? error.message : 'Development startup failed.');
    process.exitCode = 1;
  }
} finally {
  const owned = [...children];
  for (const child of owned) child.kill('SIGTERM');
  await Promise.allSettled(owned.map(exited));
}
