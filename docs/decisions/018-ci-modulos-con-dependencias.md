---
tags: [adr]
status: propuesta
date: 2026-12-23
---

# ADR-018 — CI por rutas: módulos con sus dependencias y verificación nocturna

Reemplaza en parte a [ADR-004](004-engine-aislado.md) (la consecuencia sobre el CI por rutas) y a [ADR-007](007-flujo-de-trabajo.md) (el comando de Maven y cuándo corre la verificación completa).

## Contexto
ADR-007 fija el CI por rutas con `mvn -pl <módulos> -amd verify`, y ADR-004 dice que un cambio fuera del engine no lo recompila ni lo testea.

En un runner limpio ese comando falla cuando cambia `app`: `-amd` suma los módulos que dependen del indicado, pero no los que él necesita. `app` depende de `engine`, y el `engine` no está instalado en el repositorio local del runner, así que Maven no puede resolverlo. Lo detectó la revisión cruzada del PR #92 antes de mergear.

Además, ADR-007 y `AGENTS.md` piden una verificación completa nocturna que el workflow no tenía.

## Decisión
- El job por módulos corre `./mvnw -B -pl <módulos cambiados> -am -amd verify`: los módulos cambiados, lo que necesitan (`-am`) y lo que depende de ellos (`-amd`).
- Corre `./mvnw -B verify` completo:
  - en los PR a `main` y `release/*`;
  - en cada push a `develop` y `main`;
  - cuando cambia el build (POM raíz, wrapper o el propio workflow);
  - todas las noches sobre `develop` (`schedule`, 04:00 UTC).
- Los PR a `develop` siguen compilando solo los módulos afectados.
- Las acciones de terceros se fijan por SHA de commit, con la versión en un comentario. Las de GitHub (`actions/*`) se fijan cuando se sume Dependabot.

## Alternativas consideradas
- **Solo `-amd`** (lo de ADR-007): falla en un runner limpio, como se explicó.
- **Instalar el `engine` sin tests y después verificar `app`:** evita repetir los tests del engine, pero son dos pasos y un estado intermedio en el runner. Los tests del engine son unitarios y tardan segundos, así que no compensa.
- **Guardar el artefacto del `engine` en caché entre corridas:** más rápido, pero hay que invalidar bien la caché; un error ahí da verdes falsos.

## Consecuencias
- Un cambio solo en `app` también compila y testea el `engine`. El engine sigue aislado en el código (lo garantiza su `pom.xml` y TT-01-05); lo que cambia es que el CI lo vuelve a verificar, a un costo de segundos.
- Un cambio solo en `engine` compila y testea `engine` y `app`, como antes.
- Si `develop` se rompe por algo que un PR a `develop` no compiló, la corrida nocturna lo muestra al día siguiente.
- Los workflows programados corren en la rama por defecto (`main`), así que el job completo hace checkout explícito de `develop` cuando corre de noche.
- GitHub solo dispara el `schedule` con la versión del workflow que está en `main`: la corrida nocturna empieza a funcionar con el primer release, no con el merge a `develop`.
