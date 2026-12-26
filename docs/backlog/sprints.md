---
tags: [pokeduelist, backlog, sprints]
status: borrador
updated: 2026-12-24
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
| TT-01-03 CI por rutas | 3 | `paths-filter` + `./mvnw -B -pl <módulos> -am -amd verify` (por qué `-am`: ADR-019, PR #92) |

Reparto sugerido: una persona hace el spike y el POM (5); la otra, compose y CI (5). El CI necesita el POM, así que se arma contra los módulos vacíos en cuanto existan.

Riesgo: el spike puede mostrar incompatibilidades. Plan: documentarlas en un ADR y elegir alternativa o versión.

### Servicios de datos: se agregan cuando se usan
MongoDB, Redis y el almacenamiento S3 (Garage, antes MinIO) no los usa nadie hasta v0.3. Cada uno entra al `docker-compose` dentro de la primera tarea que lo necesita, con su healthcheck, volumen nombrado y variables en `.env.example`:

| Servicio | Entra con |
|---|---|
| MongoDB | TT-03-01 Modelo de carta en Mongo |
| Redis | HU-02-02 Sesiones en Redis |
| Garage (S3, ADR-021) | HU-03-01 Importación de `xy1` con imágenes |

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

HU-05-01 vale 8 y una persona hace unos 5 por sprint: en el refinamiento se divide (por ejemplo, mano y mulligan por un lado; Activo, Banca, Premios y moneda por el otro) o se acepta que cruce dos sprints. Criterio clave: mulligan múltiple, el rival roba una carta extra por cada mulligan de más (los simultáneos se anulan), 6 Premios después de robar la mano.

**División acordada:** HU-05-01 va en dos partes: mulligan y robos extra (con el mecanismo básico de `PendingChoice`), y Activo, Banca, Premios y moneda. El Sprint 4 necesita las dos partes y TT-03-01 terminadas.

## Sprint 4 — MVP: primera partida jugable (60 puntos)
**Objetivo:** dos personas juegan una partida completa en el navegador, en local, con cartas reales de `xy1` guardadas en la base propia.
**Entregable demostrable:** dos navegadores crean y se unen a una sala con un código y juegan hasta que hay un ganador, sin conexión a pokemontcg.io.

> **Capacidad.** El PO aprobó el alcance sabiendo que son unos 30 puntos por persona, contra los 5 por semana del [proceso](../proceso/scrum.md). A ese ritmo son unas 6 semanas. La velocidad real se revisa al cerrar el Sprint 3.

### Primero, entre los dos
| Ítem | Puntos | Notas |
|---|---|---|
| TT-07-02 Contrato de comandos, vista del jugador y mensajes | 2 | Desbloquea el trabajo en paralelo |

### Carril A — juego y servidor (28 puntos)
| Ítem | Puntos | Notas |
|---|---|---|
| HU-05-02 Robo y primer turno | 3 | |
| HU-05-03a Poner Básicos y unir Energía | 3 | La retirada queda afuera |
| HU-05-06a Ataque, debilidad y resistencia | 5 | Solo daño; incluye la parte necesaria de HU-05-07 |
| HU-05-09 Knockout, Premios y reemplazo del Activo | 5 | Usa `PendingChoice` |
| HU-05-10a Victoria | 2 | Sin muerte súbita |
| TT-07-01 Adaptador del engine | 5 | Partidas en memoria, sin persistencia |
| HU-07-01a Sala por código | 3 | Sin login: una clave secreta por jugador |
| TT-04-01 Dos mazos de demostración | 2 | Con cartas importadas; depende de HU-03-01 |

### Carril B — datos y pantalla (30 puntos)
| Ítem | Puntos | Notas |
|---|---|---|
| HU-03-01 Importación única de `xy1` | 8 | Datos a MongoDB e imágenes a Garage (S3); suma Garage al compose |
| HU-07-03a WebSocket con STOMP y vista privada | 8 | Sin autenticación; incluye lo necesario de HU-07-04 |
| HU-08-01a Lobby: crear y unirse | 3 | |
| HU-08-02a Tablero básico | 8 | Acciones con clics, sin drag and drop; usa los tokens de `DESIGN.md`; incluye `GET /api/cards?ids=` y `/api/cards/{id}/image` |
| HU-12-02a E2E de una partida | 3 | Sin creación de mazo |

**Orden:** TT-07-02 y los datos de HU-03-01 primero; después los dos carriles en paralelo; al final, la integración y HU-12-02a.

**Fuera de alcance:** login, constructor de mazos, evolución, Entrenadores, Habilidades, condiciones especiales, retirada, muerte súbita, bots, gateway, persistencia de partidas y despliegue.

### Criterios de aceptación
- **TT-07-02** — Dado el contrato, cuando un carril necesita un mensaje, entonces tiene un ejemplo en JSON y los dos integrantes lo aprobaron.
- **HU-05-02** — Dado el primer turno del que empieza, cuando intenta atacar, entonces se rechaza y no roba. Dado un mazo vacío, cuando tiene que robar, entonces pierde.
- **HU-05-03a** — Dada una Banca de 5, cuando se pone otro Básico, entonces se rechaza. Dada una Energía ya unida en el turno, cuando se une otra, entonces se rechaza.
- **HU-05-06a** — Dado un ataque con la energía requerida, cuando se usa contra un Pokémon débil o resistente, entonces el daño aplica el modificador y termina el turno.
- **HU-05-09** — Dado un Pokémon-EX sin HP, cuando queda fuera de combate, entonces el rival toma 2 Premios y el dueño elige un nuevo Activo.
- **HU-05-10a** — Dado el último Premio tomado o un jugador sin Pokémon, cuando se resuelve el knockout, entonces la partida termina con un ganador. Si los dos cumplen a la vez, termina en empate hasta que exista la muerte súbita.
- **TT-07-01** — Dado un comando inválido, cuando llega al servidor, entonces se rechaza y el estado no cambia.
- **HU-07-01a** — Dada una sala creada, cuando otro jugador usa el código, entonces entra; sin su clave, nadie puede actuar ni ver como otro jugador.
- **TT-04-01** — Dado el catálogo importado, cuando se cargan los mazos, entonces cada uno tiene 60 cartas, al menos un Básico y ataques de solo daño.
- **HU-03-01** — Dada una importación ya hecha o cortada, cuando se vuelve a correr, entonces completa lo que falta sin duplicar. Dado el catálogo importado, cuando se juega, entonces no se llama a la API.
- **HU-07-03a** — Dada una partida en curso, cuando cambia el estado, entonces cada jugador recibe su vista y nunca la mano rival, el orden del mazo ni los Premios.
- **HU-08-01a** — Dado el lobby, cuando un jugador crea una sala y otro ingresa el código, entonces los dos llegan a la misma partida.
- **HU-08-02a** — Dada una partida, cuando es mi turno, entonces puedo hacer todas las acciones del MVP con clics y veo el motivo de un rechazo.
- **HU-12-02a** — Dados dos navegadores, cuando se juega la partida de prueba, entonces termina con un ganador.

Los ítems con `a` son la primera parte de una historia: el resto queda en el backlog, en el mismo issue.

## Gates que se activan
- Sprint 0: CI verde obligatorio en PR.
- Sprint 1: verificación de arquitectura del engine.
- Sprint 4 en adelante: JaCoCo con umbral en `RuleValidator`, `DamageCalculator` y `StatusEffectManager`. El gate en CI es TT-12-01, que no entra en el Sprint 4: queda pendiente de planificar.
