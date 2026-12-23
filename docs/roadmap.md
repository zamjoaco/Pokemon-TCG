---
tags: [pokeduelist, roadmap]
status: borrador
updated: 2026-12-22
---

# Roadmap — camino a la v1.0

Scrum con sprints de 1 a 2 semanas ([ADR-007](decisions/007-flujo-de-trabajo.md)). Dos carriles en paralelo para dos personas. El despliegue empieza en el sprint 1 (esqueleto andante) para no dejarlo al final.

## Versiones

| Versión | Hito | Contenido |
|---|---|---|
| v0.1 | Fundaciones | Repo profesional, CI por rutas, docker-compose, esqueleto desplegado, docs completos |
| v0.2 | Núcleo | Engine: preparación, turnos, ataque, knockout, condiciones, victoria, con tests >90% en componentes críticos |
| v0.3 | Plataforma | Auth + gateway + usuarios, catálogo importado, Deck Builder con validación |
| v0.4 | Jugable | WebSocket/STOMP, lobby, tablero con drag & drop, reconexión, primera partida completa de punta a punta |
| v0.5 | Producto | Economía, colección, tienda y sobres, fusión de repetidas (5 niveles), mazo inicial |
| v0.6 | Operación | Roles y moderación, observabilidad con Grafana, WAF |
| **v1.0** | **Lanzamiento** | Todo lo anterior, requisitos del documento base completos, E2E, cobertura, mazo temático, despliegue público |
| v1.x | Mejoras | 3D y avatar, diseño visual de los niveles de carta, animaciones, chat, ranking, expansiones, Megaevolución |

## Carriles

| Carril | Persona | Foco |
|---|---|---|
| A — Juego | Persona 1 | `engine` → módulo `game` → tablero del frontend |
| B — Plataforma | Persona 2 | `auth`/`gateway`/`users` → `catalog` → `decks` → `economy`/`store`/`moderation` |

Los carriles se unen en v0.4 (integración). Las dependencias reales: `decks` necesita `auth` y `catalog`; `game` necesita `engine`, `decks` y `auth`.

## Primeros sprints (propuesta)

**Sprint 0 — Fundaciones**
- Estructura del repo, `develop`, branch protection, plantillas, CODEOWNERS.
- Parent POM y módulos vacíos, Modulith y ArchUnit configurados.
- docker-compose con Postgres, Mongo, Redis y MinIO.
- CI por rutas y `verify` completo.
- Proyecto GitHub con épicas por requisito.

**Sprint 1 — Esqueleto andante**
- Monolito + gateway + nginx + frontend "hola mundo" desplegados en el hosting.
- Engine: modelo de estado, `GameEngine` facade, RNG con semilla, comando `Setup`.
- Auth: registro y login mínimos.

(Los demás sprints se planifican al cierre del anterior, con la matriz de trazabilidad como backlog.)

## Definición de "terminado" de la v1.0
- Todas las filas obligatorias de la [matriz](requirements-traceability.md) en `Hecho`.
- Cobertura JaCoCo ≥ 80% global y >90% en los componentes críticos del engine.
- E2E: crear mazo, unirse a partida y jugar un turno.
- Despliegue público con métricas visibles.
- README, Swagger/OpenAPI y manual de despliegue.

## Versionado de despliegues
SemVer. `release/x.y` → tag `vX.Y.Z` → imagen en GHCR → producción. `develop` → staging. CHANGELOG generado de los commits convencionales.
