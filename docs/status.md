---
tags: [pokeduelist, estado]
updated: 2026-12-30
---

# Estado actual

**Fase:** Sprints 0 a 2 terminados (build, CI, diseño y base del engine, esqueleto del frontend) y prototipo visual listo. En curso: Sprint 4 (MVP); el carril A está implementado y en revisión.

## Hecho
- Análisis del documento base y de un diseño de referencia de gateway y autenticación.
- Decisiones de alcance y stack con el equipo.
- Documentos base escritos (borrador): brief, arquitectura, matriz de trazabilidad, roadmap, ADRs 001–013, `AGENTS.md`, handoff.

- Dirección visual "Arena de batalla" y prototipo de login, lobby, perfil, colección, mazos y tablero en `design/prototype/` (ver [ADR-015](decisions/015-direccion-visual-arena-de-batalla.md) y `DESIGN.md`). La anterior, "Grading slab", fue descartada.
- Tienda del prototipo (`design/prototype/store.html`), con una pestaña por tarea: sobres básico, intermedio, pro y por tipo con probabilidades por rareza; cartas sueltas, donde cada una dice cuántas copias se tienen y al tocar la elegida se abre su detalle; reversos, con el mismo selector de mazo que el lobby; y sobres guardados, cada uno con su cantidad y la probabilidad de cada rareza, más un mega opening en el que se elige cuántos de cada tipo abrir. Lo comprado cuenta como propio en la colección y los mazos. Precios y probabilidades son de ejemplo. La tienda real (EX-06) sigue pendiente.
- Amigos en el prototipo (`design/prototype/js/friends.js`): un botón en la barra lateral abre un panel con los amigos y su estado (en línea, en partida o desconectado) y, al tocar uno, su chat. Las respuestas son de ejemplo y todo queda en el navegador. No incluye agregar amigos, solicitudes ni invitar a una partida. El sistema real (EX-15) sigue pendiente.
- Mercado entre jugadores en el prototipo (`design/prototype/market.html`): vidriera con venta, canje y subastas, contraofertas, mis publicaciones, mis ofertas y chat con el vendedor. Lo publicado u ofertado sale de la colección y del saldo mientras dura. Solo salen copias sin nivel de acabado y que ningún mazo guardado use, y «comprar ya» es el techo de las pujas. Datos y respuestas de ejemplo. Reglas en [ADR-023](decisions/023-mercado-entre-jugadores.md) (aceptado); el sistema real (EX-18, épica EP-14) queda para después de la v1.0. En teléfonos angostos la barra inferior pasa a mostrar solo iconos.
- Ajustes del prototipo agrupados en General, Sonido y Animaciones, con un modo rendimiento (EX-16) que quita todas las animaciones y los fondos en movimiento. El idioma usa el mismo selector que el lobby. Falta llevarlo al frontend real.
- Colección del prototipo: la vista Grid es un scroll con todo el set y filtros fijos; la vista Binder es un álbum paginado sobre la mesa; con filtros muestra solo las cartas que coinciden, desde la primera hoja.
- Lobby del prototipo rehecho: una barra con modo, mazo y jugar; salas solo por código; partidas contra bots en tres niveles (EX-14).
- Tablero del prototipo rehecho sobre una arena animada (`board.html`), con una distribución nueva ajustada a ese fondo. Las condiciones especiales pasan a ser etiquetas y la carta ya no gira ([ADR-022](decisions/022-condiciones-como-etiquetas.md), aceptada).
- Arena de Ranked en el prototipo (`board-ranked.html`, EX-17): se rompe en cinco etapas según los turnos o los Premios tomados. Cambiar cada 4 turnos es provisorio, hasta tener partidas reales para medir.
- Prueba de los entrenadores y sus plataformas en 3D con Three.js, en el tablero del prototipo (barra **Trainers**; el 2D sigue por defecto). Solo evalúa si es viable: no adelanta el 3D del plan, que sigue en v1.x (EX-10), y el personaje es provisorio.
- Repo configurado: `.gitignore` con secretos, protección de `main` y `develop`, check de flujo de ramas.
- Tablero de GitHub cargado: milestones v0.1 a v1.0 y v1.x, labels, plantillas de issue, un issue por cada ítem del backlog (84) y el Project "PokéDuelist" con columnas, campos (Sprint, Puntos, Carril, Prioridad, Épica) e iteraciones Sprint 0 a 3. Sprints 0 a 3 asignados según el [plan de sprints](backlog/sprints.md).

