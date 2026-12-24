---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-003 — Almacenes de datos

> Reemplazado en parte por [ADR-021](021-almacenamiento-de-objetos-garage.md): el almacenamiento de objetos usa Garage en lugar de MinIO.

## Contexto
Los datos tienen formas y patrones de acceso distintos: transaccionales y relacionales (usuarios, economía), documentos grandes y de forma variable (cartas), estado efímero y rápido (sesiones, lobby), y binarios (imágenes).

## Decisión
- **PostgreSQL**: fuente de verdad (usuarios, mazos, partidas, economía, moderación). Snapshots de partida como JSONB. Migraciones con Flyway y datos semilla.
- **MongoDB**: catálogo de cartas (el JSON de la API encaja como documento).
- **Redis**: sesiones, lobby y colas, rate limit, estado caliente de partida.
- **MinIO**: imágenes de cartas, avatares, sobres y modelos 3D.

## Consecuencias
- Cuatro servicios de datos que operar: se mitiga con docker-compose y healthchecks.
- El modelo relacional cubre lo que el documento base evalúa (entidades, relaciones, índices, constraints).
- Cada módulo es dueño de sus datos; ningún módulo toca tablas o colecciones de otro.
