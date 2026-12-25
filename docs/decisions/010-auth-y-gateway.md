---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-010 — Autenticación, autorización y gateway

## Contexto
Se parte de un diseño de gateway y autenticación ya probado: gateway como única puerta que autentica y propaga identidad, JWT RS256 con JWKS, sesiones por `sid` en Redis, autorización de roles en el servicio destino, un solo formato de error y documentos de decisiones. Se reutiliza ese diseño en este repo.

## Decisión (propuesta)
- Módulo `auth`: login, registro, refresh rotativo, emisión de access token (~10 min, RS256) y JWKS, clave de sesión `session:{userId}:{sid}` en Redis. 2FA TOTP más adelante.
- Claims del token: `iss`, `sub`, `roles`, `type`, `jti`, `sid`, `est`, `iat`, `exp`.
- Gateway, pipeline de filtros en orden: correlation id → logging → guard público/privado → validación del JWT → sesión en Redis → estado de cuenta → rate limit → propagación de identidad (se descartan los `X-*` entrantes y se inyectan los propios).
- **El gateway no autoriza por rol.** La autorización (permisos) vive en el monolito con `@PreAuthorize`.
- Roles: `USER`, `MANAGER` (gestor), `SUPERADMIN`, con permisos finos en base de datos.
- Un solo formato de rechazo (problem+json) y catálogo de códigos de error.
- **WAF** en nginx (ModSecurity + OWASP CRS, primero en modo detección). Rate limit y bloqueo por intentos fallidos en `auth`.
- Las sesiones cacheadas brevemente en el gateway (ventana corta tolerante a fallos de Redis, el estado "no disponible" no se cachea).

## Sesión en el navegador (propuesta)
Los dos tokens viajan en cookies `HttpOnly`, `Secure` y `SameSite=Strict`. JavaScript no los lee y no se guardan en `localStorage` ni en `sessionStorage`.

| Token | `Path` | Duración |
|---|---|---|
| Access (JWT) | `/` | 10 minutos |
| Refresh (identificador opaco) | `/api/auth/` (refresh y logout viven bajo esa ruta) | 7 días |

- **Rotación:** cada refresh invalida el identificador anterior. Durante 30 segundos, reusar el identificador recién rotado devuelve el mismo sucesor ya emitido, sin crear otra rama de la familia. Después de ese plazo, reusarlo cierra toda la familia de la sesión.
- **Gateway:** toma el token del header `Authorization` y, si no está, de la cookie. En rutas públicas no lo lee, para que una cookie vencida no bloquee el login ni el refresh.
- **Angular:** ante varios 401 simultáneos hace un solo refresh y reintenta los pedidos.
- **CSRF:** la protección de Spring queda desactivada. La cubren `SameSite=Strict` y la validación del header `Origin` en el gateway para todo método que modifica estado: `SameSite` separa por sitio y no por origen, así que solo no alcanza frente a subdominios hermanos.
- **Mismo sitio:** este diseño exige que Angular, `/api` y `/ws` se sirvan desde el mismo origen (nginx). Un hosting que separe el frontend necesita un proxy de `/api` y `/ws` en su origen ([ADR-012](012-hosting-tier-gratuita.md)).
- **WebSocket:** la cookie viaja en el handshake y el gateway la valida igual que en REST. Solo se acepta el `Origin` de la aplicación ([ADR-009](009-websocket-stomp.md)).
- **Reconexión:** el navegador no expone a JavaScript el 401 de un handshake, así que Angular refresca la sesión antes de cada conexión y reconexión del WebSocket.
- **Revocación:** el token se valida al conectar. Ante cualquier cierre de la sesión (logout, baneo, reuso de un refresh o vencimiento) el servidor corta los sockets de ese `sid` y el gateway lo borra de su caché, para que no pueda reconectar.
- **Navegador sin secretos:** `localStorage` queda solo para preferencias (idioma, volumen, vistas). Mazos, monedas, cartas y partidas viven en el servidor.

## Diferencias respecto al diseño de referencia
Sin Eureka ni Kafka, ruta estática al monolito, un solo issuer interno, Boot 3/4 según [ADR-001](001-stack-y-versiones.md).

## Pendiente
Detalle de 2FA, recuperación de contraseña, política de sesiones concurrentes y alcance del código a reutilizar.
