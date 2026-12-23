---
tags: [pokeduelist, estado]
updated: 2026-12-22
---

# Estado actual

**Fase:** documentación (previa a cualquier código de aplicación).

## Hecho
- Análisis del documento base y de los repos de referencia del curso (gateway y users).
- Decisiones de alcance y stack con el equipo.
- Documentos base escritos (borrador): brief, arquitectura, matriz de trazabilidad, roadmap, ADRs 001–013, `AGENTS.md`, handoff.

- Dirección visual "Grading slab" elegida y maquetas de las seis pantallas clave en `design/mockups/` (ver [ADR-014](decisions/014-direccion-visual-grading-slab.md) y `DESIGN.md`).
- Repo configurado: `.gitignore` con secretos, protección de `main` y `develop`, check de flujo de ramas.

- Proceso Scrum definido (sprints de 1 semana, 5 h por persona) y backlog inicial con 13 épicas: ver [`proceso/scrum.md`](proceso/scrum.md) y [`backlog/`](backlog/README.md).
- Definido que cada carta tendrá 5 niveles de acabado por fusión de repetidas. El diseño visual queda para más adelante; hay una maqueta de referencia (ver [ADR-016](decisions/016-acabados-de-carta-por-fusion.md)). La maqueta no se versiona porque incluye imágenes oficiales.

## En revisión
- La dirección visual "Grading slab" fue rechazada (ADR-014): el frontend se rediseña de cero antes de construir la UI. No bloquea el backend.
- Los ADR en estado `propuesta`: 008 (persistencia), 009 (STOMP), 010 (auth y gateway), 011 (modos de mazo), 012 (hosting), 013 (observabilidad).
- Aprobación de esta documentación por ambos integrantes antes de empezar a construir.
- ADR-016 (acabados de carta) en `propuesta`: falta calibrar los costos. El aspecto de los niveles se define más adelante.

## Próximos pasos
1. Revisión y aprobación de la documentación por las dos personas del equipo.
2. Commit inicial en `main`, crear `develop`, subir al repositorio remoto (cuando lo pidan).
3. Crear en GitHub los milestones, labels, plantillas de issue, el Project y los issues del Sprint 0 y 1 (falta el permiso `project` de `gh`).
4. Mockups visuales: lobby, tablero, Deck Builder, tienda, apertura de sobres, panel admin.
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
