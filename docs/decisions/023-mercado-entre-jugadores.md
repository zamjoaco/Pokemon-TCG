---
tags: [adr]
status: aceptada
date: 2026-12-26
---

# ADR-023 — Mercado entre jugadores

## Contexto
La tienda (EX-06) vende del juego al jugador. Falta que dos jugadores que no son amigos puedan intercambiar cartas, por otras cartas o por monedas, sin tener que estar conectados a la vez (EX-18). También le da otro uso a las copias repetidas, además de la fusión ([ADR-016](016-acabados-de-carta-por-fusion.md)).

## Decisión

Aprobada por los dos integrantes como base. Los números y lo que figura en «Por definir» se refinan más adelante; cambiar una regla de este ADR se hace con un ADR nuevo que lo reemplace.

### Publicaciones
- Una publicación tiene **una sola carta** con su cantidad. El precio es por el lote completo; no hay compras parciales.
- Tres modalidades: **venta** (pide monedas), **canje** (pide una carta concreta) y **subasta** (solo monedas).
- Venta y canje se pueden aceptar al instante y admiten **contraofertas** con monedas, cartas (hasta 3) o ambas.
- Las subastas admiten **pujas**, no contraofertas.
- **No se puede publicar, canjear ni ofrecer una copia que use un mazo guardado**: es la misma regla que la de la fusión y el descarte ([ADR-016](016-acabados-de-carta-por-fusion.md)). Reservan copias los mazos del modo colección ([ADR-011](011-modos-de-mazo.md)); los del modo libre usan cartas sin tenerlas. Como las copias se comparten entre mazos, se reserva lo que usa el mazo que más usa, no la suma. Si no quedan copias libres, se rechaza y la interfaz dice qué mazo las usa. Así el mercado nunca deja un mazo guardado incompleto.
- Un chat atado a la publicación permite preguntar. El chat no mueve nada: solo una oferta aceptada lo hace.

### Retención
- Publicar saca la carta de la colección disponible. Ofertar o pujar reserva las monedas o cartas.
- Al cancelar, vencer, rechazar o ser superado, lo reservado vuelve **en el momento**.
- Cada intercambio es **una sola transacción** en PostgreSQL, con clave de idempotencia y control de versión sobre la publicación.

### Subastas
- Duración a elección: 1, 12, 24 o 48 horas. Precio inicial y, opcional, «comprar ya».
- Incremento mínimo: el mayor entre 10 monedas y el 5 % de la puja actual, redondeado a decenas.
- Una puja en los últimos 2 minutos deja el reloj en 2 minutos.
- **«Comprar ya» es un techo:** ninguna puja puede superarlo. Una puja que lo alcanza cierra la subasta como compra a ese precio. Cuando la puja mínima lo superaría, solo queda «comprar ya».
- Manda la hora del servidor: una puja fuera de plazo se rechaza aunque el cierre todavía no haya corrido.
- Una tarea programada cierra las vencidas. Es idempotente y vuelve a leer en cada pasada, así que un reinicio no pierde cierres. Se expone como métrica la antigüedad de la subasta vencida sin cerrar (EX-08).
- Con al menos una puja, el vendedor no puede cancelar.

### Cartas, abuso y moderación
- No se pueden tradear las Energías Básicas, las cartas del mazo inicial ni las regaladas. Por eso la colección guarda **el origen de cada copia** (HU-09-02).
- **Solo se publican u ofrecen copias sin nivel de acabado** (el nivel es de cada copia, ADR-016). La carta llega en nivel 0 y nadie pierde un nivel: las copias con nivel no salen de la colección.
- Comisión del 5 % sobre las monedas que recibe el vendedor. Hasta 10 publicaciones activas. Se pide una cantidad mínima de partidas jugadas antes de usar el mercado.
- El gestor puede retirar una publicación y ve el historial (auditoría, EX-04). Si se banea a un jugador, sus publicaciones se retiran y lo reservado vuelve a cada dueño. Si ese jugador lideraba una subasta, su puja se quita y la subasta sigue sin líder desde el precio inicial.

