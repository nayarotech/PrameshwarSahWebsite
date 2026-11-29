import { db } from './db';
import type { AuthUser } from './auth';
import { can } from './permissions';
import { HttpError } from './security';
import { cleanHtml } from './sanitize';
import { getPosts, getSettings, PublicPost } from './content';
import { routes, Settings } from './config';
import {
  Block,
  blocksSchema,
  BuilderPageKey,
  builderPageKeys,
  imageIdsIn,
  l,
  newBlock,
  newItem,
  pageByKey,
  parseBlocks,
  requiredBlock,
} from './blocks';

type PageCopy = Partial<Record<'ne' | 'en', PublicPost>>;
type DefaultsContext = { settings: Settings; pages: Record<string, PageCopy>; hasGalleryPosts: boolean };

async function defaultsContext(): Promise<DefaultsContext> {
  const [settings, ne, en, galleries] = await Promise.all([
    getSettings(),
    getPosts('ne', 'PAGE'),
    getPosts('en', 'PAGE'),
    getPosts('ne', 'GALLERY'),
  ]);
  const pages: Record<string, PageCopy> = {};
  for (const p of ne) (pages[p.pageKey] ||= {}).ne = p;
  for (const p of en) (pages[p.pageKey] ||= {}).en = p;
  return { settings, pages, hasGalleryPosts: galleries.length > 0 };
}

const paragraph = (value: string) => (value ? `<p>${value.replace(/[<>&]/g, '')}</p>` : '');
const privacyNe =
  '<h2>हामीले सङ्कलन गर्ने विवरण</h2><p>सम्पर्क फारमबाट पठाएको नाम, इमेल, विषय र सन्देश सुरक्षित इनबक्समा राखिन्छ। यी विवरण तपाईंको जिज्ञासा व्यवस्थापन गर्न प्रयोग गरिन्छ। संवेदनशील व्यक्तिगत विवरण नपठाउनुहोस्।</p><h2>पहुँच र भण्डारण</h2><p>आधिकारिक प्रशासकले मात्र सन्देश हेर्न सक्छन्। अनुरोधहरू कार्यालयले तय गरेको अवधिसम्म राखिन्छन्। विवरण सच्याउन वा हटाउन सम्पर्क फारम प्रयोग गर्नुहोस्।</p><h2>कुकी र बाह्य सामग्री</h2><p>प्रशासक लगइनका लागि आवश्यक सत्र कुकी प्रयोग हुन्छ। विज्ञापन वा ट्र्याकिङ कुकी राखिँदैन। भिडियो आफैँ प्ले हुँदैन; प्ले गर्दा YouTube को गोपनीयता नीति लागू हुन्छ।</p>';
const privacyEn =
  '<h2>Information we collect</h2><p>The contact form stores your name, email, category and message in a protected inbox. These details are used to manage and respond to your inquiry. Please do not include sensitive personal information.</p><h2>Access and retention</h2><p>Only authorized administrators can access inquiries. They are retained for the period configured by the office. Use the contact form to request correction or deletion.</p><h2>Cookies and external content</h2><p>Essential session cookies are used for administrator sign-in. No advertising or tracking cookies are set. Videos do not autoplay; playing a video connects to YouTube and its privacy policy applies.</p>';

