---
tags: [pokeduelist, engine, diseño]
status: aceptado
updated: 2026-12-24
---

# Diseño del engine

Resultado del spike **TT-05-01** (issue #7). Define el modelo de estado, los comandos, los eventos, el contrato de `PendingChoice` y el formato del log del módulo `backend/engine`, antes de escribir código (TT-05-02 en adelante).

Fuentes: documento base (RF-01, RF-02, RF-03, RF-05, RNF-04, RNF-05), [arquitectura](architecture.md) §4 y §6, [ADR-004](decisions/004-engine-aislado.md) y [ADR-008](decisions/008-persistencia-estado-partida.md).

> **Firma del PO:** aprobado el 2026-12-23, incluidas las 9 decisiones de la [sección 13](#13-decisiones-para-el-po). En la parálisis (decisión 1) se sigue la regla oficial en lugar de la letra de RF-01e.

## 1. Alcance

**Decide:** la API del engine, la forma de `GameState`, qué comandos existen y qué valida cada uno, qué eventos emite y quién los ve, cómo se pausa una acción para pedir una elección, el orden de resolución del ataque y del procesamiento entre turnos, y el formato del log.

**No decide** (va en otras tareas):
- El catálogo de efectos carta por carta: TT-06-01 y las historias HU-06-*.
- El mapeo a tablas y JSONB: TT-07-01 y HU-07-02.
- Los tiempos límite por turno, la sala de espera y el emparejamiento: módulo `game`.
- La Megaevolución (RF-02, opcional): fuera de v1.0. El modelo deja lugar para agregarla ([sección 13](#13-decisiones-para-el-po)).

## 2. Principios

1. **Función pura.** `apply(state, command) → Result`. Sin Spring, sin I/O, sin reloj, sin estado global. TT-01-05 (ArchUnit) verifica que no dependa de frameworks ni de I/O. La prohibición del reloj y del azar sin semilla se agrega en el PR #96.
2. **Determinista.** Las mismas cartas, la misma semilla y los mismos comandos dan siempre el mismo estado. El estado del generador aleatorio es parte de `GameState`, no de un objeto externo: así, una partida recuperada de un snapshot sigue con la misma secuencia de azar.
3. **Inmutable.** `GameState` y todo lo que contiene son `record` de Java con colecciones inmutables. Cada comando aceptado devuelve un estado nuevo.
4. **El backend valida todo.** El engine rechaza cualquier comando ilegal con un código y datos para armar un mensaje accionable (RNF-06). El frontend solo muestra.
5. **Información oculta por diseño.** El estado completo nunca sale del backend: cada jugador recibe su `PlayerView` (RNF-05).
6. **Datos de cartas como entrada.** El engine recibe las definiciones de cartas por una interfaz (`CardCatalog`) y nunca llama a la API externa (RF-03f).

## 3. API pública (Facade)

```java
public interface GameEngine {
    Result start(GameSetup setup);                          // SETUP: baraja, roba, resuelve mulligans
    Result apply(GameState state, PlayerId by, Command command);
    List<ActionOption> legalActions(GameState state, PlayerId player);
    PlayerView view(GameState state, PlayerId player);
}

sealed interface Result permits Accepted, Rejected {}
record Accepted(GameState state, List<GameEvent> events) implements Result {}
record Rejected(RejectionCode code, Map<String, Object> details) implements Result {}

record GameSetup(MatchId matchId, long seed, PlayerSetup first, PlayerSetup second) {}
record PlayerSetup(PlayerId id, List<CardId> deck) {}      // 60 cartas, ya validadas por `decks`
```

- El `GameEngine` se construye con un `CardCatalog` (definiciones de `xy1` ya cargadas) y un `EffectRegistry` (efectos por carta). Ambos son inmutables y se comparten entre partidas. `CardCatalog.card(id)` devuelve un `CardDefinition`: `PokemonCard` (nombre, si es Básico, si es EX, HP, tipos, ataques, Debilidades y Resistencias), `EnergyCard` (qué Energías aporta) o `TrainerCard` (solo el nombre). Un `Attack` es nombre, costo y daño base. Todavía no hay `EffectRegistry`.
- `legalActions` alimenta el panel de acciones (RF-07e) y los resaltados de objetivos válidos (RNF-06). Cada `ActionOption` trae el comando listo para enviar o, si está bloqueado, el motivo, como el mismo `RejectionCode` que daría `apply`. Así el frontend no duplica reglas.
- `legalActions` no enumera las respuestas a una elección abierta: con varias cartas para elegir serían demasiadas. Se contestan armando `ResolveChoice` con `PlayerView.choice` (id, opciones, `min`, `max`) y `PlayerView.version`.
- `apply` exige que el comando traiga `expectedVersion` igual a `state.version()`. Si no coincide se rechaza con `STALE_VERSION`. Esto evita aplicar dos veces un clic repetido o un comando que llegó tarde. Las dos excepciones, `ChooseOpening` y `Concede`, están en §6.
- Un comando rechazado no cambia el estado ni emite eventos.
- `start` y `view` lanzan `IllegalArgumentException` ante una entrada inválida (un mazo sin ningún Pokémon Básico en `start`, o `view` para alguien que no juega la partida): es un error del que llama, no una jugada ilegal.

## 4. Modelo de estado

```mermaid
classDiagram
  class GameState {
    MatchId matchId
    long version
    MatchStatus status
    RngState rng
    PlayerState first
    PlayerState second
    Optional~TurnState~ turn
    Optional~StadiumInPlay~ stadium
    List~LingeringEffect~ effects
    List~PendingChoice~ pending
    SetupState setup
    int suddenDeathRound
    Optional~GameResult~ result
    long nextEventSeq
  }
  class PlayerState {
    PlayerId id
    List~CardInstance~ deck
    List~CardInstance~ hand
    List~CardInstance~ prizes
    List~CardInstance~ discard
    Optional~PokemonInPlay~ active
    List~PokemonInPlay~ bench
  }
  class PokemonInPlay {
    List~CardInstance~ stack
    int damageCounters
    List~CardInstance~ energy
    Optional~CardInstance~ tool
    SpecialConditions conditions
    int enteredPlayOnTurn
    int lastEvolvedOnTurn
  }
  class TurnState {
    int number
    PlayerId current
    TurnPhase phase
    TurnFlags flags
  }
  GameState --> PlayerState
  GameState --> TurnState
  PlayerState --> PokemonInPlay
```

### Piezas

| Tipo | Contenido | Notas |
|---|---|---|
| `CardInstance` | `instanceId`, `cardId` | `instanceId` es único en la partida (por ejemplo `p1-37`). Los comandos y eventos hablan de instancias, no de cartas, porque puede haber 4 copias iguales. El id no cambia al rebarajar, así que una carta mostrada en un mulligan se puede reconocer si vuelve a aparecer en público; `game` no debe enviar ids de cartas ocultas. |
| `PlayerState` | `deck` (con orden), `hand`, `prizes`, `discard`, `active`, `bench` (máx. 5) | Las seis zonas de RF-05a. Invariante: la suma de cartas de un jugador es siempre 60. |
| `PokemonInPlay` | `stack` (Básico abajo, evolución actual arriba), `damageCounters`, `energy`, `tool`, `conditions`, `enteredPlayOnTurn`, `lastEvolvedOnTurn` | El daño se guarda en contadores (1 cada 10), como pide RF-01c. |
| `SpecialConditions` | `rotation` (`NONE`, `ASLEEP`, `CONFUSED`, `PARALYZED`), `paralyzedOnTurn`, `burned`, `poisoned` | El tipo hace imposibles las combinaciones inválidas: Dormido, Confundido y Paralizado se excluyen; Quemado y Envenenado se suman (RF-01e). |
| `TurnState` | `number`, `current`, `phase`, `flags` | Vacío en `GameState` hasta que empieza el primer turno. `number` cuenta los turnos de la partida: el primer turno de cada jugador es el 1 o el 2. |
| `TurnFlags` | `energyAttached`, `supporterPlayed`, `stadiumPlayed`, `retreated`, `abilitiesUsed` (instancia + habilidad) | Los flags del turno de RF-05a. Se reinician al empezar cada turno. |
| `StadiumInPlay` | `card`, `owner` | Zona compartida (RF-02). |
| `LingeringEffect` | `source`, `kind`, `target`, `expiresAfterTurn` | Efectos que duran ("durante el próximo turno de tu rival"). Los consulta el paso 5 del ataque. |
| `SetupState` | `mulligans` por jugador | Solo se usa en `SETUP`. Que un jugador ya colocó se sabe por su Activo. La cantidad de Premios (6) pasa a ser parte del estado con la muerte súbita. |
| `RngState` | `seed`, `counter` | Estado completo del generador. Cada número al azar avanza `counter`. |
| `GameResult` | `winner` (o empate técnico), `reason` (`PRIZES`, `NO_POKEMON`, `DECK_OUT`, `CONCEDE`) | Solo en `FINISHED`. |

### Estados de la partida y fases del turno (State)

`WAITING` (esperando al segundo jugador) vive en el módulo `game`: hasta que hay dos jugadores con mazo no existe un `GameState`. El engine empieza en `SETUP`.

```mermaid
stateDiagram-v2
  [*] --> SETUP: start(GameSetup)
  SETUP --> ACTIVE: ambos colocaron y se tiró la moneda
  ACTIVE --> FINISHED: victoria, derrota o abandono
  ACTIVE --> SETUP: muerte súbita (1 Premio cada uno)
  FINISHED --> [*]

  state ACTIVE {
    [*] --> DRAW
    DRAW --> MAIN: robó (si el mazo está vacío, pierde)
    MAIN --> ATTACK: Attack
    MAIN --> BETWEEN_TURNS: EndTurn
    ATTACK --> BETWEEN_TURNS: ataque resuelto o fallido
    BETWEEN_TURNS --> DRAW: turno del rival
  }
```

- `DRAW` y `BETWEEN_TURNS` no esperan comandos: el engine las resuelve solo, salvo que haga falta una elección (por ejemplo, reemplazar un Activo derrotado por veneno).
- `ATTACK` existe mientras el ataque se resuelve. Si el ataque pide una elección, la partida queda en `ATTACK` con una `PendingChoice`.
- Cada fase es una clase que implementa `PhaseHandler` (patrón State): sabe qué comandos acepta y a qué fase pasa. `TurnManager` las encadena. Hoy solo `MAIN` acepta comandos, así que lo chequea `RuleValidator`; `PhaseHandler` llega cuando otra fase los acepte.

## 5. Preparación de la partida (RF-01a)

`start(GameSetup)` hace lo automático y deja la partida esperando las decisiones de los jugadores:

1. Crea las 120 `CardInstance`, baraja cada mazo y cada jugador roba 7.
2. **Mulligan:** mientras un jugador no tenga Básicos, muestra la mano (evento público con las cartas), baraja, vuelve a robar 7 y suma 1 a su contador. Se repite hasta que los dos tengan al menos un Básico; se resuelven primero todos los del primer jugador y después los del segundo. Cada mulligan emite `MULLIGAN_DECLARED`, `DECK_SHUFFLED` y `CARDS_DRAWN`.
3. **Robos extra:** los mulligans que los dos hacen a la vez se anulan y solo cuentan los de más ([§13](#13-decisiones-para-el-po), decisión 10). El jugador con menos mulligans recibe una `PendingChoice` `EXTRA_DRAWS`: puede robar de 0 a N cartas, con N igual a la diferencia ("puede robar", RF-01a) y con un tope: en el mazo tienen que quedar 6 cartas para los Premios. Las opciones son las cantidades `0`..`N` y se elige una. Si los dos hicieron la misma cantidad, nadie roba.
4. Cada jugador envía `ChooseOpening(active, bench)`. Las dos elecciones son simultáneas y ocultas: el rival solo ve cuántas cartas colocó.
5. Con las dos colocaciones hechas: cada jugador pone las primeras `prizeCount` cartas del mazo como Premios, se tira la moneda de quién empieza, se revelan los Pokémon y la partida pasa a `ACTIVE`, en `DRAW` del jugador que empieza.

El jugador que empieza no roba en su primer turno (RF-01b).

## 6. Comandos

Todos llevan `expectedVersion`, salvo `ChooseOpening` y `Concede`. Esos dos pueden llegar a la vez que un comando del otro jugador: los dos jugadores colocan en simultáneo (§5), y `game` envía `Concede` cuando vence un tiempo límite. Con la versión, el segundo se rechazaría aunque sea válido. No la necesitan porque se validan contra el estado actual y no se pueden aplicar dos veces: `ChooseOpening` va una sola vez por jugador (la segunda se rechaza con `OPENING_ALREADY_CHOSEN`) y después de un `Concede` la partida ya terminó (`GAME_FINISHED`).

"Quién" es el jugador que puede enviarlo; cualquier otro recibe `NOT_YOUR_TURN` o `NOT_YOUR_CHOICE`. Si hay una `PendingChoice` abierta, el único comando aceptado es su respuesta (más `Concede`), y el resto se rechaza con `CHOICE_PENDING`.

| Comando | Quién | Fase | Valida | Efecto |
|---|---|---|---|---|
| `ChooseOpening(active, bench[])` | Cada jugador, una vez | `SETUP` | Las cartas están en su mano; todas son Básicos; 1 Activo; Banca ≤ 5 | Coloca boca abajo; cuando están los dos, sigue la preparación (§5) |
| `PlaceBasic(card)` | Jugador del turno | `MAIN` | Está en su mano; es Básico (o Pokémon-EX Básico); Banca < 5 | A la Banca; `enteredPlayOnTurn` = turno actual |
| `Evolve(card, target)` | Jugador del turno | `MAIN` | `card` en su mano; evoluciona de la carta de arriba de `target`; no es el primer turno del jugador; `target` no entró en juego ni evolucionó este turno | Pone `card` arriba del stack; mantiene daño, energías y herramienta; **borra las condiciones especiales** (RF-01e) |
| `AttachEnergy(card, target)` | Jugador del turno | `MAIN` | Es una Energía en su mano; `target` es un Pokémon propio en juego; `energyAttached` es falso | Une la energía; marca `energyAttached` |
| `PlayTrainer(card, targets?)` | Jugador del turno | `MAIN` | Está en su mano; reglas del subtipo (abajo); el efecto de la carta puede jugarse (por ejemplo, hay cartas para buscar) | Ejecuta la `Strategy` del subtipo y luego el efecto de la carta |
| `Retreat(newActive, energyToDiscard[])` | Jugador del turno | `MAIN` | `retreated` es falso; el Activo no está Dormido ni Paralizado; `newActive` está en su Banca; las energías elegidas están unidas al Activo y pagan el costo de retirada | Intercambia; descarta las energías; **borra las condiciones del que se retira** (RF-01e); marca `retreated` |
| `UseAbility(pokemon, ability)` | Jugador del turno | `MAIN` | El Pokémon es propio y tiene esa Habilidad; se cumple su condición de uso; no se usó si es "una vez por turno" | Ejecuta el efecto de la Habilidad (RF-01b, RF-07h) |
| `Attack(attackIndex)` | Jugador del turno | `MAIN` | No es el primer turno del que empieza; el Activo no está Dormido ni Paralizado; tiene la energía que pide el ataque | Pasa a `ATTACK` y corre el pipeline (§8) |
| `EndTurn` | Jugador del turno | `MAIN` | — | Pasa a `BETWEEN_TURNS` (§9) |
| `ResolveChoice(choiceId, selection)` | El jugador de la `PendingChoice` | La de la elección | `choiceId` es el abierto y es del que lo envía (si no, o si no hay elección, `NOT_YOUR_CHOICE`); la selección es válida para su tipo y cantidad (§7, `INVALID_SELECTION`) | Retoma la acción pausada |
| `Concede` | Cualquiera | Cualquiera, salvo `FINISHED` | — | `FINISHED`; gana el rival con motivo `CONCEDE` |

El robo del turno no es un comando: lo hace el engine al entrar en `DRAW`.

**Reglas por subtipo de Entrenador** (cada una es una `Strategy`, como pide RNF-04):

| Subtipo | Restricción | Después de jugarla |
|---|---|---|
| Objeto | Sin límite por turno | Al descarte |
| AS TÁCTICO | Como Objeto (el límite de 1 por mazo lo valida `decks`, RF-04c) | Al descarte |
| Partidario | `supporterPlayed` es falso (también en el primer turno del que empieza, ver [§13](#13-decisiones-para-el-po)) | Al descarte; marca `supporterPlayed` |
| Estadio | `stadiumPlayed` es falso; no hay en juego un Estadio con el mismo nombre (regla oficial) | Reemplaza al Estadio anterior, que va al descarte de su dueño; marca `stadiumPlayed` |
| Herramienta | `target` es propio y no tiene Herramienta | Queda unida hasta que el Pokémon se descarte |

### Códigos de rechazo

`RejectionCode` es un enum estable: el frontend lo traduce (es/en) y usa `details` para completar el mensaje, por ejemplo "No podés atacar: te falta 1 Energía de Fuego". El engine no arma textos.

| Grupo | Códigos |
|---|---|
| Turno y estado | `NOT_YOUR_TURN`, `WRONG_PHASE`, `CHOICE_PENDING`, `NOT_YOUR_CHOICE`, `GAME_FINISHED`, `STALE_VERSION`, `OPENING_ALREADY_CHOSEN` |
| Cartas | `CARD_NOT_IN_HAND`, `NOT_A_BASIC`, `NOT_AN_ENERGY`, `NOT_A_TRAINER`, `INVALID_TARGET` |
| Límites del turno | `ENERGY_ALREADY_ATTACHED`, `SUPPORTER_ALREADY_PLAYED`, `STADIUM_ALREADY_PLAYED`, `SAME_STADIUM_IN_PLAY`, `RETREAT_ALREADY_USED`, `ABILITY_ALREADY_USED` |
| Tablero | `BENCH_FULL`, `NO_BENCH_POKEMON`, `TOOL_ALREADY_ATTACHED` |
| Evolución | `NOT_AN_EVOLUTION_OF`, `EVOLVE_ON_FIRST_TURN`, `EVOLVE_SAME_TURN_IN_PLAY` |
| Ataque y retirada | `ATTACK_ON_FIRST_TURN`, `UNKNOWN_ATTACK`, `INSUFFICIENT_ENERGY` (`details.missing`: tipos y cantidades), `BLOCKED_BY_CONDITION` (`details.condition`), `RETREAT_COST_NOT_PAID` |
| Efectos y elecciones | `EFFECT_NOT_PLAYABLE` (`details.reason`), `INVALID_SELECTION` |

## 7. `PendingChoice`

Cuando una acción necesita una decisión de un jugador (un objetivo, qué energía descartar, qué Pokémon sube a Activo), el engine **no** bloquea: guarda la elección en el estado, emite `CHOICE_REQUESTED` y devuelve `Accepted`. La partida sigue cuando llega el `ResolveChoice` correcto.

```java
record PendingChoice(
    ChoiceId id,
    PlayerId chooser,
    ChoiceKind kind,          // SELECT_POKEMON, SELECT_CARDS, SELECT_ENERGY, PROMOTE_ACTIVE, EXTRA_DRAWS, YES_NO
    ChoicePrompt prompt,      // código estable + detalles, como los rechazos
    List<ChoiceOption> options,
    int min, int max,         // cuántas opciones hay que elegir
    Continuation resume       // qué hacer con la respuesta
) {}

record Continuation(ResumePoint point, int step, Map<String, Object> context) {}
```

Hoy existen `EXTRA_DRAWS` y `PROMOTE_ACTIVE`, y el tipo ya dice qué hacer con la respuesta (después de promover, termina el turno del atacante): `PendingChoice` es `(id, chooser, kind, options, min, max)` y las opciones son textos. `prompt`, `resume`, `ChoiceOption` y el resto de los tipos llegan con la primera elección que los necesite. `CHOICE_REQUESTED` se emite cuando una elección pasa a ser la abierta.

**Reglas del contrato**
1. **Una sola abierta a la vez.** `pending` es una cola: si dos jugadores tienen que elegir (por ejemplo, los dos Activos derrotados entre turnos), primero elige el rival del jugador que acaba de jugar y después el otro ([§13](#13-decisiones-para-el-po)).
2. **La continuación son datos, no código.** `Continuation` dice en qué punto del pipeline o del efecto se pausó (`point`, `step`) y qué se acumuló hasta ahí (`context`: objetivos elegidos, resultados de moneda). Por eso una partida pausada se guarda en el snapshot y se retoma tras una caída o reconexión (RF-05b).
3. **Opciones cerradas.** `options` lista exactamente lo que se puede elegir. La respuesta se valida contra esa lista, nunca contra el tablero, así no hay atajos.
4. **Información oculta.** Si la elección muestra cartas ocultas (buscar en el mazo), las opciones solo van en la vista de `chooser`. El rival ve que hay una elección en curso y de qué tipo, no las cartas.
5. **Sin tiempo.** El engine no sabe de relojes. Si el módulo `game` aplica un tiempo límite, al vencer envía `Concede` en nombre del jugador. Esa regla es de `game`.

## 8. Ataque: los 7 pasos de RF-01c (Chain of Responsibility)

Cada paso es un `AttackStep`; el pipeline los recorre en orden y cualquiera puede cortarlo o pausarlo.

| Paso | Clase | Qué hace | Puede |
|---|---|---|---|
| 1 | `EnergyRequirementStep` | Verifica la energía del ataque (también lo valida `Attack`) | Rechazar |
| 2 | `ConfusionStep` | Si el Activo está Confundido, moneda: cruz → el ataque falla, el atacante recibe 3 contadores y el turno termina | Cortar |
| 3 | `SelectionStep` | Pide las elecciones del ataque (objetivo, energías) | Pausar (`PendingChoice`) |
| 4 | `PreAttackStep` | Requisitos del texto de la carta (monedas, condiciones) | Cortar o pausar |
| 5 | `ModifyOrCancelStep` | Efectos que modifican o cancelan el ataque (`LingeringEffect` del turno anterior del rival) | Cortar |
| 6 | `DamageStep` | Calcula y aplica el daño con `DamageCalculator` | — |
| 7 | `PostDamageStep` | Efectos posteriores: condiciones, descartes de energía, daño a la Banca, curación | Pausar |

Después del paso 7 se revisan los knockouts (§10) y la partida pasa a `BETWEEN_TURNS`. Atacar termina el turno (RF-01b). Hoy la cadena tiene los pasos 1 y 6 (ataques de solo daño); `DamageCalculator` aplica Debilidad y Resistencia sin decoradores porque todavía no hay modificadores.

**`DamageCalculator`** aplica los modificadores en el orden de RF-01c, cada uno como un decorador sobre el anterior:

```
base de la carta
→ modificadores sobre el atacante (Entrenadores, efectos activos)
→ Debilidad del defensor: ×2
→ Resistencia del defensor: −20
→ modificadores sobre el defensor
→ mínimo 0
→ contadores = daño / 10
```

Debilidad y Resistencia solo se aplican al Pokémon Activo del rival; el daño a la Banca no las usa, salvo que la carta diga otra cosa (regla oficial, [§13](#13-decisiones-para-el-po)).

## 9. Entre turnos (`StatusEffectManager`)

Al terminar el turno, en el orden fijo de RF-01e, sobre los Activos de los dos jugadores:

1. **Envenenado:** 1 contador de daño, sin moneda.
2. **Quemado:** moneda; cruz → 2 contadores de daño.
3. **Dormido:** moneda; cara → se despierta.
4. **Paralizado:** se cura si se cumple su plazo ([§13](#13-decisiones-para-el-po)).
5. **Habilidades** que se activan entre turnos.
6. **Knockouts** (§10): si hay que reemplazar Activos, se abren las `PendingChoice` `PROMOTE_ACTIVE`.
7. **Victoria** (§10).
8. Cambia el jugador, se reinician los `TurnFlags`, vencen los `LingeringEffect` y la partida pasa a `DRAW` del rival.

Las condiciones solo afectan al Activo. Se borran cuando el Pokémon se retira a la Banca o evoluciona (RF-01e).

## 10. Knockout y victoria (`VictoryConditionChecker`)

**Knockout** (RF-01d): un Pokémon queda Fuera de Combate cuando `damageCounters × 10 ≥ HP`.
1. El Pokémon y todo lo unido (energías, herramienta, cartas de evolución) van al descarte de su dueño.
2. El rival toma 1 Premio, o 2 si era Pokémon-EX. Los Premios se toman en el orden de la pila ([§13](#13-decisiones-para-el-po)).
3. Si era el Activo, su dueño elige un reemplazo de la Banca (`PROMOTE_ACTIVE`).

**Victoria** (RF-01f): después de cada knockout y al robar, se evalúa para cada jugador si ganó:
- Tomó su último Premio.
- El rival no tiene Pokémon para reemplazar a su Activo derrotado.

Si un solo jugador cumple alguna condición, gana. Si los dos la cumplen a la vez, empieza la **muerte súbita**: una partida nueva con los mismos mazos, 1 Premio cada uno y `suddenDeathRound + 1`, con la misma secuencia de azar. Se repite hasta que haya un ganador. Mientras la muerte súbita no exista (MVP), es un empate: `GameResult` sin ganador.

**Derrota por mazo vacío:** si un jugador tiene que robar al empezar su turno y su mazo está vacío, pierde. Se evalúa sola, no compite con las otras.

## 11. Eventos (Observer) y `PlayerView`

El engine devuelve una lista ordenada de `GameEvent`. El módulo `game` los convierte en mensajes de WebSocket para cada jugador (RF-06b, RF-06c).

```java
record GameEvent(long seq, int turn, Optional<PlayerId> actor, EventType type,
                 Visibility visibility, Map<String, Object> payload) {}

enum Visibility { PUBLIC, OWNER_ONLY, OWNER_FULL_OTHERS_COUNT }
```

`turn` vale 0 durante la preparación y `actor` está vacío en los eventos del sistema; en los de visibilidad `OWNER_*`, `actor` es el dueño y el constructor rechaza que falte. `game` obtiene lo que puede ver cada jugador con `GameEvent.visibleTo(player)`: devuelve vacío para el rival en `OWNER_ONLY` y le deja solo `count` en `OWNER_FULL_OTHERS_COUNT` (lista de permitidos: un dato nuevo queda oculto por defecto).

`OWNER_FULL_OTHERS_COUNT` sirve, por ejemplo, para `CARDS_DRAWN`: el que roba ve las cartas y el rival solo cuántas.

| Evento | Visibilidad | Para qué |
|---|---|---|
| `GAME_STARTED`, `COIN_FLIPPED` (motivo y resultado) | Público | Inicio y monedas visibles |
| `CARDS_DRAWN`, `PRIZE_TAKEN` | Dueño completo, rival cantidad | Robos y Premios |
| `MULLIGAN_DECLARED` (con la mano mostrada) | Público | RF-01a obliga a mostrarla |
| `OPENING_PLACED`, `POKEMON_REVEALED` | Dueño completo, rival cantidad / público | Colocación boca abajo y revelación |
| `TURN_STARTED`, `PHASE_CHANGED`, `TURN_ENDED` | Público | Inicio de turno (RF-06c) |
| `POKEMON_PLACED`, `POKEMON_EVOLVED`, `ENERGY_ATTACHED`, `TOOL_ATTACHED`, `TRAINER_PLAYED`, `STADIUM_CHANGED`, `RETREATED`, `ABILITY_USED` | Público | Acciones del turno |
| `ATTACK_DECLARED`, `ATTACK_FAILED`, `DAMAGE_DEALT` (con el desglose de modificadores) | Público | Ataque y log legible |
| `SPECIAL_CONDITION_APPLIED`, `SPECIAL_CONDITION_REMOVED`, `POKEMON_HEALED`, `CARDS_DISCARDED` | Público | Condiciones (RF-06c) |
| `KNOCKED_OUT`, `ACTIVE_PROMOTED` | Público | Knockout (RF-06c) |
| `DECK_SHUFFLED`, `DECK_SEARCHED` | Público (sin cartas) | Que el rival sepa que hubo búsqueda |
| `CHOICE_REQUESTED`, `CHOICE_RESOLVED` | Público (solo `kind`; las opciones van en la vista de quien elige) | Elecciones |
| `SUDDEN_DEATH_STARTED`, `GAME_ENDED` (ganador y motivo) | Público | Fin de partida (RF-06c) |

**`PlayerView`** es lo único que se envía al cliente (RNF-05):
- Del rival: Activo y Banca completos, cantidad de cartas en mano, mazo y Premios, el descarte completo (es público).
- Propio: la mano completa; del mazo y de los Premios, solo la cantidad (boca abajo también para el dueño).
- Durante la colocación inicial y hasta que empieza el primer turno: lo propio boca arriba, lo del rival como cantidades.
- La `PendingChoice` con sus opciones solo para quien elige. Con eso responde; no pasa por `legalActions` (§3).
- Las `ActionOption` de `legalActions` solo para el jugador del turno.

## 12. Log y reproducción

El log tiene **una entrada inmutable por cada llamada aceptada al engine** en `match_events` ([ADR-008](decisions/008-persistencia-estado-partida.md)), con turno, jugador, acción y resultado (RF-05c). Así queda registrado todo lo que pasa en la partida, como pide RF-03, también lo que el engine hace solo:

- **Entrada 0, la preparación.** La escribe `start(GameSetup)`. Guarda el `GameSetup` completo (`matchId`, semilla y los dos mazos en el orden en que llegaron) y los eventos de la preparación automática: barajadas, manos iniciales, mulligans y robos extra. No tiene jugador ni comando: el actor es el sistema.
- **Entradas 1 en adelante, los comandos.** Cada una guarda el comando y **todos los eventos que produjo**, incluido lo que el engine resolvió solo después hasta volver a esperar a un jugador: el entre turnos, el robo del turno siguiente, los knockouts, la moneda de quién empieza al terminar la colocación y una muerte súbita. Ningún evento queda fuera de una entrada.

Un ejemplo de entrada de comando:

```json
{
  "matchId": "m-01J9...",
  "seq": 42,
  "version": 42,
  "turn": 7,
  "player": "p1",
  "command": { "type": "Attack", "attackIndex": 0, "expectedVersion": 41 },
  "result": "ACCEPTED",
  "events": [
    { "seq": 118, "type": "ATTACK_DECLARED", "visibility": "PUBLIC", "payload": { "attacker": "p1-12", "attack": "Blaze Ball" } },
    { "seq": 119, "type": "DAMAGE_DEALT", "visibility": "PUBLIC", "payload": { "target": "p2-03", "base": 40, "weakness": 80, "counters": 8 } }
  ],
  "stateHash": "sha256:9f2c...",
  "recordedAt": "2027-01-10T21:14:03Z"
}
```

- `recordedAt` lo agrega `game`: el engine no tiene reloj.
- `stateHash` es el hash del estado resultante. En una reproducción se compara entrada por entrada y detecta cualquier diferencia de determinismo.
- **Reproducir una partida** = `start` con el `GameSetup` de la entrada 0 y después `apply` de los comandos de las entradas siguientes, en orden de `seq`. El `stateHash` se compara en todas las entradas, la 0 incluida. Lo prueba HU-07-07.
- Los comandos rechazados no entran en `match_events`: no cambian el estado. `game` los cuenta como métrica.

## 13. Decisiones para el PO

Casos que el documento base no define o define de forma ambigua. Donde la regla oficial es clara para la época de `xy1`, la propuesta la sigue.

| # | Tema | Propuesta |
|---|---|---|
| 1 | **Paralizado**: RF-01e dice que "se cura entre turnos al final del turno en que fue paralizado". Leído al pie de la letra, una parálisis puesta por un ataque se curaría en el mismo entre turnos y no tendría efecto. | Se cura en el entre turnos que sigue al **próximo turno de su dueño**, como en la regla oficial. Por eso `SpecialConditions` guarda `paralyzedOnTurn`. |
| 2 | **Qué Premio se toma** | En el orden de la pila. Todos están boca abajo y fueron barajados, así que elegir uno no da información. Ahorra una elección por knockout. |
| 3 | **Momento de los robos extra por mulligan** | Antes de colocar (§5), así el jugador puede poner en la Banca los Básicos que robó. El documento base no fija el momento. |
| 4 | **Dos Activos derrotados a la vez** | Primero elige reemplazo el rival del jugador que acaba de jugar y después el otro. |
| 5 | **Partidario en el primer turno** del que empieza | Se permite. El documento base solo prohíbe atacar y evolucionar en el primer turno, y en la época de `xy1` se podía jugar. La prohibición es de reglas posteriores; si se quiere adoptar, es un flag de `TrainerRule`. |
| 6 | **Estadio con el mismo nombre** que el que está en juego | No se puede jugar (regla oficial). |
| 7 | **Daño a la Banca** | Sin Debilidad ni Resistencia, salvo que la carta diga otra cosa (regla oficial). |
| 8 | **Megaevolución** (opcional en RF-02) | Fuera de v1.0. Cuando se haga: un `Evolve` sobre un Pokémon-EX que termina el turno, y 2 Premios al quedar Fuera de Combate. |
| 9 | **Muerte súbita** | Mismos mazos, nueva preparación con 1 Premio, misma secuencia de azar. |
| 10 | **Mulligan de los dos a la vez** | Se anulan: solo los mulligans que un jugador hace de más le dan robos al rival (regla oficial). Si los dos hacen la misma cantidad, nadie roba. Decidida el 2026-12-24, después de la firma de las otras 9. |

## 14. Estructura del módulo

```
com.pokeduelist.engine
├── api        GameEngine, Result, GameSetup, Command (sealed), RejectionCode
├── model      GameState, PlayerState, PokemonInPlay, SpecialConditions, TurnState, ...
├── card       CardCatalog, CardDefinition, Attack, Ability, EnergyCost
├── rules      RuleValidator, TurnManager, PhaseHandler (State), TrainerRule (Strategy por subtipo)
├── attack     AttackPipeline, AttackStep (Chain of Responsibility), DamageCalculator, DamageModifier (Decorator)
├── status     StatusEffectManager
├── victory    VictoryConditionChecker
├── effect     EffectRegistry, Effect (Strategy), piezas reutilizables (TT-06-01)
├── choice     PendingChoice, Continuation
├── event      GameEvent, EventType, Visibility
├── view       PlayerView, ActionOption
└── random     RandomSource, RngState
```

Los cinco componentes que exige el documento base (`RuleValidator`, `DamageCalculator`, `StatusEffectManager`, `VictoryConditionChecker`, `TurnManager`) son clases con nombre propio, sin dependencias entre sí más allá del modelo, para poder testearlas por separado y llegar a la cobertura del 90 % (RNF-03).

## 15. Cómo se prueba

- **Unitarios por componente**, con estados armados a mano: cada regla de las tablas de §6, §8, §9 y §10 tiene al menos un caso que pasa y uno que se rechaza.
- **Invariantes** después de cada comando en todos los tests (`GameStateInvariants`): 60 cartas por jugador, ninguna carta en dos zonas, Banca ≤ 5, a lo sumo una rotación por Pokémon, `version` creciente.
- **Reproducción dorada**: una partida fija (semilla + comandos) cuyo `stateHash` final queda guardado. Si un cambio lo altera sin querer, el test falla.
- **Integración** (HU-12-01): partida completa, mulligan múltiple, evolución, knockout y victoria, como pide RNF-03.

## 16. Próximos pasos

1. TT-05-02: `GameState`, `RandomSource` y `GameEngine` con `start` y la reproducción por semilla.
2. HU-05-01: preparación completa (§5).
3. TT-06-01: catálogo de piezas de efecto, que completa `EffectRegistry` y los `ResumePoint` de los efectos.
