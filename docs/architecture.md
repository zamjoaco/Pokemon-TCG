---
tags: [pokeduelist, arquitectura]
status: borrador
updated: 2026-12-22
---

# Arquitectura — PokéDuelist

## 1. Vista general

```mermaid
flowchart LR
  B[Navegador<br/>Angular + Three.js] --> N[nginx<br/>TLS · estáticos · WAF]
  N --> G[API Gateway<br/>Spring Cloud Gateway]
  N --> GR[Grafana]
  G --> A[Monolito modular<br/>Spring Boot]
  A --> PG[(PostgreSQL)]
  A --> MG[(MongoDB)]
  A --> RD[(Redis)]
  A --> MI[(Garage S3)]
  A -. métricas .-> PR[Prometheus]
  G -. métricas .-> PR
  PR --> GR
```

- **nginx** es lo único público: termina TLS, sirve el Angular compilado, aplica el WAF (ModSecurity + reglas OWASP CRS), hace `proxy_cache` de imágenes y reenvía `/api` y `/ws` al gateway. Expone Grafana bajo autenticación ([ADR-013](decisions/013-observabilidad.md)).
- **Gateway**: única puerta hacia el backend. Autentica y propaga identidad; **no autoriza por rol** ([ADR-010](decisions/010-auth-y-gateway.md)).
- **Monolito modular**: un solo despliegue con módulos de dominio de fronteras verificadas.
- Los puertos de datos y del monolito **no se publican** fuera de la red de Docker. Eso hace confiables los headers de identidad que inyecta el gateway.

## 2. Estructura del repositorio

```
backend/engine    Java puro, sin Spring (lo impone su pom.xml)
backend/app       Monolito Spring Boot; cada paquete de primer nivel es un módulo
backend/gateway   Spring Cloud Gateway
frontend/         Angular
infra/            docker-compose, nginx, prometheus, grafana
docs/             esta documentación
```

## 3. Módulos del monolito (`backend/app`)

| Módulo | Responsabilidad | Datos propios |
|---|---|---|
| `auth` | Registro, login, emisión de JWT (RS256) y JWKS, sesiones, refresh, 2FA (más adelante) | Redis (sesiones), PG (credenciales) |
| `users` | Perfil, estado de cuenta, roles y permisos | PG |
| `catalog` | Importación única desde pokemontcg.io, consulta de cartas | MongoDB, Garage (S3) |
| `decks` | Mazos por jugador, validación (Specification), mazos semilla | PG |
| `game` | Lobby, matchmaking, orquestación de partidas, WebSocket, persistencia de estado. Usa `engine` | PG, Redis |
| `economy` | Moneda, libro mayor (ledger), recompensas | PG |
| `store` | Colección de cartas, sobres, apertura, fusión y acabados | PG |
| `market` | Venta, canje y subastas entre jugadores, posterior a la v1.0 ([ADR-023](decisions/023-mercado-entre-jugadores.md)) | PG |
| `moderation` | Reportes, baneos, regalos de moneda/cartas, auditoría | PG |
| `admin` | Métricas de negocio y accesos a paneles | PG, Prometheus |

Reglas de dependencia:
- Un módulo solo usa la **API pública** (interfaces y eventos) de otro. Nada de repositorios ajenos.
- `auth` no lee la tabla de usuarios directamente: pide a `users` por una interfaz.
- Los eventos entre módulos usan eventos de aplicación de Spring (con outbox donde importe la consistencia, p. ej. recompensas).
- Se verifica en CI con Spring Modulith (`ApplicationModules.verify()`) y ArchUnit.

## 4. El motor de juego (`backend/engine`)

Función pura: `(GameState, Command) → Result(GameState', List<GameEvent>)`, con un `RandomSource` inyectado y sembrado.

