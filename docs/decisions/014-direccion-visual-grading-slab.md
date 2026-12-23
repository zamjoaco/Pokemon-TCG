---
tags: [adr]
status: rechazada
date: 2026-12-21
---

# ADR-014 — Dirección visual: "Grading slab"

> El equipo vio las maquetas y la dirección **no gustó**: se rehace por completo. Este ADR queda como registro; lo reemplaza [ADR-015](015-direccion-visual-arena-de-batalla.md). Las maquetas no se versionan.

## Contexto
El producto debe verse como un producto real en el primer minuto (portfolio) y sostener sesiones largas de juego en escritorio. La categoría tiende a un azul marino oscuro con dorado y botones brillantes.

## Decisión (propuesta)
- Dirección **Grading slab**: cada Pokémon es una carta en una cápsula acrílica con una etiqueta impresa (nombre y HP monumental).
- Fondo grafito oscuro, etiquetas en blanco papel, **rojo solo para lo que se puede accionar**, azul de certificación para la regla bajo cada etiqueta y para la selección.
- Tipografías: Barlow Condensed (etiquetas y cifras) y Hanken Grotesk (lectura), con numerales tabulares.
- Las condiciones especiales usan campos de etiqueta y rotación, nunca solo color; lo eliminado se sella como VOID en el log.
- El detalle vivía en `DESIGN.md` y `design/mockups/`.

## Alternativas consideradas
Playmat (cobalto con líneas de zona), señalética de aeropuerto y el estándar oscuro con dorado. Se eligió Grading slab en la ronda de decisión.

## Consecuencias
- El arte real de las cartas queda para después de importar el catálogo.
- Falta definir la versión para tablet del tablero y el tratamiento 3D de la apertura de sobres.
- Pasa a `aceptada` cuando ambos integrantes aprueben las maquetas.
