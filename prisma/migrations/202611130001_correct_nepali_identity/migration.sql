-- Apply the client's explicit spelling correction to saved identity settings.
-- Preserve all other CMS fields, content revisions and editorial source records.
UPDATE "SiteSettings"
SET "draft" = replace("draft", 'परमेश्वर प्रसाद साह', 'प्रमेश्वर प्रसाद साह'),
    "published" = replace("published", 'परमेश्वर प्रसाद साह', 'प्रमेश्वर प्रसाद साह')
WHERE "draft" LIKE '%परमेश्वर प्रसाद साह%'
   OR "published" LIKE '%परमेश्वर प्रसाद साह%';
