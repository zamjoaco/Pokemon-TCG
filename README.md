# PokéDuelist

Versión digital del Juego de Cartas Coleccionables Pokémon para dos jugadores, con partidas en tiempo real, constructor de mazos, tienda de sobres y economía propia.

> Proyecto de fans con fines de portfolio. No está afiliado ni respaldado por Nintendo, Creatures ni GAME FREAK. Pokémon y sus nombres son marcas de sus respectivos dueños.

**Estado:** fase de análisis y documentación. Todavía no hay código de aplicación. Ver [`docs/status.md`](docs/status.md).

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/brief.md`](docs/brief.md) | Qué se construye, por qué, alcance y no-objetivos |
| [`docs/architecture.md`](docs/architecture.md) | Componentes, módulos, modelo de datos y flujos principales |
| [`docs/requirements-traceability.md`](docs/requirements-traceability.md) | Matriz de requisitos (RF/RNF del documento base y extras) |
| [`docs/decisions/`](docs/decisions/) | Decisiones de diseño (ADR) |
| [`docs/proceso/scrum.md`](docs/proceso/scrum.md) | Cómo trabajamos: roles, sprints, DoR/DoD, tablero |
| [`docs/backlog/`](docs/backlog/README.md) | Épicas, historias y plan de los primeros sprints |
| [`docs/roadmap.md`](docs/roadmap.md) | Fases, sprints y camino a la versión 1.0 |
| [`docs/status.md`](docs/status.md) | Estado actual y próximos pasos |
| [`docs/handoff.md`](docs/handoff.md) | Guía de arranque para quien se suma al proyecto |

## Stack

Java 21 · Spring Boot 4.1.1 · Spring Cloud Gateway · Angular 21+ · PostgreSQL · MongoDB · Redis · Garage (S3) · WebSocket/STOMP · Docker · nginx · Prometheus · Grafana · Three.js

## Cómo se trabaja

Scrum con GitHub Projects, Git Flow, commits convencionales y versionado semántico. Las convenciones para agentes de código están en [`AGENTS.md`](AGENTS.md).
