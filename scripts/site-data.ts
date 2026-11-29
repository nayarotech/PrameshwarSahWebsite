import 'dotenv/config';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { db } from '../src/lib/db';
import { getObject, putObject } from '../src/lib/storage';

// Move the website's content between databases, independent of PostgreSQL version.
//
//   npm run data:export                 → .local/export/site-data-<date>/ (data.json + media/)
//   npm run data:import -- <folder> --replace
//
// Exported: settings, navigation, page layouts, content and revisions, media records and files,
// categories, tags, users (password hashes) and roles. Not exported: sessions, password-reset
// tokens and rate-limit counters. Import REPLACES all of that content in the target database.

// Parent tables first; import inserts in this order and deletes in reverse.
const tables = [
  'role',
  'permission',
  'rolePermission',
  'user',
  'category',
  'tag',
  'media',
  'contentEntry',
  'contentTranslation',
  'article',
  'articleTranslation',
  'initiative',
  'initiativeTranslation',
  'event',
  'eventTranslation',
  'page',
  'pageTranslation',
  'timelineEntry',
  'gallery',
  'galleryItem',
  'contentTag',
  'contentRevision',
  'publicationSchedule',
  'siteSettings',
  'navigation',
  'pageLayout',
  'contactInquiry',
  'auditLog',
] as const;
type Table = (typeof tables)[number];
type Delegate = {
  findMany: () => Promise<Record<string, unknown>[]>;
  deleteMany: () => Promise<unknown>;
  createMany: (args: { data: Record<string, unknown>[] }) => Promise<unknown>;
};
const model = (client: unknown, t: Table) => (client as Record<Table, Delegate>)[t];

async function exportData() {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const dir = resolve('.local/export', `site-data-${stamp}`);
  await mkdir(resolve(dir, 'media'), { recursive: true, mode: 0o700 });
  const data: Record<string, unknown[]> = {};
  for (const t of tables) data[t] = await model(db, t).findMany();
  await writeFile(resolve(dir, 'data.json'), JSON.stringify({ version: 1, data }), { mode: 0o600 });
  let files = 0;
  for (const m of data.media as { key: string }[]) {
    await writeFile(resolve(dir, 'media', m.key), await getObject(m.key));
    files++;
  }
  console.log(`Exported ${tables.length} tables and ${files} images to ${dir}`);
}

async function importData(folder: string) {
  const dir = resolve(folder);
  const { data } = JSON.parse(await readFile(resolve(dir, 'data.json'), 'utf8')) as {
    data: Record<Table, Record<string, unknown>[]>;
  };
  const files = new Set(await readdir(resolve(dir, 'media')));
  let copied = 0;
  for (const m of data.media as { key: string }[]) {
    if (!files.has(m.key)) throw new Error(`Image file missing from export: ${m.key}`);
    await putObject(m.key, await readFile(resolve(dir, 'media', m.key)));
    copied++;
  }
  await db.$transaction(
    async (tx) => {
      await tx.session.deleteMany();
      await tx.passwordReset.deleteMany();
      for (const t of [...tables].reverse()) await model(tx, t).deleteMany();
      for (const t of tables)
        if (data[t]?.length) await model(tx, t).createMany({ data: data[t] });
    },
    { timeout: 120_000 },
  );
  console.log(
    `Imported ${tables.length} tables and ${copied} images. Sign in with the exported admin accounts.`,
  );
}

try {
  const [command, folder] = process.argv.slice(2);
  if (command === 'export') await exportData();
  else if (command === 'import' && folder && process.argv.includes('--replace')) await importData(folder);
  else {
    console.error(
      'Usage: npm run data:export\n       npm run data:import -- <export folder> --replace   (replaces the target content)',
    );
    process.exitCode = 1;
  }
} finally {
  await db.$disconnect();
}
