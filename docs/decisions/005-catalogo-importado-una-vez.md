---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-005 — Catálogo de cartas importado una sola vez

## Contexto
El documento base pide cartas de pokemontcg.io v2 con caché local y prohíbe llamar a la API durante una partida. No queremos depender de que esa API siga existiendo.

## Decisión
- Un job en el módulo `catalog` importa el set **`xy1`** cuando MongoDB está vacío, guarda el JSON crudo y los campos normalizados, y descarga las imágenes a MinIO.
- Es **idempotente y reanudable** (registra progreso por carta).
- Después de la primera importación el sistema **no vuelve a llamar** a la API.
- Se exporta un dump versionado (Mongo + imágenes) para reconstruir el entorno sin la API.
- Las expansiones adicionales usan el mismo job, ejecutado manualmente por un administrador.

## Consecuencias
- Independencia total de la API externa tras la primera carga.
- Las imágenes tienen copyright de sus dueños: el README declara que es un proyecto de fans sin afiliación.
- Los efectos de cartas no vienen estructurados en la API; se mantienen en archivos propios (`xy1-effects`), ver [ADR-004](004-engine-aislado.md).