### Módulo y datos
- Módulo nuevo `market`. Pide a `economy` reservar, liberar y transferir monedas, y a `store` lo mismo con cartas, por sus interfaces públicas.
- **Qué copias pueden salir lo comprueba `store`**, que ya tiene las filas de `card_finishes` y la reserva de copias que le informa `decks` (ADR-016). `market` solo le pide retener copias de una carta, y `store` rechaza las que tienen nivel o están reservadas e indica qué mazos las usan. `market` no conoce a `decks`: `market` y `decks` dependen de `store`, y no hay ciclo. La retención bloquea lo mismo que guardar un mazo o fusionar, para que dos operaciones a la vez no usen la misma copia.
- Tablas: `market_listings`, `market_offers`, `market_offer_cards`, `market_bids`.

Los números (comisión, incrementos, duraciones, límites) son valores iniciales y viven en configuración.

## Alternativas consideradas
- **Meterlo en `store`:** mezcla la venta del juego al jugador con intercambios entre jugadores, que tienen retenciones, plazos y moderación propios.
- **Negociar solo por chat:** obliga a estar conectados a la vez y permite estafar a quien «da primero».
- **Subasta a ciegas:** las pujas son secretas. Suma reglas de visibilidad y desempate sin una necesidad clara.
- **Fase final solo para quienes ya pujaron**, en vez de extender el reloj: frena el golpe de último segundo, pero deja afuera a quien llega tarde. Extender es más simple.
- **Retener el dinero de los superados hasta el cierre:** inmoviliza monedas sin beneficio dentro de un solo proceso.
- **Varias cartas distintas por publicación:** complica precio, búsqueda y retención.
- **Que «comprar ya» desaparezca con la primera puja:** es más simple, pero una puja baja alcanza para quitar la opción.
- **Publicar una carta usada en un mazo, avisando qué mazos quedan incompletos:** deja mazos guardados que no se pueden usar y da una regla distinta a la de la fusión.
- **Vender copias con nivel**, llegando en nivel 0: el vendedor perdería lo que desbloqueó, o habría que mover el nivel a otra copia.

## Consecuencias
- Depende de billetera y colección (HU-09-01 y HU-09-02) y, para moderar, de EP-10.
- Para vender una copia que usa un mazo, primero hay que sacarla del mazo. Una copia con nivel no se puede vender.
- Las cuentas falsas siguen siendo un riesgo: los límites lo reducen, no lo eliminan. Nunca hay dinero real.
- El chat con desconocidos obliga a tener bloqueo y reporte antes de habilitarlo.

## Estado del prototipo
`design/prototype/market.html` muestra las pantallas y los flujos, con datos de ejemplo en el navegador. Todavía no hace esto:

- Restringir las cartas del mazo inicial y las regaladas, ni pedir partidas jugadas.
- Retirar publicaciones como gestor, ni aplicar un baneo.
- Reportar y bloquear en el chat: solo muestran el aviso.
- Leer ni responder mensajes desde «Mis publicaciones»: el chat solo se abre desde la publicación de otro.
- Dar un plazo propio a las ofertas: terminan cuando termina la publicación.
- Distinguir los modos de mazo: todos los mazos guardados reservan copias.

Los niveles de acabado son de ejemplo: `market.js` marca algunas copias para mostrar que no pueden salir.

## Por definir
- Si el canje de carta por carta paga comisión. Hoy no, y es la vía más barata para pasar cartas entre cuentas.
- Cuántas partidas jugadas se piden.
- Cuánto dura una publicación de venta o canje sin venderse (el prototipo usa 48 horas) y si las ofertas vencen antes.
- Si el vendedor puede responder con otra contraoferta, o solo aceptar y rechazar.
- Si hay precios mínimos o máximos por rareza, contra el traspaso de monedas entre cuentas.
- Qué avisos llegan fuera de la pantalla del mercado (oferta recibida, puja superada, subasta ganada).
