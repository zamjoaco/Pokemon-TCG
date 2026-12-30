---
tags: [adr]
status: propuesta
date: 2026-12-30
---

# ADR-024 — Entrenadores del tablero en 3D, con respaldo en 2D

## Contexto
En el tablero, cada jugador tiene su entrenador parado sobre una plataforma de piedra, fuera del círculo de la arena. Hasta ahora eran figuras planas en 2D, marcadas en `DESIGN.md` como suplentes de los modelos 3D.

La prueba de la PR #130 dibuja los dos entrenadores y sus plataformas con Three.js, sobre la arena y debajo de las cartas. Resultados:
- En una PC de escritorio va a 60 cuadros por segundo, y en Ranked las grietas y el temblor de la plataforma siguen a la arena.
- Pesa 157 KB comprimido, y solo se descarga si se va a usar.
- La primera vez, preparar las texturas y compilar los shaders lleva entre 1 y 4 segundos.
- En una PC lenta el 3D puede ocupar la mayor parte del navegador, y todavía no se probó en celulares.

## Decisión
- **En una partida, los entrenadores van en 3D por defecto.** La partida arranca con las figuras 2D y el 3D carga por detrás; cuando está listo, las reemplaza con un fundido corto. Nunca hay un momento sin entrenadores.
- **Las figuras 2D son el respaldo, y vuelven solas** si el navegador no tiene WebGL, si el 3D no carga, si se pierde el contexto gráfico (hasta que se recupera) o si la partida se pone lenta.
- **Lenta** quiere decir menos de 45 cuadros por segundo de promedio durante 3 segundos, medidos desde medio segundo después del primer cuadro en 3D. En ese caso pasa a 2D, avisa una vez y lo deja apagado también en las partidas siguientes. El número es provisorio, hasta medirlo en otras PC.
- **En pantallas táctiles arranca en 2D**, hasta medirlo en celulares.
- **Se activa y se desactiva en Ajustes**, en el grupo Animaciones ("Entrenadores en 3D"), y la elección se guarda. El modo rendimiento siempre usa 2D. Si no se puede usar, la opción lo dice: cargando, no cargó (y se puede reintentar), pausado por la placa de video, apagado por lento o sin soporte.
- **El 3D nunca tapa las cartas** ni recibe clics: el rival se sigue abriendo desde su figura, que se ilumina con el mouse y con el teclado igual que en 2D.

## Consecuencias
- Hay que mantener las dos versiones de cada entrenador, 3D y 2D, con el mismo diseño y en el mismo lugar.
- El diseño final del entrenador está por decidir: la prueba usa uno hecho por código, con contorno de tinta y colores planos.
- Para el frontend real (EP-13, v1.x), el 3D se carga aparte del resto de la app y se prueba en el CI que el archivo compilado coincida con el código fuente.
- Con la carga por detrás, la partida todavía se traba unos 0,3 a 0,5 segundos mientras se pintan las texturas. Si se nota, se puede repartir ese trabajo en varios cuadros.
