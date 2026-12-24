# Local infrastructure

`docker-compose.yml` runs PostgreSQL, MongoDB and Garage for local development. Redis joins with the first task that needs it.

The port is published on `127.0.0.1` only, never on other interfaces.

## Setup

Copy the template at the repository root and set your own values (never commit `.env`):

```sh
cp .env.example .env
```

`POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` are applied only when the data volume is first created. Changing them later in `.env` requires either `docker compose -f infra/docker-compose.yml down -v` (this deletes local data) or updating the values inside PostgreSQL.

`MONGO_USER` and `MONGO_PASSWORD` are applied only when the data volume is first created. Changing them later in `.env` requires either `docker compose -f infra/docker-compose.yml down -v` (this deletes local data) or updating the values inside MongoDB.

Garage uses the `garage-meta` and `garage-data` volumes. Its RPC secret is read from `.env`; the access key ID and secret are imported by the one-shot `garage-init` service. On each `up`, the init service checks the current node layout, key and bucket, creates any missing items, and grants the key read, write and owner permissions on `card-images`. Garage stores the imported key and bucket in `garage-meta`, so changing the access credentials in `.env` does not replace an existing key; update the key in Garage and the app together, or remove the volumes with `down -v` to initialize Garage again.

Garage exposes only its path-style S3 API at `http://127.0.0.1:3900` (or the configured `GARAGE_S3_PORT`). Use region `garage` and the values in `.env` for local S3 access. To inspect the bucket and its objects:

```sh
docker compose --env-file .env -f infra/docker-compose.yml exec garage /garage bucket info card-images

# List objects (requires the AWS CLI and the .env credentials)
aws --endpoint-url http://127.0.0.1:3900 --region garage s3 ls s3://card-images/
```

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
