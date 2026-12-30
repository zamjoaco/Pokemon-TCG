---
tags: [pokeduelist, contrato, game, frontend]
status: aprobado
updated: 2026-12-26
---

# Contrato de la partida (MVP, Sprint 4)

Resultado de **TT-07-02** (issue #105). Define los mensajes entre el frontend y el backend para la primera partida jugable, así los dos carriles avanzan en paralelo. Amplía [engine-design.md](engine-design.md); si cambia algo de acá, se cambia en el mismo PR que el código.

> Los ids, nombres y números de las cartas de los ejemplos son ilustrativos.

**Fuera del MVP:** evolución, Entrenadores, Habilidades, condiciones especiales, retirada, muerte súbita, bots, persistencia y login.

## 1. Convenciones de JSON

| Java | JSON |
|---|---|
| `record` | Objeto con los mismos nombres de campo |
| `PlayerId`, `MatchId`, `CardId`, `InstanceId`, `ChoiceId` | **String simple** (`"p1"`), no `{"value": "p1"}` |
| `enum` | String con el nombre de la constante |
| `Optional` / `OptionalInt` vacío | `null` (el campo va siempre) |
| `List` / `Map` vacíos | `[]` / `{}` |

El engine no tiene anotaciones de Jackson (no puede depender de librerías). `app` configura la serialización: los ids como string y el discriminador `type` de `Command` (mixin o serializador propio).

**Discriminadores `type`:**
- Comandos (cliente → servidor): el nombre del record: `ChooseOpening`, `ResolveChoice`, `PlaceBasic`, `AttachEnergy`, `Attack`, `EndTurn`, `Concede`.
- Mensajes del servidor: `MATCH_UPDATE`, `REJECTED`, `ERROR`.
- Eventos: `type` es el `EventType` del evento.

**Ids:** `playerId` es `p1` (quien crea la sala) o `p2` (quien se une). Las cartas en la partida son `p1-1`…`p1-60` y `p2-1`…`p2-60`. Un Pokémon en juego se identifica con el `instanceId` de la carta de abajo de su `stack` (el Básico).

## 2. REST

La clave secreta viaja en el header `X-Player-Key`. **Nunca en la URL** (quedaría en logs). La clave identifica al jugador: ningún mensaje del cliente dice quién es.

| Método y ruta | Header | Para qué |
|---|---|---|
| `POST /api/rooms` | — | Crear sala |
| `POST /api/rooms/{code}/join` | — | Unirse con el código |
| `GET /api/matches/{matchId}?afterSeq=N` | `X-Player-Key` | Vista actual y eventos que faltan (carga inicial, recarga y huecos) |
| `GET /api/cards?ids=xy1-1,xy1-133` | — | Datos públicos de cartas del catálogo (hasta 100 ids) |
| `GET /api/cards/{id}/image?size=small\|large` | — | Imagen de una carta |

### Crear sala

`POST /api/rooms`, sin body. En el MVP el servidor asigna los mazos de demostración (TT-04-01). Respuesta `201`:

```json
{ "code": "K7M2QX", "matchId": "m-7f3a", "playerId": "p1", "key": "q9Zr4cT1-b8Xk2LmV0sJ6wEo" }
```

### Unirse

`POST /api/rooms/K7M2QX/join`, sin body. El código no distingue mayúsculas de minúsculas y se ignoran los espacios de los extremos; las respuestas lo devuelven en mayúsculas. Respuesta `200`:

```json
{ "code": "K7M2QX", "matchId": "m-7f3a", "playerId": "p2", "key": "Hn5dPq7-R2aYv9CzM1tGx3Ub" }
```

Al unirse el segundo jugador, el engine ejecuta `start` y el servidor envía el primer `MATCH_UPDATE` a cada uno. Como STOMP no reenvía mensajes anteriores, el cliente **primero se suscribe y después pide `GET /api/matches/{matchId}`**; si llegan el mensaje y la respuesta, vale la regla de versión de la sección 5.

Mientras no entra el segundo jugador, ese `GET` responde `409 MATCH_NOT_STARTED`. Es el estado normal de espera, no un fallo: el cliente ya está suscrito y espera el primer `MATCH_UPDATE`.

### Errores del servidor (`ERROR`)

Son del módulo `game`, no del engine.

```json
{ "type": "ERROR", "code": "ROOM_FULL", "details": { "code": "K7M2QX" } }
```

| `code` | HTTP | Cuándo |
|---|---|---|
| `ROOM_NOT_FOUND` | 404 | El código no existe |
| `ROOM_FULL` | 409 | La sala ya tiene dos jugadores |
| `INVALID_KEY` | 401 | Falta la clave o no es de esa partida |
| `MATCH_NOT_STARTED` | 409 | Todavía no entró el segundo jugador |
| `MALFORMED_MESSAGE` | 400 | JSON inválido, `type` desconocido o falta un campo |

### Cartas

La vista solo trae `instanceId` y `cardId`; para dibujarlas el cliente pide los datos por `cardId`. Es el catálogo público: no dice qué hay en ningún mazo. Respuesta `200` (lista; este DTO es de `app`, no del engine):

```json
[
  {
    "id": "xy1-1",
    "name": "Venusaur-EX",
    "supertype": "POKEMON",
    "subtypes": ["Basic", "EX"],
    "hp": 180,
    "types": ["Grass"],
    "attacks": [{ "name": "Poison Powder", "cost": ["Grass", "Colorless", "Colorless"], "damage": "60", "text": null }],
    "weaknesses": [{ "type": "Fire", "value": "×2" }],
    "resistances": [],
    "retreatCost": ["Colorless", "Colorless", "Colorless", "Colorless"],
    "imageUrl": "/api/cards/xy1-1/image"
  },
  {
    "id": "xy1-132",
    "name": "Grass Energy",
    "supertype": "ENERGY",
    "subtypes": ["Basic"],
    "hp": null,
    "types": [],
    "attacks": [],
    "weaknesses": [],
    "resistances": [],
    "retreatCost": [],
    "imageUrl": "/api/cards/xy1-132/image"
  }
]
```

`imageUrl` es la ruta sin query: el cliente le agrega `size`. `GET /api/cards/{id}/image?size=small|large` usa `small` por defecto (~245×342, para el tablero); `large` (~734×1024) es para el zoom. `app` transmite la imagen desde Garage con `Cache-Control: public, max-age=31536000, immutable`.

La lista de ids debe tener entre 1 y 100 valores separados por comas. Los ids desconocidos se omiten; una lista ausente, vacía, con un valor vacío o por encima del límite responde `400` con `{ "code": "INVALID_CARD_IDS", "details": {} }`. Un tamaño de imagen distinto de `small` o `large` responde `400` con `{ "code": "INVALID_IMAGE_SIZE", "details": {} }`; una carta desconocida o una imagen ausente responde `404` con `{ "code": "CARD_NOT_FOUND", "details": {} }`. Las imágenes PNG se transmiten desde Garage.

## 3. STOMP

Lo implementa HU-07-03a. Sin autenticación de usuarios: solo la clave.

| Qué | Valor |
|---|---|
| Endpoint WebSocket | `/ws` |
| Clave | Header nativo `playerKey` del frame `CONNECT`. Clave inválida: frame `ERROR` y se cierra |
| Enviar comandos | `/app/matches/{matchId}/commands` (el body es el comando) |
| Recibir la vista | `/user/queue/match` (`MATCH_UPDATE`) |
| Recibir rechazos | `/user/queue/errors` (`REJECTED` y `ERROR`) |

El servidor deriva el jugador de la clave y **solo acepta suscripciones a `/user/queue/match` y `/user/queue/errors`, comparadas exactas**. Cualquier otro destino, también un patrón o una ruta más larga, se rechaza con `ERROR` y cierra la conexión: el broker interpreta los destinos de suscripción como patrones, así que un prefijo permitiría leer las colas de otras sesiones. Así cada jugador solo recibe lo suyo.

Si un jugador abre la partida en dos pestañas con la misma clave, las dos reciben los `MATCH_UPDATE`; los `REJECTED` y `ERROR` de un comando le llegan solo a la conexión que lo mandó.

Los mensajes por STOMP no traen eventos viejos: un jugador que se suscribe tarde, o que pierde la conexión, recupera lo que le falta con `GET /api/matches/{matchId}?afterSeq=N` (§5, "Eventos perdidos").

En `/app/matches/{matchId}/commands` el servidor comprueba que `matchId` sea la partida de la clave; si no, responde un `ERROR` con código `INVALID_KEY` en `/user/queue/errors` y no aplica el comando.

`/ws` pasa por el gateway, igual que `/api`. El gateway está fuera del alcance del Sprint 4 (ver [plan de sprints](backlog/sprints.md)): en el MVP los clientes hablan directo con `app`, y `/ws` se tiene que incluir cuando se agreguen las rutas del gateway.

## 4. Comandos

`expectedVersion` es el `view.version` sobre el que se decidió; si ya cambió, se rechaza con `STALE_VERSION`. `ChooseOpening` y `Concede` no lo llevan (ver [engine-design §6](engine-design.md#6-comandos)).

**Elegir colocación inicial** (`SETUP`, una vez por jugador):
```json
{ "type": "ChooseOpening", "active": "p1-12", "bench": ["p1-3", "p1-44"] }
```

**Resolver una elección**, robos extra (la opción es la cantidad de cartas):
```json
{ "type": "ResolveChoice", "expectedVersion": 0, "choiceId": "p1-extra-draws", "selection": ["1"] }
```

**Resolver una elección**, nuevo Activo tras un knockout (la opción es el Pokémon de la Banca):
```json
{ "type": "ResolveChoice", "expectedVersion": 14, "choiceId": "p2-promote-14", "selection": ["p2-8"] }
```

**Poner un Básico en la Banca:**
```json
{ "type": "PlaceBasic", "expectedVersion": 5, "card": "p1-21" }
```

**Unir Energía:**
```json
{ "type": "AttachEnergy", "expectedVersion": 6, "card": "p1-30", "target": "p1-12" }
```

**Atacar** (`attackIndex` empieza en 0, según `attacks` de la carta del Activo):
```json
{ "type": "Attack", "expectedVersion": 7, "attackIndex": 0 }
```

**Terminar el turno:**
```json
{ "type": "EndTurn", "expectedVersion": 7 }
```

**Abandonar:**
```json
{ "type": "Concede" }
```

El robo del turno no es un comando: lo hace el engine.

## 5. `MATCH_UPDATE`: vista, acciones y eventos

Después de cada cambio, cada jugador recibe **un solo mensaje** con su vista (`PlayerView`), sus acciones (`legalActions`) y los eventos que puede ver (`GameEvent.visibleTo`). `GET /api/matches/{matchId}` devuelve lo mismo, con los eventos que faltan según `afterSeq` (ver "Eventos perdidos").

**Regla de versión:** vale para la vista, no para los eventos. El cliente solo reemplaza su vista (y sus `actions`) si el `view.version` que llega es mayor que el que ya tiene, así que la vista nunca retrocede. Cubre también la entrega fuera de orden y la carrera entre suscribirse y pedir el `GET`.

**Eventos perdidos:** los eventos se identifican por `seq` y se procesan una sola vez, en orden de `seq`.
- El servidor guarda los eventos de cada partida en memoria. `GET /api/matches/{matchId}?afterSeq=N` devuelve la vista actual y todos los eventos que ese jugador puede ver con `seq` mayor que `N`, en orden. Sin `afterSeq` devuelve todos los de la partida, así que una recarga de página arma el registro completo. `afterSeq` que no sea un entero ≥ -1 responde `400` con `MALFORMED_MESSAGE`.
- Cada comando aceptado sube `view.version` en 1 y cada jugador recibe un `MATCH_UPDATE` por versión. El cliente recuerda el último `seq` que procesó y la versión más nueva que ya tiene cubierta, por un mensaje o por un `GET`. Si llega una versión mayor que esa más 1, se perdió al menos un mensaje: pide el `GET` con su último `seq` y procesa lo que falta antes de seguir. Los huecos se detectan por versión, no por `seq`, porque un jugador puede no ver todos los eventos (`OWNER_ONLY`).
- Un evento con `seq` menor o igual al último procesado se ignora. Al conectar y al reconectar, el cliente pide el `GET` con su último `seq` (o sin `afterSeq` si todavía no tiene ninguno).
- Los eventos recuperados por el `GET` van directo al registro, sin animaciones, con un solo aviso que dice cuántos fueron y nombra los importantes (fuera de combate, Premios, fin de la partida). Solo se animan los que llegan en vivo.

Ejemplo para `p1`, en su turno, justo después de unir una Energía:

```json
{
  "type": "MATCH_UPDATE",
  "view": {
    "matchId": "m-7f3a",
    "version": 7,
    "status": "ACTIVE",
    "own": {
      "id": "p1",
      "hand": [
        { "instanceId": "p1-21", "cardId": "xy1-1" },
        { "instanceId": "p1-31", "cardId": "xy1-132" }
      ],
      "deckCount": 44,
      "prizeCount": 6,
      "discard": [],
      "active": {
        "stack": [{ "instanceId": "p1-12", "cardId": "xy1-1" }],
        "damageCounters": 0,
        "energy": [{ "instanceId": "p1-30", "cardId": "xy1-132" }],
        "tool": null,
        "conditions": { "rotation": "NONE", "paralyzedOnTurn": null, "burned": false, "poisoned": false },
        "enteredPlayOnTurn": 0,
        "lastEvolvedOnTurn": 0
      },
      "bench": []
    },
    "opponent": {
      "id": "p2",
      "handCount": 7,
      "deckCount": 45,
      "prizeCount": 6,
      "discard": [],
      "active": {
        "stack": [{ "instanceId": "p2-4", "cardId": "xy1-25" }],
        "damageCounters": 2,
        "energy": [],
        "tool": null,
        "conditions": { "rotation": "NONE", "paralyzedOnTurn": null, "burned": false, "poisoned": false },
        "enteredPlayOnTurn": 0,
        "lastEvolvedOnTurn": 0
      },
      "bench": [],
      "faceDownCount": 0
    },
    "turn": {
      "number": 3,
      "current": "p1",
      "phase": "MAIN",
      "flags": { "energyAttached": true, "supporterPlayed": false, "stadiumPlayed": false, "retreated": false }
    },
    "stadium": null,
    "choice": null,
    "result": null
  },
  "actions": [
    { "command": { "type": "PlaceBasic", "expectedVersion": 7, "card": "p1-21" }, "blockedBy": null, "details": {} },
    {
      "command": { "type": "AttachEnergy", "expectedVersion": 7, "card": "p1-31", "target": "p1-12" },
      "blockedBy": "ENERGY_ALREADY_ATTACHED",
      "details": {}
    },
    {
      "command": { "type": "Attack", "expectedVersion": 7, "attackIndex": 0 },
      "blockedBy": "INSUFFICIENT_ENERGY",
      "details": { "missing": [{ "type": "Colorless", "count": 2 }] }
    },
    { "command": { "type": "EndTurn", "expectedVersion": 7 }, "blockedBy": null, "details": {} },
    { "command": { "type": "Concede" }, "blockedBy": null, "details": {} }
  ],
  "events": [
    {
      "seq": 31,
      "turn": 3,
      "actor": "p1",
      "type": "ENERGY_ATTACHED",
      "visibility": "PUBLIC",
      "payload": { "card": { "instanceId": "p1-30", "cardId": "xy1-132" }, "target": "p1-12" }
    }
  ]
}
```

### Reglas de la vista

- Del rival nunca llegan la mano, el orden del mazo ni los Premios: solo cantidades. Del mazo y los Premios propios, también.
- En `SETUP`, el rival tiene `active: null`, `bench: []` y `faceDownCount` con lo que ya colocó (`0` = todavía no eligió). Lo propio se ve. Si la partida termina antes del primer turno (por abandono), lo del rival sigue oculto.
- `turn` es `null` hasta que empieza el primer turno. `result` es `null` hasta `FINISHED`.
- `actions`: el cliente envía `command` tal cual. Si `blockedBy` no es `null`, se muestra deshabilitada con el motivo. El que no está en su turno, o mientras hay una elección abierta, solo recibe `Concede`.
- `ChooseOpening` y `ResolveChoice` **no** vienen en `actions`: el cliente las arma. Para la colocación usa las cartas de la mano con `supertype` `POKEMON` y subtipo `Basic`; para una elección, `view.choice.details`.

### `choice`

Para quien elige, `details` trae las opciones:

```json
{
  "kind": "PROMOTE_ACTIVE",
  "details": { "id": "p2-promote-14", "chooser": "p2", "kind": "PROMOTE_ACTIVE", "options": ["p2-8", "p2-17"], "min": 1, "max": 1 }
}
```

Para el otro jugador:

```json
{ "kind": "PROMOTE_ACTIVE", "details": null }
```

`EXTRA_DRAWS` tiene la misma forma, con las cantidades como opciones:

```json
{
  "kind": "EXTRA_DRAWS",
  "details": { "id": "p1-extra-draws", "chooser": "p1", "kind": "EXTRA_DRAWS", "options": ["0", "1", "2"], "min": 1, "max": 1 }
}
```

### `turn`

`phase` es una de `DRAW`, `MAIN`, `ATTACK` o `BETWEEN_TURNS`, las fases del engine. Tras un knockout, la partida queda en `ATTACK` mientras el rival elige su nuevo Activo (`choice` con `PROMOTE_ACTIVE`).

### `result`

```json
{ "winner": "p1", "reason": "PRIZES" }
```

`reason`: `PRIZES`, `NO_POKEMON`, `DECK_OUT` o `CONCEDE`. Empate (los dos cumplen a la vez, sin muerte súbita en el MVP): `"winner": null`.

## 6. Rechazos (`REJECTED`)

Un comando rechazado no cambia el estado, no emite eventos y solo lo recibe quien lo envió. `command` es el comando tal como se envió (mismo `type` y mismos valores), así el cliente puede usarlo para asociar el rechazo con el botón que lo envió. Los mensajes `ERROR` no traen `command`. El cliente traduce `code` (es/en) y completa con `details`.

```json
{
  "type": "REJECTED",
  "code": "INSUFFICIENT_ENERGY",
  "details": { "missing": [{ "type": "Colorless", "count": 2 }] },
  "command": { "type": "Attack", "expectedVersion": 7, "attackIndex": 0 }
}
```

| `code` | Cuándo (MVP) | `details` |
|---|---|---|
| `NOT_YOUR_TURN` | El comando es del jugador del turno | — |
| `WRONG_PHASE` | Fuera de la fase o del estado que lo permite | — |
| `CHOICE_PENDING` | Hay una elección abierta | — |
| `NOT_YOUR_CHOICE` | La elección no es suya o no está abierta | — |
| `INVALID_SELECTION` | Selección fuera de las opciones o de `min`/`max`; cartas repetidas en la colocación | — |
| `GAME_FINISHED` | La partida terminó | — |
| `STALE_VERSION` | `expectedVersion` viejo | — |
| `OPENING_ALREADY_CHOSEN` | Segunda colocación | — |
| `CARD_NOT_IN_HAND` | La carta no está en su mano | — |
| `NOT_A_BASIC` | No es un Pokémon Básico | — |
| `NOT_AN_ENERGY` | No es una Energía | — |
| `INVALID_TARGET` | El objetivo no es un Pokémon propio en juego | — |
| `ENERGY_ALREADY_ATTACHED` | Ya unió Energía en el turno | — |
| `BENCH_FULL` | Más de 5 en la Banca | — |
| `ATTACK_ON_FIRST_TURN` | Primer turno del que empieza | — |
| `UNKNOWN_ATTACK` | El Activo no tiene un ataque en ese `attackIndex` | — |
| `INSUFFICIENT_ENERGY` | Falta Energía | `missing`: lista de `{type, count}` |

Los demás códigos de `RejectionCode` son de funciones fuera del MVP.

## 7. Eventos

Todos tienen la forma de `GameEvent`: `seq`, `turn` (0 en la preparación), `actor` (`null` en los del sistema), `type`, `visibility`, `payload`. Con `OWNER_FULL_OTHERS_COUNT`, el rival recibe el mismo evento con `payload` reducido a `count`.

| `type` | `visibility` | `actor` | Cuándo |
|---|---|---|---|
| `GAME_STARTED` | `PUBLIC` | — | `start` |
| `DECK_SHUFFLED` | `PUBLIC` | dueño | Barajar |
| `CARDS_DRAWN` | `OWNER_FULL_OTHERS_COUNT` | dueño | Robo |
| `MULLIGAN_DECLARED` | `PUBLIC` | dueño | Mano sin Básicos |
| `CHOICE_REQUESTED`, `CHOICE_RESOLVED` | `PUBLIC` | quien elige | Elecciones |
| `OPENING_PLACED` | `OWNER_FULL_OTHERS_COUNT` | dueño | Colocó boca abajo |
| `POKEMON_REVEALED` | `PUBLIC` | dueño | Se dan vuelta |
| `COIN_FLIPPED` | `PUBLIC` | — | Quién empieza |
| `TURN_STARTED`, `PHASE_CHANGED`, `TURN_ENDED` | `PUBLIC` | jugador del turno | Turnos |
| `POKEMON_PLACED` | `PUBLIC` | dueño | Básico a la Banca |
| `ENERGY_ATTACHED` | `PUBLIC` | dueño | Unir Energía |
| `ATTACK_DECLARED` | `PUBLIC` | atacante | Ataque |
| `DAMAGE_DEALT` | `PUBLIC` | atacante | Daño aplicado |
| `KNOCKED_OUT` | `PUBLIC` | dueño del Pokémon | Fuera de Combate |
| `PRIZE_TAKEN` | `OWNER_FULL_OTHERS_COUNT` | quien lo toma | Premios |
| `ACTIVE_PROMOTED` | `PUBLIC` | dueño | Nuevo Activo |
| `GAME_ENDED` | `PUBLIC` | quien abandonó, o `null` | Fin |

### Ejemplos

```json
[
  { "seq": 0, "turn": 0, "actor": null, "type": "GAME_STARTED", "visibility": "PUBLIC", "payload": {} },
  { "seq": 1, "turn": 0, "actor": "p1", "type": "DECK_SHUFFLED", "visibility": "PUBLIC", "payload": {} },
  { "seq": 3, "turn": 0, "actor": "p1", "type": "CARDS_DRAWN", "visibility": "OWNER_FULL_OTHERS_COUNT",
    "payload": { "cards": [{ "instanceId": "p1-12", "cardId": "xy1-1" }], "count": 1 } },
  { "seq": 4, "turn": 0, "actor": "p2", "type": "CARDS_DRAWN", "visibility": "OWNER_FULL_OTHERS_COUNT",
    "payload": { "count": 7 } },
  { "seq": 5, "turn": 0, "actor": "p2", "type": "MULLIGAN_DECLARED", "visibility": "PUBLIC",
    "payload": { "cards": [{ "instanceId": "p2-9", "cardId": "xy1-132" }] } },
  { "seq": 8, "turn": 0, "actor": "p1", "type": "CHOICE_REQUESTED", "visibility": "PUBLIC", "payload": { "kind": "EXTRA_DRAWS" } },
  { "seq": 9, "turn": 0, "actor": "p1", "type": "CHOICE_RESOLVED", "visibility": "PUBLIC", "payload": { "kind": "EXTRA_DRAWS" } },
  { "seq": 11, "turn": 0, "actor": "p1", "type": "OPENING_PLACED", "visibility": "OWNER_FULL_OTHERS_COUNT",
    "payload": { "active": { "instanceId": "p1-12", "cardId": "xy1-1" }, "bench": [], "count": 1 } },
  { "seq": 13, "turn": 0, "actor": "p1", "type": "POKEMON_REVEALED", "visibility": "PUBLIC",
    "payload": { "active": { "instanceId": "p1-12", "cardId": "xy1-1" }, "bench": [] } },
  { "seq": 15, "turn": 0, "actor": null, "type": "COIN_FLIPPED", "visibility": "PUBLIC",
    "payload": { "reason": "FIRST_PLAYER", "heads": true } },
  { "seq": 16, "turn": 1, "actor": "p1", "type": "TURN_STARTED", "visibility": "PUBLIC", "payload": {} },
  { "seq": 17, "turn": 1, "actor": "p1", "type": "PHASE_CHANGED", "visibility": "PUBLIC", "payload": { "phase": "MAIN" } },
  { "seq": 18, "turn": 1, "actor": "p1", "type": "POKEMON_PLACED", "visibility": "PUBLIC",
    "payload": { "card": { "instanceId": "p1-21", "cardId": "xy1-1" } } },
  { "seq": 31, "turn": 3, "actor": "p1", "type": "ENERGY_ATTACHED", "visibility": "PUBLIC",
    "payload": { "card": { "instanceId": "p1-30", "cardId": "xy1-132" }, "target": "p1-12" } },
  { "seq": 40, "turn": 5, "actor": "p1", "type": "ATTACK_DECLARED", "visibility": "PUBLIC",
    "payload": { "attacker": "p1-12", "attack": "Poison Powder" } },
  { "seq": 41, "turn": 5, "actor": "p1", "type": "DAMAGE_DEALT", "visibility": "PUBLIC",
    "payload": { "target": "p2-4", "base": 60, "weakness": 120, "counters": 12 } },
  { "seq": 42, "turn": 5, "actor": "p2", "type": "KNOCKED_OUT", "visibility": "PUBLIC",
    "payload": { "target": "p2-4", "cards": [{ "instanceId": "p2-4", "cardId": "xy1-25" }] } },
  { "seq": 43, "turn": 5, "actor": "p1", "type": "PRIZE_TAKEN", "visibility": "OWNER_FULL_OTHERS_COUNT",
    "payload": { "cards": [{ "instanceId": "p1-55", "cardId": "xy1-132" }], "count": 1 } },
  { "seq": 45, "turn": 5, "actor": "p2", "type": "ACTIVE_PROMOTED", "visibility": "PUBLIC", "payload": { "target": "p2-8" } },
  { "seq": 46, "turn": 5, "actor": "p1", "type": "TURN_ENDED", "visibility": "PUBLIC", "payload": {} },
  { "seq": 90, "turn": 12, "actor": null, "type": "GAME_ENDED", "visibility": "PUBLIC",
    "payload": { "winner": "p1", "reason": "PRIZES" } }
]
```

En `DAMAGE_DEALT`, `base` es el daño de la carta; `weakness` y `resistance` aparecen solo si se aplicaron, con el daño resultante de ese paso; `counters` son los contadores puestos. Un ataque sin daño no emite `DAMAGE_DEALT`. `PHASE_CHANGED` solo se emite al entrar en `MAIN`. En un empate, `GAME_ENDED` no trae `winner` y `reason` es `PRIZES` si alguno tomó su último Premio; si no, `NO_POKEMON`.

Los Premios tomados van a la mano. Después de un knockout, el turno del atacante termina (`TURN_ENDED`) recién cuando se resuelve `PROMOTE_ACTIVE`.

## 8. Qué implementa cada carril

| Parte | Tarea |
|---|---|
| Reglas de los comandos nuevos, `legalActions` y eventos | Carril A: HU-05-01 parte 2, HU-05-02, 03a, 06a, 09, 10a |
| Sala, claves, `GET /api/matches` | Carril A: HU-07-01a, TT-07-01 |
| STOMP y serialización de los mensajes | Carril B: HU-07-03a |
| `GET /api/cards?ids=` y `/api/cards/{id}/image` | Carril B: HU-08-02a |
