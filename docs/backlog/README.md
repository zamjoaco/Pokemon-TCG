---
tags: [pokeduelist, backlog]
status: borrador
updated: 2026-12-22
---

# Backlog de producto

Reglas de trabajo en [`../proceso/scrum.md`](../proceso/scrum.md). Requisitos en la [matriz de trazabilidad](../requirements-traceability.md). El detalle de historias está en [`epicas.md`](epicas.md) y los primeros sprints en [`sprints.md`](sprints.md).

## Épicas

| ID | Épica | Requisitos | Prioridad | Versión | Carril | Puntos aprox. |
|---|---|---|---|---|---|---|
| EP-01 | Fundaciones e infraestructura | RNF-02c, ENT-01..04 | Must | v0.1 | A y B | 20 |
| EP-02 | Auth, usuarios y gateway | RNF-05, EX-01..03 | Must | v0.3 | B | 50 |
| EP-03 | Catálogo e importación | RF-04a, RF-03f, RNF-01b | Must | v0.3 | B | 25 |
| EP-04 | Mazos | RF-04 | Must | v0.3 | B | 25 |
| EP-05 | Motor de juego (núcleo) | RF-01, RF-02, RNF-02b, RNF-04 | Must | v0.2 | A | 80 |
| EP-06 | Efectos de cartas | RF-02, ENT-05 | Must | v0.2 a v0.4 | A | 60 |
| EP-07 | Servicio de partida y tiempo real | RF-03, RF-05, RF-06 | Must | v0.4 | A | 45 |
| EP-08 | Tablero y UI | RF-07, RNF-06 | Must | v0.4 | A y B | 70 |
| EP-09 | Economía y tienda | EX-05..07, EX-13 | Should | v0.5 | B | 45 |
| EP-10 | Roles y moderación | EX-03, EX-04 | Should | v0.6 | B | 30 |
| EP-11 | Observabilidad y despliegue | EX-02, EX-08, EX-11 | Should | v0.6 | B | 30 |
| EP-12 | Calidad: tests e integración | RNF-03 | Must | transversal | A y B | 25 |
| EP-13 | 3D, avatar y extras | EX-10, EX-12, EX-13 (visual), EX-14, RF-02op | Could | v1.x | A y B | a estimar |
| EP-14 | Mercado entre jugadores | EX-18 | Could | v1.x | B | 37 |

## Estimación honesta
Suma aproximada de v1.0 (EP-01 a EP-12): **unos 500 puntos**. Con 10 puntos por sprint son **unos 50 sprints (cerca de un año)**. Son números gruesos y se corrigen con la velocidad real a partir del Sprint 3.

Para llegar antes sin bajar la calidad hay tres palancas, a decidir con el PO en las retros:
1. **Recortar v1.0 a lo Must** y mover tienda, moderación y deploy completo a v1.1. Esto baja v1.0 a unos 350 puntos.
2. **Efectos de cartas por niveles** (solo daño, moneda o condición, efectos especiales): v1.0 solo con los de los mazos jugables.
3. **Usar agentes de código** para escribir y testear; el tiempo que sigue contando es el de diseño y revisión.

## Cómo se lee el estado
Cada historia es un issue de GitHub. El avance real está en el Project y en la columna "Estado" de la matriz de trazabilidad.
