# Running TradeStack on Replit

Replit works well as a development and demo environment. Supabase, Upstash Redis and the third-party services stay external.

## Layout

| App | Package | Port |
|-----|---------|------|
| Dashboard (Next.js) | `@kicksvault/dashboard` | 3000 |
| API (Express) | `@kicksvault/api` | 3001 |
| Buyer portal (Next.js) | `@kicksvault/portal` | 3002 |

`pnpm dev` starts all three through Turborepo. The `.replit` file maps the ports.

## Steps

1. Import the repo: Create App, Import from GitHub, choose `kabir88/tradestack`, and use the `chore/replit-setup` branch until it is merged.
2. Open the Secrets tab and add every variable from the three `.env.example` files:
   `apps/api/.env.example`, `apps/dashboard/.env.example`, `apps/portal/.env.example`.
   Shared names (for example `NEXT_PUBLIC_SUPABASE_URL`) take the same value for both Next.js apps.
3. Set the public URLs to your Replit domains:
   - `NEXT_PUBLIC_API_URL` to the API URL (port 3001)
   - `CORS_ORIGIN`, `DASHBOARD_URL`, `PORTAL_BASE_URL` to the dashboard and portal URLs
   - `PORT=3001` for the API
4. In Supabase, add the Replit dashboard and portal URLs to Auth, Redirect URLs.
5. In the Paystack and Twilio dashboards, point webhooks at the Replit API URL.
6. Press Run. The first install can take several minutes.

## Background worker

`INGESTION_MODE` defaults to `background`, which needs no separate worker. If you set it to `queue`, run the worker as its own process:

```bash
pnpm --filter @kicksvault/api workers
```

A worker needs an always-on Deployment, because a sleeping Repl stops processing jobs.

## Deployment

The `[deployment]` section in `.replit` builds and starts the API only, as a Reserved VM. Check the deployment type and its cost on your plan before publishing. The two Next.js apps are easiest to keep on Vercel.

## Git

Commit and push from the Replit Git pane or the Shell. Never commit `.env` files. Secrets live only in the Replit Secrets tab.

## Keeping Replit in step with GitHub

Code changes are made outside Replit and pushed to `master`. Replit never edits code.

- The `[deployment]` build command starts with `git pull --ff-only origin master`, so every Publish builds the latest `master`.
- If a pull fails, the Repl has local edits. Reset it with `git fetch origin && git reset --hard origin/master`, then publish again.
- The GitHub Action in `.github/workflows/ci.yml` builds the API on every push. A red check means the latest change needs a fix or a revert before publishing.

## pnpm on Replit

`corepack enable` fails on Replit because the system folder is read-only. Install the shim into a writable folder instead:

```bash
mkdir -p ~/.local/bin && corepack enable --install-directory ~/.local/bin
export PATH=$HOME/.local/bin:$PATH
```

The `.replit` run and build commands already do this.
