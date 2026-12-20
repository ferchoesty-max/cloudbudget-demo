# Product Backlog · CloudBudget

## Sprints 1 a 3 (proyecto original en equipo)

| ID | Historia de Usuario | Responsable | Rama / PR | Semana | Estado |
|---|---|---|---|---|---|
| HU-01 | Monorepo con Docker Compose, esquemas Zod compartidos y `/api/health` | Fernando Tolentino | `feature/s1-shared-health` (PR #1) | Semana 1 | Completado |
| HU-02 | Esquemas SQL con `NUMERIC(12,2)` y endpoints para categorías y transacciones | Eladio | `feature/s1-db-categories-tx` (PR #2) | Semana 1 | Completado |
| HU-03 | Pantallas en Nuxt 4 con Pinia para dar de alta categorías y movimientos | Puga | `feature/s1-ui-categories-tx` (PR #3) | Semana 1 | Completado |
| HU-04 | Contratos de filtros/mes compartidos, hardening HTTP y pruebas unitarias | Fernando Tolentino | `feature/s2-shared-reports-hardening` (PR #5) | Semana 2 | Completado |
| HU-05 | Presupuestos mensuales por categoría y reporte mensual desde SQL | Eladio | `feature/s2-api-budgets-reports` (PR #7) | Semana 2 | Completado |
| HU-06 | Dashboard con ingresos, gastos, saldo y barras de presupuesto | Puga | `feature/s2-ui-budgets-dashboard` (PR #8) | Semana 2 | Completado |
| HU-07 | Eliminación de categorías/presupuestos y validación de rangos de fecha | Eladio | `feature/s3-api-crud-and-tests` | Semana 3 | Completado |
| HU-08 | Confirmaciones en UI, subtotales filtrados y exportación CSV | Puga | `feature/s3-ui-ux-polish-export` | Semana 3 | Completado |
| HU-09 | Pruebas de humo E2E y documentación técnica inicial | Fernando Tolentino | `feature/s3-docs-smoke-tests` (PR #10) | Semana 3 | Completado |

## Sprint 5 (Edición portafolio v1.0, `cloudbudget-demo`)

| Fase | Alcance | PR | Estado |
|---|---|---|---|
| Fase 1 | Repo independiente `ferchoesty-max/cloudbudget-demo`, cierre de seguridad crítica (HU-02 JWT obligatorio y aislamiento, HU-03 `AUTH_SECRET` obligatorio y `POST /api/auth/demo`, HU-04 rate limit estricto, HSTS/CSP/Permissions-Policy, contraseña min. 8, `npm audit fix`), eliminación de `netlify.toml` | PR #1 | Completado |
| Fase 2 | CI real con Postgres 17 y ESLint flat config (HU-07), suite de integración Vitest (HU-08), smoke + E2E Playwright (HU-06), observabilidad JSON/`/ready`/`/metrics` (HU-09), Docker multi-stage no root (HU-10) y OpenAPI 3.1 en `/api/docs` | PR #2 | Completado |
| Fase 3 | Gráficas SVG accesibles (HU-05), alertas de presupuesto (80% y 100%), metas de ahorro, movimientos recurrentes idempotentes, búsqueda y paginación servidor, importación CSV con Zod, exportación PDF en navegador, tema claro/oscuro sin FOUC, PWA y demo enriquecida | PR #3 | Completado |
| Fase 4 | Infraestructura nueva aislada: PostgreSQL 17 en Supabase (`cloudbudget-demo`), API y Web en Vercel (`FERCH`), eliminación de `render.yaml`, verificación en vivo con `curl` y Chrome | PR #4, #5, #6 | Completado |
| Fase 5 | Pasada de diseño y accesibilidad (HU-11: contraste AA claro/oscuro, `ConfirmDialog.vue` accesible, Poppins autoalojada, focos visibles, áreas táctiles 44px, estados de carga), documentación y créditos honestos (HU-01 y HU-12), capturas regeneradas, Lighthouse y release `v1.0.0` | `sprint5/cierre` | En cierre |
