// Page builder model shared by the public renderer, the admin editor and the API.
// Every page is an ordered list of sections ("blocks"). All visitor-facing text is bilingual.
import { z } from 'zod';

export type L = { ne: string; en: string };
export const emptyL = (): L => ({ ne: '', en: '' });
export const l = (ne = '', en = ''): L => ({ ne, en });

export const blockTypes = [
  'hero',
  'pageHeader',
  'richText',
  'imageText',
  'profile',
  'cards',
  'gallery',
  'posts',
  'timeline',
  'quote',
  'cta',
  'directory',
  'archive',
  'contact',
] as const;
export type BlockType = (typeof blockTypes)[number];

export const postKinds = ['NEWS', 'ARTICLE', 'SOCIAL', 'INITIATIVE', 'EVENT', 'GALLERY'] as const;
export type PostKind = (typeof postKinds)[number];

export type BlockButton = { label: L; href: string };
export type BlockItem = {
  id: string;
  title: L;
  text: L;
  href: string;
  imageId: string;
  year: string;
};
export type Block = {
  id: string;
  type: BlockType;
  hidden: boolean;
  background: 'white' | 'tint' | 'brand';
  align: 'left' | 'center';
  eyebrow: L;
  heading: L;
  subheading: L;
  text: L;
  body: L;
  imageId: string;
  imageSide: 'left' | 'right';
  imageIds: string[];
  buttons: BlockButton[];
  items: BlockItem[];
  kind: PostKind;
  count: number;
  columns: number;
};

export type FieldKey =
  | 'eyebrow'
  | 'heading'
  | 'subheading'
  | 'text'
  | 'body'
  | 'imageId'
  | 'imageSide'
  | 'imageIds'
  | 'buttons'
  | 'items'
  | 'kind'
  | 'count'
  | 'columns'
  | 'background'
  | 'align';
export type ItemField = 'title' | 'text' | 'href' | 'imageId' | 'year';

type TypeDef = {
  ne: string;
  en: string;
  descNe: string;
  descEn: string;
  icon: string;
  fields: FieldKey[];
  labels?: Partial<Record<FieldKey, L>>;
  itemFields?: ItemField[];
  itemLabel?: L;
  maxButtons?: number;
  /** Locked sections are part of the page's function and cannot be added, removed or hidden. */
  locked?: boolean;
};

