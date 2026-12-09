# Running TradeStack on Replit

Replit is the development and demo environment. Supabase, Upstash Redis and the third-party services stay external. Production for customers stays on Vercel and Render until Replit publishing is set up (see Publishing).

## Layout

| App | Package | Port |
|-----|---------|------|
| Dashboard (Next.js) | `@kicksvault/dashboard` | 3000 |
| API (Express) | `@kicksvault/api` | 3001 |
| Buyer portal (Next.js) | `@kicksvault/portal` | 3002 |

`pnpm dev` starts all three through Turborepo in loose env mode, so Replit Secrets reach every app. The `.replit` file maps the ports.

## First-time setup

1. Create App, Import from GitHub, choose `kabir88/tradestack`, branch `master`.
2. Open Tools, then Secrets (the workspace Secrets pane, not the Publish panel) and add the variables below. Values in the Publish panel are deployment secrets and are not visible to the Shell.
3. In the Shell, make pnpm available, then install and generate the database client:

```bash
mkdir -p ~/.local/bin && corepack enable --install-directory ~/.local/bin
export PATH=$HOME/.local/bin:$PATH
pnpm install
pnpm --filter @kicksvault/db generate
pnpm dev
```

4. Open the dashboard at `https://$REPLIT_DEV_DOMAIN` (run `echo $REPLIT_DEV_DOMAIN` to see it).

## Secrets

| Needed to start | Where it comes from |
|---|---|
| `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase, Settings, API Keys, legacy `service_role` |
| `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page, legacy `anon` (same value for both) |
| `JWT_SECRET` | Supabase, Settings, JWT Keys, legacy JWT secret |
| `DATABASE_URL`, `DIRECT_DATABASE_URL` | Supabase, Connect (pooled and direct strings) |
| `PORT` | `3001` |
| `NEXT_PUBLIC_APP_NAME` | `KicksVault` |

Public URLs, set to your Replit domain:

- `NEXT_PUBLIC_API_URL`: API address ending in `/v1`
- `NEXT_PUBLIC_PORTAL_BASE_URL`, `DASHBOARD_URL`, `PORTAL_BASE_URL`, `CORS_ORIGIN`

Feature keys (add when testing the feature): `ANTHROPIC_API_KEY`, `PAYSTACK_*`, `RESEND_API_KEY`, `TWILIO_*`, `UPSTASH_REDIS_*`, `EXCHANGE_RATE_API_KEY`. Supabase legacy keys keep working until early 2027, so plan the move to publishable and secret keys before then.

Environment variables are read at startup. After changing a secret, stop `pnpm dev` and start it again. A Shell opened before a secret was added may not see it, so open a new one.

## API calls from the browser

The Next.js apps forward `/v1/*` to the API through a same-origin proxy, which avoids CORS preflight problems on Replit. `API_PROXY_TARGET` overrides the target and defaults to `http://localhost:3001`.

## Background worker

`INGESTION_MODE` defaults to `background`, which needs no separate worker. If you set it to `queue`, run the worker as its own process:

```bash
pnpm --filter @kicksvault/api workers
```

A worker needs an always-on Deployment, because a sleeping Repl stops processing jobs.

## Publishing

A Replit deployment exposes one public port (`:80`). The current `[deployment]` section builds and starts the API only, so it does not yet match the three-app layout. Until a single-port setup is added (dashboard on port 80 with the API behind it, portal in its own deployment), publish customer traffic from Vercel and Render.

## Keeping Replit in step with GitHub

Code changes are made outside Replit and pushed to `master`. Replit never edits code.

- Pulling is manual. In the Git pane press Pull, or run `git pull origin master`. Sync Changes pulls and then pushes, so prefer Pull.
- The `[deployment]` build command starts with `git pull --ff-only origin master`, so every Publish builds the latest `master`.
- If a pull fails, the Repl has local edits or history was rewritten. Reset it with `git fetch origin && git reset --hard origin/master`.
- After a pull that changes dependencies, run `pnpm install`, then restart `pnpm dev`.
- `.github/workflows/ci.yml` builds the API on every push. A red check means the latest change needs a fix or a revert.

## pnpm on Replit

`corepack enable` fails on Replit because the system folder is read-only, and a new Shell loses the shim. Install it into a writable folder and put it on the PATH:

```bash
mkdir -p ~/.local/bin && corepack enable --install-directory ~/.local/bin
export PATH=$HOME/.local/bin:$PATH
```

If `pnpm` loops trying to install itself, the shim is missing. Recreate it with the commands above.

## Package firewall

Replit blocks packages with critical advisories. Dependencies are pinned through `pnpm.overrides` in the root `package.json` (`cross-spawn`, `proxy-addr`, `vite`), and the Next.js apps are on 15.5.29. If an install returns 403, note the package name and version, then pin a patched release.
