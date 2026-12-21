---
tags: [adr]
status: aceptada
date: 2026-12-21
---

# ADR-006 — Idiomas e internacionalización

## Contexto
El equipo es hispanohablante, pero el proyecto es de portfolio y el código se comparte en inglés.

## Decisión
- **Código, commits, ramas, PRs y `AGENTS.md`: inglés.**
- **Documentación del proyecto (`docs/`): español.**
- **Interfaz de usuario: español e inglés** con una librería de i18n del frontend. Los mensajes de error que ve el usuario viajan como códigos estables y se traducen en el cliente.
- Los textos internos (logs, excepciones) están en inglés.

## Consecuencias
- Los códigos de error forman un catálogo (`docs/error-codes.md`, a crear) compartido entre backend y frontend.
- Toda cadena visible pasa por i18n; no hay texto escrito a mano en plantillas.
- Esta decisión ajusta la regla global de "documentación técnica en inglés": para este proyecto `docs/` va en español por pedido expreso.
