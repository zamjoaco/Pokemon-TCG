---
tags: [pokeduelist, requisitos]
status: borrador
updated: 2026-12-26
---

# Matriz de trazabilidad de requisitos

Fuente: documento base (PDF) del TPI. **Los requisitos no cambian**: esta matriz es la referencia para saber qué cubre cada módulo y cómo se verifica.
Estado: `Pendiente` · `En curso` · `Hecho`. Cada fila se actualiza al cerrar la tarea.

## Requisitos funcionales

| ID | Requisito | Módulo | Verificación | Estado |
|---|---|---|---|---|
| RF-01a | Preparación: 7 cartas, mulligan, Activo y hasta 5 en Banca, 6 Premios, moneda inicial | engine, game | Unit + integración (mulligan múltiple) | Hecho en engine (mulligan y robos extra en `MulliganTest`; colocación, Premios y moneda en `OpeningTest`, HU-05-01); `game` la ejecuta a través del engine (`FullMatchServerTests`) y reparte los dos mazos de demostración al unirse a la sala (`CatalogDemoDecksTests`, TT-04-01) |
| RF-01b | Turno: robo, acciones (Banca, evolución, energía, Entrenador, retirada, Habilidades), ataque | engine | Unit RuleValidator/TurnManager | En curso (robo, primer turno sin robar, `EndTurn` y derrota por mazo vacío en `TurnTest`, HU-05-02; Básicos a la Banca y 1 Energía por turno en `MainPhaseTest`, HU-05-03a) |
| RF-01c | Secuencia de ataque de 7 pasos | engine | Unit + integración | En curso (cadena de pasos con energía y daño, debilidad y resistencia en `AttackTest`, HU-05-06a; faltan los pasos de efectos) |
| RF-01d | Knockout: descarte, Premios (2 si EX), reemplazo del Activo | engine | Integración (knockout) | Hecho en engine (descarte, 1 o 2 Premios y reemplazo con `PROMOTE_ACTIVE` en `KnockoutTest`, HU-05-09) |
| RF-01e | Condiciones especiales, incompatibilidades y orden entre turnos | engine (StatusEffectManager) | Unit >90% | Pendiente (la parálisis sigue la regla oficial: [decisión 1](engine-design.md#13-decisiones-para-el-po)) |
| RF-01f | Victoria, derrota por mazo vacío, muerte súbita | engine (VictoryConditionChecker) | Integración (victoria) | En curso (victoria por Premios o sin Pokémon en `VictoryTest`, mazo vacío en `TurnTest`, partidas completas en `FullMatchTest`, HU-05-10a; falta la muerte súbita, hoy es empate) |
| RF-02 | Tipos de carta: Pokémon, EX, Energías, Entrenadores (Objeto, AS TÁCTICO, Partidario, Estadio, Herramienta) | engine, catalog | Unit por tipo | En curso (el catálogo modela y mapea todos los tipos de `xy1`, probado en `PokemonTcgCardMapperTests`, TT-03-01; el engine juega Pokémon Básicos y Energías; faltan Entrenadores y evoluciones) |
| RF-02op | (Opcional) Megaevolución | engine | Unit | Pendiente |
| RF-03a | Ciclo de partida: creación, matchmaking, turnos, fin | game | Integración | En curso (sala por código y partidas en memoria, probado en `RoomApiTests` y `RoomsTests`, HU-07-01a; sin matchmaking ni persistencia) |
| RF-03b | Estados WAITING/SETUP/ACTIVE/FINISHED y fases del turno | engine, game | Unit (State) | En curso (estados y fases modelados en el engine, TT-05-02; `WAITING` es la sala de `game` hasta que entra el segundo jugador, HU-07-01a; el engine pasa de SETUP a ACTIVE y FINISHED; faltan las clases de fases, State) |
| RF-03c | Backend única fuente de verdad | game, frontend | Revisión + E2E | Pendiente |
| RF-03d | Log completo de eventos | game | Integración | Pendiente |
| RF-03e | Persistencia automática tras cada acción | game | Integración (reconstrucción) | Pendiente |
| RF-03f | El motor usa solo el caché local de cartas | catalog, game | Test de arquitectura | En curso (`game` arma el catálogo del engine desde Mongo a través de la interfaz pública de `catalog` y rechaza las cartas que el engine no puede representar, probado en `CatalogCardsTests`, parte de TT-04-01; faltan la importación y los mazos) |
| RF-03g | (Opcional) Chat entre jugadores | game | E2E | Pendiente |
| RF-03h | (Opcional) Ranking / historial por jugador | game | Integración | Pendiente |
| RF-04a | Set base `xy1` (146 cartas) | catalog | Test de importación | Hecho (importación única, idempotente y reanudable con imágenes en Garage, probada en `CatalogImportTests` y con una corrida real de 146 cartas y 292 imágenes, HU-03-01) |
| RF-04b | Deck Builder con búsqueda y filtros por set | decks, frontend | Integración + E2E | Pendiente |
| RF-04c | Validación: 60 cartas, máx. 4 copias, 1 AS TÁCTICO, ≥1 Básico | decks | Unit | Pendiente |
| RF-04d | CRUD de mazos por jugador | decks | Integración | Pendiente |
| RF-04e | Interfaz con contador 0/60, límites y errores accionables | frontend | E2E | Pendiente |
| RF-05a | Estado persistido mínimo (tablero, manos, mazos con orden, descartes, Premios, daño, condiciones, flags) | game | Integración | Pendiente |
| RF-05b | Reconstrucción completa sin pérdida | game | Integración | Pendiente |
| RF-05c | Log inmutable con turno, jugador, acción y resultado | game | Integración | Pendiente |
| RF-06a | WebSocket bidireccional | game | Integración | En revisión (STOMP en `game` y cliente `MatchSocket` en Angular, HU-07-03a; contrato en [match-contract](match-contract.md)) |
| RF-06b | Sincronización a ambos clientes tras cada acción | game | Integración | En revisión (cada jugador recibe su vista tras cada comando, HU-07-03a; el tablero la muestra, HU-08-02a) |
| RF-06c | Notificaciones de eventos relevantes | game | E2E | En revisión (avisos por evento y un solo aviso para los recuperados, HU-08-02a) |
| RF-06d | Reconexión robusta | game | Integración | En curso (heartbeats, reconexión automática y recarga de la vista al reconectar, HU-07-03a; falta probarla de punta a punta, HU-12-02a) |
| RF-07a | Lobby: crear y unirse a partidas | frontend, game | E2E | En curso (REST para crear y unirse a una sala, HU-07-01a; lobby y espera en el frontend, HU-08-01a; E2E de Playwright contra `app` para crear la sala, unirse y los errores del código, HU-12-02a) |
| RF-07b | Tablero por zonas (oponente, jugador, Estadio, mano) | frontend | E2E | En revisión (HU-08-02a; el E2E de la partida completa, HU-12-02a, está escrito y en pausa hasta los mazos de demostración, #106) |
| RF-07c | Drag & drop (Banca, energías, Herramientas, Entrenadores con target) | frontend | E2E | Pendiente |
| RF-07d | HP, daño, energías, Herramienta, condiciones (etiquetas, ADR-022), Premios, mano rival (cantidad) | frontend | E2E | En revisión (HU-08-02a; el E2E de la partida completa, HU-12-02a, está escrito y en pausa hasta los mazos de demostración, #106) |
| RF-07e | Panel de acciones según fase y flags | frontend | E2E | En revisión (acciones de `legalActions` con su motivo, HU-08-02a; la línea de una vez por turno solo muestra la Energía) |
| RF-07f | Log de acciones visible | frontend | E2E | En revisión (registro por turno, HU-08-02a) |
| RF-07g | Notificaciones visuales | frontend | E2E | Pendiente |
| RF-07h | Habilidades usables desde el tablero | frontend, engine | E2E | Pendiente |
| RF-07i | (Opcional) Animaciones | frontend | Revisión visual | Pendiente |

## Requisitos no funcionales

| ID | Requisito | Módulo | Verificación | Estado |
|---|---|---|---|---|
| RNF-01a | Acciones de juego < 200 ms promedio | game | Histograma Prometheus + test de carga | Pendiente |
| RNF-01b | Búsqueda de cartas < 500 ms | catalog | Test de rendimiento | Pendiente |
| RNF-01c | Imágenes en formatos eficientes | frontend, Garage (S3), nginx | Revisión | Pendiente |
| RNF-02a | Convenciones Java 21, SOLID, SRP | todos | Review + checkstyle/PMD | Pendiente |
| RNF-02b | Engine aislado con 5 componentes testeables | engine | ArchUnit + cobertura | En curso (frontera verificada con ArchUnit, TT-01-05; `RuleValidator`, `TurnManager`, `DamageCalculator` y `VictoryConditionChecker` con tests; falta `StatusEffectManager`) |
| RNF-02c | Maven | build | CI | Hecho (multi-módulo con wrapper, CI por rutas: #90, #92) |
| RNF-02d | Angular 21+ estricto con guía de estilo | frontend | Lint + build | Hecho (Angular 22 con TypeScript estricto, angular-eslint, Vitest y build en el CI, TT-01-06) |
| RNF-02e | Escritorio y tablet; Chrome, Firefox, Safari, Edge | frontend | E2E multi-browser | Pendiente |
| RNF-03a | JUnit + Mockito | todos | CI | Pendiente |
| RNF-03b | JaCoCo ≥ 80% global | build | Gate de CI | Pendiente |
| RNF-03c | >90% en RuleValidator, DamageCalculator, StatusEffectManager | engine | Gate de CI | En curso (`RuleValidator` y `DamageCalculator` por encima del 90 % según JaCoCo; falta `StatusEffectManager` y el gate en CI) |
| RNF-03d | Integración: partida completa, mulligan, evolución, knockout, victoria | game | Testcontainers | Pendiente |
| RNF-03e | E2E: crear mazo, unirse a partida, ejecutar un turno | frontend | Playwright | En curso (HU-12-02a: Playwright en `frontend/e2e`, con el lobby y la sala; la partida completa espera los mazos de demostración, #106; corre cada noche y a mano, no en los PR. Crear el mazo llega con el constructor) |
| RNF-04 | Patrones State, Strategy, Chain of Responsibility, Observer, Repository, Facade (+ propios) | engine, game | Review + ADRs | En curso (Facade `GameEngine`, TT-05-02) |
| RNF-04b | Engine independiente del transporte (inversión de dependencias) | engine | ArchUnit | En curso (frontera verificada con `EngineBoundaryTest`, TT-01-05; el adaptador de `game` usa solo la API pública del engine, probado en `MatchesTests`, TT-07-01; falta el transporte) |
| RNF-05a | Sin librerías con vulnerabilidades críticas/altas | build | Dependabot + escaneo | Pendiente |
| RNF-05b | Validación de todas las acciones en backend | game | Unit + integración | En curso (cada comando pasa por el engine y un rechazo no cambia el estado, probado en `MatchesTests`; la lectura estricta de comandos en `GameJsonTests`, TT-07-01; las reglas del MVP las valida el engine; falta STOMP) |
| RNF-05c | Mano rival nunca enviada al cliente | game | Test de PlayerView | En curso (`PlayerView` solo envía la cantidad y `GameEvent.visibleTo` solo deja al rival la cantidad robada, probado en `PlayerViewTest` y `GameEventTest`, TT-05-02; las opciones de una elección solo las ve quien elige, probado en `MulliganTest`, HU-05-01; `game` publica y devuelve a cada jugador solo lo suyo, autenticado por su clave, probado en `MatchesTests` y `RoomApiTests`, TT-07-01 y HU-07-01a; falta el envío por STOMP) |
| RNF-05d | Mazo y Premios ocultos | game | Test de PlayerView | En curso (`PlayerView` solo envía cantidades, probado en `PlayerViewTest`, TT-05-02; falta el envío en `game`) |
| RNF-05e | Validación de entradas y manejo de errores | todos | Unit + integración | Pendiente |
| RNF-05f | (Opcional) JWT | auth, gateway | Integración | Pendiente |
| RNF-06 | Usabilidad: errores accionables, feedback, highlights, transiciones | frontend | E2E + revisión | Pendiente |

## Tecnologías y entregables obligatorios

| ID | Requisito | Estado |
|---|---|---|
| TEC-01 | Java 21+, Spring Boot (se usa 4.1.1, ver [ADR-001](decisions/001-stack-y-versiones.md)), Angular 21+, PostgreSQL, pokemontcg.io con caché local, WebSockets | En curso (Java 21, Boot 4.1.1 y PostgreSQL listos en el Sprint 0; Angular 22 con Node 26 en TT-01-06; MongoDB 8.0 para el catálogo en TT-03-01; caché local de pokemontcg.io con la importación de HU-03-01) |
| ENT-01 | Repositorio con README (instalación, ejecución, stack, diagrama de arquitectura) | Pendiente |
| ENT-02 | Esquema SQL con migraciones versionadas y datos semilla | Pendiente |
| ENT-03 | Documentación técnica: Swagger/OpenAPI, decisiones de diseño, manual de despliegue | Pendiente |
| ENT-04 | Reporte de cobertura JaCoCo | Pendiente |
| ENT-05 | Mazo temático 100% funcional como seed data (basado en `xy1`) | Pendiente |

## Extras de PokéDuelist

| ID | Funcionalidad | Módulo | Estado |
|---|---|---|---|
| EX-01 | API Gateway con pipeline de filtros | gateway | Pendiente |
| EX-02 | WAF (nginx + ModSecurity/OWASP CRS) | infra | Pendiente |
| EX-03 | Roles USER / MANAGER / SUPERADMIN con permisos | auth, users | Pendiente |
| EX-04 | Moderación: baneos, reportes, regalos de moneda y cartas, auditoría | moderation | Pendiente |
| EX-05 | Moneda del juego y libro mayor | economy | Pendiente |
| EX-06 | Colección, tienda y apertura de sobres | store | Pendiente |
| EX-07 | Modo de mazo libre y modo colección | decks | Pendiente |
| EX-08 | Panel de métricas (Prometheus + Grafana) | admin, infra | Pendiente |
| EX-09 | i18n español / inglés | frontend | Pendiente |
| EX-10 | 3D con Three.js (cartas, apertura de sobres, avatar) | frontend | Pendiente |
| EX-11 | Despliegue público y versionado de releases | infra | Pendiente |
| EX-12 | Expansiones adicionales y Megaevolución | catalog, engine | Pendiente |
| EX-13 | Acabados de carta por fusión de repetidas, 5 niveles, y descarte de sobrantes ([ADR-016](decisions/016-acabados-de-carta-por-fusion.md)) | store, decks, game, frontend | Pendiente |
| EX-14 | Partidas contra bots en tres niveles (fácil, medio, difícil) | game, engine | Pendiente |
| EX-15 | Amigos: lista con estado (en línea, en partida, desconectado) y chat privado | users, frontend | Pendiente |
| EX-16 | Modo rendimiento: opción en Ajustes que quita todas las animaciones | frontend | Pendiente |
| EX-17 | Arena de Ranked que se rompe en cinco etapas durante la partida | frontend | En curso (prototipo en `board-ranked.html`) |
| EX-18 | Mercado entre jugadores: venta, canje, contraofertas y subastas con «comprar ya» como techo; solo salen copias sin nivel y que ningún mazo guardado use ([ADR-023](decisions/023-mercado-entre-jugadores.md)) | market, store, frontend | Pendiente (prototipo en `market.html`) |
