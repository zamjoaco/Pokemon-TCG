---
tags: [adr]
status: propuesta
date: 2026-12-25
---

# ADR-022 — Condiciones especiales como etiquetas, sin girar la carta

Reemplaza en parte a [ADR-015](015-direccion-visual-arena-de-batalla.md): solo el punto de cómo se muestran las condiciones especiales en el tablero. Lo demás de ADR-015 no cambia.

## Contexto
ADR-015 dice que Dormido, Confundido y Paralizado giran la carta (RF-07d) y que cada estado tiene una animación y una etiqueta.

Al rehacer el tablero sobre la arena (PR #114) se vio que girar la carta no funciona en ese layout:
- La carta girada ocupa más ancho que alto y tapa los HP, la barra y la Herramienta, que están pegados a ella.
- Los dos Activos se enfrentan en diagonal, cada uno entero en su mitad. Girado, el Activo invade la línea media o la Banca.
- Un efecto animado sobre la carta compite con lo que se tiene que leer en cada turno: HP, daño y Energías.

RF-07d pide mostrar las condiciones con "rotación/marcadores", así que alcanza con marcadores.

Alternativas consideradas:
- **Mantener el giro** y hacer lugar alrededor del Activo: obliga a achicar las cartas o a separar los Activos de la línea media, y la carta girada se sigue leyendo peor.
- **Girar solo un ícono o el marco**, no la carta: es una señal débil y no agrega nada a una etiqueta.

## Decisión
- Cada condición es una **etiqueta junto a los HP**, con su ícono, su color y su nombre. Las cinco tienen ícono propio.
- **La carta no gira** y no lleva ningún efecto encima: siempre se lee igual.
- Dormido, Confundido y Paralizado se siguen excluyendo entre sí; Quemado y Envenenado se suman, así que un Pokémon puede tener tres etiquetas a la vez.
- No hay animación permanente por estado. Lo que se anima es el evento: el daño de Quemado o Envenenado salta de la carta con su causa, y el aviso de arriba dice qué pasó.
- El nombre de la etiqueta pasa por i18n (es/en) y el color nunca es la única señal: siempre van el ícono y el texto.

El detalle está en [`DESIGN.md`](../../DESIGN.md) y la referencia navegable en [`design/prototype/board.html`](../../design/prototype/board.html).

## Consecuencias
- RF-07d se cumple con marcadores. La fila de la matriz pasa a decir "condiciones (etiquetas)".
- El tablero Angular (HU-08-02a) no necesita lugar extra alrededor del Activo ni transformaciones sobre la carta.
- Se pierde la convención del juego de cartas físico de girar la carta. La reemplazan la etiqueta con ícono y el registro de la partida, que anota cada condición y su daño.
- Queda aceptada por ambos integrantes cuando se apruebe el PR #114.
