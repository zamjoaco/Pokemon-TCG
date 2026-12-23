---
tags: [pokeduelist, backlog, sprints]
status: borrador
updated: 2026-12-22
---

# Plan de los primeros sprints

Sprints de 1 semana y capacidad inicial de 8 a 10 puntos ([proceso](../proceso/scrum.md)). Solo se detallan los próximos sprints; el resto se refina al cerrar cada uno.

**Capacidad por persona.** Cada persona tiene 5 h por semana, o sea **unos 5 puntos por sprint**. Los 10 puntos del sprint se reparten entre los dos carriles: una persona no puede tomar 10 puntos encadenados. Por eso cada sprint tiene trabajo para el carril A y para el carril B.

## Sprint 0 — Cimientos del repo (10 puntos)
**Objetivo:** el repo compila, levanta su base de datos local y el CI corre por módulo.
**Entregable demostrable:** `./mvnw verify` pasa en los módulos vacíos; `docker compose up` deja Postgres en estado healthy; un PR de prueba dispara solo el job del módulo tocado.

| Ítem | Puntos | Notas |
|---|---|---|
| TT-01-04 Spike de compatibilidad con Spring Boot 4.1.1 | 2 | Va primero: si algo no es compatible, cambia el resto |
| TT-01-01 POM padre y módulos | 3 | Java 21, Maven wrapper, versiones fijadas |
| TT-01-02 docker-compose de datos | 2 | Solo Postgres. Sin puertos públicos salvo local; volúmenes nombrados; `.env.example` |
| TT-01-03 CI por rutas | 3 | `paths-filter` + `./mvnw -B -pl <módulos> -am -amd verify` (por qué `-am`: ADR-018, PR #92) |

Reparto sugerido: una persona hace el spike y el POM (5); la otra, compose y CI (5). El CI necesita el POM, así que se arma contra los módulos vacíos en cuanto existan.

Riesgo: el spike puede mostrar incompatibilidades. Plan: documentarlas en un ADR y elegir alternativa o versión.

### Servicios de datos: se agregan cuando se usan
MongoDB, Redis y MinIO no los usa nadie hasta v0.3. Cada uno entra al `docker-compose` dentro de la primera tarea que lo necesita, con su healthcheck, volumen nombrado y variables en `.env.example`:

| Servicio | Entra con |
|---|---|
| MongoDB | TT-03-01 Modelo de carta en Mongo |
| Redis | HU-02-02 Sesiones en Redis |
| MinIO | HU-03-01 Importación de `xy1` con imágenes |

## Sprint 1 — Diseño del engine y fronteras verificadas (8 puntos)
**Objetivo:** el diseño del engine está aprobado y el CI impide que el engine dependa de Spring.
**Entregable demostrable:** `docs/engine-design.md` firmado por el PO; un PR de prueba que importa Spring en `engine` falla en el CI.

| Ítem | Carril | Puntos | Notas |
|---|---|---|---|
| TT-05-01 Spike de diseño del engine | A | 5 | Documento corto en `docs/` con modelo de estado y comandos; lo aprueba el PO |
| TT-01-05 Chequeo de fronteras (ArchUnit y Modulith) | B | 3 | Tiene que existir antes de TT-05-02, que lo usa como criterio |

Quedan 2 puntos de margen: es el primer sprint con código de verdad y sirve para medir la velocidad.

### TT-05-01 — Criterios de cierre del spike
- Existe `docs/engine-design.md` con el modelo de `GameState` (jugadores, zonas, flags del turno), la lista de comandos y de eventos, el contrato de `PendingChoice` y el formato del log.
- Cada comando indica quién puede enviarlo, en qué fase y qué valida.
- El PO lo revisó y firmó el diseño.

### TT-01-05 — Criterios de aceptación
- Dado el módulo `engine`, cuando una clase importa algo de `org.springframework`, `jakarta.persistence` o librerías web, entonces el test de arquitectura falla con un mensaje que nombra la clase.
- Dado el módulo `app`, cuando se corre `ApplicationModules.verify()`, entonces pasa (sin módulos todavía, o con los vacíos que existan).
- Dado un PR que toca `engine`, cuando corre el CI, entonces el test de arquitectura forma parte del job y bloquea el merge si falla.

## Sprint 2 — Base del engine (8 puntos)
**Objetivo:** el engine tiene estado inmutable y azar reproducible; el frontend existe y pasa lint y tests.
**Entregable demostrable:** un test que, con una semilla fija, baraja un mazo de 60 cartas dos veces y obtiene el mismo orden, y que aplica el mismo comando dos veces desde el mismo estado con el mismo resultado; `npm run lint && npm test` pasa en `frontend/`.

| Ítem | Carril | Puntos | Notas |
|---|---|---|---|
| TT-05-02 `GameState`, `RandomSource` y `GameEngine` | A | 5 | Sin Spring; records inmutables |
| TT-01-06 Esqueleto del frontend Angular con lint y test | B | 3 | Sin diseño visual: el sistema de diseño se rehace (TT-08-01) |

### TT-05-02 — Criterios de aceptación
- Dado un `GameState` inicial y una semilla, cuando se aplica el mismo comando dos veces desde cero, entonces el resultado es idéntico.
- Dado el módulo `engine`, cuando se corre la verificación de arquitectura, entonces no importa Spring ni JPA.
- Dado un mazo de 60 cartas, cuando se baraja con una semilla fija, entonces el orden es reproducible.

## Sprint 3 — Preparación de la partida (≈ 11 puntos)
**Objetivo:** el engine prepara una partida completa y el catálogo tiene su modelo.
**Entregable demostrable:** un test que, con una semilla fija, produce el mismo estado inicial dos veces y cumple `mazo + mano + Activo + Banca + Premios = 60` para ambos jugadores.
**Candidatas:** HU-05-01 (8, carril A), TT-03-01 (3, carril B; suma MongoDB al compose).

HU-05-01 vale 8 y una persona hace unos 5 por sprint: en el refinamiento se divide (por ejemplo, mano y mulligan por un lado; Activo, Banca, Premios y moneda por el otro) o se acepta que cruce dos sprints. Criterio clave: mulligan múltiple, el rival roba una carta extra por cada mulligan, 6 Premios después de robar la mano.

**Después:** HU-05-02 (3) y el turno básico, HU-05-03 (5) y HU-05-04 (5), se planifican al cerrar el Sprint 3 con la velocidad medida en los Sprints 1 y 2.

## Gates que se activan
- Sprint 0: CI verde obligatorio en PR.
- Sprint 1: verificación de arquitectura del engine.
- Sprint 4 en adelante: JaCoCo con umbral en `RuleValidator`, `DamageCalculator` y `StatusEffectManager`.
