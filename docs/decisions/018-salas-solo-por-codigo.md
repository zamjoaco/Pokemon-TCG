---
tags: [adr]
status: propuesta
date: 2026-12-22
---

# ADR-018 — Salas privadas solo por código

Reemplaza, únicamente en lo que respecta a las salas, a [ADR-015](015-direccion-visual-arena-de-batalla.md). El resto de ADR-015 sigue vigente.

## Contexto
RF-07a pide crear y unirse a partidas. El lobby ya lo cubre con el modo Friend: un jugador crea la sala y el otro entra con el código. ADR-015 daba por hecho, además, una lista pública de salas paginada en el backend.

## Decisión
- No hay lista pública de salas.
- Se juega por emparejamiento (Quick, Ranked), creando o uniéndose a una sala con código (Friend) o contra un bot.

## Alternativas
- Lista de salas abiertas paginada: duplica lo que ya resuelven el emparejamiento y el código, y suma una pantalla y un endpoint.

## Consecuencias
- El backend no necesita un endpoint de listado de salas.
- `/topic/lobby` ([ADR-009](009-websocket-stomp.md)) no publica salas.
