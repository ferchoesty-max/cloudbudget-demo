# CloudBudget

Aplicación web de finanzas personales para registrar ingresos y gastos, definir presupuestos mensuales con alertas, dar seguimiento a metas de ahorro, generar movimientos recurrentes sin duplicados, importar CSV, exportar reportes en PDF, ver gráficas SVG accesibles y usar modo claro/oscuro desde una PWA instalable.

## Despliegue en vivo

- **Web (Vercel):** `https://cloudbudget-demo.vercel.app`
- **API (Vercel Serverless):** `https://cloudbudget-api.vercel.app`
- **Documentación OpenAPI / Scalar:** `https://cloudbudget-api.vercel.app/api/docs`
- **Base de datos:** PostgreSQL 17 gestionado en Supabase (pooler en modo transaction con SSL)
- **Keepalive Supabase:** Vercel Cron diario en `apps/api/vercel.json` (`0 13 * * *` UTC) llama a `/ready` (`SELECT 1`) para evitar que Supabase pause el proyecto gratuito tras 7 días sin actividad.

## Capturas

| Escritorio (claro) | Escritorio (oscuro) |
|---|---|
| ![Dashboard escritorio claro](./docs/screenshots/desktop-light.png) | ![Dashboard escritorio oscuro](./docs/screenshots/desktop-dark.png) |

| Móvil (claro) | Móvil (oscuro) |
|---|---|
| ![Dashboard móvil claro](./docs/screenshots/mobile-light.png) | ![Dashboard móvil oscuro](./docs/screenshots/mobile-dark.png) |

## Stack y arquitectura

- **Frontend (`apps/web`):** Nuxt 4 (build estático), Vue 3, TypeScript, Tailwind CSS 4, Pinia, fuente Poppins autoalojada, gráficas SVG propias accesibles y PWA con service worker que cachea solo el shell estático.
- **Backend (`apps/api`):** Node.js 24, Express 5 adaptado a función serverless de Vercel (`apps/api/api/index.ts`), `pg` con SSL y pool compacto para Supavisor, Zod 4, JWT HS256 y hashing scrypt.
- **Paquete compartido (`packages/shared`):** esquemas Zod, tipos TypeScript, helpers CSV/PDF sin dependencias externas y cálculos en centavos enteros.
- **Base de datos (`database/migrations/`):** PostgreSQL 17 con migraciones idempotentes (`001_schema.sql`, `002_auth.sql`, `003_goals_and_recurring.sql`).

```mermaid
flowchart LR
    Git[GitHub · cloudbudget-demo] --> CI[GitHub Actions · CI]
    Git --> Web[Vercel · Nuxt 4 estático]
    Git --> API[Vercel · Express 5 Serverless]
    Web -->|HTTPS + Bearer JWT| API
    API -->|pg pooler SSL 6543| PG[(PostgreSQL 17 · Supabase)]
```

## Cómo correrlo en local

1. Levantar PostgreSQL 17 en Docker (puerto configurable para evitar conflictos con `5433`):
   ```bash
   POSTGRES_PORT=5544 docker compose up -d postgres
   ```
2. Instalar dependencias, aplicar migraciones y arrancar en desarrollo:
   ```bash
   npm ci
   DATABASE_URL=postgresql://cloudbudget:cloudbudget_dev@127.0.0.1:5544/cloudbudget npm run db:migrate
   npm run dev
   ```
3. Para cargar datos de prueba en desarrollo (bloqueado en producción):
   ```bash
   SEED_DEMO_PASSWORD=TuClaveLocalSegura npm run db:seed
   ```
   En `/login` también está el botón **Probar demo**, que llama a `POST /api/auth/demo` y prepara una cuenta demo aislada con 6 meses de historial, presupuestos en rango/advertencia/excedido, 2 metas de ahorro y 2 plantillas recurrentes. No hay contraseñas fijas en el código del frontend.

## Variables de entorno

### API (`apps/api`)

- `DATABASE_URL`: cadena de conexión PostgreSQL (en Supabase usar el pooler en modo transaction, puerto `6543`, con SSL).
- `AUTH_SECRET`: secreto obligatorio cuando `NODE_ENV=production` (mínimo 64 bytes aleatorios).
- `CORS_ORIGIN`: orígenes permitidos separados por coma (por ejemplo `https://cloudbudget-demo.vercel.app`).
- `RATE_LIMIT_MAX`: límite global por minuto por IP (default `120`).
- `AUTH_RATE_LIMIT_MAX`: límite estricto en `/api/auth/*` por minuto por IP (default `10`).
- `GIT_SHA` / `VERCEL_GIT_COMMIT_SHA`: commit expuesto en `/ready` y `/metrics`.

