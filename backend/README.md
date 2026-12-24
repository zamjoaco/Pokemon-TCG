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
