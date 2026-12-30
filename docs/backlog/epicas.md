---
tags: [pokeduelist, backlog, epicas]
status: borrador
updated: 2026-12-24
---

# Épicas e historias

Formato: `ID · título · puntos · prioridad`. Los criterios de aceptación completos se escriben en refinamiento, antes de que la historia entre a un sprint (ver [Definition of Ready](../proceso/scrum.md)). Los sprints 0 a 4 están detallados en [`sprints.md`](sprints.md); allí también se indica qué historias se entregan por partes.

## EP-01 Fundaciones e infraestructura (v0.1)
- TT-01-01 · POM padre y módulos `engine`, `app`, `gateway` vacíos · 3 · Must
- TT-01-02 · docker-compose con Postgres y healthcheck (Mongo, Redis y MinIO entran con la primera tarea que los usa) · 2 · Must
- TT-01-03 · CI por rutas (build + tests por módulo) · 3 · Must
- TT-01-04 · Spike: compatibilidad de Spring Boot 4.1.1 con Modulith, springdoc, Testcontainers y JaCoCo · 2 · Must
- TT-01-05 · Chequeo de fronteras: engine sin Spring (ArchUnit) y Modulith en `app` · 3 · Must
- TT-01-06 · Esqueleto del frontend Angular con lint y test · 3 · Must
- TT-01-07 · Despliegue del esqueleto en el hosting (verificar términos del tier gratuito primero) · 5 · Should

## EP-02 Auth, usuarios y gateway (v0.3)
- HU-02-01 · Registro e inicio de sesión con emisión de JWT (RS256) y JWKS · 8 · Must
- HU-02-02 · Sesiones en Redis (`sid`), refresh rotativo y cierre de sesión (suma Redis al compose) · 5 · Must
- TT-02-01 · Gateway: pipeline de filtros (correlation id, logging, JWT, sesión, propagación de identidad) · 8 · Must
- HU-02-03 · Formato único de errores (problem+json) y catálogo de códigos · 3 · Must
- HU-02-04 · Roles USER, MANAGER, SUPERADMIN y permisos · 5 · Should
- HU-02-05 · Rate limit y bloqueo por intentos fallidos · 3 · Should
- TT-02-02 · WAF en nginx (ModSecurity + OWASP CRS, modo detección) · 5 · Should
- HU-02-06 · 2FA TOTP y recuperación de contraseña · 8 · Could

## EP-03 Catálogo e importación (v0.3)
- TT-03-01 · Modelo de carta en Mongo y mapeo del JSON de pokemontcg.io (suma MongoDB al compose) · 3 · Must
- HU-03-01 · Importación única de `xy1` (idempotente, reanudable) con imágenes a Garage S3 (suma Garage al compose, ADR-021) · 8 · Must
- HU-03-02 · Búsqueda y filtros de cartas en menos de 500 ms · 5 · Must
- TT-03-02 · Dump versionado del catálogo para reconstruir sin la API · 3 · Should
- HU-03-03 · Clasificación de cartas por nivel de efecto (1, 2, 3) · 3 · Must

## EP-04 Mazos (v0.3)
- TT-04-01 · Dos mazos de demostración para el MVP, con cartas importadas · 2 · Must
- HU-04-01 · Crear, editar, borrar y listar mazos por jugador · 5 · Must
- HU-04-02 · Validación de mazo (60 cartas, 4 copias, 1 AS TÁCTICO, 1 Básico) con Specification · 5 · Must
- HU-04-03 · Mazo inicial válido al registrarse · 3 · Must
- HU-04-04 · Modos de mazo libre y colección · 5 · Should
- HU-04-05 · Mazo temático seed con cartas jugables · 3 · Must

