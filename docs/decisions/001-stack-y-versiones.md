---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-001 — Stack y versiones

## Contexto
El documento base exige Java 21+, Spring Boot 3.x, Angular 21+, PostgreSQL o MySQL, pokemontcg.io con caché local y WebSockets. Los repos del curso que usamos como referencia de diseño (gateway y users) corren sobre Spring Boot 4.1.1.

## Decisión
- Backend: **Java 21, Spring Boot 4.1.1**, Maven multi-módulo. Es un desvío deliberado y aceptado del "3.x" del documento base: los requisitos funcionales y no funcionales no dependen de la versión mayor.
- Frontend: **Angular 21+**, TypeScript estricto, Tailwind CSS.
- Docker y docker-compose para todo el stack.
- Antes de fijar versiones se verifica compatibilidad de Spring Modulith, Spring Cloud, springdoc, Testcontainers y JaCoCo con Boot 4.

## Consecuencias
- Se puede reutilizar el diseño de gateway y auth del curso con menos adaptación.
- Si alguna librería no soporta Boot 4, se documenta y se busca alternativa o se espera versión.
- La trazabilidad marca TEC-01 con esta salvedad.
