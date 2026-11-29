import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import type { Media } from '@prisma/client';
import { db } from '../src/lib/db';
import { putObject } from '../src/lib/storage';
import { getPublishedBlocks } from '../src/lib/page-layouts';
import { Block, l, newBlock, newItem } from '../src/lib/blocks';

// Client-supplied field photographs (relief work and temple construction).
// The temple pictures came as finished social posts: the crop removes the baked-in
// name badge and page counter so only the photograph remains.
type Source = {
  file: string;
  ne: string;
  en: string;
  captionNe: string;
  captionEn: string;
  crop?: { left: number; top: number; width: number; height: number };
};
const posterCrop = { left: 0, top: 110, width: 1080, height: 1030 };
const sources: Source[] = [
  {
    file: 'relief-family-group.jpg',
    ne: 'सहयोग आवश्यक परिवारलाई खाद्यान्न सामग्री हस्तान्तरण गर्दै प्रमेश्वर प्रसाद साह र सहयोगीहरू',
    en: 'Prameshwar Prasad Sah and volunteers handing over food supplies to a family in need',
    captionNe: 'सहयोग आवश्यक परिवारलाई खाद्यान्न तथा दैनिक उपभोग्य सामग्री हस्तान्तरण।',
    captionEn: 'Food and daily essentials handed over to a family in need.',
  },
  {
    file: 'relief-recording-details.jpg',
    ne: 'राहत हस्तान्तरणका क्रममा परिवारसँग विवरण टिपोट गर्दै',
    en: 'Recording details with the family during the relief handover',
    captionNe: 'राहत हस्तान्तरणका क्रममा आवश्यक विवरण टिपोट।',
    captionEn: 'Recording details during the relief handover.',
  },
  {
    file: 'relief-supplies.jpg',
    ne: 'हस्तान्तरणका लागि तयार चामल, भुजा र दैनिक उपभोग्य सामग्री',
    en: 'Rice, puffed rice and daily essentials ready to be handed over',
    captionNe: 'परिवारका लागि तयार पारिएका राहत सामग्री।',
    captionEn: 'Relief supplies prepared for the family.',
  },
  {
    file: 'fire-relief-at-site.jpg',
    ne: 'आगलागी प्रभावित परिवारहरूसँग घटनास्थलमा प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah with families affected by a fire at the site',
    captionNe: 'आगलागीपछि प्रभावित परिवारहरूलाई राहत वितरण।',
    captionEn: 'Distributing relief to families after a fire.',
  },
  {
    file: 'fire-relief-families.jpg',
    ne: 'आगलागी प्रभावित परिवारहरूलाई राहत सामग्री वितरण गर्दै',
    en: 'Relief supplies being distributed to families affected by a fire',
    captionNe: 'प्रभावित परिवारहरूसँग भेटघाट र राहत वितरण।',
    captionEn: 'Meeting affected families and distributing relief.',
  },
  {
    file: 'fire-relief-handover.jpg',
    ne: 'आगलागी प्रभावित परिवारलाई लत्ताकपडा र राहत सामग्री हस्तान्तरण',
    en: 'Clothing and relief items handed over to a family affected by a fire',
    captionNe: 'आगलागी प्रभावित परिवारलाई राहत सामग्री हस्तान्तरण।',
    captionEn: 'Relief items handed over to an affected family.',
  },
  {
    file: 'temple-group.jpg',
    ne: 'रङ्गेली–६, लबटोलीमा निर्माणाधीन मन्दिर अगाडि स्थानीयहरूसँग प्रमेश्वर प्रसाद साह',
    en: 'Prameshwar Prasad Sah with local residents in front of the temple under construction in Rangeli-6, Labtoli',
    captionNe: 'मन्दिर निर्माणमा सहयोगी हातहरू — रङ्गेली–६, लबटोली।',
    captionEn: 'Helping hands for the temple construction — Rangeli-6, Labtoli.',
    crop: posterCrop,
  },
  {
    file: 'temple-site-visit.jpg',
    ne: 'मन्दिर निर्माणस्थलको अवलोकन गर्दै स्थानीयहरू',
    en: 'Local residents visiting the temple construction site',
    captionNe: 'मन्दिर निर्माणस्थलको अवलोकन।',
    captionEn: 'A visit to the temple construction site.',
    crop: posterCrop,
  },
  {
    file: 'temple-discussion.jpg',
    ne: 'मन्दिर निर्माणबारे स्थानीयहरूसँग छलफल गर्दै',
    en: 'Discussing the temple construction with local residents',
    captionNe: 'निर्माण कार्यबारे स्थानीयहरूसँग छलफल।',
    captionEn: 'Discussing the construction work with residents.',
    crop: posterCrop,
  },
];

