---
tags: [pokeduelist, estado]
updated: 2026-12-22
---

# Estado actual

**Fase:** documentación y prototipo visual. Lo siguiente es empezar el frontend.

## Hecho
- Análisis del documento base y de los repos de referencia del curso (gateway y users).
- Decisiones de alcance y stack con el equipo.
- Documentos base escritos (borrador): brief, arquitectura, matriz de trazabilidad, roadmap, ADRs 001–013, `AGENTS.md`, handoff.

- Dirección visual "Arena de batalla" y prototipo de login, lobby, perfil, colección, mazos y tablero en `design/prototype/` (ver [ADR-015](decisions/015-direccion-visual-arena-de-batalla.md) y `DESIGN.md`). La anterior, "Grading slab", fue descartada.
- Lobby del prototipo rehecho: una barra con modo, mazo y jugar; salas solo por código; partidas contra bots en tres niveles (EX-14).
- Repo configurado: `.gitignore` con secretos, protección de `main` y `develop`, check de flujo de ramas.
- Tablero de GitHub cargado: milestones v0.1 a v1.0 y v1.x, labels, plantillas de issue, un issue por cada ítem del backlog (84) y el Project "PokéDuelist" con columnas, campos (Sprint, Puntos, Carril, Prioridad, Épica) e iteraciones Sprint 0 a 3. Sprints 0 a 3 asignados según el [plan de sprints](backlog/sprints.md).

- Proceso Scrum definido (sprints de 1 semana, 5 h por persona) y backlog inicial con 13 épicas: ver [`proceso/scrum.md`](proceso/scrum.md) y [`backlog/`](backlog/README.md).
- Definido que cada carta tendrá 5 niveles de acabado por fusión de repetidas. El diseño visual queda para más adelante; hay una maqueta de referencia (ver [ADR-016](decisions/016-acabados-de-carta-por-fusion.md)). La maqueta no se versiona porque incluye imágenes oficiales.
- Plan de sprints ajustado: compose solo con Postgres en el Sprint 0 (los otros servicios entran con la tarea que los usa), chequeo de fronteras (TT-01-05) en el Sprint 1 antes de la base del engine, y cada sprint repartido entre carril A y B.

## En revisión
- ADR-015 queda aceptada al aprobarse el PR #82 (prototipo y ADR-018).
- Los ADR en estado `propuesta`: 008 (persistencia), 009 (STOMP), 010 (auth y gateway), 011 (modos de mazo), 012 (hosting), 013 (observabilidad), 018 (salas solo por código).
- Aprobación de esta documentación por ambos integrantes antes de empezar a construir.
- ADR-016 (acabados de carta) en `propuesta`: falta calibrar los costos. El aspecto de los niveles se define más adelante.

## Próximos pasos
1. Revisión y aprobación de la documentación por las dos personas del equipo.
2. Desarrollar el frontend Angular en `frontend/` tomando como base `design/prototype/` y `DESIGN.md`. El prototipo es referencia visual, no código para copiar; sus datos y reglas son de demostración.
3. Llevar la dirección visual a lo que falta: tienda, apertura de sobres, panel admin y el constructor de mazos.
4. En el frontend real quedan por conectar idioma (EX-09) y volumen: en el prototipo solo se guardan.
5. Sprint 0 (ver [plan de sprints](backlog/sprints.md)); arranca solo con la confirmación del responsable del sprint.

## Preguntas abiertas
- Nombre y propiedad del dominio/repo de PokéDuelist. Además, "Poké" es parte de una marca registrada: se mantiene el nombre elegido y el README declara que es un proyecto de fans.
- Paquete base de Java (propuesta: `com.pokeduelist`).
- Alcance exacto del código a copiar del curso (auth/gateway) y de un posible WAF.
- Verificar términos vigentes del hosting gratuito.
- Partidas contra bots (EX-14): si dan monedas y si avanzan misiones.
- Login con Google: sin decidir (issue #93).
- Filtros de tipo en la vista Binder de la colección: hoy solo oscurecen; se resuelve en otro PR.
- Política de retención de logs de partida.
- Detalle de efectos de las 146 cartas de `xy1` (nivel 1/2/3) y cuáles entran en el mazo temático inicial.
- Estrategia de seguridad adicional: 2FA, recuperación de contraseña, sesiones concurrentes.
