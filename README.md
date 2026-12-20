# CloudBudget

Plataforma full-stack de finanzas personales para el registro de ingresos, gastos, presupuestos con alertas, metas de ahorro, movimientos recurrentes, importación CSV, exportación PDF, gráficas SVG accesibles, modo claro/oscuro y PWA instalable.

## Despliegue en Vivo
- **Web (Vercel):** `https://cloudbudget-demo.vercel.app`
- **API (Vercel Serverless):** `https://cloudbudget-api.vercel.app`
- **Documentación OpenAPI / Scalar:** `https://cloudbudget-api.vercel.app/api/docs`
- **Base de datos:** PostgreSQL 17 gestionado en Supabase (pooler transaction con SSL)

## Mi rol y créditos del equipo
- **Fernando Daniel Tolentino Uribe (ferchoesty-max):** Arquitectura monorepo, migración y hardening de seguridad (JWT obligatorio, aislamiento por usuario, rate limit estricto, cabeceras HSTS/CSP/Permissions-Policy), CI/CD con GitHub Actions + Postgres 17 + ESLint + Playwright E2E, Docker multi-stage no root, observabilidad (logs JSON, `/ready`, `/metrics`), OpenAPI 3.1, gráficas SVG, metas, recurrentes, CSV/PDF, tema oscuro, PWA y despliegue en Vercel + Supabase.
- **Eladio (Eladio1234):** Modelo relacional inicial en PostgreSQL, migraciones base, seeds, API REST inicial en Express 5 y pruebas base con Vitest.
- **Puga (Sheby400):** Interfaz base en Nuxt 4, Tailwind CSS 4, Pinia, diseño iBank, pantallas de login/registro y exportación CSV.

## Arquitectura y Stack
- **Frontend (`apps/web`):** Nuxt 4 (build estático), Vue 3, TypeScript, Tailwind CSS 4, Pinia, PWA con service worker que solo cachea el shell estático.
- **Backend (`apps/api`):** Node.js 24, Express 5 adaptado a función serverless de Vercel (`apps/api/api/index.ts`), `pg` con SSL y pool compacto para Supavisor, Zod 4, JWT HS256 con scrypt.
- **Compartido (`packages/shared`):** Esquemas Zod, tipos TypeScript, helpers CSV/PDF y fórmulas en centavos enteros.
- **Base de datos (`database/migrations/`):** PostgreSQL 17 con migraciones idempotentes (`001_schema.sql`, `002_auth.sql`, `003_goals_and_recurring.sql`).

## Variables de entorno

### API (`apps/api`)
- `DATABASE_URL`: cadena de conexión PostgreSQL (en Supabase usar el pooler en modo transaction, puerto `6543`, con SSL).
- `AUTH_SECRET`: secreto obligatorio en `NODE_ENV=production` (mínimo 64 bytes aleatorios).
- `CORS_ORIGIN`: orígenes permitidos separados por coma (ej. `https://cloudbudget-demo.vercel.app`).
- `RATE_LIMIT_MAX`: límite global por minuto por IP (default `120`).
- `AUTH_RATE_LIMIT_MAX`: límite estricto en `/api/auth/*` por minuto por IP (default `10`).
- `GIT_SHA` / `VERCEL_GIT_COMMIT_SHA`: commit expuesto en `/ready` y `/metrics`.

### Web (`apps/web`)
- `NUXT_PUBLIC_API_BASE`: URL base de la API (ej. `https://cloudbudget-api.vercel.app`).

## Ejecución Local

1. Levantar PostgreSQL 17 en Docker (puerto configurable para evitar conflictos con `5433`):
   ```bash
   POSTGRES_PORT=5544 docker compose up -d postgres
   ```
2. Instalar dependencias, migrar y arrancar en desarrollo:
   ```bash
   npm ci
   DATABASE_URL=postgresql://cloudbudget:cloudbudget_dev@127.0.0.1:5544/cloudbudget npm run db:migrate
   npm run dev
   ```
3. Para cargar datos de ejemplo en desarrollo (bloqueado en producción):
   ```bash
   SEED_DEMO_PASSWORD=TuClaveLocalSegura npm run db:seed
   ```
   En la pantalla de acceso también existe el botón **Probar demo**, que llama a `POST /api/auth/demo` y prepara una cuenta aislada con 6 meses de historial, presupuestos en rango/advertencia/excedido, 2 metas y 2 plantillas recurrentes.

## Verificación y Pruebas
```bash
npm run lint
npm run typecheck
DATABASE_URL=postgresql://cloudbudget:cloudbudget_dev@127.0.0.1:5544/cloudbudget npm test
npm run build:api
npm run build:web
npm run smoke
npm run test:e2e
```
Nota: las pruebas de integración con Postgres se omiten con aviso si no hay `DATABASE_URL` en local, pero son obligatorias en CI.

## Seguridad
- Todas las rutas de datos requieren `Authorization: Bearer <JWT>` y toman `user_id` exclusivamente del token.
- `GET /api/users` fue eliminado.
- `AUTH_SECRET` no tiene valor por defecto en producción; la API se niega a iniciar si falta.
- Rate limit estricto en `/api/auth/*`, cabeceras `HSTS`, `CSP` y `Permissions-Policy`, contraseña mínima de 8 caracteres.
- El service worker nunca cachea respuestas de `/api/` ni peticiones a orígenes externos.

## Documentación Adicional
- [Arquitectura y Decisiones Técnicas](./docs/architecture.md)
- [Backlog e Historias de Usuario](./docs/backlog.md)
- [Backlog Sprint 4](./docs/BACKLOG_SPRINT4.md)
- [Contrato y Ejemplos de la API](./docs/api.md)
