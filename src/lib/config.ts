export const locales = ['ne', 'en'] as const;
export type Locale = (typeof locales)[number];
export const siteUrl = () => (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const defaultSettings = {
  nameNe: 'प्रमेश्वर प्रसाद साह',
  nameEn: 'Prameshwar Prasad Sah',
  introNe: 'सामाजिक सेवा, उद्यमशीलता र सार्वजनिक जीवन',
  introEn: 'Social service, entrepreneurship and public life',
  contactNe: '',
  contactEn: '',
  email: '',
  phone: '',
  social: [] as { label: string; url: string }[],
  portraitId: '',
  profilePortraitId: '',
  homepageMediaIds: [] as string[],
  logoId: '',
  footerNe: '',
  footerEn: '',
  seoNe: 'प्रमेश्वर प्रसाद साहको परिचय, गतिविधि, समाचार र सम्पर्क।',
  seoEn: 'The profile, activities, news and contact information of Prameshwar Prasad Sah.',
  sections: ['about', 'social-work', 'initiatives', 'news', 'gallery', 'events'],
  featuredIds: [] as string[],
  primaryColor: '#0095DA',
  headingFont: 'sans',
  enabledLanguages: ['ne', 'en'],
  retentionDays: 180,
};
export type Settings = typeof defaultSettings;
export const pageDefinitions = [
  { key: 'about', ne: 'मेरो परिचय', en: 'Biography' },
  { key: 'business', ne: 'व्यावसायिक यात्रा', en: 'Business journey' },
  { key: 'political', ne: 'राजनीतिक यात्रा', en: 'Political journey' },
  { key: 'social-work', ne: 'सामाजिक कार्यको परिचय', en: 'Social work introduction' },
  { key: 'initiatives', ne: 'विकासका पहलहरूको परिचय', en: 'Initiatives introduction' },
  { key: 'news', ne: 'समाचार तथा गतिविधिको परिचय', en: 'News introduction' },
  { key: 'articles', ne: 'लेख तथा विचारको परिचय', en: 'Articles introduction' },
  { key: 'events', ne: 'कार्यक्रम तथा गतिविधिको परिचय', en: 'Events introduction' },
  { key: 'gallery', ne: 'ग्यालरीको परिचय', en: 'Gallery introduction' },
  { key: 'home', ne: 'गृहपृष्ठ परिचय', en: 'Home introduction' },
  { key: 'privacy', ne: 'गोपनीयता', en: 'Privacy' },
] as const;
export const routes = [
  { path: 'about', ne: 'परिचय', en: 'About', kind: 'PAGE' },
  { path: 'social-work', ne: 'सामाजिक कार्य', en: 'Social work', kind: 'SOCIAL' },
  { path: 'business', ne: 'व्यावसायिक यात्रा', en: 'Business journey', kind: 'PAGE' },
  { path: 'political', ne: 'राजनीतिक यात्रा', en: 'Political journey', kind: 'PAGE' },
  { path: 'initiatives', ne: 'पहलहरू', en: 'Initiatives', kind: 'INITIATIVE' },
  { path: 'news', ne: 'समाचार', en: 'News', kind: 'NEWS' },
  { path: 'articles', ne: 'लेखहरू', en: 'Articles', kind: 'ARTICLE' },
  { path: 'gallery', ne: 'तस्बिरहरू', en: 'Gallery', kind: 'GALLERY' },
  { path: 'events', ne: 'कार्यक्रम', en: 'Events', kind: 'EVENT' },
  { path: 'contact', ne: 'सम्पर्क', en: 'Contact', kind: '' },
] as const;
export const kindPath: Record<string, string> = {
  NEWS: 'news',
  ARTICLE: 'articles',
  SOCIAL: 'social-work',
  INITIATIVE: 'initiatives',
  EVENT: 'events',
  GALLERY: 'gallery',
  PAGE: 'about',
};
export const stateNames: Record<string, string> = {
  DRAFT: 'मस्यौदा',
  NEEDS_VERIFICATION: 'प्रमाणीकरण आवश्यक',
  IN_REVIEW: 'समीक्षामा',
  APPROVED: 'स्वीकृत',
  PUBLISHED: 'प्रकाशित',
  ARCHIVED: 'अभिलेखित',
};
export const stateNamesEn: Record<string, string> = {
  DRAFT: 'Draft',
  NEEDS_VERIFICATION: 'Needs verification',
  IN_REVIEW: 'In review',
  APPROVED: 'Approved',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};