async function importPhotos() {
  const byFile: Record<string, Media> = {};
  for (const source of sources) {
    const original = await readFile(resolve('client-assets/field', source.file));
    const hash = createHash('sha256')
      .update(original)
      .update(JSON.stringify(source.crop || {}))
      .digest('hex');
    const key = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}.webp`;
    let image = sharp(original, { limitInputPixels: 40_000_000 }).rotate();
    if (source.crop) image = image.extract(source.crop);
    const result = await image
      .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
    await putObject(key, result.data);
    const details = {
      altNe: source.ne,
      altEn: source.en,
      captionNe: source.captionNe,
      captionEn: source.captionEn,
      credit: 'Client-provided photograph',
      approvedPublic: true,
    };
    byFile[source.file] = await db.media.upsert({
      where: { key },
      create: {
        key,
        filename: source.file,
        mime: 'image/webp',
        size: result.data.length,
        width: result.info.width,
        height: result.info.height,
        ...details,
      },
      update: details,
    });
  }
  return byFile;
}

/** Add sections once (identified by fixed ids) and publish the page. */
async function placeOnPage(key: string, edit: (blocks: Block[]) => Block[]) {
  const before = await getPublishedBlocks(key);
  const after = edit(before.map((b) => ({ ...b })));
  const json = JSON.stringify(after);
  await db.pageLayout.upsert({
    where: { key },
    create: { key, draft: json, published: json, publishedAt: new Date() },
    update: { draft: json, published: json, publishedAt: new Date() },
  });
}

function insertBefore(blocks: Block[], type: Block['type'], block: Block) {
  if (blocks.some((b) => b.id === block.id)) return blocks;
  const i = blocks.findIndex((b) => b.type === type);
  return i < 0 ? [...blocks, block] : [...blocks.slice(0, i), block, ...blocks.slice(i)];
}

try {
  const m = await importPhotos();
  const id = (file: string) => m[file].id;
  // Interleave the three stories so similar shots never sit side by side.
  const allField = [
    'relief-family-group.jpg',
    'temple-group.jpg',
    'fire-relief-at-site.jpg',
    'relief-supplies.jpg',
    'temple-site-visit.jpg',
    'fire-relief-families.jpg',
    'relief-recording-details.jpg',
    'temple-discussion.jpg',
    'fire-relief-handover.jpg',
  ].map(id);
  const withFieldOrder = (blocks: Block[]) =>
    blocks.map((b) => (b.id === 'field-gallery' ? { ...b, imageIds: allField } : b));
  const workCards = (blockId: string, withLink: boolean) =>
    newBlock('cards', {
      id: blockId,
      eyebrow: l('समाजसेवा', 'Community work'),
      heading: l('समुदायसँगै, समुदायका लागि', 'With the community, for the community'),
      text: l(
        'आवश्यक परेको बेला परिवारसम्म पुग्ने, र गाउँ-समाजका साझा काममा हात मिलाउने प्रयास।',
        'Reaching families when they need it most, and joining hands on shared community work.',
      ),
      columns: 3,
      items: [
        newItem({
          id: `${blockId}-relief`,
          imageId: id('relief-family-group.jpg'),
          title: l('खाद्यान्न तथा राहत सहयोग', 'Food and relief support'),
          text: l(
            'सहयोग आवश्यक परिवारसम्म खाद्यान्न र दैनिक उपभोग्य सामग्री पुर्‍याउँदै।',
            'Bringing food and daily essentials to families in need.',
          ),
          href: withLink ? '/social-work' : '',
        }),
        newItem({
          id: `${blockId}-fire`,
          imageId: id('fire-relief-at-site.jpg'),
          title: l('आगलागी पीडितलाई राहत', 'Relief after a fire'),
          text: l(
            'आगलागीबाट प्रभावित परिवारहरूलाई घटनास्थलमै पुगेर राहत सामग्री वितरण।',
            'Visiting families affected by a fire and distributing relief on site.',
          ),
          href: withLink ? '/social-work' : '',
        }),
        newItem({
          id: `${blockId}-temple`,
          imageId: id('temple-group.jpg'),
          title: l('मन्दिर निर्माणमा सहयोग', 'Supporting temple construction'),
          text: l(
            'रङ्गेली–६, लबटोलीमा स्थानीयहरूसँग मिलेर मन्दिर निर्माणमा सहभागिता।',
            'Working with residents of Rangeli-6, Labtoli on building their temple.',
          ),
          href: withLink ? '/social-work' : '',
        }),
      ],
    });

  await placeOnPage('home', (blocks) => {
    let next = blocks;
    if (!next.some((b) => b.id === 'field-cards')) {
      const about = next.findIndex((b) => b.type === 'imageText');
      const at = about < 0 ? 1 : about + 1;
      next = [...next.slice(0, at), workCards('field-cards', true), ...next.slice(at)];
    }
    // Homepage gallery: a mix of field work and portraits. Portraits are the gallery's
    // non-field photos, so running the script again does not repeat field photos.
    const fieldIds = new Set(allField);
    return next.map((b) => {
      if (b.type !== 'gallery' || b.id.startsWith('field-')) return b;
      const portraits = b.imageIds.filter((x) => !fieldIds.has(x));
      return {
        ...b,
        heading: l('तस्बिर सङ्ग्रह', 'Photo gallery'),
        imageIds: [
          ...new Set([
            id('temple-group.jpg'),
            id('relief-family-group.jpg'),
            ...portraits.slice(0, 1),
            id('fire-relief-at-site.jpg'),
            id('temple-discussion.jpg'),
            ...portraits.slice(1, 2),
          ]),
        ],
      };
    });
  });

  await placeOnPage('social-work', (blocks) =>
    withFieldOrder(
      insertBefore(
        insertBefore(blocks, 'archive', workCards('field-cards', false)),
        'archive',
        newBlock('gallery', {
          id: 'field-gallery',
          eyebrow: l('क्षेत्रबाट', 'From the field'),
          heading: l('समाजसेवाका तस्बिरहरू', 'Social work in pictures'),
          imageIds: allField,
        }),
      ),
    ),
  );

  await placeOnPage('gallery', (blocks) =>
    withFieldOrder(
      insertBefore(
        blocks,
        'archive',
        newBlock('gallery', {
          id: 'field-gallery',
          eyebrow: l('समाजसेवा', 'Community work'),
          heading: l('समाजसेवा र सामुदायिक कार्य', 'Social service & community work'),
          imageIds: allField,
        }),
      ),
    ),
  );

  await db.auditLog.create({
    data: {
      action: 'CLIENT_FIELD_PHOTOS_IMPORTED',
      target: 'site',
      detail: `${sources.length} client-provided field photographs imported and placed on home, social-work and gallery pages.`,
    },
  });
  console.log(`Imported ${sources.length} field photographs and published them on 3 pages.`);
} finally {
  await db.$disconnect();
}
