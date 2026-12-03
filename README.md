# RégieArt — Backend API

REST API for RégieArt, a platform for performing arts production management. Built with NestJS, PostgreSQL, Redis, and Keycloak (SSO). File storage via Cloudflare R2.

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (latest)
- [Node.js](https://nodejs.org/) >= 20
- [pnpm](https://pnpm.io/installation) >= 8

```bash
npm install -g pnpm
```

---

## Local setup

### 1. Clone the repository

```bash
git clone git@github.com:DavidBonvin/RegieArt-Backend.git
cd RegieArt-Backend
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Most default values in `.env` work out of the box for local development. The one exception is
file storage (Cloudflare R2) — see below.

#### Cloudflare R2 credentials (required)

The API reads `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` and
`STORAGE_BUCKET_NAME` at startup (`apps/api/src/storage/providers/s3-client.provider.ts`) and
**will not boot without them**. These are left empty in `.env.example` on purpose — they're
real credentials, not something safe to commit.

Before running `pnpm dev:api`, either:

- Ask the project maintainer for the shared R2 credentials, or
- Create your own free bucket at [dash.cloudflare.com](https://dash.cloudflare.com/) → R2 →
  Create bucket → Manage R2 API Tokens.

Fill in the 4 `STORAGE_*` variables in your `.env` with those values before step 6.

### 3. Start the stack (PostgreSQL, Redis, Keycloak and the API)

```bash
docker compose up -d
```

This starts the 4 containers: `postgres`, `redis`, `keycloak` and `api`. The API image is built from
[apps/api/Dockerfile](apps/api/Dockerfile) on the first run. Compose waits for PostgreSQL, Redis and
Keycloak to be healthy before starting the API, and the API applies pending Prisma migrations at boot
(see [apps/api/start.sh](apps/api/start.sh)).

Keycloak takes ~20 seconds to import the realm and become healthy. You can follow it with:

```bash
docker compose logs -f keycloak
```

Ready when `docker compose ps` shows `keycloak` as `(healthy)`.

### 4. Install dependencies

```bash
pnpm install
```

### 5. Generate Prisma client, run migrations and seed catalogs

```bash
pnpm db:generate
pnpm --filter api prisma:migrate
pnpm db:seed
```

`pnpm db:seed` populates global catalogs the frontend depends on (e.g. `skill-categories`).
It's safe to re-run — it upserts by name and won't duplicate rows.

### 6. (Optional) Run the API locally with hot reload

The API is already running in the `regieart-api` container. To develop with hot reload instead,
stop that container first, because both use the same host port:

```bash
docker compose stop api
pnpm dev:api
```

Local development uses the `PORT` from your `.env`. To return to the container, run
`docker compose up -d api`.

---

## Rebuilding the API container

After changing API code, rebuild the image and restart the container:

```bash
docker compose up -d --build api
```

---

## Services

| Service    | URL                          | Credentials          |
|------------|------------------------------|----------------------|
| API        | http://localhost:3005/api/v1 | —                    |
| Keycloak   | http://localhost:8090        | admin / admin        |
| PostgreSQL | localhost:5433               | postgres / postgres  |
| Redis      | localhost:6379               | —                    |

The API host port is `3005` in [docker-compose.yml](docker-compose.yml) (`3005:3000`). The container
listens on 3000 internally.

---

## Useful commands

```bash
pnpm docker:down          # Stop all containers
pnpm docker:logs          # View container logs
pnpm test:api             # Run unit tests
pnpm db:studio            # Open Prisma Studio (DB browser)
pnpm db:seed              # Re-seed global catalogs (skill-categories, etc.)
```