/** The built-in layout for each page, assembled from the current settings and page content. */
function defaultBlocks(key: BuilderPageKey, c: DefaultsContext): Block[] {
  const s = c.settings,
    page = c.pages[key] || {},
    route = routes.find((r) => r.path === key);
  const portrait = s.portraitId,
    profilePortrait = s.profilePortraitId || s.portraitId;
  const viewAll = l('सबै हेर्नुहोस्', 'View all');
  if (key === 'home') {
    const home = c.pages.home || {},
      bio = c.pages.about || {};
    const sections: Record<string, Block> = {
      about: newBlock('imageText', {
        background: 'tint',
        eyebrow: l('व्यक्तिगत परिचय', 'About'),
        heading: l(
          bio.ne?.title || 'प्रमेश्वर प्रसाद साहको परिचय',
          bio.en?.title || 'About Prameshwar Prasad Sah',
        ),
        subheading: l(s.nameEn, s.nameNe),
        text: l(
          bio.ne?.summary ||
            'यो वेबसाइट प्रमेश्वर प्रसाद साहको परिचय, सार्वजनिक गतिविधि र आधिकारिक प्रकाशनहरूका लागि हो। जिज्ञासा, सुझाव वा भेटघाटका लागि सम्पर्क फारममार्फत संवाद गर्न सक्नुहुन्छ।',
          bio.en?.summary ||
            'This website brings together the profile, public activities and official publications of Prameshwar Prasad Sah. Use the contact form to send an inquiry, offer a suggestion or request a meeting.',
        ),
        imageId: profilePortrait,
        buttons: [{ label: l('परिचय पढ्नुहोस्', 'Read the full profile'), href: '/about' }],
        items: [
          newItem({ title: l('सामाजिक कार्य', 'Social work'), href: '/social-work' }),
          newItem({ title: l('पहल र आयोजना', 'Initiatives & projects'), href: '/initiatives' }),
          newItem({ title: l('व्यावसायिक यात्रा', 'Business journey'), href: '/business' }),
          newItem({ title: l('राजनीतिक यात्रा', 'Political journey'), href: '/political' }),
        ],
      }),
      'social-work': newBlock('posts', {
        background: 'tint',
        kind: 'SOCIAL',
        eyebrow: l('02 / समुदाय र गतिविधि', '02 / Community & activities'),
        heading: l('सामाजिक कार्य', 'Social work'),
        buttons: [{ label: viewAll, href: '/social-work' }],
      }),
      initiatives: newBlock('posts', {
        kind: 'INITIATIVE',
        eyebrow: l('पहल र आयोजना', 'Initiatives & projects'),
        heading: l('सामुदायिक पहलहरू', 'Community initiatives'),
        buttons: [{ label: viewAll, href: '/initiatives' }],
      }),
      articles: newBlock('posts', {
        kind: 'ARTICLE',
        heading: l('लेख र विचार', 'Articles & perspectives'),
        buttons: [{ label: viewAll, href: '/articles' }],
      }),
      news: newBlock('posts', {
        kind: 'NEWS',
        eyebrow: l('03 / प्रकाशन', '03 / Journal'),
        heading: l('समाचार र सूचना', 'News & announcements'),
        buttons: [{ label: viewAll, href: '/news' }],
      }),
      gallery: c.hasGalleryPosts
        ? newBlock('posts', {
            kind: 'GALLERY',
            heading: l('तस्बिर सङ्ग्रह', 'Photo stories'),
            buttons: [{ label: viewAll, href: '/gallery' }],
          })
        : newBlock('gallery', {
            heading: l('तस्बिर सङ्ग्रह', 'Photo gallery'),
            imageIds: s.homepageMediaIds,
            buttons: [{ label: l('सबै तस्बिर हेर्नुहोस्', 'View all photographs'), href: '/gallery' }],
          }),
      events: newBlock('posts', {
        kind: 'EVENT',
        heading: l('सार्वजनिक कार्यक्रम', 'Public events'),
        buttons: [{ label: viewAll, href: '/events' }],
      }),
    };
    return [
      newBlock('hero', {
        eyebrow: l('नमस्कार, स्वागत छ !', 'Namaste. Welcome!'),
        heading: l(s.nameNe, s.nameEn),
        subheading: l(s.nameEn, s.nameNe),
        text: l(home.ne?.summary || s.introNe, home.en?.summary || s.introEn),
        imageId: portrait,
        buttons: [
          { label: l('मेरो परिचय', 'Read the profile'), href: '/about' },
          { label: l('सम्पर्क गर्नुहोस्', 'Get in touch'), href: '/contact' },
        ],
      }),
      ...s.sections.map((id) => sections[id]).filter(Boolean),
      newBlock('directory', {
        eyebrow: l('जानकारी र गतिविधि', 'Information & activities'),
        heading: l('जानकारी र गतिविधिहरू', 'Information & activities'),
        text: l(
          'परिचयदेखि सार्वजनिक प्रकाशनसम्म—आवश्यक जानकारी एकै ठाउँमा।',
          'From the profile to public publications, find the information you need in one place.',
        ),
      }),
    ];
  }
  if (key === 'about' || key === 'business' || key === 'political') {
    const blocks = [
      newBlock('pageHeader', {
        eyebrow: l(`01 / ${route?.en}`, `01 / ${route?.ne}`),
        heading: l(page.ne?.title || route?.ne || '', page.en?.title || route?.en || ''),
        text: l(s.introNe, s.introEn),
      }),
      newBlock('profile', {
        imageId: key === 'political' ? portrait : profilePortrait,
        heading: l(s.nameNe, s.nameEn),
        subheading: l(s.nameEn, s.nameNe),
        body: l(
          page.ne?.body || `<h2>परिचय र आधिकारिक जानकारी।</h2>${paragraph(s.introNe)}`,
          page.en?.body || `<h2>Profile & official information.</h2>${paragraph(s.introEn)}`,
        ),
        buttons: [{ label: l('सम्पर्क गर्नुहोस्', 'Get in touch'), href: '/contact' }],
      }),
    ];
    const timeline = page.ne?.timeline.length ? page.ne.timeline : page.en?.timeline || [];
    if (timeline.length)
      blocks.push(
        newBlock('timeline', {
          heading: l('जीवनयात्रा', 'A timeline'),
          items: timeline.map((t) =>
            newItem({
              year: t.year,
              title: l(t.titleNe, t.titleEn),
              text: l(t.descriptionNe, t.descriptionEn),
            }),
          ),
        }),
      );
    return blocks;
  }
  if (key === 'contact')
    return [
      newBlock('pageHeader', {
        eyebrow: l('07 / Get in touch', '07 / सम्पर्क'),
        heading: l('सम्पर्क', 'Get in touch'),
        text: l(
          'आफ्नो जिज्ञासा, सुझाव वा भेटघाट अनुरोध पठाउनुहोस्।',
          'Send an inquiry, a suggestion or a meeting request.',
        ),
      }),
      newBlock('contact', {
        heading: l('तपाईंको सन्देश', 'Your message'),
        text: l('तलको फारममार्फत सम्पर्क गर्नुहोस्।', 'Get in touch using the form.'),
      }),
    ];
  if (key === 'privacy')
    return [
      newBlock('pageHeader', {
        eyebrow: l('— / Privacy policy', '— / गोपनीयता नीति'),
        heading: l('गोपनीयता नीति', 'Privacy policy'),
      }),
      newBlock('richText', { body: l(page.ne?.body || privacyNe, page.en?.body || privacyEn) }),
    ];
  // Publication list pages.
  const number = String(routes.findIndex((r) => r.path === key) + 1).padStart(2, '0');
  const blocks = [
    newBlock('pageHeader', {
      eyebrow: l(`${number} / ${route?.en}`, `${number} / ${route?.ne}`),
      heading: l(page.ne?.title || route?.ne || '', page.en?.title || route?.en || ''),
      text:
        key === 'news'
          ? l(
              'आधिकारिक सूचना र स्रोतसहितका समाचार सन्दर्भ।',
              'Official announcements and attributed news coverage.',
            )
          : l(),
    }),
  ];
  if (page.ne?.body || page.en?.body)
    blocks.push(newBlock('richText', { body: l(page.ne?.body || '', page.en?.body || '') }));
  blocks.push(newBlock('archive'));
  return blocks;
}