- Proceso Scrum definido (sprints de 1 semana, 5 h por persona) y backlog inicial con 13 épicas: ver [`proceso/scrum.md`](proceso/scrum.md) y [`backlog/`](backlog/README.md).
- Definidos los 5 niveles de acabado de las cartas de Pokémon por fusión de repetidas: Bronce, Plata, Oro, Diamante y Ascendido. El diseño visual ya se eligió sobre una maqueta (ver [ADR-016](decisions/016-acabados-de-carta-por-fusion.md)). La maqueta no se versiona porque incluye imágenes oficiales.
- **Sprint 0** (PRs #90, #91 y #92, issues #3 a #6):
  - Build Maven multi-módulo (`engine`, `app`, `gateway`) sobre Spring Boot 4.1.1, con el wrapper verificado por checksum. Versiones compatibles en [ADR-017](decisions/017-versiones-verificadas-boot-4-1.md).
  - `infra/docker-compose.yml` con PostgreSQL para desarrollo local (puerto solo en `127.0.0.1`).
  - CI por rutas: módulos cambiados con sus dependencias y dependientes, build completo en `main`, `release/*`, pushes y cada noche sobre `develop` ([ADR-019](decisions/019-ci-modulos-con-dependencias.md)).
- Plan de sprints ajustado: compose solo con Postgres en el Sprint 0 (los otros servicios entran con la tarea que los usa), chequeo de fronteras (TT-01-05) en el Sprint 1 antes de la base del engine, y cada sprint repartido entre carril A y B.
- Diseño del engine (TT-05-01, issue #7) en [`engine-design.md`](engine-design.md): modelo de estado, comandos, `PendingChoice`, eventos y log. Aceptado: el PO aprobó las 9 decisiones de reglas de su sección 13.
- Base del engine (TT-05-02, issue #8): estado inmutable, azar con semilla (SplitMix64 propio) y fachada `GameEngine`. `start` baraja y reparte 7 cartas; el único comando es `Concede`. Mulligans, colocación, Premios y moneda quedan para HU-05-01.
- TT-01-06 (issue #10): esqueleto del frontend en `frontend/` con Angular 22, TypeScript estricto, angular-eslint y Vitest; Node fijado en `frontend/.nvmrc` (26). El CI corre `npm ci`, lint, test y build cuando cambia `frontend/` y en el modo completo. Sin diseño visual: llega con TT-08-01.
- TT-01-05 (issue #9): `EngineBoundaryTest` permite al engine depender solo de sí mismo y del JDK sin I/O, y le prohíbe leer el reloj, el azar sin semilla y el proceso. Una librería nueva en el engine hay que agregarla a la lista permitida. La parte del JDK es una lista de prohibidos y la reflexión puede saltarla.
- TT-03-01 (issue #20): módulo `catalog` en `app` con los documentos `Card` (`cards`) y `CardSet` (`sets`), el mapeo del JSON de pokemontcg.io v2 (daño separado en base y modificador, JSON original en `raw`), repositorios e índices de búsqueda (nombre, tipo de carta, tipos, subtipos y `setId` + `number` único). MongoDB 8.0 entra al compose. Probado con 12 cartas reales de `xy1` y con Mongo en Testcontainers. Sin importación ni imágenes: llegan con HU-03-01.
- HU-03-01 (issue #21): importación única de `xy1` al arrancar la app. Lee la API de pokemontcg.io con reintentos y, si sigue fallando, el repositorio público de datos; guarda las 146 cartas en Mongo y las 292 imágenes en Garage (S3). Es idempotente (una marca `COMPLETE` evita llamadas en los arranques siguientes) y reanudable (no vuelve a subir imágenes ya guardadas). Garage reemplaza a MinIO porque su imagen oficial dejó de publicarse ([ADR-021](decisions/021-almacenamiento-de-objetos-garage.md), en `propuesta`).
- HU-07-03a (issue #51, PR #128): canal en tiempo real de la partida. En `app`, STOMP en `/ws` dentro del módulo `game`: la clave del jugador en el `CONNECT`, suscripciones solo a `/user/queue/match` y `/user/queue/errors` (exactas), envíos solo a `/app/**`, comandos en `/app/matches/{id}/commands`, la vista de cada jugador en `/user/queue/match` y los rechazos solo a la conexión que mandó el comando. En Angular, `MatchSocket` (`frontend/src/app/match-socket/`) con `@stomp/rx-stomp`: regla de versión, estado de la conexión, sin cola de comandos sin conexión, reintentos de la vista y corte con una clave inválida. Lo usa el tablero (HU-08-02a).
- HU-08-02a (issue #58, PR #133): tablero básico en Angular, con todas las acciones del MVP por clics (colocación inicial, elecciones, poner Básicos, unir Energía, atacar, terminar el turno y abandonar), el motivo de cada acción bloqueada o rechazada, avisos, registro por turno y pantalla de resultado. La partida se conecta por `MatchSocket` (sin el sondeo de 2 s). En `app`, `GET /api/cards?ids=` (hasta 100) y `/api/cards/{id}/image` desde Garage. Los eventos perdidos se recuperan con `GET /api/matches/{id}?afterSeq=N`: el servidor guarda los eventos de la partida y el cliente detecta los huecos por versión. Probado con tests, con datos de ejemplo (`/dev/board`, solo en desarrollo) y con partidas completas en local contra `app`, con el catálogo importado y los mazos de demostración (#106); la partida completa también la juega la prueba E2E (HU-12-02a). Sin arrastrar, viajes de cartas, cartel de turno ni entrenadores.

## En revisión
- HU-12-02a (parte del issue #80): pruebas de punta a punta con Playwright en `frontend/e2e`, con dos navegadores contra `app` y el frontend reales. Pasan las 6 del lobby y la sala (crear, copiar el código, recargar, código equivocado, formato del código, dirección ajena). También pasa la partida completa por clics, con los mazos de demostración (#106): los dos jugadores juegan hasta que uno gana y los dos ven el resultado. Corre cada noche y a mano (`workflow_dispatch`), no en los PR; los PR solo revisan sus tipos.
- HU-08-01a (issue #57): lobby en Angular para crear una sala y unirse con el código (normalizado: mayúsculas y sin espacios). La clave del jugador se guarda por pestaña en `sessionStorage` y viaja solo en `X-Player-Key`. Mientras no exista STOMP (HU-07-03a), la pantalla de la partida consulta cada 2 s si entró el rival; el tablero (HU-08-02a) la reemplaza. De fondo, el video del modo amistoso con botón de pausa (se recuerda; con movimiento reducido queda el primer cuadro). Primeros tokens, fuentes y botones de `DESIGN.md` en `frontend/src/styles/`. Proxy de desarrollo de `/api` a `app` en el puerto 8081. Probado con un servidor que simula el contrato: las salas (#112) ya están en `develop`; falta probarlo contra `app` en ejecución, ahora que están los mazos de demostración (#106). Los textos de la interfaz están fijos en inglés: pasan por i18n (es/en, ADR-006) en HU-08-07.
- Sprint 4, carril A: mergeados el [contrato de la partida](match-contract.md) (PR #109, TT-07-02), la partida completa en el engine (PR #110, #30 parte 2, #31, #32, #35, #38 y #39), las partidas en memoria (PR #111, #49) y las salas por código con una clave por jugador (PR #112, #48) y el catálogo del engine armado desde MongoDB (PR #113, parte de #106).
- TT-04-01 (issue #106): los dos mazos de demostración. Se eligió la opción 1 del issue: solo cartas de `xy1` que el catálogo ya acepta (Básicos con ataques de solo daño y Energías), así que no cambia el engine. El anfitrión juega Planta, Fuego y Metal; el invitado, Agua, Oscuridad, Psíquico y Hada. Implementar efectos de cartas (opción 3) queda pendiente. Si alguien se une antes de que termine la importación de cartas, sigue recibiendo HTTP 500 y la sala queda esperando.
- Límites conocidos: solo existe la fase `MAIN`, sin las clases de fases (State) del diseño; el ataque aplica daño impreso, debilidad y resistencia, sin efectos; el catálogo rechaza los ataques con texto, las evoluciones y los Entrenadores, así que los mazos solo pueden tener Energías y Pokémon Básicos sin texto; las salas no expiran ni limitan intentos y las partidas terminadas no se liberan de memoria (resolver antes de publicar).
- HU-05-01, parte 1 (issue #30): mulligan y robos extra del rival (los mulligans simultáneos se anulan). `start` resuelve los mulligans y `ResolveChoice` responde `EXTRA_DRAWS`; el engine recibe un `CardCatalog`. La parte 2 se mergeó con el PR #110.
- ADR-015 queda aceptada al aprobarse el PR #82 (prototipo y ADR-018).
- Los ADR en estado `propuesta`: 008 (persistencia), 009 (STOMP), 010 (auth y gateway), 011 (modos de mazo), 012 (hosting), 013 (observabilidad), 017 (versiones verificadas), 018 (salas solo por código), 019 (CI por rutas), 020 (scroll en la grid de la colección) y 021 (Garage en lugar de MinIO).
- Aprobación de esta documentación por ambos integrantes antes de empezar a construir.
- ADR-010 suma la sesión en el navegador (cookies, rotación, CSRF y WebSocket), en `propuesta`.
- ADR-016 (acabados de carta) en `propuesta`: falta calibrar cuántas copias pide cada nivel según la rareza (TT-09-01). El aspecto de los niveles ya está elegido.

## Próximos pasos
1. Revisión y aprobación de la documentación por las dos personas del equipo.
2. Desarrollar el frontend Angular en `frontend/` tomando como base `design/prototype/` y `DESIGN.md`. El prototipo es referencia visual, no código para copiar; sus datos y reglas son de demostración.
3. Llevar la dirección visual a lo que falta: panel admin y el constructor de mazos.
4. En el frontend real quedan por conectar idioma (EX-09) y volumen: en el prototipo solo se guardan.
5. Marcar el check `CI` como obligatorio en `develop` y `main` (lo configura quien administra el repo).
6. Fijar por SHA las acciones `actions/*` del CI y pasarlas a una versión que no corra sobre Node 20 (deprecado) cuando se sume Dependabot.
7. Sprint 4 (MVP con una partida jugable en local, ver [plan de sprints](backlog/sprints.md)): falta mergear la prueba E2E (PR #134).

## Preguntas abiertas
- Nombre y propiedad del dominio/repo de PokéDuelist. Además, "Poké" es parte de una marca registrada: se mantiene el nombre elegido y el README declara que es un proyecto de fans.
- Paquete base de Java (propuesta: `com.pokeduelist`).
- Alcance exacto del código a reutilizar (auth/gateway) y de un posible WAF.
- Verificar términos vigentes del hosting gratuito.
- Estética de los entrenadores del tablero: sin definir. Las figuras del prototipo son provisorias, igual que sus plataformas (`design/prototype/img/platform-*.svg`), que se ajustan en textura y color cuando se decida.
- Partidas contra bots (EX-14): si dan monedas y si avanzan misiones.
- Login con Google: sin decidir (issue #93).
- Política de retención de logs de partida.
- Detalle de efectos de las 146 cartas de `xy1` (nivel 1/2/3) y cuáles entran en el mazo temático inicial.
- Estrategia de seguridad adicional: 2FA, recuperación de contraseña, sesiones concurrentes.