```mermaid
flowchart LR
  C[Command] --> F[GameEngine<br/>Facade]
  F --> V[RuleValidator]
  V --> P[AttackPipeline<br/>Chain of Responsibility]
  P --> D[DamageCalculator]
  P --> S[StatusEffectManager]
  F --> T[TurnManager<br/>State]
  F --> W[VictoryConditionChecker]
  F --> R[Result: estado + eventos]
```

Componentes obligatorios por el documento base: `RuleValidator`, `DamageCalculator`, `StatusEffectManager`, `VictoryConditionChecker`, `TurnManager`.

**Decisiones de diseño**
- **Determinismo:** misma semilla y mismo log de comandos ⇒ misma partida. Permite reproducir, auditar y testear.
- **Comandos (Command):** `PlaceBasic`, `Evolve`, `AttachEnergy`, `PlayTrainer`, `Retreat`, `UseAbility`, `Attack`, `EndTurn`, `ChooseTarget`, etc. Cada uno se valida y deja una entrada inmutable en el log.
- **Decisiones pendientes (`PendingChoice`):** cuando un ataque o efecto necesita que el jugador elija (objetivo, carta a descartar), el motor pausa y devuelve una elección pendiente. El siguiente comando válido es solo la respuesta.
- **Efectos de cartas:** piezas pequeñas y componibles (robar, buscar en mazo, moneda, aplicar condición, curar, descartar energía, cambiar Activo, daño a Banca…). Cada carta declara su lista de efectos en un archivo de datos (`xy1-effects`). Las que no entran en las piezas estándar implementan una `Strategy` propia. Nivel 1: solo daño; nivel 2: moneda o condición; nivel 3: efecto especial.
- **Cartas sin efecto implementado** se marcan como no jugables en el Deck Builder.
- **Fases y estados (State):** partida `WAITING → SETUP → ACTIVE → FINISHED`; turno `DRAW → MAIN → ATTACK → BETWEEN_TURNS`.
- **Resolución de ataque (Chain of Responsibility):** validación de energía → confusión → selecciones → requisitos previos → modificadores → cálculo de daño → efectos posteriores.
- **Modificadores de daño (Decorator):** debilidad, resistencia y efectos activos se apilan sobre el daño base.
- **Eventos (Observer):** el motor emite `GameEvent`; el módulo `game` los transforma en mensajes de WebSocket.
- **Vista por jugador:** el motor expone `PlayerView` que oculta la mano rival, el orden de mazo y el contenido de Premios.

## 5. Modelo de datos

### PostgreSQL (fuente de verdad)
`accounts`, `users`, `roles`, `permissions`, `role_permissions`, `decks`, `deck_cards`, `matches`, `match_players`, `match_state_snapshots` (JSONB), `match_events` (append-only), `wallets`, `ledger_entries`, `owned_cards`, `card_finishes`, `packs`, `pack_purchases`, `reports`, `moderation_actions`, `audit_log`.
Con constraints (FK, unique, check), índices por consulta real y migraciones versionadas (Flyway) con datos semilla.

### MongoDB (catálogo)
`cards` (JSON original + campos normalizados + `imageKey`), `sets`, `card_effects_meta`. Se escribe solo en la importación.

### Redis
`session:{userId}:{sid}`, lobby y colas de matchmaking, rate limit, estado caliente de partida, presencia.

### Garage (almacenamiento S3)
Servidor S3 compatible ([ADR-021](decisions/021-almacenamiento-de-objetos-garage.md)); la app usa solo la API S3 estándar.
Bucket `card-images` (grande y pequeña), `avatars`, `packs` y modelos 3D.

## 6. Persistencia del estado de partida ([ADR-008](decisions/008-persistencia-estado-partida.md))
Tras cada comando aceptado, en una sola transacción: se agrega la entrada a `match_events` y se actualiza el snapshot JSONB de `match_state_snapshots`. Al reconectar un jugador, se lee el snapshot, se arma su `PlayerView` y se le envía.

## 7. Flujos principales

