---
tags: [pokeduelist, backlog, sprints]
status: borrador
updated: 2026-12-21
---

# Plan de los primeros sprints

Sprints de 1 semana y capacidad inicial de 8 a 10 puntos ([proceso](../proceso/scrum.md)). Solo se detallan los próximos sprints; el resto se refina al cerrar cada uno.

## Sprint 0 — Cimientos del repo (≈ 10 puntos)
**Objetivo:** el repo compila, levanta sus bases de datos locales y el CI corre por módulo.
**Entregable demostrable:** `./mvnw verify` pasa en el módulo `engine` vacío; `docker compose up` deja Postgres, Mongo, Redis y MinIO en estado healthy; un PR de prueba dispara solo el job del módulo tocado.

| Ítem | Puntos | Notas |
|---|---|---|
| TT-01-04 Spike de compatibilidad con Spring Boot 4.1.1 | 2 | Va primero: si algo no es compatible, cambia el resto |
| TT-01-01 POM padre y módulos | 3 | Java 21, Maven wrapper, versiones fijadas |
| TT-01-02 docker-compose de datos | 3 | Sin puertos públicos salvo local; volúmenes nombrados; `.env.example` |
| TT-01-03 CI por rutas | 3 | `paths-filter` + `mvn -pl <módulo> -amd verify` |

Riesgo: el spike puede mostrar incompatibilidades. Plan: documentarlas en un ADR y elegir alternativa o versión.

## Sprint 1 — El engine arma una partida (≈ 10 puntos)
**Objetivo:** el engine puro prepara una partida completa (mazos barajados, mulligan, Premios) en un test.
**Entregable demostrable:** un test que, con una semilla fija, produce el mismo estado inicial dos veces y cumple `mazo + mano + Premios = 60` para ambos jugadores.

| Ítem | Puntos | Notas |
|---|---|---|
| TT-05-01 Spike de diseño del engine | 5 | Documento corto en `docs/` con modelo de estado y comandos; lo aprueba el PO |
| TT-05-02 `GameState`, `RandomSource` y `GameEngine` | 5 | Sin Spring; records inmutables |

### TT-05-01 — Criterios de cierre del spike
- Existe `docs/engine-design.md` con el modelo de `GameState` (jugadores, zonas, flags del turno), la lista de comandos y de eventos, el contrato de `PendingChoice` y el formato del log.
- Cada comando indica quién puede enviarlo, en qué fase y qué valida.
- El PO lo revisó y firmó el diseño.

### TT-05-02 — Criterios de aceptación
- Dado un `GameState` inicial y una semilla, cuando se aplica el mismo comando dos veces desde cero, entonces el resultado es idéntico.
- Dado el módulo `engine`, cuando se corre la verificación de arquitectura, entonces no importa Spring ni JPA.
- Dado un mazo de 60 cartas, cuando se baraja con una semilla fija, entonces el orden es reproducible.

## Sprint 2 — Preparación de la partida (≈ 10 puntos)
**Objetivo:** el setup de RF-01a funciona de punta a punta en el engine.
**Candidatas:** HU-05-01 (8), HU-05-02 (3). Criterio clave: mulligan múltiple, rival roba una carta extra por mulligan, 6 Premios después de robar la mano.

## Sprint 3 — Turno básico (≈ 10 puntos)
**Objetivo:** un turno sin combate (colocar, unir energía, retirar) con validaciones.
**Candidatas:** HU-05-03 (5), HU-05-04 (5). Aquí se mide la primera velocidad real.

## Carril B en paralelo
Las historias del carril B (EP-02 y EP-03) empiezan cuando la persona del carril B termina el Sprint 0. Con 5 horas cada uno, **cada persona toma las suyas del mismo sprint**: la capacidad de 10 puntos se reparte entre carril A y B, no se suma. El PO decide en cada planning cuántos puntos van a cada carril.

## Gates que se activan
- Sprint 0: CI verde obligatorio en PR.
- Sprint 1: verificación de arquitectura del engine.
- Sprint 4 en adelante: JaCoCo con umbral en `RuleValidator`, `DamageCalculator` y `StatusEffectManager`.
