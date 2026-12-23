---
tags: [adr]
status: propuesta
date: 2026-12-22
---

# ADR-016 — Acabados de carta por fusión de repetidas

## Contexto
Al abrir sobres se acumulan copias repetidas que hoy no sirven para nada. En modo colección ([ADR-011](011-modos-de-mazo.md)) un mazo usa hasta 4 copias con el mismo nombre, así que las demás sobran. Queremos darles un uso sin crear ventajas en la partida.

## Decisión (propuesta)
Cada carta de la colección puede subir por **cinco niveles de acabado**, en orden, fusionando sus copias sobrantes. El nivel 0 es la carta original.

**La cantidad de niveles está confirmada. Su aspecto no:** el diseño visual se define más adelante. Hasta entonces la interfaz solo indica el número de nivel.

### Reglas
- El acabado es **solo cosmético**: no cambia HP, daño, reglas ni emparejamiento. El `engine` no lo conoce.
- Solo se gastan copias por encima de la **cuarta** de esa carta. Fusionar nunca deja al jugador con menos de 4.
- El acabado pertenece a la carta del jugador, no a una copia: se aplica a todas las que tenga.
- El jugador puede mostrar cualquier nivel que ya haya desbloqueado, incluido el original.
- Las Energías Básicas no se fusionan, porque no tienen límite de copias.
- Los niveles se identifican por número (1 a 5) en datos y código, para que los nombres y el diseño puedan cambiar sin migraciones.

### Costo inicial, en copias sobrantes
| Rareza | Nivel 1 | Nivel 2 | Nivel 3 | Nivel 4 | Nivel 5 | Total |
|---|---|---|---|---|---|---|
| Comunes e infrecuentes | 1 | 2 | 3 | 4 | 5 | 15 |
| Raras | 1 | 1 | 2 | 2 | 3 | 9 |
| EX | 1 | 1 | 1 | 1 | 1 | 5 |

Son valores de partida. Se ajustan con una simulación de apertura de sobres (TT-09-01) antes de implementarlos, y viven en configuración, no en el código.

### Referencia visual (provisoria)
Se hizo una maqueta para ver cómo podría quedar. Sirve de punto de partida, **no es una especificación**:

| Nivel | Idea explorada | Movimiento |
|---|---|---|
| 1 | Marco bronce | No |
| 2 | Marco plata | No |
| 3 | Marco oro | No |
| 4 | Marco de neón magenta y naranja | Solo el resplandor |
| 5 | Marco violeta y azul con un efecto (rayos o nebulosa) | Marco, efecto y brillo sobre la carta |

También se probó que en las cartas EX, desde el nivel 4, el Pokémon sobresalga del marco. Requiere trazar a mano el contorno de cada carta (14 en `xy1`, contando las 2 Mega).

El diseño final deberá respetar esto:
- La imagen oficial no se modifica: los efectos son capas encima.
- El nivel no se distingue solo por el color.
- Nada tapa el nombre, los HP ni los ataques.
- Se respeta `prefers-reduced-motion` y se limita la cantidad de animaciones en el tablero.

### Datos y consistencia
- Módulo `store`. Tabla `card_finishes`: usuario, carta, nivel desbloqueado y nivel mostrado, con una sola fila por usuario y carta.
- La fusión descuenta copias de `owned_cards` y sube el nivel en **una transacción**, con clave de idempotencia para que un doble clic no fusione dos veces.
- El acabado viaja junto a la carta como dato de presentación. Del rival solo se envía el de cartas ya visibles, nunca el de su mano, mazo o Premios.

## Alternativas consideradas
- **Cambiar el fondo de la ilustración:** cada carta es una sola imagen, habría que recortar las 146 y modificar arte oficial.
- **Generar las cartas con herramientas de imagen o video:** deforman textos y obligan a producir y revisar cada carta en cada nivel.
- **Mejorar estadísticas al fusionar:** rompe las reglas de XY1 y premia a quien abre más sobres.
- **Consumir cualquier copia:** podría dejar inválido un mazo ya armado.

## Consecuencias
- Las repetidas tienen un uso y la tienda gana sentido a largo plazo.
- Un nivel 5 pide muchas copias: 19 de una común o 9 de una EX, contando las 4 que se conservan. Puede hacer falta otra vía además de los sobres.
- La fusión se puede construir y probar sin esperar el diseño visual.
- El diseño deberá convivir con la dirección visual que se apruebe (ADR-015, en revisión).

## Por definir
- Diseño visual y nombres de los cinco niveles (HU-13-01).
- Si se puede completar una fusión con monedas (HU-09-07) y vender copias sobrantes (HU-09-08), y a qué precio.
- Pasa a `aceptada` cuando ambos integrantes la aprueben.
