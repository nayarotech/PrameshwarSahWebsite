type MediaImage = { id: string; altNe: string; altEn: string; width: number; height: number };
export function EditorialImage({
  media,
  locale,
  large = false,
  priority = false,
  sizes,
  className,
}: {
  media: MediaImage;
  locale: string;
  large?: boolean;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <img
      className={className}
      data-source="client"
      data-subject={locale === 'ne' ? media.altNe : media.altEn}
      src={`/api/media/${media.id}?w=${large ? 1440 : 640}`}
      srcSet={[320, 480, 640, 960, 1440, 1920]
        .filter((w) => w < media.width)
        .map((w) => `/api/media/${media.id}?w=${w} ${w}w`)
        .concat(`/api/media/${media.id} ${media.width}w`)
        .join(', ')}
      sizes={
        sizes ||
        (large
          ? '(min-width: 1500px) 1360px, 90vw'
          : '(min-width: 1050px) 30vw, (min-width: 768px) 45vw, 90vw')
      }
      alt={locale === 'ne' ? media.altNe : media.altEn}
      width={media.width}
      height={media.height}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
    />
  );
}
