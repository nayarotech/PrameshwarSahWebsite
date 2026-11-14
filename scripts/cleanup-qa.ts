import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { readFileSync, unlinkSync } from 'node:fs';
if (
  process.env.NODE_ENV === 'production' ||
  !['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname)
)
  throw new Error('QA cleanup is restricted to a local database.');
const credentials = JSON.parse(readFileSync('.local/qa-credentials.json', 'utf8')) as {
  id: string;
  email: string;
}[];
const ids = credentials.map((c) => c.id),
  db = new PrismaClient();
const entries = await db.contentEntry.findMany({
  where: { authorId: { in: ids } },
  select: { id: true },
});
await db.$transaction(async (tx) => {
  await tx.auditLog.deleteMany({
    where: {
      OR: [{ userId: { in: ids } }, { target: { in: [...ids, ...entries.map((e) => e.id)] } }],
    },
  });
  await tx.contentEntry.deleteMany({ where: { authorId: { in: ids } } });
  await tx.user.deleteMany({
    where: { id: { in: ids }, email: { in: credentials.map((c) => c.email) } },
  });
});
unlinkSync('.local/qa-credentials.json');
console.log('Temporary QA accounts, authored publications, sessions and audit records removed.');
await db.$disconnect();
