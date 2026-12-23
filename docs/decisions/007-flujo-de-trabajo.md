---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-007 — Flujo de trabajo, versionado y CI

## Contexto
Somos dos personas con agentes de código. Queremos un proceso profesional y liviano, con versiones claras hasta la 1.0, y un CI que no ejecute todo cuando solo cambió una parte.

## Decisión
- **Scrum** con **GitHub Projects** (issues, PRs, milestones = sprints, tablero único). Sprints de 1 a 2 semanas (a confirmar).
- **Git Flow**: `main`, `develop`, `feature/*`, `release/*`, `hotfix/*`. Nada se commitea directo en `main` ni `develop` (salvo el commit inicial).
- **Conventional Commits** y **SemVer**. Las tags salen de `release/x.y`. CHANGELOG automático.
- **CI por rutas** (`paths-filter` + `mvn -pl <módulos> -amd verify`). *El comando y cuándo corre la verificación completa los reemplaza [ADR-019](019-ci-modulos-con-dependencias.md).*
  - PR a `develop`: lint, unit tests y módulos afectados, verificación de fronteras.
  - PR a `main`/`release/*` y noche: `verify` completo (Testcontainers, JaCoCo, E2E).
- Repo profesional: branch protection con checks requeridos, CODEOWNERS, plantillas de PR e issues, validación de nombres de rama y de commits, Dependabot, CodeQL, escaneo de secretos, SECURITY.md, LICENSE.
- Despliegue: `develop` → staging, tags `vX.Y.Z` → producción. Imágenes en GHCR.

## Consecuencias
- Los PRs chicos son rápidos; lo pesado corre donde importa.
- Hay que mantener el mapa módulo → dependientes para que `-amd` sea correcto.
- Cada PR enlaza su issue y actualiza `docs/status.md` y la matriz de trazabilidad.