### Web (`apps/web`)

- `NUXT_PUBLIC_API_BASE`: URL base de la API (por ejemplo `https://cloudbudget-api.vercel.app`).

## Seguridad

- Todas las rutas de datos exigen `Authorization: Bearer <JWT>` y toman `user_id` exclusivamente del token (sin `query.user_id`, sin `x-user-id`, sin `body.user_id` ni fallback a `1`).
- `GET /api/users` fue eliminado.
- `AUTH_SECRET` no tiene valor literal de respaldo en producción; la API falla al arrancar si falta.
- El seed no se ejecuta automáticamente en el arranque del contenedor ni en producción.
- Rate limit estricto en `/api/auth/*`, cabeceras `HSTS`, `CSP` y `Permissions-Policy`, contraseña mínima de 8 caracteres y diálogos de confirmación propios accesibles en lugar de `confirm()`.
- El service worker nunca cachea respuestas de `/api/` ni peticiones a orígenes externos.

## CI/CD y pruebas

El workflow `.github/workflows/ci.yml` corre en cada PR hacia `main` con un servicio `postgres:17-alpine`:

- `npm ci`, ESLint (`eslint.config.mjs`), `typecheck` de API y Web
- Pruebas unitarias e integración Vitest contra Postgres 17 real con artefacto de cobertura
- `npm audit --omit=dev --audit-level=critical` como compuerta
- Build de API y Web, prueba de humo (`scripts/smoke.mjs`) y E2E con Playwright (Chromium)
- Build de las dos imágenes Docker multi-stage (`docker/api.Dockerfile` sin usuario root y `docker/web.Dockerfile` con Nginx)

Comandos locales:

```bash
npm run lint
npm run typecheck
DATABASE_URL=postgresql://cloudbudget:cloudbudget_dev@127.0.0.1:5544/cloudbudget npm test
npm run build:api
npm run build:web
npm run smoke
npm run test:e2e
```

Nota: `npm audit --omit=dev -w @cloudbudget/api` reporta 0 vulnerabilidades. En el monorepo raíz aparecen avisos transitivos de `tar`/`minimatch` dentro del árbol de build de `nuxt@4.7.1`, sin afectar el runtime de la API.

## Historia y créditos

Este proyecto nació como trabajo en equipo en la materia de Cómputo en la Nube (Universidad de Guanajuato, Campus Salamanca).

- **Equipo original:**
  - **Eladio (`Eladio1234`):** modelo relacional inicial en PostgreSQL, migraciones base, seeds, API REST inicial en Express 5 y pruebas base con Vitest.
  - **Puga (`Sheby400`):** interfaz base en Nuxt 4, Tailwind CSS 4, Pinia, diseño inspirado en iBank, pantallas de acceso y exportación CSV.
  - **Fernando Daniel Tolentino Uribe (`ferchoesty-max`):** estructura monorepo con Docker Compose, esquemas compartidos Zod, hardening inicial, smoke tests y coordinación de entregas.
- **Edición portafolio v1.0 (`cloudbudget-demo`, liderada por Fernando Daniel Tolentino Uribe):** repositorio independiente con cierre de seguridad crítica (JWT obligatorio, aislamiento por usuario, eliminación de credenciales fijas, `POST /api/auth/demo`, rate limiting, HSTS/CSP/Permissions-Policy), CI real con Postgres 17 y ESLint, E2E con Playwright, observabilidad (logs JSON, `/ready`, `/metrics`), OpenAPI 3.1 con Scalar, Docker endurecido, gráficas SVG accesibles, alertas de presupuesto, metas de ahorro, movimientos recurrentes idempotentes, importación CSV, reporte PDF en el navegador, tema claro/oscuro, PWA, pasada de diseño accesible con fuentes autoalojadas y despliegue aislado en Vercel + Supabase.

## Documentación adicional

- [Arquitectura y decisiones técnicas](./docs/architecture.md)
- [Contrato de la API](./docs/api.md)
- [Backlog e historial de sprints](./docs/backlog.md)
- [Resumen de Lighthouse](./docs/lighthouse.md)
