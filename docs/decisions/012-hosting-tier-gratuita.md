---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-012 — Hosting en tier gratuita

## Contexto
Queremos el proyecto desplegado y público. El stack completo (PostgreSQL, MongoDB, Redis, MinIO, gateway, monolito, nginx, Prometheus, Grafana) necesita memoria. Los tiers gratuitos de PaaS suelen no alcanzar.

## Decisión (propuesta, a verificar)
- Candidato principal: una VM ARM de **Oracle Cloud Always Free** con docker-compose.
- Alternativa: frontend en Cloudflare Pages o Netlify y backend en otra VM.
- Dominio o subdominio gratuito, certificados Let's Encrypt.
- Despliegue por GitHub Actions: build, imagen en GHCR, `docker compose pull && up -d` por SSH.

## Riesgos
- Los límites y términos del tier gratuito cambian: verificarlos con una búsqueda actual antes de comprometerse.
- Posible reclamo de instancias inactivas y dificultad de alta de la cuenta.
- Mitigación: todo reproducible con docker-compose, para migrar de proveedor sin rehacer nada.
