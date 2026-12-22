---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-015 — Dirección visual: "Arena de batalla"

Reemplaza a [ADR-014](014-direccion-visual-grading-slab.md).

## Contexto
La dirección anterior fue rechazada. Sobre un segundo prototipo se pidió un aspecto más bélico y serio sin dejar de ser un juego, navegación lateral, menos tarjetas y paneles, y pantallas sin scroll ni información repetida.

## Decisión
- Arena oscura: acero, un rojo brasa para la acción principal y el lugar actual, oro para recompensas. Las cartas son lo más claro de la pantalla.
- Tipografías Saira Condensed (títulos y controles) y Saira (lectura), alojadas en el proyecto.
- Esquinas cortadas en diagonal como forma característica.
- Sidebar; al perfil se entra desde el avatar.
- Cada pantalla entra en un viewport de escritorio (referencia 1310×714). Las listas largas se paginan; las salas, en el backend.
- Antes que tarjetas: listas por filas, desplegables y colapsables.

El detalle y los tokens están en [`DESIGN.md`](../../DESIGN.md). La referencia navegable es [`design/prototype/`](../../design/prototype/).

## Consecuencias
- El frontend Angular se construye sobre estos tokens y patrones. El prototipo es referencia visual, no código de producción.
- Faltan en esta dirección: tablero, tienda y apertura de sobres, paneles de administración, login y el rediseño del constructor de mazos (hoy solo cambió de color).
- Las maquetas "Grading slab" no se versionan.
- Pasa a `aceptada` cuando ambos integrantes aprueben el PR.
