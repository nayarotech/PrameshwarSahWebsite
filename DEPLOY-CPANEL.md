# Going live on cPanel

The site runs as a cPanel **Node.js app** (Phusion Passenger) with a cPanel **PostgreSQL** database. Uploaded photos are stored in a private folder in your home directory, outside `public_html`, and are served only through the app.

Placeholders used below:

| Placeholder | Example | Meaning |
|---|---|---|
| `CPUSER` | `nayaro` | Your cPanel username (shown top-right in cPanel) |
| `DOMAIN` | `prameshwarsah.com.np` | The domain or subdomain for the site |
| `DBNAME`, `DBUSER`, `DBPASS` | `nayaro_prameshwar` | The database you create in step 1. cPanel adds the `CPUSER_` prefix |

## 1. Create the database

1. cPanel → **PostgreSQL Databases** → *Create New Database*: `prameshwar` → becomes `CPUSER_prameshwar`.
2. Same page → *PostgreSQL Users* → create a user with a strong password.
3. *Add User to Database* → choose both → **ALL privileges**.

## 2. Get the code onto the server

cPanel → **Terminal** (or SSH):

```sh
cd ~
git clone https://github.com/nayarotech/PrameshwarSahWebsite.git prameshwar-app
mkdir -p ~/prameshwar-media && chmod 750 ~/prameshwar-media
```

Keep `prameshwar-app` **outside** `public_html`.

## 3. Create the Node.js app

cPanel → **Setup Node.js App** → *Create Application*:

| Field | Value |
|---|---|
| Node.js version | **22** or newer |
| Application mode | Production |
| Application root | `prameshwar-app` |
| Application URL | `DOMAIN` |
| Application startup file | `app.cjs` |

Press **Create**, then copy the *"Enter to the virtual environment"* command shown at the top of the page. It looks like `source /home/CPUSER/nodevenv/prameshwar-app/22/bin/activate && cd /home/CPUSER/prameshwar-app`.

## 4. Configure

In the terminal, generate two secrets:

```sh
openssl rand -hex 32   # use for RATE_LIMIT_SECRET
openssl rand -hex 32   # use for CRON_SECRET
```

Create `~/prameshwar-app/.env` (File Manager → New File, or `nano`):

```ini
DATABASE_URL=postgresql://DBUSER:DBPASS@127.0.0.1:5432/DBNAME?schema=public
SITE_URL=https://DOMAIN
SITE_TIMEZONE=Asia/Kathmandu
STORAGE_DRIVER=disk
MEDIA_DIR=/home/CPUSER/prameshwar-media
RATE_LIMIT_SECRET=<first secret>
CRON_SECRET=<second secret>
TOKIO_WORKER_THREADS=2
```

- Use `127.0.0.1`, not `localhost`, in `DATABASE_URL`.
- Some servers put home folders under `/home1` or `/home2`. Run `echo ~` and use that path in `MEDIA_DIR`.
- `TOKIO_WORKER_THREADS=2` is required on shared hosting. Without it, Prisma tries to start one thread per server core (often 80+), the host blocks it, and Prisma crashes with "timer has gone away".

If the database password contains symbols such as `@ : / ? #`, URL-encode them (for example `@` → `%40`). `SITE_URL` must match the address visitors use exactly (with or without `www`).

## 5. Install, set up the database and build

Paste the virtual-environment command from step 3, then:

```sh
export TOKIO_WORKER_THREADS=2
npm ci
npx prisma migrate deploy
npm run db:seed
npm run build:cpanel
```

`build:cpanel` uses Webpack and a single build worker. Shared servers often have a system library (glibc) too old for Turbopack, and they limit how many processes can start at once (`spawn … EAGAIN`). Warnings about `@next/swc-linux-x64-gnu` / `GLIBC_2.29` are expected there and harmless. If the build stops with "Killed" or a memory error, run `NODE_OPTIONS=--max-old-space-size=1536 npm run build:cpanel`.

## 6. Bring over the content from your computer

On your Mac, inside the project:

```sh
npm run data:export
```

This creates `.local/export/site-data-<date>/` with `data.json` (settings, pages, page layouts, admin accounts) and `media/` (all photos). Zip that folder and upload it to the server's home directory with File Manager, then extract it. On the server (inside the virtual environment):

```sh
npm run data:import -- ~/site-data-<date> --replace
rm -rf ~/site-data-<date>*
```

`--replace` overwrites the server's content with your computer's. Delete the export afterwards, because it contains admin password hashes.

## 7. Start and check

1. **Setup Node.js App** → your app → **Restart**.
2. Terminal: `npm run preflight`. It should report that configuration and database access passed.
3. Open `https://DOMAIN/ne`, `https://DOMAIN/en` and `https://DOMAIN/admin`.
4. **Change the admin password** straight away (Admin → My account).

## 8. HTTPS and scheduled jobs

- cPanel → **SSL/TLS Status** → run **AutoSSL** for `DOMAIN`.
- cPanel → **Cron Jobs** → add, every 5 minutes (`*/5 * * * *`):

  ```sh
  curl -s -H "Authorization: Bearer <CRON_SECRET>" https://DOMAIN/api/cron > /dev/null
  ```

  This publishes scheduled posts and removes old inquiries.

## Updating the site later

```sh
<virtual-environment command>
export TOKIO_WORKER_THREADS=2
git pull
npm ci
npx prisma migrate deploy
npm run build:cpanel
```

Then **Restart** the app in Setup Node.js App. Content edited in the live admin stays in the live database. Don't run `data:import` again unless you mean to overwrite it.

## Backups

- Database: cPanel → **Backup** → *Download a PostgreSQL Database Backup*, or run `npm run data:export` on the server.
- Photos: back up `~/prameshwar-media`.
