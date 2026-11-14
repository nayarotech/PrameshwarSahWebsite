-- Adopt the client's requested reference direction for saved heading typography.
-- Keep all photo, identity, contact, color and editorial selections intact.
UPDATE "SiteSettings"
SET "draft" = jsonb_set("draft"::jsonb, '{headingFont}', '"sans"'::jsonb)::text,
    "published" = jsonb_set("published"::jsonb, '{headingFont}', '"sans"'::jsonb)::text;
