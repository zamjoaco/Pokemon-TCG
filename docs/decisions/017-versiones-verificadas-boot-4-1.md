---
tags: [adr]
status: propuesta
date: 2026-12-22
---

# ADR-017 — Versiones verificadas con Spring Boot 4.1.1

## Contexto
[ADR-001](001-stack-y-versiones.md) fijó Spring Boot 4.1.1 con Java 21 y pidió verificar la compatibilidad de las librerías antes de fijar versiones. El spike TT-01-04 (issue #3) armó el POM padre con los módulos `engine`, `app` y `gateway` y corrió `./mvnw verify` con un test por módulo.

## Decisión
Se fijan estas versiones. Todas funcionan con Boot 4.1.1 y Java 21:

| Librería | Versión | Notas |
|---|---|---|
| Spring Boot | 4.1.1 | Existe 4.1.4 (último parche de 4.1.x): subirlo en un ADR aparte |
| Spring Cloud (Gateway) | 2025.1.6 (gateway 5.0.6) | Ver la salvedad de abajo |
| Spring Modulith | 2.1.3 | La línea 2.1.x es la de Boot 4.1 |
| springdoc-openapi | 3.1.1 | 3.1.x está construida sobre Boot 4.1; 3.2 en adelante es para Boot 4.2 |
| Testcontainers | 2.0.5 (lo maneja Boot) | En 2.x cambian los nombres de artefactos y de la clase `PostgreSQLContainer` |
| JaCoCo | 0.8.16 | Reporte en `verify`; los umbrales llegan con TT-12-01 |
| JUnit Jupiter | 6.0.3 (lo maneja Boot) | |
| Maven (wrapper) | 3.9.16 | Wrapper solo con scripts; el jar no se versiona |

**Salvedad de Spring Cloud.** No hay un release train construido para Boot 4.1: 2025.1.x apunta a Boot 4.0 y 2026.0.x a Boot 4.2. Se usa 2025.1.6 porque el verificador de compatibilidad de Spring Cloud acepta Boot 4.1.1 y el contexto del gateway levanta. Si se pasa a Boot 4.2, el train pasa a 2026.0.x.

## Consecuencias
- El build multi-módulo queda en verde y el engine no tiene dependencias de Spring ni de JPA (verificado con `dependency:tree`).
- Pendientes que no bloquean y se resuelven cuando toque cada módulo:
  - Desactivar Swagger UI y `/v3/api-docs` en producción (springdoc los habilita por defecto).
  - Desactivar `spring.jpa.open-in-view`.
  - Advertencia de deprecación HV000271 que sale de la propiedad de rutas del propio gateway.
- Cualquier subida de versión mayor o menor de Boot o de Spring Cloud se decide en un ADR nuevo que reemplace a este.