function assertKey(key: string): asserts key is BuilderPageKey {
  if (!builderPageKeys.includes(key as BuilderPageKey)) throw new HttpError(404, 'Unknown page.');
}

/** Make sure the page's required section is present exactly once. */
function withRequired(key: string, blocks: Block[]) {
  const required = requiredBlock(key);
  let result = blocks.filter((b) => !(b.type === 'archive' || b.type === 'contact') || b.type === required);
  if (required) {
    const seen = new Set<string>();
    result = result.filter((b) => (b.type !== required ? true : seen.has(b.type) ? false : !!seen.add(b.type)));
    if (!seen.has(required)) result.push(newBlock(required));
  }
  return result.map((b) => (b.type === required ? { ...b, hidden: false } : b));
}

export async function getDefaultBlocks(key: string) {
  assertKey(key);
  // Stable ids so the editor and its preview agree on which section is which.
  return defaultBlocks(key, await defaultsContext()).map((b, i) => ({
    ...b,
    id: `d-${key}-${i}`,
    items: b.items.map((item, j) => ({ ...item, id: `d-${key}-${i}-${j}` })),
  }));
}

/** Blocks visitors see. Pages never edited in the builder use the built-in default layout. */
export async function getPublishedBlocks(key: string): Promise<Block[]> {
  assertKey(key);
  const row = await db.pageLayout.findUnique({ where: { key } });
  const published = parseBlocks(row?.published);
  return published ? withRequired(key, published) : getDefaultBlocks(key);
}

