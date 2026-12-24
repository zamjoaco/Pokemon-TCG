# Local infrastructure

`docker-compose.yml` runs the local data services. Today it holds PostgreSQL and MongoDB; Redis and MinIO
are added with the first task that needs each of them.

The port is published on `127.0.0.1` only, never on other interfaces.

## Setup

Copy the template at the repository root and set your own values (never commit `.env`):

```sh
cp .env.example .env
```

`POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` are applied only when the data volume is first created. Changing them later in `.env` requires either `docker compose -f infra/docker-compose.yml down -v` (this deletes local data) or updating the values inside PostgreSQL.

`MONGO_USER` and `MONGO_PASSWORD` are applied only when the data volume is first created. Changing them later in `.env` requires either `docker compose -f infra/docker-compose.yml down -v` (this deletes local data) or updating the values inside MongoDB.

The app connects with `MONGO_USER`, `MONGO_PASSWORD` and `MONGO_PORT` when they are exported, with the `.env.example` values as defaults. These are passed as separate settings, so they need no encoding. To set a full connection string instead:

```text
SPRING_MONGODB_URI=mongodb://<MONGO_USER>:<MONGO_PASSWORD>@127.0.0.1:<MONGO_PORT>/pokeduelist?authSource=admin
```

In that string, a user name or password with reserved characters (such as `@`, `:`, `/` or `%`) must be percent-encoded: `p@ss:word` becomes `p%40ss%3Aword`.

## Usage

Run these from the repository root.

```sh
# Start
docker compose --env-file .env -f infra/docker-compose.yml up -d

# Check health (postgres and mongodb should show "healthy")
docker compose --env-file .env -f infra/docker-compose.yml ps

# Stop (keeps the data volumes)
docker compose --env-file .env -f infra/docker-compose.yml down

# Stop and delete the data volumes
docker compose --env-file .env -f infra/docker-compose.yml down -v
```
