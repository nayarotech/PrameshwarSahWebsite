import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
if (
  process.env.NODE_ENV === 'production' ||
  !['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname)
)
  throw new Error('QA setup is local-only.');
if (existsSync('.local/qa-credentials.json'))
  throw new Error(
    'QA accounts already exist. Reuse them, or run qa:cleanup before preparing a fresh set.',
  );
const db = new PrismaClient();
const stamp = Date.now().toString(36);
const credentials = [];
for (const roleName of ['SUPER_ADMIN', 'ADMIN', 'EDITOR']) {
  const email = `qa-${roleName.toLowerCase()}-${stamp}@example.test`,
    password = randomBytes(24).toString('base64url');
  const user = await db.user.create({
    data: {
      email,
      name: `QA ${roleName.replaceAll('_', ' ')}`,
      passwordHash: await bcrypt.hash(password, 12),
      roleName,
    },
  });
  credentials.push({ id: user.id, email, password, roleName });
}
mkdirSync('.local', { recursive: true });
writeFileSync('.local/qa-credentials.json', JSON.stringify(credentials), { mode: 0o600 });
console.log(
  'Temporary randomized QA accounts created. Credentials are in the ignored local fixture file.',
);
await db.$disconnect();
