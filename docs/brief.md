---
tags: [pokeduelist, brief]
status: borrador
updated: 2026-12-26
---

# Brief — PokéDuelist

## Qué es
Una versión digital del Pokémon TCG para **dos jugadores**, con reglas oficiales del reglamento **XY1**, partidas en tiempo real, constructor de mazos, tienda de sobres con moneda propia y paneles de moderación y métricas.

## Por qué
- Cumplir de punta a punta los requisitos del documento base (un TPI de Programación III de la UTN FRC), que **no van a cambiar**. Ese documento es el piso del proyecto.
- Construir un **producto completo, desplegado y presentable** para el portfolio de dos personas, mostrando arquitectura, patrones de diseño, testing, observabilidad y trabajo en equipo.

El proyecto es voluntario y sin fecha de entrega. Por eso los requisitos opcionales del documento base se tratan como parte del producto, no como extras de nota.

## Objetivos
1. Motor de juego fiel a XY1, aislado, determinista y muy testeado.
2. Partidas en tiempo real entre dos jugadores, con reconexión.
3. Catálogo propio de cartas (set `xy1`) importado una sola vez, sin dependencia futura de la API externa.
4. Constructor de mazos con validación oficial.
5. Cuentas, sesiones y tres roles (usuario, gestor, superadmin).
6. Economía: moneda del juego, colección de cartas, tienda de sobres.
7. Observabilidad (Prometheus + Grafana), despliegue en tier gratuito, versiones 1.0 y siguientes.
8. Documentación como fuente de verdad, versionada con el código.

## Alcance de la versión 1.0
Ver [roadmap](roadmap.md). En resumen: todo lo obligatorio del documento base, autenticación y roles, economía y tienda básicas, observabilidad y despliegue público.

## Después de la 1.0 (1.x)
Avatar y modelado 3D, animaciones avanzadas, chat, ranking e historial extendido, expansiones adicionales, Megaevoluciones y mercado entre jugadores ([ADR-023](decisions/023-mercado-entre-jugadores.md)).

## No-objetivos
- Aplicación móvil nativa (se cubre escritorio y tablet).
- Partidas de más de dos jugadores o formatos distintos de XY1.
- Pagos con dinero real. La moneda es solo del juego.
- Escalar a miles de partidas simultáneas desde el día uno (se documenta el camino, no se construye antes de necesitarlo).

## Fuentes de verdad
- Requisitos: documento base (PDF) + [matriz de trazabilidad](requirements-traceability.md).
- Reglas de juego: reglamento oficial XY1 en español.
- Datos de cartas: API pokemontcg.io v2, importados una vez ([ADR-005](decisions/005-catalogo-importado-una-vez.md)).
