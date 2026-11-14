# Client website copy

`website-copy.json` preserves the Nepali paragraphs supplied directly by the client and faithful English translations. It covers the biography, social work, business and political journeys, development initiatives, news, articles, events and gallery. The importer also creates a homepage introduction from the supplied tagline and opening biography paragraph.

This is client-provided copy, not an independent research report. No party, public office, foundation name, dates, costs, project statuses or achievements have been added. Individual news/activity records remain separate from section introductions.

## Import

Start the configured database, apply migrations, seed settings and create the real administrator first. Then run:

```bash
npm run content:import
# Explicitly publish both reviewed language versions:
npm run content:import -- --publish
```

The default saves drafts. Publication uses the normal save, submit, approve and publish transitions, storing revisions and audit entries. It requires exactly one active Admin/Super Admin, or `CONTENT_AUTHOR_EMAIL` selecting an existing authorized publisher. It creates no accounts. Do not run with temporary QA publishers present unless selecting the intended real publisher explicitly.

Before changes, a private backup of existing Pages, settings and navigation is written to `.local/content-before-import-*.json`. Private references contain the source identifier and source-file hash. Photographs, other settings and existing activity records are preserved. Publishing updates the introductory tagline, SEO descriptions and journey navigation.

Identical translations are skipped on repeat runs. Existing unrelated copy and subsequently edited imports are preserved. Only after reviewing the backup and CMS revisions, use `--replace` to replace those versions with the source file. Normal CMS edits need no importer: edit the corresponding Page, review its language version and republish.
