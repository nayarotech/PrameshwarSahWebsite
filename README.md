# Prameshwar Prasad Sah — official profile platform

A bilingual Next.js website and PostgreSQL CMS with a guarded editorial pipeline. Nepali is primary; English translations are independent. Public pages render on the server using approved snapshots. There are no default accounts, fictional achievements, seeded news or simulated submissions.

## Start locally

Requires Node 22 or newer and npm. Google Chrome is used for browser tests.

```bash
npm ci
npm run dev
```

Keep that terminal open. `npm run dev` starts the project-local PostgreSQL server automatically when needed, generates the Prisma client, applies tracked local migrations, seeds the initial configuration, and then launches Next.js. On first use it creates an ignored `.env` with random database credentials. Data survives shutdown in `.local/postgres`; no system service or system user is created. Existing database servers are reused and left running when the development command exits. A database started by the command shuts down with it without deleting data.

Create your administrator in a second terminal while development is running:

```bash
npm run admin:create
```

Open **http://127.0.0.1:3000/ne**, **http://127.0.0.1:3000/en**, or **http://127.0.0.1:3000/admin**. Create your own account with the interactive CLI. Password input is hidden. For automation, supply `ADMIN_EMAIL`, `ADMIN_NAME` and `ADMIN_PASSWORD` via your secret manager’s environment injection; never put passwords in command arguments. The CLI creates an account once and refuses duplicate email addresses.

For a custom PostgreSQL installation, copy `.env.example` to `.env`, set `DATABASE_URL`, start that server, then run `npm run db:generate`, `npm run db:migrate` and `npm run db:seed` yourself. The development command checks custom connections but never starts or migrates those databases automatically. `npm run db:local` remains available for running the bundled database separately, and `npm run dev:web` starts only Next.js.

If Prisma reports `Can't reach database server at 127.0.0.1:55439`, restart with `npm run dev`, or run `npm run db:local` in a separate terminal when using `dev:web`. Keep the database terminal open; do not delete `.local/postgres` to fix a connection error.

`SITE_URL` must match the exact browser origin, including `localhost` versus `127.0.0.1`, because mutation requests enforce same-origin CSRF protection. Do not commit `.env`, `.local`, database files, uploaded images or QA credentials.

## What is included

- `/ne` and `/en`: homepage, biography, business journey, political journey, social work, initiatives, news, articles, galleries, events, contact and privacy.
- `/admin/pages`: a section-based page builder for every public page (home, profile pages, list pages, contact, privacy). Add, reorder (drag or arrows), hide, duplicate and delete sections; edit headings, subtext, formatted text, buttons, cards, timelines, quotes and photos in Nepali and English; pick or upload photos with alt text in place; see a live draft preview at desktop, tablet or mobile size and click a section in it to edit it. Changes autosave as a draft and reach visitors only after **Publish**. Pages never edited keep their built-in layout. The admin interface itself switches between नेपाली and English from the top bar (stored in the `admin_lang` cookie).
- `/admin`: real counts, content CRUD, Tiptap editor, autosave, draft previews, verification, review, approval, publication, scheduling, unpublishing, archiving and revision restoration.
- Media uploads with decoding/signature checks, pixel and byte limits, metadata stripping, WebP optimization, responsive variants, alt text, captions, credits, public permission and protected delivery/deletion.
- Inquiry inbox with search, statuses, private notes, safe CSV export and configurable retention.
- Editable identity, portrait/logo, contact, social links, navigation, homepage visibility/order, featured content, typography and SEO. Settings have separate draft and published versions.
- Super Admin, Admin and Editor accounts; database sessions; password recovery integration; audit trail.
- PostgreSQL schema and migrations covering all domain models in the brief. Shared `ContentEntry` and `ContentTranslation` implement the editorial engine; typed Article, Initiative, Event, Gallery and Page records provide domain details.

The public UI follows the client's rspnepal.org reference: primary blue `#0095DA`, secondary white `#FFFFFF`, bold self-hosted Poppins typography, a curved portrait-led welcome, rounded content cards, compact navigation and a white footer. All five supplied photographs are imported into the local CMS. Settings control the homepage portrait, separate profile portrait and homepage photographic selection. Original files are preserved in `client-assets/portraits/`; `npm run photos:import` imports optimized copies into the configured database/storage environment. See [UI direction](docs/UI-DIRECTION.md).

The supplied Nepali section copy and English translations are published in the local CMS as ten bilingual Pages, including the homepage introduction. Both journeys are linked from the profile menu and homepage directory. Archive introductions remain separate from individual news and activity records. See the [content source register](client-assets/content/README.md) for `npm run content:import`, publication and preservation behavior.

See [administrator guide](docs/ADMIN-GUIDE.md), [deployment and maintenance](docs/DEPLOYMENT.md), [design and source register](docs/DESIGN-AND-CONTENT.md), [architecture](docs/ARCHITECTURE.md), and [verification report](docs/TESTING.md).

## Verification commands

```bash
npm test
npm run typecheck
npm run build
npm run qa:prepare
npm run test:e2e
```

The browser suite needs the running local database and dev server. QA accounts are temporary and randomly credentialed, created only by the explicit QA helper. The test suite is restricted to a local database and local preview. It creates clearly identified local test publications and removes its records. Run `npm run qa:cleanup` afterwards. Never run QA preparation against a production database.

## Client approval dependencies

The client confirmed the Nepali name **प्रमेश्वर प्रसाद साह** and supplied five portrait photographs, now imported from `client-assets/portraits/`. The supplied profile, social work, business, political, development and publication-section copy has been incorporated in both languages. The three handwritten documents remain outstanding. No handwritten transcription, current designation, party, foundation identity, project costs, achievements, official contact channels or social accounts have been invented. Publication archives remain honestly empty until approved records are published.

The project is prepared for deployment; it has not been deployed. Production requires managed PostgreSQL, a private S3-compatible bucket, domain/HTTPS, secrets, cron and optional email credentials. Integration boundaries are real; provider-backed behavior still needs staging verification with the client’s credentials.
