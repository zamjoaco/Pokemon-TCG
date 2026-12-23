---
tags: [pokeduelist, handoff]
updated: 2026-12-21
---

# Handoff — bienvenido a PokéDuelist

Este documento te pone al día en diez minutos. Lee en este orden: este archivo, [`brief.md`](brief.md), [`architecture.md`](architecture.md), [`roadmap.md`](roadmap.md), [`status.md`](status.md) y los [ADR](decisions/).

## Qué estamos construyendo
Un Pokémon TCG digital para dos jugadores (reglas XY1) con partidas en tiempo real, Deck Builder, tienda de sobres con moneda propia, tres roles (usuario, gestor, superadmin) y métricas con Grafana. Es un proyecto de portfolio de dos personas, sin fecha de entrega: queremos un producto completo, desplegado y versionado.

## La regla de oro
Existe un documento base (PDF del TPI de Programación III de la UTN FRC) con requisitos funcionales y no funcionales que **no cambian**. Todo lo que construimos parte de ahí. La matriz [`requirements-traceability.md`](requirements-traceability.md) lista cada requisito, su módulo y su verificación. Si dudás de algo, empezá por esa matriz.

## Decisiones ya tomadas
- Monolito modular + API Gateway + nginx. Java 21 y Spring Boot **4.1.1** (desvío aceptado del "3.x" del PDF).
- PostgreSQL (verdad), MongoDB (catálogo de cartas), Redis, MinIO (imágenes). Todo en Docker.
- El catálogo `xy1` se importa **una sola vez** desde pokemontcg.io y nunca más se llama a esa API.
- El engine es un módulo Maven de Java puro, sin Spring, determinista (RNG con semilla).
- Código en inglés; documentación en español; UI en español e inglés (i18n).
- Auth y gateway se basan en el diseño de los repos del curso (`tpi-api-gateway`, `tpi-users`). Se puede copiar código a este repo; esos repos no se tocan.
- Scrum con GitHub Projects, Git Flow, commits convencionales, SemVer, CI por rutas.

## Decisiones en estado "propuesta"
Persistencia (008), STOMP (009), auth y gateway (010), modos de mazo (011), hosting (012), observabilidad (013). Revisalas y decí si estás de acuerdo o qué cambiarías.

## Cómo está organizado el trabajo
Dos carriles en paralelo: **A — Juego** (engine → game → tablero) y **B — Plataforma** (auth/gateway/users → catálogo → mazos → economía/tienda/moderación). Se juntan en la v0.4. Reparto sugerido y a acordar entre ustedes.

## Cómo trabajamos
- Leer `AGENTS.md` y `docs/status.md` al empezar cada sesión.
- Nunca se commitea directo en `main` ni `develop`: rama `feature/<nombre>` desde `develop` y PR.
- Cada PR enlaza su issue, actualiza `docs/status.md` y la fila de la matriz.
- Una decisión nueva o cambiada se escribe como ADR (una por archivo; las aceptadas son vinculantes).
- Sin secretos ni rutas locales en el repo. Sin atribuciones de IA en commits, PRs, comentarios ni archivos.

## Qué falta (en orden)
1. Que los dos aprueben esta documentación.
2. Commit inicial en `main`, crear `develop`, subir el repo al remoto.
3. Configurar el repo (protecciones, plantillas, CODEOWNERS, labels, Project).
4. Mockups visuales con las skills de front.
5. Sprint 0 del [plan de sprints](backlog/sprints.md).

## Preguntas abiertas
Ver la sección correspondiente en [`status.md`](status.md).
