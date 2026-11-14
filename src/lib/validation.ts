import { z } from 'zod';
export const passwordSchema = z
  .string()
  .min(14)
  .max(72)
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Passwords must contain at most 72 UTF-8 bytes.',
  );
const optionalDate = z
  .string()
  .max(50)
  .default('')
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid date');
export const contentSchema = z.object({
  id: z.string().optional(),
  locale: z.enum(['ne', 'en']),
  version: z.number().int().min(1).optional(),
  kind: z.enum(['NEWS', 'ARTICLE', 'SOCIAL', 'INITIATIVE', 'EVENT', 'GALLERY', 'PAGE']),
  title: z.string().trim().min(1).max(240),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(/^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/u),
  summary: z.string().max(1000).default(''),
  body: z.string().max(300_000).default(''),
  references: z.string().max(15000).default(''),
  factsChecked: z.boolean().default(false),
  rightsChecked: z.boolean().default(false),
  languageChecked: z.boolean().default(false),
  seoTitle: z.string().max(150).default(''),
  seoDescription: z.string().max(320).default(''),
  categoryId: z.string().nullable().default(null),
  coverId: z.string().nullable().default(null),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  status: z
    .enum(['PROPOSED', 'ONGOING', 'COMPLETED', 'CONFIRMED', 'CANCELLED'])
    .default('PROPOSED'),
  location: z.string().max(240).default(''),
  startDate: optionalDate,
  endDate: optionalDate,
  sourceType: z.enum(['OFFICIAL', 'COVERAGE']).default('OFFICIAL'),
  sourceUrl: z.union([z.url().max(2000), z.literal('')]).default(''),
  pageKey: z
    .enum([
      'about',
      'home',
      'privacy',
      'business',
      'political',
      'social-work',
      'initiatives',
      'news',
      'articles',
      'events',
      'gallery',
    ])
    .default('about'),
  mediaIds: z.array(z.string()).max(100).default([]),
  videoUrl: z
    .union([z.url(), z.literal('')])
    .default('')
    .refine(
      (v) => !v || /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]+$/.test(v),
      'Use a youtube-nocookie.com embed URL',
    ),
  timeline: z
    .array(
      z.object({
        year: z.string().max(30),
        titleNe: z.string().max(200),
        titleEn: z.string().max(200),
        descriptionNe: z.string().max(1500),
        descriptionEn: z.string().max(1500),
        verified: z.boolean(),
      }),
    )
    .max(100)
    .default([]),
  relatedEntryIds: z.array(z.string()).max(20).default([]),
});
export const settingsSchema = z.object({
  nameNe: z.string().min(1).max(150),
  nameEn: z.string().min(1).max(150),
  introNe: z.string().max(600),
  introEn: z.string().max(600),
  contactNe: z.string().max(300),
  contactEn: z.string().max(300),
  email: z.union([z.email(), z.literal('')]),
  phone: z.string().max(40),
  portraitId: z.string(),
  profilePortraitId: z.string().default(''),
  homepageMediaIds: z.array(z.string()).max(12).default([]),
  logoId: z.string(),
  footerNe: z.string().max(300),
  footerEn: z.string().max(300),
  seoNe: z.string().max(320),
  seoEn: z.string().max(320),
  social: z
    .array(
      z.object({
        label: z.string().min(1).max(50),
        url: z.url().refine((v) => v.startsWith('https://')),
      }),
    )
    .max(10),
  sections: z
    .array(z.enum(['about', 'social-work', 'initiatives', 'news', 'articles', 'gallery', 'events']))
    .max(7),
  featuredIds: z.array(z.string()).max(20),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  headingFont: z.enum(['serif', 'sans']),
  enabledLanguages: z.array(z.enum(['ne', 'en'])).min(1),
  retentionDays: z.number().int().min(7).max(730),
});
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  category: z.enum(['GENERAL', 'COMMUNITY', 'MEDIA', 'MEETING']),
  message: z.string().trim().min(20).max(5000),
  consent: z.literal(true),
  website: z.string().max(200).default(''),
  startedAt: z.number(),
});
