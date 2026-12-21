---
tags: [adr]
status: propuesta
date: 2026-12-21
---

# ADR-013 — Observabilidad

## Contexto
El superadmin debe ver el rendimiento del sitio. RNF-01 exige tiempos de respuesta que hay que poder demostrar.

## Decisión (propuesta)
- **Micrometer → Prometheus → Grafana**, con Actuator.
- Métricas propias: partidas activas, latencia de acciones de juego (histograma), errores por módulo, sobres abiertos, usuarios conectados, tamaño de lobby, tiempos de importación.
- Logs estructurados (JSON) con correlation id; agregación (Loki) opcional en 1.x.
- Grafana accesible solo para `SUPERADMIN`, bajo autenticación en nginx.
- Alertas básicas (caída de servicio, latencia sobre el umbral) en 1.x.

## Consecuencias
- El histograma de latencia es la evidencia del requisito de 200 ms.
- Más contenedores en el hosting gratuito: vigilar el consumo de memoria.
