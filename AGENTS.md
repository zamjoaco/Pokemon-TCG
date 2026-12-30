# PokéDuelist

Digital two-player Pokémon TCG (XY1 rules) with real-time matches, deck builder, pack store and in-game economy.
Portfolio project, fan-made, not affiliated with Nintendo / Creatures / GAME FREAK.

The base specification is an immutable PDF of functional (RF-xx) and non-functional (RNF-xx) requirements.
Every requirement is tracked in `docs/requirements-traceability.md`. Extra features are tracked as `EX-xx`.

## Read first
- `docs/status.md` — current state and next steps (read at the start of every session).
- `docs/architecture.md` — components, modules, data model, main flows.
- `docs/decisions/` — accepted ADRs are binding. To change one, add a new ADR that supersedes it.

## Stack
- Backend: Java 21, Spring Boot 4.1.1, Maven (multi-module), Spring Modulith, Spring Cloud Gateway.
- Frontend: Angular 21+ (standalone, signals), Tailwind CSS, Angular CDK drag & drop, rx-stomp, Three.js (lazy loaded), ngx-translate or Angular i18n (es/en).
- Data: PostgreSQL (source of truth), MongoDB (card catalog), Redis (sessions, lobby, rate limit), Garage, S3-compatible (card images; ADR-021).
- Realtime: WebSocket + STOMP. Backend is the only source of truth.
- Infra: Docker / docker-compose, nginx (+ ModSecurity/OWASP CRS), Prometheus, Grafana.
- Tests: JUnit 5, Mockito, Testcontainers, ArchUnit/Modulith verification, JaCoCo, Playwright (E2E).

## Layout (target)
```
backend/engine    pure Java game engine, NO Spring dependency (enforced by its pom.xml)
backend/app       Spring Boot modular monolith (packages = Modulith modules)
backend/gateway   Spring Cloud Gateway, the only public entry behind nginx
frontend/         Angular app
infra/            docker-compose, nginx, prometheus, grafana
docs/             project documentation (Spanish)
```
Modules in `app`: `auth`, `users`, `catalog`, `decks`, `game`, `economy`, `store`, `market` (after v1.0, ADR-023), `moderation`, `admin`.
Modules talk through public interfaces or application events only. No cross-module access to repositories.

## Hard rules
- The engine never imports Spring, REST, WebSocket, JPA or any I/O. It is `(state, command) -> (state, events)` with a seeded RNG.
- All game validation happens in the backend. The frontend only renders what the server sends.
- Never send the opponent's hand, deck order or prize contents to a client. Send counts only (per-player view projection).
- The gateway authenticates and propagates identity. It does not authorize by role. Authorization lives in `app`.
- Ports of internal services are never published. Only nginx (and through it the gateway) is public. For local development, `infra/docker-compose.yml` may bind data service ports to `127.0.0.1` only, never to all interfaces.
- The external card API (pokemontcg.io) is called only by the one-time catalog import, never during a match.
- Use a design pattern only when it solves a real problem, and name it in the ADR or code doc.

## Git Flow
- Long-lived: `main` (production), `develop` (integration). Never commit directly to them (except the initial commit).
- Short-lived, in English: `feature/<name>` and `release/<version>` from `develop`; `hotfix/<name>` from `main`.
- Features merge into `develop` through a PR. Releases and hotfixes merge into `main` and `develop`.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). SemVer tags come from `release/x.y`.
- Do not commit or push unless the user asks.

## Build and test (path-aware)
- Changed one module: `./mvnw -B -pl <module> -am -amd verify` (module, its dependencies and its dependents).
- Full verification (PR to `main`/`release/*`, push to `develop`/`main`, build changes, nightly on `develop`): `./mvnw -B verify`
  (includes JaCoCo gates and Testcontainers). PRs to `develop` verify only the affected modules. See ADR-019.
- Frontend: `npm ci && npm run lint && npm test` inside `frontend/`.
- Coverage gates: >= 80% global, >= 90% on `RuleValidator`, `DamageCalculator`, `StatusEffectManager`.

## Skills and tooling (use if installed; say so if missing)
- `ponytail`: simplest change that works. `ponytail-review` on a diff, `ponytail-audit` on the whole repo.
- Frontend work: `impeccable` (design, critique, polish), the Emil Kowalski skills (`emil-design-eng`, `animate`,
  `review-animations`, `gestures`, `fix-layout-shift`, `interrupt-ui`) and `taste-skill`.
- Docs under `docs/` may be opened in Obsidian: `obsidian-markdown`, `obsidian-cli`, `obsidian-bases`, `json-canvas`, `defuddle`.
- Orchestration with Orca workers: `orchestration`. Workers read this file and `docs/status.md` first, commit on a local
  `feature/*` branch from `develop`, and never push, merge or touch `main`/`develop`. The coordinator owns `docs/decisions/`
  and `docs/status.md`.
- Visual direction: `DESIGN.md` and `design/prototype/` (ADR-015). Build UI on those tokens and patterns.

## Language and attribution
- All code, comments, identifiers, commit messages, branch names, PR text and `AGENTS.md` are in English.
- Project documentation under `docs/` is in Spanish. User-facing UI text goes through i18n (es/en).
- No AI attributions anywhere: no `Co-Authored-By: Claude`, no "Generated with ..." markers, no mentions of AI in
  commits, PRs, comments or files.
- No secrets, tokens, `.env` values, local machine paths or personal data in the repo.

## Definition of Done (per task)
Code in English, unit tests, docs updated (`status.md`, ADR if a decision changed), traceability row updated,
path-aware CI green, PR reviewed by the other maintainer.
