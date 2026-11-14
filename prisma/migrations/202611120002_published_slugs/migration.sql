-- AlterTable
ALTER TABLE "ContentTranslation" ADD COLUMN     "publishedSlug" TEXT;

UPDATE "ContentTranslation" SET "publishedSlug" = ("publishedSnapshot"::jsonb ->> 'slug') WHERE "publishedSnapshot" IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ContentTranslation_locale_publishedSlug_key" ON "ContentTranslation"("locale", "publishedSlug");

