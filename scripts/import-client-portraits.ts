import 'dotenv/config';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { db } from '../src/lib/db';
import { putObject } from '../src/lib/storage';
import { defaultSettings } from '../src/lib/config';
import type { Media } from '@prisma/client';

const sources = [
  {
    file: 'image1.jpeg',
    ne: 'नमस्कार मुद्रामा प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah with hands joined in greeting',
  },
  {
    file: 'image2.jpeg',
    ne: 'सूटमा प्रमेश्वर प्रसाद साहको तस्बिर',
    en: 'A portrait of Prameshwar Prasad Sah in a suit',
  },
  {
    file: 'image3.jpeg',
    ne: 'नमस्कार गर्दै प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah greeting with joined hands',
  },
  {
    file: 'image4.jpeg',
    ne: 'हात जोडेर अभिवादन गर्दै प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah offering a namaste greeting',
  },
  {
    file: 'image5.jpeg',
    ne: 'प्रमेश्वर प्रसाद साहको नमस्कार मुद्राको तस्बिर',
    en: 'A portrait of Prameshwar Prasad Sah with hands joined',
  },
];

try {
  const settings = await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } });
  await mkdir('.local', { recursive: true });
  await writeFile('.local/settings-before-portrait-import.json', JSON.stringify(settings), {
    mode: 0o600,
    flag: 'wx',
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error;
  });
  const media: Media[] = [];
  for (const source of sources) {
    const original = await readFile(resolve('client-assets/portraits', source.file));
    const hash = createHash('sha256').update(original).digest('hex');
    const key = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}.webp`;
    const result = await sharp(original, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    await putObject(key, result.data);
    const record = await db.media.upsert({
      where: { key },
      create: {
        key,
        filename: source.file,
        mime: 'image/webp',
        size: result.data.length,
        width: result.info.width,
        height: result.info.height,
        altNe: source.ne,
        altEn: source.en,
        credit: 'Client-provided photograph',
        approvedPublic: true,
      },
      update: {},
    });
    media.push(record);
  }
  const enhance = (value: string) => {
    const current = { ...defaultSettings, ...JSON.parse(value) };
    return JSON.stringify({
      ...current,
      nameNe: 'प्रमेश्वर प्रसाद साह',
      portraitId: media[3].id,
      profilePortraitId: media[1].id,
      homepageMediaIds: [media[2].id, media[4].id, media[0].id],
    });
  };
  await db.$transaction([
    db.siteSettings.update({
      where: { id: 'site' },
      data: { draft: enhance(settings.draft), published: enhance(settings.published) },
    }),
    db.auditLog.create({
      data: {
        action: 'CLIENT_PORTRAITS_IMPORTED',
        target: 'site',
        detail:
          'Five original client-provided photographs imported at the client’s request; homepage image4, profile image2.',
      },
    }),
  ]);
  console.log(
    `Imported ${media.length} supplied photographs. Homepage and profile portraits are configured in CMS Settings.`,
  );
} finally {
  await db.$disconnect();
}