export const blockDefs: Record<BlockType, TypeDef> = {
  hero: {
    ne: 'मुख्य ब्यानर (Hero)',
    en: 'Hero banner',
    descNe: 'ठूलो शीर्षक, परिचय, तस्बिर र बटनसहितको पहिलो खण्ड।',
    descEn: 'Large opening banner with headline, intro, portrait and buttons.',
    icon: 'Sparkles',
    fields: ['eyebrow', 'heading', 'subheading', 'text', 'imageId', 'buttons'],
    labels: { eyebrow: l('अभिवादन', 'Greeting'), subheading: l('दोस्रो नाम / उपशीर्षक', 'Second line') },
    maxButtons: 2,
  },
  pageHeader: {
    ne: 'पृष्ठ शीर्षक',
    en: 'Page header',
    descNe: 'पृष्ठको माथिल्लो भागको शीर्षक र छोटो परिचय।',
    descEn: 'Title area at the top of an inner page.',
    icon: 'Heading',
    fields: ['eyebrow', 'heading', 'text'],
  },
  richText: {
    ne: 'शीर्षक र लेख',
    en: 'Heading & text',
    descNe: 'शीर्षक, उपपाठ र ढाँचासहितको लामो लेख।',
    descEn: 'Heading, subtext and a formatted text body.',
    icon: 'AlignLeft',
    fields: ['eyebrow', 'heading', 'text', 'body', 'background', 'align'],
  },
  imageText: {
    ne: 'तस्बिर र पाठ',
    en: 'Image with text',
    descNe: 'एकातिर तस्बिर, अर्कोतिर शीर्षक, पाठ र बटन।',
    descEn: 'A photo on one side, heading, text and buttons on the other.',
    icon: 'PanelsLeftRight',
    fields: [
      'eyebrow',
      'heading',
      'subheading',
      'text',
      'body',
      'imageId',
      'imageSide',
      'buttons',
      'items',
      'background',
    ],
    labels: { items: l('छिटो लिङ्कहरू', 'Quick links') },
    itemFields: ['title', 'href'],
    itemLabel: l('लिङ्क', 'Link'),
    maxButtons: 2,
  },
  profile: {
    ne: 'जीवनी (तस्बिरसहित)',
    en: 'Biography with portrait',
    descNe: 'छेउमा तस्बिर र नाम, बीचमा पूरा जीवनी।',
    descEn: 'Portrait and name in a side column with the full biography text.',
    icon: 'UserRound',
    fields: ['imageId', 'heading', 'subheading', 'body', 'buttons'],
    labels: { heading: l('नाम', 'Name'), subheading: l('दोस्रो लिपिमा नाम', 'Name in other script') },
    maxButtons: 1,
  },
  cards: {
    ne: 'कार्डहरू',
    en: 'Cards / features',
    descNe: 'तस्बिर, शीर्षक र विवरणसहित कार्डहरूको ग्रिड।',
    descEn: 'A grid of cards with optional image, title, text and link.',
    icon: 'LayoutGrid',
    fields: ['eyebrow', 'heading', 'text', 'items', 'columns', 'background'],
    itemFields: ['imageId', 'title', 'text', 'href'],
    itemLabel: l('कार्ड', 'Card'),
  },
  gallery: {
    ne: 'तस्बिर ग्यालरी',
    en: 'Photo gallery',
    descNe: 'छानिएका तस्बिरहरूको ग्रिड, ठूलो बनाएर हेर्न मिल्ने।',
    descEn: 'A grid of chosen photos that open in a lightbox.',
    icon: 'Images',
    fields: ['eyebrow', 'heading', 'text', 'imageIds', 'buttons', 'background'],
    maxButtons: 1,
  },
  posts: {
    ne: 'पछिल्ला प्रकाशन',
    en: 'Latest posts',
    descNe: 'समाचार, लेख, कार्यक्रम आदि स्वतः देखाउँछ।',
    descEn: 'Automatically lists the latest news, articles, events and more.',
    icon: 'Newspaper',
    fields: ['eyebrow', 'heading', 'text', 'kind', 'count', 'buttons', 'background'],
    maxButtons: 1,
  },
  timeline: {
    ne: 'समयरेखा',
    en: 'Timeline',
    descNe: 'वर्षअनुसार जीवनयात्रा वा उपलब्धिहरू।',
    descEn: 'Milestones listed by year.',
    icon: 'ListOrdered',
    fields: ['eyebrow', 'heading', 'items', 'background'],
    itemFields: ['year', 'title', 'text'],
    itemLabel: l('घटना', 'Milestone'),
  },
  quote: {
    ne: 'भनाइ / उद्धरण',
    en: 'Quote',
    descNe: 'ठूलो अक्षरमा भनाइ, नाम र तस्बिर।',
    descEn: 'A highlighted quote with name and photo.',
    icon: 'Quote',
    fields: ['text', 'heading', 'subheading', 'imageId', 'background'],
    labels: {
      text: l('भनाइ', 'Quote'),
      heading: l('भन्ने व्यक्ति', 'Person'),
      subheading: l('पद / परिचय', 'Role'),
    },
  },
  cta: {
    ne: 'आह्वान ब्यान्ड',
    en: 'Call to action',
    descNe: 'रङ्गीन पट्टीमा सन्देश र बटन।',
    descEn: 'A coloured band with a message and buttons.',
    icon: 'Megaphone',
    fields: ['heading', 'text', 'buttons'],
    maxButtons: 2,
  },
  directory: {
    ne: 'वेबसाइट निर्देशिका',
    en: 'Site directory',
    descNe: 'मुख्य पृष्ठहरूमा जाने आइकनसहितका लिङ्क।',
    descEn: 'Icon links to the main sections of the website.',
    icon: 'Compass',
    fields: ['eyebrow', 'heading', 'text'],
  },
  archive: {
    ne: 'प्रकाशन सूची',
    en: 'Publication list',
    descNe: 'यस पृष्ठका प्रकाशनहरू, खोज र फिल्टर। (आवश्यक खण्ड)',
    descEn: 'This page’s publications with search and filters. (Required)',
    icon: 'ListFilter',
    fields: [],
    locked: true,
  },
  contact: {
    ne: 'सम्पर्क फारम',
    en: 'Contact form',
    descNe: 'सम्पर्क विवरण र सन्देश फारम। (आवश्यक खण्ड)',
    descEn: 'Contact details and the message form. (Required)',
    icon: 'Mail',
    fields: ['heading', 'text'],
    locked: true,
  },
};

