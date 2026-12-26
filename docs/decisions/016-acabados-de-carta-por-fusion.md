---
tags: [adr]
status: propuesta
date: 2026-12-22
---

# ADR-016 — Acabados de carta por fusión de repetidas

## Contexto
Al abrir sobres se acumulan copias repetidas que hoy no sirven para nada. En modo colección ([ADR-011](011-modos-de-mazo.md)) un mazo usa hasta 4 copias con el mismo nombre, así que las demás sobran. Queremos darles un uso sin crear ventajas en la partida.

## Decisión (propuesta)
Cada copia de una carta **de Pokémon** de la colección puede subir por **cinco niveles de acabado**, en orden, fusionando sus copias sobrantes. El nivel 0 es la carta original.

**La cantidad de niveles está confirmada, y su aspecto ya se eligió sobre una maqueta** (ver [Diseño visual](#diseño-visual)). Hasta que se implemente, la interfaz solo indica el número de nivel.

### Reglas
- El acabado es **solo cosmético**: no cambia HP, daño, reglas ni emparejamiento. El `engine` no lo conoce.
- Solo se gastan copias por encima de la **cuarta** de esa carta. Fusionar nunca deja al jugador con menos de 4. Con exactamente 4 copias no se puede fusionar: hace falta al menos una sobrante. Así, un mazo guardado nunca pierde cartas por una fusión.
- **El nivel es de cada copia.** Al fusionar, el jugador elige cuál de las 4 copias que conserva sube de nivel; las otras no cambian. Puede tener, por ejemplo, un Pikachu Oro y tres originales. Para subir las 4 hay que fusionar para cada una.
- **Cada nivel desbloqueado es un ítem distinto en la colección.** Las copias de una carta se agrupan por el nivel que desbloquearon, no por el que muestran, así que una copia mejorada nunca cae entre las sobrantes. Las que no tienen nivel, sobrantes incluidas, forman el ítem de la versión normal. Si las 4 copias tienen niveles diferentes, la carta ocupa hasta 5 ítems: uno por cada copia y otro con las sobrantes.
- Al armar el mazo se elige de qué ítem sale cada copia. El límite de 4 con el mismo nombre se cuenta sumando todos los ítems.
- En cada copia, el jugador puede mostrar cualquier nivel que esa copia ya haya desbloqueado, incluido el original. Cambiar lo que muestra no la cambia de ítem.
- **Solo se fusionan las cartas de Pokémon** (120 de las 146 de `xy1`). Las de Entrenador y las de Energía, básicas o especiales, no tienen niveles ni marco.
- **La Energía básica es ilimitada:** todo jugador la tiene sin contarla como copias, así que no se compra, no se fusiona ni se descarta, y un mazo puede llevar las que quiera.
- Las copias sobrantes de cualquier otra carta, de Pokémon o no, **se pueden descartar**. Descartar es opcional y definitivo, así que se pide confirmación. Igual que la fusión, nunca deja al jugador con menos de 4 copias.
- **Fusionar no es obligatorio.** Las sobrantes de un Pokémon se pueden descartar directamente, aunque alcancen para subir de nivel y sin haberlo fusionado antes. Descartar sobrantes no cambia el nivel de las copias que se conservan.
- Los niveles se identifican por número (1 a 5) en datos y código, para que los nombres y el diseño puedan cambiar sin migraciones. El jugador ve estos nombres: **Bronce, Plata, Oro, Diamante y Ascendido**.

### Costo por nivel
Subir una copia un nivel pide una cantidad de copias sobrantes de la misma carta, que **depende del nivel y de la rareza**. Las cantidades están [por definir](#por-definir) y viven en configuración, no en el código.

### Diseño visual
Elegido sobre una maqueta. Falta llevarlo al componente de carta (HU-13-01).

| Nivel | Marco | Movimiento |
|---|---|---|
| 1 | Bronce liso | No |
| 2 | Plata lisa | No |
| 3 | Oro liso | No |
| 4 | Diamante, en aguamarina claro | Un brillo leve que recorre el marco |
| 5 | Ascendido, propio de cada carta: por tipo de energía o, en las EX, por Pokémon | Marco animado y una franja de luz sobre la carta |

**Nivel 5 de las cartas que no son EX (106).** Un marco por tipo de energía: un material oscuro y quieto, con luz del color del tipo que se mueve despacio por dentro. Nada sobresale del marco.

| Tipo | Marco |
|---|---|
| Planta | Raíces retorcidas con savia encendida |
| Fuego | Lava bajo una costra negra |
| Agua | Agua negra con corrientes turquesa |
| Rayo | Ámbar recorrido por rayos |
| Psíquico | Ondas violetas deformadas |
| Lucha | Roca partida por una onda de choque |
| Oscuridad | Humo negro y violeta |
| Metal | Placas de acero con un reflejo frío |
| Hada | Granate tallado en facetas |
| Incoloro | Pizarra con ráfagas de viento |

**Nivel 5 de las EX (14).** Un marco por Pokémon, que muestra su poder. Lo comparten la versión normal y la de arte completo; las Mega tienen el suyo.

| Pokémon | Marco |
|---|---|
| Venusaur | Corteza oscura que carga y descarga un rayo solar |
| M Venusaur | Zarzas con energía tóxica y niebla venenosa |
| Blastoise | Agua profunda con olas y espuma |
| M Blastoise | Burbujas a presión que revientan en cadena |
| Emolga | Metal negro quemado con descargas |
| Yveltal | Piedra negra partida, humo rojo y brasas |
| Skarmory | Cuchillas de acero con un tajo al rojo |
| Xerneas | Gema que se agrieta al cargar energía |

Reglas del diseño:
- La imagen oficial no se modifica: los efectos son capas encima. Las puntas que la carta corta en el borde se completan con dibujo propio, fuera de la carta.
- **Solo en las EX y solo en el nivel 5**, el Pokémon sobresale del marco. Requiere un recorte por carta, ya probado en las 14.
- En las EX el marco va por fuera de la carta, porque su ilustración llega hasta el borde. En las demás va por dentro y cubre el borde amarillo impreso. Una EX con marco, en cualquiera de los cinco niveles, ocupa cerca de un 9% más de ancho y un 6% más de alto. En el nivel 5, lo que sobresale del marco necesita además un poco más de espacio alrededor. La colección y el tablero deben contemplarlo.
- La franja de luz del nivel 5 pasa por encima de toda la carta, incluido lo que sobresale. No se usa brillo holográfico.
- El nivel no se distingue solo por el color: lleva una gema por nivel.
- Los acabados son estéticos: no dicen nada del estado de la partida. Las condiciones especiales se muestran como etiquetas ([ADR-022](022-condiciones-como-etiquetas.md)), y ese ADR solo prohíbe efectos que indiquen un estado. Por eso la franja de luz y el marco pueden ir sobre la carta, siempre que no tapen el nombre, los HP, los ataques, las etiquetas de condición ni la Herramienta.
- Un Pokémon EX sin marco propio, por ejemplo de otra expansión, usa un marco genérico de nivel 5.

Rendimiento:
- En el tablero solo se anima el Pokémon Activo y en la colección, la carta bajo el mouse. En la maqueta, diez cartas de nivel 5 animadas a la vez bajaron de 60 a 29 cuadros por segundo en una PC.
- Los recortes y las texturas quietas se guardan como imágenes (WebP), no se calculan en el navegador.
- Se respeta `prefers-reduced-motion`: el marco se muestra quieto.
- No hay destellos en toda la carta, por las personas fotosensibles.

### Datos y consistencia
- Módulo `store`. Tabla `card_finishes`: una fila por cada copia con nivel, con identificador propio, usuario, carta, nivel desbloqueado y nivel mostrado. Hasta 4 filas por usuario y carta; las copias originales no tienen fila.
- La fusión recibe la copia elegida, descuenta las sobrantes de `owned_cards` y sube el nivel de esa copia en **una transacción**, con clave de idempotencia para que un doble clic no fusione dos veces.
- `deck_cards` (módulo `decks`) guarda qué copias con nivel usa el mazo. `store` no escribe en esa tabla: al subir una copia publica el evento de aplicación `CardCopyUpgraded`, y `decks` lo atiende con un listener síncrono dentro de la misma transacción de la fusión. Si la copia era una normal que un mazo necesita, el mazo pasa a usar esa misma copia con su nivel nuevo y no queda inválido; si algo falla, no se aplica nada. Es un evento y no una llamada porque `decks` ya depende de `store` para saber qué copias tiene el jugador, y una llamada en sentido contrario formaría un ciclo entre módulos.
- Descartar también descuenta de `owned_cards` en una transacción y con clave de idempotencia. El servidor valida el mínimo de 4.
- El acabado viaja junto a la carta como dato de presentación. Del rival solo se envía el de cartas ya visibles, nunca el de su mano, mazo o Premios.

## Alternativas consideradas
- **Cambiar el fondo de la ilustración:** cada carta es una sola imagen, habría que recortar las 146 y modificar arte oficial.
- **Generar las cartas con herramientas de imagen o video:** deforman textos y obligan a producir y revisar cada carta en cada nivel.
- **Mejorar estadísticas al fusionar:** rompe las reglas de XY1 y premia a quien abre más sobres.
- **Consumir cualquier copia:** podría dejar inválido un mazo ya armado.
- **Un mismo marco de nivel 5 para todas las cartas:** quedaba genérico y muy parecido al nivel 4.
- **Fusionar también Entrenador y Energía:** los niveles quedan como algo propio de los Pokémon, y las Energías Básicas no tienen límite de copias.

## Consecuencias
- Las repetidas de Pokémon tienen un uso y la tienda gana sentido a largo plazo.
- Llegar al nivel 5 puede pedir muchas copias, según las cantidades que se definan. Llevar las 4 copias a ese nivel cuesta cuatro veces lo que cuesta una. Puede hacer falta otra vía además de los sobres.
- La fusión se puede construir y probar sin esperar el diseño visual.
- Las sobrantes de Entrenador y de Energía especial solo se pueden conservar o descartar.
- Cada expansión nueva pide un marco y un recorte por cada Pokémon EX. Las demás cartas ya quedan cubiertas por su tipo, salvo Dragón, que `xy1` no trae.
- El diseño debe convivir con la dirección visual aprobada ([ADR-015](015-direccion-visual-arena-de-batalla.md)).

## Por definir
- **Cuántas copias hacen falta para pasar de cada nivel al siguiente, según la rareza.** Se deciden con una simulación de apertura de sobres (TT-09-01). La tabla de abajo es solo un punto de partida para esa simulación.
- Pruebas del diseño en un celular (HU-13-01).
- Si se puede completar una fusión con monedas (HU-09-07) y vender copias sobrantes (HU-09-08), y a qué precio.
- Pasa a `aceptada` cuando ambos integrantes la aprueben.

Punto de partida para la simulación, en copias sobrantes (sin aprobar):

| Rareza | Nivel 1 | Nivel 2 | Nivel 3 | Nivel 4 | Nivel 5 | Total |
|---|---|---|---|---|---|---|
| Comunes e infrecuentes | 1 | 2 | 3 | 4 | 5 | 15 |
| Raras | 1 | 1 | 2 | 2 | 3 | 9 |
| EX | 1 | 1 | 1 | 1 | 1 | 5 |