**Importación del catálogo (una vez):** arranque con Mongo vacío → job lee `xy1` de pokemontcg.io → guarda JSON crudo y normalizado en Mongo → descarga imágenes a Garage (S3) → marca la importación como completa. Es idempotente y reanudable. Exporta un dump versionado.

**Login:** `POST /api/auth/login` → `auth` valida credenciales → crea `session:{userId}:{sid}` en Redis → emite access token (~10 min, RS256) + refresh rotativo → el gateway valida la firma contra el JWKS y la sesión en Redis en cada request.

**Acción de juego:** cliente `SEND /app/match/{id}/command` → el gateway valida el token en el handshake → `game` carga el estado → `GameEngine.apply()` → persiste snapshot y evento → publica a cada jugador su vista filtrada por `/user/queue/match`.

**Reconexión:** el cliente vuelve a conectarse, se re-suscribe y recibe el snapshot actual con su vista privada.

**Apertura de sobre:** `store` verifica saldo → `economy` registra el débito en el ledger con clave de idempotencia → RNG por rareza en el servidor → inserta en `owned_cards` → todo en una transacción.

**Fusión de repetidas ([ADR-016](decisions/016-acabados-de-carta-por-fusion.md)):** el jugador elige cuál de sus copias sube → `store` bloquea la fila del jugador y la carta → verifica que queden al menos 4 copias después de fusionar y que las copias a gastar no estén reservadas por un mazo de colección (la reserva es por mazo y se toma el máximo) → descuenta las sobrantes de `owned_cards` → crea o actualiza la fila de esa copia en `card_finishes` (una por copia con nivel) → publica `CardCopyUpgraded`, que `decks` atiende en la misma transacción: actualiza `deck_cards` si las normales que quedan ya no alcanzan para algún mazo de colección y refresca la reserva de ese mazo → todo en una transacción, con clave de idempotencia. El acabado es cosmético: el `engine` no lo conoce.

**Descarte de sobrantes (ADR-016):** el jugador confirma → `store` bloquea la fila del jugador y la carta → verifica que queden al menos 4 copias y que las que se descartan no estén reservadas por un mazo de colección → descuenta de `owned_cards` → en una transacción, con clave de idempotencia. La Energía básica es ilimitada y no se descarta.

## 8. Seguridad
- Pipeline del gateway: correlation id → logging → guard de ruta pública/privada → validación del JWT (firma, expiración, emisor) → sesión en Redis → estado de cuenta → rate limit → propagación de identidad (se eliminan headers `X-*` entrantes y se inyectan los propios).
- Errores con un único formato (`ProblemWriter` / problem+json) y catálogo de códigos.
- Autorización por permisos en el monolito (`@PreAuthorize`); el gateway no decide por rol.
- WAF en nginx. Rate limit y bloqueo por intentos fallidos en `auth`.
- Mano del rival, orden del mazo y Premios nunca viajan al cliente.
- Dependencias revisadas (Dependabot, CodeQL, escaneo de imágenes).

## 9. Observabilidad
Micrometer → Prometheus → Grafana. Métricas propias: partidas activas, latencia de acciones (histograma, evidencia del RNF de 200 ms), errores por módulo, sobres abiertos, tamaño de lobby. Logs estructurados con correlation id.

## 10. Entornos y despliegue
- **Local:** `docker compose up` levanta todo el stack.
- **Staging:** despliega `develop`. **Producción:** despliega tags `vX.Y.Z`.
- Imágenes versionadas en GHCR. Hosting en tier gratuito ([ADR-012](decisions/012-hosting-tier-gratuita.md)).

## 11. Escalabilidad (camino documentado)
El monolito es sin estado: el estado de partida está fuera de la JVM. Para escalar horizontalmente: afinidad de partida a una instancia o estado en Redis, un broker (Redis/RabbitMQ) como relay de STOMP, y extracción de módulos con fronteras ya limpias. Se construye cuando la métrica lo pida.
