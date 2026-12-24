---
tags: [adr]
status: propuesta
date: 2026-12-24
---

# ADR-020 — La grid de la colección hace scroll

Reemplaza, solo para la vista Grid de la colección, el punto de [ADR-015](015-direccion-visual-arena-de-batalla.md) según el cual cada pantalla entra en un viewport de escritorio y las listas largas se paginan. El resto de ADR-015 sigue vigente.

## Contexto
La grid paginada mostraba solo las cartas que entraban en la pantalla y obligaba a ir de página en página para recorrer el set. La colección se usa para mirarla entera, y ya existe una segunda vista paginada: el Binder.

## Decisión
- La vista Grid muestra en un solo scroll todas las cartas que coinciden con los filtros.
- En pantallas anchas, la barra de filtros queda fija arriba mientras se hace scroll.
- La vista Binder sigue paginada y entra en un viewport (referencia 1310×714).

## Consecuencias
- El set completo se recorre sin cambiar de página.
- Es la única excepción: las demás pantallas y listas mantienen la regla de ADR-015.
- En el frontend Angular hay que cuidar el rendimiento de la grid con las 146 cartas de `xy1` (carga diferida de imágenes).
- Queda aceptada por ambos integrantes cuando se apruebe el PR #98.
