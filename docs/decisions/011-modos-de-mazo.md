---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-011 — Modos de mazo: libre y colección

## Contexto
El documento base pide un Deck Builder con todo el set `xy1`. La tienda de sobres introduce el concepto de colección.

## Decisión (propuesta, provisional)
- **Modo libre:** cualquier carta de `xy1`. Cubre el requisito literal del documento base y sirve para probar y jugar sin coleccionar.
- **Modo colección:** solo cartas que el jugador posee (sobres, recompensas, regalos).
- Cada mazo se marca con su modo. Las partidas indican qué modo aceptan.
- Todo usuario recibe un **mazo inicial** válido al registrarse.

## Consecuencias
- La tienda tiene sentido sin invalidar el requisito base.
- Hay que decidir si las partidas libres dan recompensas (propuesta: no, para evitar abuso).
- Revisable tras jugar el primer prototipo.