## EP-05 Motor de juego, núcleo (v0.2)
- TT-05-01 · Spike de diseño: modelo de estado y catálogo de comandos del engine · 5 · Must
- TT-05-02 · `GameState`, `RandomSource` con semilla y `GameEngine` (Facade) · 5 · Must
- HU-05-01 · Preparación de la partida (mano de 7, mulligan, Activo y Banca, 6 Premios, moneda) · 8 · Must
- HU-05-02 · Fase de robo y reglas de primer turno · 3 · Must
- HU-05-03 · Colocar Básicos, unir energía (1 por turno) y retirar · 5 · Must
- HU-05-04 · Evolución con restricciones · 5 · Must
- HU-05-05 · Cartas de Entrenador: Objeto, Partidario, Estadio, Herramienta, AS TÁCTICO · 8 · Must
- HU-05-06 · Pipeline de ataque (Chain of Responsibility) · 8 · Must
- HU-05-07 · `DamageCalculator`: debilidad, resistencia y modificadores · 5 · Must
- HU-05-08 · `StatusEffectManager`: las 5 condiciones, incompatibilidades y orden entre turnos · 8 · Must
- HU-05-09 · Knockout, Premios (2 si EX) y reemplazo del Activo · 5 · Must
- HU-05-10 · `VictoryConditionChecker` y muerte súbita · 5 · Must
- HU-05-11 · `PendingChoice`: decisiones del jugador a mitad de una acción · 5 · Must
- HU-05-12 · `PlayerView`: vista filtrada por jugador (mano rival, orden del mazo y Premios ocultos) · 5 · Must

## EP-06 Efectos de cartas (v0.2 a v0.4)
- TT-06-01 · Piezas de efecto reutilizables (robar, buscar, moneda, condición, curar, descartar, cambiar) · 8 · Must
- HU-06-01 · Efectos de nivel 1 (solo daño) para todas las cartas de `xy1` · 5 · Must
- HU-06-02 · Efectos de nivel 2 (moneda o condición) · 13 · Must
- HU-06-03 · Efectos de nivel 3 (especiales) del mazo seed · 13 · Must
- HU-06-04 · Habilidades (Abilities) · 8 · Must
- HU-06-05 · Resto de efectos de nivel 3 de `xy1` · 13 · Should

## EP-07 Servicio de partida y tiempo real (v0.4)
- HU-07-01 · Crear partida, lobby y emparejamiento · 5 · Must
  - Se crea y se une a una sala con un código (modo Friend); no hay lista pública de salas.
- TT-07-01 · Adaptador del engine: aplicar comando, cargar y guardar estado · 5 · Must
- TT-07-02 · Contrato de comandos, vista del jugador y mensajes · 2 · Must
- HU-07-02 · Persistencia de snapshot JSONB y log de eventos inmutable en una transacción · 8 · Must
- HU-07-03 · WebSocket con STOMP, autenticado en el handshake · 8 · Must
- HU-07-04 · Eventos a cada jugador con su vista privada · 5 · Must
- HU-07-05 · Reconexión y recuperación del estado · 5 · Must
- HU-07-06 · Observer: publicar eventos de juego (knockout, Premio, condición, fin de turno) · 3 · Must
- HU-07-07 · Reconstrucción de una partida desde el log · 5 · Should

## EP-08 Tablero y UI (v0.4)
- TT-08-01 · Rediseño visual y sistema de diseño (el anterior fue rechazado) · 8 · Must
- HU-08-01 · Lobby: crear y unirse a partidas · 5 · Must
- HU-08-02 · Tablero por zonas con datos en vivo (HP, daño, energías, condiciones, Premios); la parte HU-08-02a incluye `GET /api/cards?ids=` y `/api/cards/{id}/image`, y deja lugar para el marco de las EX (ADR-016) · 13 · Must
- HU-08-03 · Drag & drop de cartas con selección de objetivo · 13 · Must
- HU-08-04 · Panel de acciones con motivos de bloqueo · 5 · Must
- HU-08-05 · Log de acciones y notificaciones · 5 · Must
- HU-08-06 · Deck Builder con contador y errores accionables · 8 · Must
- HU-08-07 · i18n español e inglés · 3 · Should
- HU-08-08 · Tablet y navegadores (Chrome, Firefox, Safari, Edge) · 5 · Must

## EP-09 Economía y tienda (v0.5)
- HU-09-01 · Moneda, billetera y libro mayor · 8 · Should
- HU-09-02 · Colección de cartas del jugador; guarda el origen de cada copia (mazo inicial, sobre, regalo) para EP-14 · 5 · Should
- HU-09-03 · Tienda y apertura de sobres con RNG por rareza · 8 · Should
- HU-09-04 · Recompensas por partida con reglas anti-abuso · 5 · Should
- HU-09-05 · Moneda idempotente (compras sin duplicar) · 3 · Should
- TT-09-01 · Simulación de apertura de sobres para calibrar los costos de fusión · 2 · Should
- HU-09-06 · Fusión de copias sobrantes y desbloqueo de los 5 niveles, mostrados con su número ([ADR-016](../decisions/016-acabados-de-carta-por-fusion.md)) · 5 · Should
- HU-09-07 · Completar una fusión con monedas · 3 · Could
- HU-09-08 · Venta de copias sobrantes por monedas · 3 · Could
- HU-09-09 · Descartar copias sobrantes, con confirmación y sin bajar de 4 ([ADR-016](../decisions/016-acabados-de-carta-por-fusion.md)) · 2 · Could

