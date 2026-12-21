---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-008 — Persistencia del estado de partida

## Contexto
RF-05 exige persistir el estado completo tras cada acción relevante, con un log inmutable, de modo que la partida pueda reconstruirse tras una caída o desconexión. RNF-01 exige menos de 200 ms por acción.

## Decisión (propuesta)
Dos artefactos, escritos en **una sola transacción de PostgreSQL** tras cada comando aceptado:
1. **Log de eventos** (`match_events`, append-only): turno, jugador, comando, resultado. Con la semilla del RNG permite reproducir la partida.
2. **Snapshot** (`match_state_snapshots`, JSONB): estado completo (tableros, manos, mazos con orden, descartes, Premios, daño, condiciones, flags del turno).

Durante la partida el estado vivo está en memoria o Redis. Tablas relacionales normales para partidas, jugadores y resultados (historial y ranking).

Los snapshots guardan **todo**; el cliente recibe solo su `PlayerView`.

## Alternativas consideradas
- Solo snapshot: simple, pero sin auditoría ni replay.
- Solo log (event sourcing puro): reconstruir exige reproducir todo; más lento al reconectar.
- Modelo relacional completo del tablero: muchas tablas y joins, sin ganancia.

## Consecuencias
- Reconexión y recuperación rápidas (leer el snapshot).
- Auditoría y replay gratis. Crece el volumen de log: política de retención a definir.
- Se valida con tests de integración que reconstruyen una partida desde el log.
