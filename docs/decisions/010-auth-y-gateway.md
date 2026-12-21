---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-010 — Autenticación, autorización y gateway

## Contexto
Los repos del curso (gateway y users) definen un diseño probado: gateway como única puerta que autentica y propaga identidad, JWT RS256 con JWKS, sesiones por `sid` en Redis, autorización de roles en el servicio destino, un solo formato de error y documentos de decisiones. Se reutiliza el diseño y se puede copiar código a este repo; **los repos del curso no se modifican**.

## Decisión (propuesta)
- Módulo `auth`: login, registro, refresh rotativo, emisión de access token (~10 min, RS256) y JWKS, clave de sesión `session:{userId}:{sid}` en Redis. 2FA TOTP más adelante.
- Claims del token: `iss`, `sub`, `roles`, `type`, `jti`, `sid`, `est`, `iat`, `exp`.
- Gateway, pipeline de filtros en orden: correlation id → logging → guard público/privado → validación del JWT → sesión en Redis → estado de cuenta → rate limit → propagación de identidad (se descartan los `X-*` entrantes y se inyectan los propios).
- **El gateway no autoriza por rol.** La autorización (permisos) vive en el monolito con `@PreAuthorize`.
- Roles: `USER`, `MANAGER` (gestor), `SUPERADMIN`, con permisos finos en base de datos.
- Un solo formato de rechazo (problem+json) y catálogo de códigos de error.
- **WAF** en nginx (ModSecurity + OWASP CRS, primero en modo detección). Rate limit y bloqueo por intentos fallidos en `auth`.
- Las sesiones cacheadas brevemente en el gateway (idea del curso: ventana corta tolerante a fallos de Redis, el estado "no disponible" no se cachea).

## Diferencias respecto al curso
Sin Eureka ni Kafka, ruta estática al monolito, un solo issuer interno, Boot 3/4 según [ADR-001](001-stack-y-versiones.md).

## Pendiente
Detalle de 2FA, recuperación de contraseña, política de sesiones concurrentes y alcance del código a copiar.
