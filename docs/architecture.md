# Arquitectura del Sistema · CloudBudget

## 1. Diagrama de arquitectura

```mermaid
flowchart LR
    Git[GitHub · ferchoesty-max/cloudbudget-demo] --> CI[GitHub Actions · CI + Postgres 17 + Playwright + Docker]
    Git --> Web[Vercel · cloudbudget-demo (Nuxt 4 estático + PWA)]
    Git --> API[Vercel · cloudbudget-api (Express 5 Serverless)]
    Web -->|HTTPS + Authorization Bearer JWT| API
    API -->|pg SSL · Supavisor transaction pooler 6543| PG[(PostgreSQL 17 · Supabase)]
    Dev[Entorno local] -->|POSTGRES_PORT=5544 docker compose up| LocalDB[(PostgreSQL 17 local)]
```

## 2. Decisiones técnicas

- **Monorepo con npm workspaces (`apps/web`, `apps/api`, `packages/shared`):** comparte esquemas Zod, tipos TypeScript, helpers de presupuesto, importación/exportación CSV y generación de PDF 1.4 sin dependencias externas.
- **API serverless y Docker compatibles:** `apps/api/src/app.ts` exporta la app Express 5 pura; `apps/api/api/index.ts` la expone como función serverless en Vercel y `apps/api/src/index.ts` la levanta en servidor HTTP para desarrollo local y Docker multi-stage sin usuario root (`docker/api.Dockerfile`).
- **Base de datos gestionada en Supabase:** PostgreSQL 17 conectado mediante el pooler en modo transaction (puerto `6543`) con SSL y pool compacto en `apps/api/src/db.ts`. Las migraciones (`001`, `002`, `003`) son SQL idempotentes y el seed nunca corre automáticamente en producción.
- **Precisión monetaria:** los importes y topes de presupuesto se almacenan con `NUMERIC(12,2)` en PostgreSQL y los cálculos en el cliente/paquete compartido evitan errores de punto flotante.
- **Seguridad y aislamiento:** middleware `requireAuth` en cada ruta de datos, `user_id` tomado exclusivamente del JWT, `AUTH_SECRET` obligatorio en producción, rate limiting global y estricto en `/api/auth/*`, cabeceras `HSTS`, `CSP` y `Permissions-Policy`.
- **Observabilidad:** logs estructurados en una línea JSON por petición (sin tokens ni query params), identificador `requestId` en respuestas 500, `/ready` con estado de PostgreSQL, versión, commit y contador de 5xx, más `/metrics` y OpenAPI 3.1 en `/api/docs`.
- **Frontend accesible y offline-safe:** Nuxt 4 estático en Vercel con fuentes Poppins autoalojadas, tema claro/oscuro sin parpadeo inicial, gráficas SVG propias con tabla de respaldo accesible, diálogos de confirmación propios (`ConfirmDialog.vue`) y service worker que cachea únicamente el shell estático y las fuentes (nunca respuestas de `/api/`).

## 3. Pipeline de CI/CD

Cada PR hacia `main` ejecuta en GitHub Actions:

1. Instalación limpia (`npm ci`), ESLint flat config (`eslint.config.mjs`) y `typecheck`.
2. Pruebas unitarias e integración Vitest contra un contenedor `postgres:17-alpine`, subiendo artefacto de cobertura.
3. Auditoría de dependencias (`npm audit --omit=dev --audit-level=critical`).
4. Build de API y Web, prueba de humo (`scripts/smoke.mjs`) y flujo E2E en Chromium con Playwright.
5. Construcción de las dos imágenes Docker endurecidas (sin publicarlas).

Al integrarse en `main`, Vercel despliega automáticamente `cloudbudget-demo` (web) y `cloudbudget-api` (API).
