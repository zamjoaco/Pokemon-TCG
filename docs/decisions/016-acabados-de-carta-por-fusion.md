---
tags: [adr]
status: propuesta
date: 2026-12-22
---

# ADR-016 — Acabados de carta por fusión de repetidas

## Contexto
Al abrir sobres se acumulan copias repetidas que hoy no sirven para nada. En modo colección ([ADR-011](011-modos-de-mazo.md)) un mazo usa hasta 4 copias con el mismo nombre, así que las demás sobran. Queremos darles un uso sin crear ventajas en la partida.

## Decisión (propuesta)
Fusionar copias sobrantes desbloquea un **acabado visual** para esa carta. Hay cinco niveles, que se desbloquean en orden.

| Nivel | Acabado | Identificador | Aspecto | Movimiento |
|---|---|---|---|---|
| 0 | Original | `NONE` | La carta tal como viene del catálogo | No |
| 1 | Bronce | `BRONZE` | Marco metálico cobrizo | No |
| 2 | Plata | `SILVER` | Marco metálico claro | No |
| 3 | Oro | `GOLD` | Marco metálico dorado | No |
| 4 | Plasma | `PLASMA` | Marco de neón magenta y naranja | Solo el resplandor, que gira alrededor del marco |
| 5 | Cósmico | `COSMIC` | Marco violeta y azul con un efecto, resplandor y brillo sobre la carta | Marco, efecto, brillo y entrada |

### Reglas
- El acabado es **solo cosmético**: no cambia HP, daño, reglas ni emparejamiento. El `engine` no lo conoce.
- Solo se gastan copias por encima de la **cuarta** de esa carta. Fusionar nunca deja al jugador con menos de 4.
- El acabado pertenece a la carta del jugador, no a una copia: se aplica a todas las que tenga.
- El jugador puede mostrar cualquier nivel que ya haya desbloqueado, incluido el original.
- Las Energías Básicas no se fusionan, porque no tienen límite de copias.
- Los marcos son los mismos para todas las cartas, sin importar su tipo de energía.

### Costo inicial, en copias sobrantes
| Rareza | Nivel 1 | Nivel 2 | Nivel 3 | Nivel 4 | Nivel 5 | Total |
|---|---|---|---|---|---|---|
| Comunes e infrecuentes | 1 | 2 | 3 | 4 | 5 | 15 |
| Raras | 1 | 1 | 2 | 2 | 3 | 9 |
| EX | 1 | 1 | 1 | 1 | 1 | 5 |

Son valores de partida. Se ajustan con una simulación de apertura de sobres (TT-09-01) antes de implementarlos, y viven en configuración, no en el código.

### Presentación
- Todo son capas de CSS y SVG sobre la imagen oficial, que **no se modifica**. No se generan imágenes por nivel.
- Unas gemas en el borde inferior indican el nivel, para no depender solo del color.
- **Cartas EX, niveles 4 y 5:** el Pokémon sobresale del marco. Cada carta necesita su contorno trazado a mano; si no lo tiene, se muestra el marco sin recorte. En `xy1` son 14 cartas, contando las 2 Mega. Lo recortado no debe tapar el nombre, los HP ni los ataques.
- Con `prefers-reduced-motion` no hay movimiento. En el tablero, las animaciones se limitan al Pokémon Activo.
- La inclinación al pasar el mouse es decorativa: ninguna acción depende de ella.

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
- Trazar contornos es trabajo manual y se repite con cada expansión.
- Los marcos deben convivir con la dirección visual que se apruebe (ADR-015, en revisión).

## Por definir
- Efecto del nivel 5: **rayos** (recomendado, se distingue mejor en tamaño chico) o **nebulosa**.
- Si se puede completar una fusión con monedas (HU-09-08) y vender copias sobrantes (HU-09-09), y a qué precio.
- Pasa a `aceptada` cuando ambos integrantes la aprueben.
