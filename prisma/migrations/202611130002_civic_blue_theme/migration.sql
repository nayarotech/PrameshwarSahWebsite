-- Apply the client's requested primary color to both saved settings versions.
-- Preserve all identity, contact, photograph and publication selections.
UPDATE "SiteSettings"
SET "draft" = jsonb_set("draft"::jsonb, '{primaryColor}', '"#0095DA"'::jsonb)::text,
    "published" = jsonb_set("published"::jsonb, '{primaryColor}', '"#0095DA"'::jsonb)::text;
