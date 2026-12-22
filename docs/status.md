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
- Repo configurado: `.gitignore` con secretos, protección de `main` y `develop`, check de flujo de ramas.

- Proceso Scrum definido (sprints de 1 semana, 5 h por persona) y backlog inicial con 13 épicas: ver [`proceso/scrum.md`](proceso/scrum.md) y [`backlog/`](backlog/README.md).

## En revisión
- PR #82 (prototipo y ADR-015) abierto contra `develop`. ADR-015 está en `propuesta` hasta que lo aprueben ambos integrantes.
- Los ADR en estado `propuesta`: 008 (persistencia), 009 (STOMP), 010 (auth y gateway), 011 (modos de mazo), 012 (hosting), 013 (observabilidad).
- Aprobación de esta documentación por ambos integrantes antes de empezar a construir.

## Próximos pasos
1. Revisión del PR #82 por la otra persona y merge a `develop`.
2. Desarrollar el frontend Angular en `frontend/` tomando como base `design/prototype/` y `DESIGN.md`. El prototipo es referencia visual, no código para copiar; sus datos y reglas son de demostración.
3. Llevar la dirección visual a lo que falta: tienda, apertura de sobres, panel admin, login y el constructor de mazos.
4. En el frontend real quedan por conectar idioma (EX-09) y volumen: en el prototipo solo se guardan.
5. Sprint 0 (ver [roadmap](roadmap.md)).

## Preguntas abiertas
- Nombre y propiedad del dominio/repo de PokéDuelist. Además, "Poké" es parte de una marca registrada: se mantiene el nombre elegido y el README declara que es un proyecto de fans.
- Paquete base de Java (propuesta: `com.pokeduelist`).
- Duración de los sprints (1 o 2 semanas).
- Alcance exacto del código a copiar del curso (auth/gateway) y de un posible WAF.
- Verificar términos vigentes del hosting gratuito.
- Política de retención de logs de partida.
- Detalle de efectos de las 146 cartas de `xy1` (nivel 1/2/3) y cuáles entran en el mazo temático inicial.
- Estrategia de seguridad adicional: 2FA, recuperación de contraseña, sesiones concurrentes.
