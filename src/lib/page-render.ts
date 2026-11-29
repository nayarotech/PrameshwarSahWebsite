import { db } from './db';
import type { Locale, Settings } from './config';
import { getPosts, getSettings } from './content';
import { Block, imageIdsIn } from './blocks';

/** Data the section renderer needs: settings, the language's posts and the referenced images. */
export async function loadBlockData(locale: Locale, blocks: Block[], preview = false) {
  const settings: Settings = await getSettings();
  const portraitIds = [
    ...new Set([settings.portraitId, settings.profilePortraitId, ...settings.homepageMediaIds].filter(Boolean)),
  ];
  const ids = [...new Set([...imageIdsIn(blocks), ...portraitIds])];
  const [posts, media] = await Promise.all([
    getPosts(locale),
    db.media.findMany({ where: { id: { in: ids }, ...(preview ? {} : { approvedPublic: true }) } }),
  ]);
  const photos = portraitIds
    .map((id) => media.find((m) => m.id === id && m.approvedPublic))
    .filter((m): m is NonNullable<typeof m> => !!m);
  return { settings, posts, media, photos };
}