/** Blocks the editor works on: the draft, else the live version, else the default. */
export async function getDraftBlocks(key: string): Promise<Block[]> {
  assertKey(key);
  const row = await db.pageLayout.findUnique({ where: { key } });
  const draft = parseBlocks(row?.draft) || parseBlocks(row?.published);
  return draft ? withRequired(key, draft) : getDefaultBlocks(key);
}

export async function layoutStatuses() {
  const rows = await db.pageLayout.findMany();
  return Object.fromEntries(
    rows.map((r) => [
      r.key,
      {
        live: !!r.published,
        changed: r.draft !== r.published,
        publishedAt: r.publishedAt?.toISOString() || null,
        updatedAt: r.updatedAt.toISOString(),
      },
    ]),
  ) as Record<string, { live: boolean; changed: boolean; publishedAt: string | null; updatedAt: string }>;
}

function clean(key: string, input: unknown) {
  const blocks = withRequired(key, blocksSchema.parse(input) as Block[]);
  return blocks.map((b) => ({ ...b, body: { ne: cleanHtml(b.body.ne), en: cleanHtml(b.body.en) } }));
}

export async function saveLayoutDraft(key: string, input: unknown, user: AuthUser) {
  assertKey(key);
  if (!can(user, 'content:edit')) throw new HttpError(403, 'Editing is not permitted.');
  const blocks = clean(key, input);
  const draft = JSON.stringify(blocks);
  const row = await db.pageLayout.upsert({
    where: { key },
    create: { key, draft, updatedById: user.id },
    update: { draft, updatedById: user.id },
  });
  return { savedAt: row.updatedAt.toISOString(), changed: row.draft !== row.published };
}

export async function publishLayout(key: string, input: unknown, user: AuthUser) {
  assertKey(key);
  if (!can(user, 'content:publish')) throw new HttpError(403, 'Only a publisher can publish pages.');
  const blocks = clean(key, input);
  const ids = imageIdsIn(blocks.filter((b) => !b.hidden));
  if (ids.length) {
    const media = await db.media.findMany({ where: { id: { in: ids } } });
    const problem = ids.find((id) => {
      const m = media.find((m) => m.id === id);
      return !m || !m.approvedPublic || !m.altNe.trim() || !m.altEn.trim();
    });
    if (problem)
      throw new HttpError(
        400,
        'Every photo on the page needs public permission and alt text in Nepali and English. Open the photo in the picker to fix it.',
      );
  }
  const json = JSON.stringify(blocks);
  await db.$transaction([
    db.pageLayout.upsert({
      where: { key },
      create: { key, draft: json, published: json, publishedAt: new Date(), updatedById: user.id },
      update: { draft: json, published: json, publishedAt: new Date(), updatedById: user.id },
    }),
    db.auditLog.create({ data: { userId: user.id, action: 'PAGE_PUBLISHED', target: key } }),
  ]);
  return { ok: true, publishedAt: new Date().toISOString() };
}

/** Throw away unpublished changes (back to live), or rebuild the page from the built-in default. */
export async function resetLayout(key: string, mode: 'discard' | 'default', user: AuthUser) {
  assertKey(key);
  if (!can(user, 'content:edit')) throw new HttpError(403, 'Editing is not permitted.');
  const row = await db.pageLayout.findUnique({ where: { key } });
  if (mode === 'discard') {
    if (row?.published) await db.pageLayout.update({ where: { key }, data: { draft: row.published } });
    else if (row) await db.pageLayout.delete({ where: { key } });
  } else {
    const draft = JSON.stringify(await getDefaultBlocks(key));
    await db.pageLayout.upsert({
      where: { key },
      create: { key, draft, updatedById: user.id },
      update: { draft, updatedById: user.id },
    });
  }
  await db.auditLog.create({
    data: { userId: user.id, action: mode === 'discard' ? 'PAGE_DRAFT_DISCARDED' : 'PAGE_RESET', target: key },
  });
  return { blocks: await getDraftBlocks(key) };
}

export { pageByKey };
