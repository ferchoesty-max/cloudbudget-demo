# Auditoría Lighthouse móvil y Core Web Vitals

Auditoría ejecutada el **2026-12-19** sobre producción (`https://cloudbudget-demo.vercel.app/login`) con Chrome DevTools MCP (`device: mobile`, `mode: navigation`) y traza de rendimiento en frío (emulación `412x823`, `4x CPU slowdown`, `Slow 4G`).

## Resultados de Lighthouse (móvil)

| Categoría | Puntaje | Estado |
|---|---|---|
| Accessibility | **100** | 0 fallos |
| Best Practices | **100** | 0 fallos |
| SEO | **100** | 0 fallos |
| Agentic Browsing | **100** | 0 fallos |

Resumen de auditorías: **52 aprobadas, 0 fallidas**.

## Core Web Vitals (traza de rendimiento móvil en frío)

| Métrica | Resultado observado | Referencia |
|---|---|---|
| LCP | **683 ms** (TTFB 5 ms, render delay 678 ms) | Bueno (< 2500 ms) |
| CLS | **0.00** | Bueno (< 0.1) |

## Verificación de fuentes y red en producción

- Los 4 pesos de **Poppins** (`400`, `500`, `600`, `700`) se sirven autoalojados desde `/fonts/poppins-*.woff2` con HTTP `200`, sin peticiones a `fonts.googleapis.com` ni `fonts.gstatic.com`.
- El service worker (`cloudbudget-shell-v2`) cachea solo el shell estático y las fuentes, nunca respuestas de `/api/`.
- Nota: el comando `lighthouse_audit` de Chrome DevTools MCP reporta Accessibility, Best Practices, SEO y Agentic Browsing y delega el cálculo de rendimiento a la traza de rendimiento (`performance_start_trace`).