## EP-10 Roles y moderación (v0.6)
- HU-10-01 · Reportes de usuarios (bug o trampa) · 5 · Should
- HU-10-02 · Baneo, regalo de monedas y cartas por el gestor · 8 · Should
- HU-10-03 · Registro de auditoría · 5 · Should
- HU-10-04 · Panel del superadmin con acceso a métricas · 5 · Should

## EP-11 Observabilidad y despliegue (v0.6)
- TT-11-01 · Micrometer y Prometheus con métricas propias (latencia de acciones) · 5 · Should
- TT-11-02 · Grafana con dashboards y acceso solo para SUPERADMIN · 5 · Should
- TT-11-03 · Despliegue continuo por tags y entorno de staging · 8 · Should
- TT-11-04 · Versionado de releases y CHANGELOG automático · 3 · Should

## EP-12 Calidad (transversal)
- TT-12-01 · JaCoCo con gates (80% global, 90% en componentes críticos) · 3 · Must
- HU-12-01 · Tests de integración: partida completa, mulligan, evolución, knockout y victoria · 8 · Must
- HU-12-02 · E2E con Playwright: crear mazo, unirse a partida, jugar un turno · 8 · Must
- TT-12-02 · Swagger/OpenAPI y manual de despliegue · 5 · Must

## EP-13 3D, avatar y extras (v1.x)
A estimar después de v1.0: apertura de sobres en 3D, entrenadores del tablero en 3D con respaldo en 2D ([ADR-024](../decisions/024-entrenadores-en-3d-con-respaldo-2d.md)), avatar con ítems, animaciones, chat, ranking, Megaevolución, expansiones.

- HU-13-01 · Llevar al componente de carta el diseño elegido de los 5 niveles de acabado, comprobando que el marco de las EX no tape el nombre, los HP, los ataques, las etiquetas de condición, la Herramienta ni los íconos de Energía ([ADR-016](../decisions/016-acabados-de-carta-por-fusion.md)) · a estimar · Could

**EX-14 — Partidas contra bots** · a estimar · Could
- Como jugador quiero jugar contra un bot fácil, medio o difícil para practicar sin esperar rival.
  - El bot juega en el backend con las mismas reglas y solo ve la información que vería un jugador.
  - Pendiente de decidir: si dan monedas y si avanzan misiones.

## EP-14 Mercado entre jugadores (v1.x)
EX-18, reglas en [ADR-023](../decisions/023-mercado-entre-jugadores.md). Depende de HU-09-01 y HU-09-02, y de las reservas de copias y niveles de [ADR-016](../decisions/016-acabados-de-carta-por-fusion.md). Puntos a refinar entre los dos.

- HU-14-01 · Publicar, comprar y canjear al instante, con retención · 8 · Could
  - Dada una carta publicada, cuando dos jugadores la compran a la vez, entonces solo uno la recibe y al otro no se le cobra.
  - Dada una copia con nivel de acabado o que usa un mazo guardado en modo colección, cuando se intenta publicar, canjear u ofrecer, entonces se rechaza, y si la usa un mazo se indica cuál.
- HU-14-02 · Vidriera: explorar, mis publicaciones y mis ofertas · 8 · Could
  - Dado el prototipo `market.html`, cuando se arma la pantalla, entonces cada lista se pagina en el backend.
- HU-14-03 · Contraofertas · 5 · Could
  - Dadas dos ofertas, cuando se acepta una, entonces la otra se rechaza y lo reservado vuelve a su dueño.
- HU-14-04 · Subastas · 8 · Could
  - Dada una puja en los últimos 2 minutos, cuando se acepta, entonces quedan 2 minutos; la puja superada recupera sus monedas en el momento.
  - Dada una subasta con «comprar ya», cuando una puja alcanza ese precio, entonces se cierra como compra; una puja mayor se rechaza.
- HU-14-05 · Límites contra cuentas falsas y retiro por el gestor · 3 · Could
  - Dada una carta del mazo inicial o regalada, cuando se intenta publicar, entonces se rechaza.
- HU-14-06 · Chat de la publicación, con bloqueo y reporte · 5 · Could
  - Dado un jugador bloqueado, cuando escribe, entonces el mensaje no llega.
