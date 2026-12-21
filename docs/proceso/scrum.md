---
tags: [pokeduelist, proceso, scrum]
status: borrador
updated: 2026-12-21
---

# Cómo trabajamos con Scrum

Dos personas, sprints de **1 semana**, GitHub Projects como tablero. La idea es que sea simple: pocas reglas, todas escritas acá.

## Equipo y roles
| Rol | Quién | Qué hace |
|---|---|---|
| Product Owner | `zamjoaco` (dueño del repo) | Ordena el backlog, decide el alcance y acepta lo terminado |
| Scrum Master | Rotativo, cambia cada sprint | Cuida que se cumplan las ceremonias y desbloquea al otro |
| Desarrolladores | Las dos personas | Estiman, construyen, revisan el trabajo del otro |
| Carriles | A (juego) y B (plataforma) | A: engine y partida. B: auth, catálogo, mazos, economía. Se reparten entre ustedes |

## Capacidad y estimación
- Disponibilidad: **5 h por semana cada uno** (10 h por sprint entre los dos).
- Puntos de historia: **1, 2, 3, 5, 8**. Una historia de más de 8 puntos se divide.
- Referencia inicial: **1 punto ≈ 1 hora de trabajo enfocado**. Capacidad inicial: **8 a 10 puntos por sprint**.
- La capacidad real se mide al cierre del Sprint 1 y 2 (velocidad). A partir del Sprint 3 se planifica con la velocidad medida, no con esta referencia.

## El sprint (1 semana)
| Cuándo | Qué | Duración |
|---|---|---|
| Primer día | **Planning**: se define el objetivo del sprint y se eligen historias hasta llenar la capacidad | 30 min |
| Durante | **Daily asíncrona** por chat: qué hice, qué haré, qué me bloquea (2 líneas) | 2 min |
| Último día | **Review**: se demuestra lo entregable. El PO acepta o rechaza cada historia | 20 min |
| Último día | **Retro**: qué mantener, qué cambiar, una acción concreta para el próximo sprint | 15 min |
| Cuando haga falta | **Refinamiento**: se escriben criterios de aceptación y se estima el backlog de los próximos 2 sprints | 20 min |

Cada sprint tiene un **objetivo** (una frase) y un **entregable demostrable**. Si no se puede demostrar, no está terminado.

## Estructura del backlog
`Épica (EP) → Historia de usuario (HU) → Tarea técnica (TT)`

- **Épica** `EP-05`: un bloque grande de valor. Vive en `docs/backlog/EP-05-*.md`.
- **Historia** `HU-05-01`: algo que un usuario o el sistema logra. Se estima en puntos.
- **Tarea técnica** `TT-05-01`: trabajo necesario sin valor visible por sí solo (infra, refactor, spike).
- Cada ítem es un **issue de GitHub** con el mismo ID en el título.

### Plantilla de historia
```
HU-XX-YY · Título
Como <rol> quiero <algo> para <beneficio>.
Requisitos: RF-.. / RNF-.. / EX-..   Prioridad: Must | Should | Could
Módulo: ..   Carril: A | B   Puntos: ..   Depende de: ..
Criterios de aceptación
- Dado <contexto>, cuando <acción>, entonces <resultado>.
Fuera de alcance: ..
```

## Definition of Ready (entra al sprint)
- Tiene criterios de aceptación en formato Dado / Cuando / Entonces.
- Tiene módulo, carril, requisito asociado y estimación (máximo 8).
- Sus dependencias están terminadas o en el mismo sprint.
- Entra en la capacidad del sprint.

## Definition of Done (se da por terminada)
- Cumple todos los criterios de aceptación.
- Código en inglés, con tests unitarios; los de integración si toca persistencia o API.
- CI verde en el PR y revisado por la otra persona.
- Documentación al día: `docs/status.md`, fila de la [matriz](../requirements-traceability.md) y ADR si cambió una decisión.
- Sin secretos, sin warnings nuevos, sin código muerto.
- El PO la aceptó en la review.

## Prioridad (MoSCoW)
- **Must**: obligatorio del documento base. Sin esto no hay v1.0.
- **Should**: parte del producto (tienda, roles, observabilidad, deploy). Entra en v1.0 si hay capacidad.
- **Could**: mejoras 1.x (3D, avatar, chat, ranking, expansiones).

## Tablero (GitHub Project "PokéDuelist")
- Columnas: **Backlog → Sprint → En curso → En review → Hecho**.
- Límite de trabajo en curso: **1 ítem por persona** y como máximo 3 en review.
- Campos: Sprint (iteración semanal), Puntos, Carril, Prioridad, Épica.
- Los **milestones** son las versiones (v0.1 … v1.0); el sprint es un campo aparte.

## Etiquetas
- Tipo: `historia`, `tarea-tecnica`, `bug`, `spike`, `decision`.
- Módulo: `engine`, `game`, `auth`, `gateway`, `users`, `catalog`, `decks`, `economy`, `store`, `moderation`, `admin`, `frontend`, `infra`, `docs`.
- Carril: `carril-a`, `carril-b`. Prioridad: `must`, `should`, `could`.

## Ramas y PR
Git Flow ([ADR-007](../decisions/007-flujo-de-trabajo.md)). Una rama `feature/<id>-<nombre>` por historia o tarea, por ejemplo `feature/tt-01-02-maven-parent`. El PR enlaza el issue (`Closes #n`).

## Compromisos con la calidad (gates)
- Cobertura JaCoCo global ≥ 80% y ≥ 90% en `RuleValidator`, `DamageCalculator`, `StatusEffectManager`.
- El engine no importa Spring (verificado en CI).
- Ningún PR se mergea con CI en rojo ni sin revisión.

## Riesgos y plan
- **Capacidad baja (10 h/semana).** El alcance de v1.0 es grande: ver la estimación en [backlog](../backlog/README.md). Se revisa en cada retro y se recorta con el PO por prioridad, nunca por calidad.
- **Motor de juego complejo.** Se hace por capas verificables y con spikes cortos antes de las historias grandes.
- **Trabajo con agentes de código (Orca).** Acelera la escritura pero la revisión humana sigue contando como tiempo del sprint.
