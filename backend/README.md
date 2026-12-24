# Backend

Maven multi-module build (parent `pom.xml` at the repository root).

| Module    | Description                                                        |
|-----------|--------------------------------------------------------------------|
| `engine`  | Pure Java 21 game engine. No Spring, JPA, web or I/O dependencies. |
| `app`     | Spring Boot modular monolith (Spring Modulith).                    |
| `gateway` | Spring Cloud Gateway, the only public entry behind nginx.          |

Requirements: JDK 21 and a running Docker daemon (Testcontainers). Maven is downloaded by the wrapper.

The gateway uses port `8080`; the app uses port `8081` so both can run side by side.

The wrapper checksum is for the Maven `.zip`. If `unzip` is missing, the wrapper script falls back to the `.tar.gz`, whose checksum will not match; install `unzip` before running the wrapper.

Running the app outside tests requires PostgreSQL, available through the Docker Compose setup in `infra/` (PR #91). Set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD`; for example, `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/<db>`.

MongoDB is used for the card catalog. The app connects to the local Compose service with `MONGO_USER`, `MONGO_PASSWORD` and `MONGO_PORT` (defaults: the `.env.example` values), (passed as separate settings, so no encoding is needed), or with `SPRING_MONGODB_URI` set to `mongodb://<MONGO_USER>:<MONGO_PASSWORD>@127.0.0.1:<MONGO_PORT>/pokeduelist?authSource=admin`. In that string, a user name or password with reserved characters (such as `@`, `:`, `/` or `%`) must be percent-encoded: `p@ss:word` becomes `p%40ss%3Aword`.

Card images are stored in MinIO, in the `card-images` bucket, which the app creates if it is missing. The app connects to the S3 API at `127.0.0.1:<MINIO_PORT>` with `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD` (defaults: the `.env.example` values). It uses only the standard S3 API; `catalog.images.*` (`endpoint`, `region`, `path-style-access`, `access-key`, `secret-key`, `bucket`) points it to another server.

The first start imports the `xy1` set: about 146 cards to MongoDB and 292 images to MinIO, so it needs internet access and the app is not ready until the import ends. The data comes from the pokemontcg.io API or, if the API keeps failing, from its public data repository on GitHub.

- Later starts find the set marked `COMPLETE` in the `catalog_imports` collection and make no request.
- If the import stops halfway, the app still starts, logs the error, and the next start resumes it without downloading the stored images again. To import from scratch, delete the `xy1` document of `catalog_imports` and empty the bucket.
- `POKEMONTCG_API_KEY` (optional) is sent to the API as `X-Api-Key`, which raises its rate limit.
- `catalog.import.enabled=false` (or `CATALOG_IMPORT_ENABLED=false`) turns the import off. Tests have it off by default.

Run from the repository root:

```sh
# Full build: all modules, tests and JaCoCo reports
./mvnw -B verify

# One module, the modules it needs, and the modules that depend on it
./mvnw -B -pl <module> -am -amd verify
# e.g. ./mvnw -B -pl backend/engine -am -amd verify
```

On Windows use `mvnw.cmd` instead of `./mvnw`.
JaCoCo reports are written to `<module>/target/site/jacoco/index.html`.
