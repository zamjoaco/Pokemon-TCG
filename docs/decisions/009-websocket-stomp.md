---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-009 — WebSocket con STOMP

## Contexto
RF-06 exige comunicación bidireccional en tiempo real, sincronización tras cada acción, notificaciones y reconexión.

## Decisión (propuesta)
- **STOMP sobre WebSocket** (Spring messaging) en el backend, `rx-stomp` en Angular.
- Destinos: `/app/match/{id}/command` (entrada), `/user/queue/match` (vista privada por jugador), `/topic/lobby` (lobby público).
- Autenticación en el handshake, validada por el gateway (JWT + sesión).
- Heartbeats para detectar desconexión; al reconectar, el servidor envía el snapshot actual del jugador.
- Sin SockJS.

## Alternativas
- WebSocket crudo con protocolo JSON propio: más control, pero hay que inventar suscripciones, heartbeats y colas por usuario.

## Consecuencias
- Menos código propio de mensajería.
- El gateway debe soportar el upgrade de WebSocket y reenviarlo al monolito.
- Para escalar horizontalmente se agrega un broker relay (ver [arquitectura](../architecture.md), sección 11).
