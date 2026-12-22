# Backend

Maven multi-module build (parent `pom.xml` at the repository root).

| Module    | Description                                                        |
|-----------|--------------------------------------------------------------------|
| `engine`  | Pure Java 21 game engine. No Spring, JPA, web or I/O dependencies. |
| `app`     | Spring Boot modular monolith (Spring Modulith).                    |
| `gateway` | Spring Cloud Gateway, the only public entry behind nginx.          |

Requirements: JDK 21 and a running Docker daemon (Testcontainers). Maven is downloaded by the wrapper.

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
