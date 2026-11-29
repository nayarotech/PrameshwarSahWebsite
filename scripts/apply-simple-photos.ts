import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { db } from '../src/lib/db';
import { putObject } from '../src/lib/storage';
import { defaultSettings } from '../src/lib/config';
import { Block, parseBlocks } from '../src/lib/blocks';
import { getDefaultBlocks } from '../src/lib/page-layouts';

// The client asked for photos in simple, everyday attire that ordinary people can relate to,
// instead of suit portraits. This swaps the prominent photos (hero, About sections, profile
// pages, homepage gallery, header avatar). Other content and drafts are left as they are.
// Safe to run more than once:  npm run photos:simple

const photos = {
  hero: {
    file: 'hero-simple.jpg',
    ne: 'हात जोडेर नमस्कार गर्दै प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah greeting with a namaste',
  },
  profile: {
    file: 'profile-simple.jpg',
    ne: 'टीका लगाएर नमस्कार गर्दै प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah with a tika, greeting with a namaste',
  },
  avatar: {
    file: 'avatar-simple.jpg',
    ne: 'प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah',
  },
};
// Homepage gallery: field work only (all in everyday clothes), different shots side by side.
const galleryFiles = [
  'temple-group.jpg',
  'relief-family-group.jpg',
  'fire-relief-at-site.jpg',
  'relief-supplies.jpg',
  'temple-discussion.jpg',
  'fire-relief-families.jpg',
];

async function importPhoto(p: { file: string; ne: string; en: string }) {
  const original = await readFile(resolve('client-assets/portraits', p.file));
  const hash = createHash('sha256').update(original).digest('hex');
  const key = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}.webp`;
  const out = await sharp(original).webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
  await putObject(key, out.data);
  const details = {
    altNe: p.ne,
    altEn: p.en,
    credit: 'Client-provided photograph',
    approvedPublic: true,
  };
  return db.media.upsert({
    where: { key },
    create: {
      key,
      filename: p.file,
      mime: 'image/webp',
      size: out.data.length,
      width: out.info.width,
      height: out.info.height,
      ...details,
    },
    update: details,
  });
}

try {
  const hero = await importPhoto(photos.hero);
  const profile = await importPhoto(photos.profile);
  const avatar = await importPhoto(photos.avatar);
  const field = await db.media.findMany({ where: { filename: { in: galleryFiles } } });
  const gallery = galleryFiles
    .map((f) => field.find((m) => m.filename === f)?.id)
    .filter((x): x is string => !!x);
  if (gallery.length < galleryFiles.length)
    console.warn(
      `Only ${gallery.length} of ${galleryFiles.length} field photos found; run npm run photos:field first for the full gallery.`,
    );

  const edits: Record<string, (b: Block) => Block> = {
    home: (b) =>
      b.type === 'hero'
        ? { ...b, imageId: hero.id }
        : b.type === 'imageText' && b.imageId
          ? { ...b, imageId: profile.id }
          : b.type === 'gallery' && !b.id.startsWith('field-') && gallery.length
            ? { ...b, imageIds: gallery }
            : b,
    about: (b) => (b.type === 'profile' ? { ...b, imageId: profile.id } : b),
    business: (b) => (b.type === 'profile' ? { ...b, imageId: profile.id } : b),
    political: (b) => (b.type === 'profile' ? { ...b, imageId: hero.id } : b),
  };
  for (const [key, edit] of Object.entries(edits)) {
    const row = await db.pageLayout.findUnique({ where: { key } });
    const published = (parseBlocks(row?.published) || (await getDefaultBlocks(key))).map(edit);
    // Keep any unpublished draft edits, only swapping the photos in them too.
    const draft = row?.draft && row.draft !== row.published ? parseBlocks(row.draft)?.map(edit) : null;
    const pub = JSON.stringify(published);
    await db.pageLayout.upsert({
      where: { key },
      create: { key, draft: pub, published: pub, publishedAt: new Date() },
      update: { published: pub, draft: draft ? JSON.stringify(draft) : pub, publishedAt: new Date() },
    });
  }

  const settings = await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } });
  const swap = (value: string) =>
    JSON.stringify({
      ...defaultSettings,
      ...JSON.parse(value),
      portraitId: hero.id,
      profilePortraitId: profile.id,
      logoId: avatar.id,
      // The gallery page lists these portraits; field photos already have their own section.
      homepageMediaIds: [],
    });
  await db.siteSettings.update({
    where: { id: 'site' },
    data: { draft: swap(settings.draft), published: swap(settings.published) },
  });
  await db.auditLog.create({
    data: {
      action: 'SIMPLE_ATTIRE_PHOTOS_APPLIED',
      target: 'site',
      detail: 'Hero, About, profile pages, homepage gallery and header avatar use everyday-attire photos.',
    },
  });
  console.log('Simple-attire photos applied to the hero, About sections, profile pages, gallery and header.');
} finally {
  await db.$disconnect();
}
