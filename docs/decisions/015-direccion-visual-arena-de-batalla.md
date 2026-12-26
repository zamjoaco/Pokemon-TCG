---
tags: [adr]
status: aceptada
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
- Cada pantalla entra en un viewport de escritorio (referencia 1310×714). Las listas largas se paginan; las salas, en el backend. Para la grid de la colección este punto lo reemplaza [ADR-020](020-coleccion-con-scroll.md).
- Antes que tarjetas: listas por filas, desplegables y colapsables.
- Tablero sin sidebar, sobre un fondo de estadio propio. Dormido, Confundido y Paralizado giran la carta (RF-07d) y se excluyen entre sí; Quemado y Envenenado se suman. Cada estado tiene además una animación y una etiqueta. Este punto lo reemplaza [ADR-022](022-condiciones-como-etiquetas.md): las condiciones son etiquetas y la carta no gira.
- Turno, fases y registro de la partida en un desplegable; opciones (idioma, volumen, animaciones, rendirse) detrás de una rueda.
- Del rival se ve lo público (Activo y Banco); la mano se muestra como dorsos.

El detalle y los tokens están en [`DESIGN.md`](../../DESIGN.md). La referencia navegable es [`design/prototype/`](../../design/prototype/).

## Consecuencias
- El frontend Angular se construye sobre estos tokens y patrones. El prototipo es referencia visual, no código de producción.
- Faltan en esta dirección: tienda y apertura de sobres, paneles de administración y el rediseño del constructor de mazos (hoy solo cambió de color).
- Las maquetas "Grading slab" no se versionan.
- Queda aceptada por ambos integrantes cuando se apruebe el PR #82.
