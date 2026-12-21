---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-002 — Monolito modular con API Gateway y nginx

## Contexto
Somos dos personas. Un backend de microservicios multiplicaría la infraestructura (descubrimiento, mensajería, despliegues) sin beneficio. Aun así queremos mostrar fronteras limpias y un borde de seguridad profesional.

## Decisión
- Un **monolito modular** (`backend/app`) con módulos `auth`, `users`, `catalog`, `decks`, `game`, `economy`, `store`, `moderation`, `admin`.
- Fronteras verificadas en CI con **Spring Modulith** y ArchUnit.
- Un **API Gateway** (Spring Cloud Gateway) como única entrada al backend, detrás de **nginx**.
- Sin Eureka ni Kafka: hay un solo backend con ruta estática. Eventos entre módulos con eventos de aplicación y outbox cuando la consistencia lo requiera.

## Consecuencias
- Un solo despliegue de backend, simple de operar.
- Los módulos con fronteras limpias pueden extraerse a servicios si hiciera falta.
- El gateway agrega un salto de red pero concentra autenticación, rate limit y trazabilidad.