export const fieldLabels: Record<FieldKey, L> = {
  eyebrow: l('सानो शीर्ष-पाठ', 'Small label above heading'),
  heading: l('शीर्षक', 'Heading'),
  subheading: l('उपशीर्षक', 'Subheading'),
  text: l('उपपाठ / छोटो विवरण', 'Subtext'),
  body: l('मुख्य पाठ', 'Body text'),
  imageId: l('तस्बिर', 'Image'),
  imageSide: l('तस्बिरको स्थान', 'Image position'),
  imageIds: l('तस्बिरहरू', 'Photos'),
  buttons: l('बटनहरू', 'Buttons'),
  items: l('वस्तुहरू', 'Items'),
  kind: l('प्रकाशनको प्रकार', 'Post type'),
  count: l('देखाउने सङ्ख्या', 'How many to show'),
  columns: l('स्तम्भ', 'Columns'),
  background: l('पृष्ठभूमि', 'Background'),
  align: l('पङ्क्तिबद्धता', 'Alignment'),
};

export const kindLabels: Record<PostKind, L> = {
  NEWS: l('समाचार', 'News'),
  ARTICLE: l('लेख', 'Articles'),
  SOCIAL: l('सामाजिक कार्य', 'Social work'),
  INITIATIVE: l('पहलहरू', 'Initiatives'),
  EVENT: l('कार्यक्रम', 'Events'),
  GALLERY: l('ग्यालरी', 'Galleries'),
};

export const builderPages = [
  { key: 'home', path: '', ne: 'गृहपृष्ठ', en: 'Home' },
  { key: 'about', path: 'about', ne: 'मेरो परिचय', en: 'About / Biography' },
  { key: 'business', path: 'business', ne: 'व्यावसायिक यात्रा', en: 'Business journey' },
  { key: 'political', path: 'political', ne: 'राजनीतिक यात्रा', en: 'Political journey' },
  { key: 'social-work', path: 'social-work', ne: 'सामाजिक कार्य', en: 'Social work', archive: 'SOCIAL' },
  { key: 'initiatives', path: 'initiatives', ne: 'पहलहरू', en: 'Initiatives', archive: 'INITIATIVE' },
  { key: 'news', path: 'news', ne: 'समाचार', en: 'News', archive: 'NEWS' },
  { key: 'articles', path: 'articles', ne: 'लेखहरू', en: 'Articles', archive: 'ARTICLE' },
  { key: 'events', path: 'events', ne: 'कार्यक्रम', en: 'Events', archive: 'EVENT' },
  { key: 'gallery', path: 'gallery', ne: 'तस्बिरहरू', en: 'Gallery', archive: 'GALLERY' },
  { key: 'contact', path: 'contact', ne: 'सम्पर्क', en: 'Contact' },
  { key: 'privacy', path: 'privacy', ne: 'गोपनीयता नीति', en: 'Privacy policy' },
] as const;
export type BuilderPageKey = (typeof builderPages)[number]['key'];
export const builderPageKeys = builderPages.map((p) => p.key) as BuilderPageKey[];
export const pageByKey = (key: string) => builderPages.find((p) => p.key === key);
export const pageByPath = (path: string) => builderPages.find((p) => p.path === path);

/** Locked section required on a page (list pages need their archive, contact needs its form). */
export function requiredBlock(key: string): BlockType | null {
  const page = pageByKey(key);
  if (!page) return null;
  if ('archive' in page) return 'archive';
  if (page.key === 'contact') return 'contact';
  return null;
}

/** Section types an editor may add to a page. */
export function addableTypes(): BlockType[] {
  return blockTypes.filter((t) => !blockDefs[t].locked);
}

export const linkSuggestions = [
  '/',
  ...builderPages.filter((p) => p.path).map((p) => `/${p.path}`),
];

