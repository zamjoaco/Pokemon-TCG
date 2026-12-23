---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-004 — Game Engine en un módulo Maven aislado

## Contexto
El documento base exige un engine completamente aislado y testeable (`RuleValidator`, `DamageCalculator`, `StatusEffectManager`, `VictoryConditionChecker`, `TurnManager`), independiente del transporte.

## Decisión
- `backend/engine` es un módulo Maven de **Java puro**. Su `pom.xml` no declara Spring, JPA ni ninguna librería de I/O, así que **no puede** importarlos.
- API: un `GameEngine` (Facade) con `apply(state, command) → Result(state', events)`.
- Aleatoriedad por una interfaz `RandomSource` con semilla, lo que hace las partidas deterministas y reproducibles.
- El módulo `game` de `app` adapta el engine al transporte (REST/STOMP) y a la persistencia.
- Patrones: State, Strategy, Chain of Responsibility, Decorator, Command, Observer (eventos), Facade, Specification donde aplique.

## Consecuencias
- Tests del engine rápidos y sin contexto de Spring.
- CI por rutas: cambios fuera del engine no lo recompilan ni lo testean. *Reemplazado por [ADR-019](019-ci-modulos-con-dependencias.md): el CI también verifica el engine cuando cambia un módulo que depende de él.*
- El engine es fácil de explicar en un portfolio.
- Costo: hay que mapear estado del engine a persistencia y a vistas por jugador.