let counter = 0;
export function newId() {
  counter = (counter + 1) % 1e6;
  return `b${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function newItem(partial: Partial<BlockItem> = {}): BlockItem {
  return { id: newId(), title: emptyL(), text: emptyL(), href: '', imageId: '', year: '', ...partial };
}

export function newBlock(type: BlockType, partial: Partial<Block> = {}): Block {
  const base: Block = {
    id: newId(),
    type,
    hidden: false,
    background: 'white',
    align: 'left',
    eyebrow: emptyL(),
    heading: emptyL(),
    subheading: emptyL(),
    text: emptyL(),
    body: emptyL(),
    imageId: '',
    imageSide: 'left',
    imageIds: [],
    buttons: [],
    items: [],
    kind: 'NEWS',
    count: 3,
    columns: 3,
  };
  const starter: Partial<Block> =
    type === 'cards'
      ? {
          heading: l('नयाँ खण्ड', 'New section'),
          items: [
            newItem({ title: l('पहिलो कार्ड', 'First card') }),
            newItem({ title: l('दोस्रो कार्ड', 'Second card') }),
            newItem({ title: l('तेस्रो कार्ड', 'Third card') }),
          ],
        }
      : type === 'timeline'
        ? {
            heading: l('जीवनयात्रा', 'A timeline'),
            items: [newItem({ year: '2080', title: l('घटनाको शीर्षक', 'Milestone title') })],
          }
        : type === 'cta'
          ? {
              heading: l('तपाईंको सन्देश महत्त्वपूर्ण छ।', 'Let’s stay in touch.'),
              buttons: [{ label: l('सम्पर्क गर्नुहोस्', 'Get in touch'), href: '/contact' }],
            }
          : type === 'posts'
            ? {
                heading: l('समाचार र सूचना', 'News & announcements'),
                buttons: [{ label: l('सबै हेर्नुहोस्', 'View all'), href: '/news' }],
              }
            : type === 'quote'
              ? { text: l('यहाँ भनाइ लेख्नुहोस्।', 'Write the quote here.'), background: 'tint' }
              : type === 'hero' || type === 'pageHeader' || type === 'richText' || type === 'imageText'
                ? { heading: l('नयाँ शीर्षक', 'New heading') }
                : type === 'gallery'
                  ? { heading: l('तस्बिर सङ्ग्रह', 'Photo gallery') }
                  : {};
  return { ...base, ...starter, ...partial };
}

// ---------- Validation (server) ----------
const text = (max: number) => z.string().max(max).default('');
const lz = (max: number) => z.object({ ne: text(max), en: text(max) }).default(emptyL());
const href = z
  .string()
  .max(500)
  .default('')
  .refine(
    (v) => !v || /^(\/(?!\/)[^\s]*|https:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s-]+|#[\w-]+)$/.test(v),
    'Links must start with /, https://, mailto: or tel:',
  );
const id = z.string().max(80).default('');
export const blockSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(blockTypes),
  hidden: z.boolean().default(false),
  background: z.enum(['white', 'tint', 'brand']).default('white'),
  align: z.enum(['left', 'center']).default('left'),
  eyebrow: lz(200),
  heading: lz(300),
  subheading: lz(300),
  text: lz(3000),
  body: lz(150_000),
  imageId: id,
  imageSide: z.enum(['left', 'right']).default('left'),
  imageIds: z
    .array(z.string().max(80))
    .max(40)
    .default([])
    .transform((ids) => [...new Set(ids)]),
  buttons: z.array(z.object({ label: lz(80), href })).max(3).default([]),
  items: z
    .array(
      z.object({
        id: z.string().max(80).default(() => newId()),
        title: lz(300),
        text: lz(2000),
        href,
        imageId: id,
        year: text(40),
      }),
    )
    .max(40)
    .default([]),
  kind: z.enum(postKinds).default('NEWS'),
  count: z.number().int().min(1).max(12).default(3),
  columns: z.number().int().min(2).max(4).default(3),
});
export const blocksSchema = z.array(blockSchema).max(40);

/** Fill in defaults for stored JSON so older layouts keep working when fields are added. */
export function parseBlocks(raw: string | null | undefined): Block[] | null {
  if (!raw) return null;
  try {
    const parsed = blocksSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as Block[]) : null;
  } catch {
    return null;
  }
}

export function imageIdsIn(blocks: Block[]) {
  return [
    ...new Set(
      blocks.flatMap((b) => [b.imageId, ...b.imageIds, ...b.items.map((i) => i.imageId)]).filter(Boolean),
    ),
  ];
}

/** Pick the text for a language, falling back to the other language when it is empty. */
export function pick(value: L | undefined, locale: 'ne' | 'en') {
  if (!value) return '';
  return value[locale] || value[locale === 'ne' ? 'en' : 'ne'] || '';
}

/** Internal links are stored without a language prefix (e.g. "/about") and localised on render. */
export function localHref(value: string, locale: 'ne' | 'en') {
  if (!value) return `/${locale}`;
  if (value === '/') return `/${locale}`;
  if (/^\/(ne|en)(\/|$)/.test(value) || value.startsWith('/api/')) return value;
  if (value.startsWith('/')) return `/${locale}${value}`;
  return value;
}
export const isExternal = (value: string) => /^https:\/\//.test(value);
