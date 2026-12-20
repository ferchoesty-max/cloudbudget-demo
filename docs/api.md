# Contrato de la API REST · CloudBudget

La especificación interactiva OpenAPI 3.1 (Scalar) está disponible en vivo en:

- **Docs interactivos:** `https://cloudbudget-api.vercel.app/api/docs`
- **Esquema OpenAPI 3.1 (JSON):** `https://cloudbudget-api.vercel.app/api/openapi.json`

Todas las rutas de datos requieren la cabecera `Authorization: Bearer <JWT>`. El `user_id` se obtiene exclusivamente del token firmado; los parámetros `user_id` en query, body o `x-user-id` son ignorados.

## Salud y observabilidad

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/health` | No | Estado básico del servicio Express | `200` |
| `GET` | `/ready` | No | Chequeo de PostgreSQL, versión, commit (`GIT_SHA` / `VERCEL_GIT_COMMIT_SHA`) y contador de 5xx | `200`, `503` |
| `GET` | `/metrics` | No | Métricas básicas de disponibilidad y errores 5xx | `200` |
| `GET` | `/api/openapi.json` | No | Especificación OpenAPI 3.1 en JSON | `200` |
| `GET` | `/api/docs` | No | Documentación interactiva Scalar | `200` |

## Autenticación (rate limit estricto por IP)

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | No | Registra un usuario nuevo (contraseña mínimo 8 caracteres) y crea categorías base | `201`, `400`, `409`, `429` |
| `POST` | `/api/auth/login` | No | Inicia sesión y devuelve `{ token, user }` | `200`, `400`, `401`, `429` |
| `POST` | `/api/auth/demo` | No | Crea o reutiliza una cuenta demo aislada con 6 meses de historial, presupuestos, metas y recurrentes | `200`, `429` |
| `GET` | `/api/auth/me` | JWT | Devuelve el perfil del usuario autenticado | `200`, `401` |

`GET /api/users` fue eliminado por seguridad (responde `404`).

## Categorías

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/categories` | JWT | Lista las categorías del usuario | `200`, `401` |
| `POST` | `/api/categories` | JWT | Crea una categoría (`income` o `expense`) | `201`, `400`, `401`, `409` |
| `DELETE` | `/api/categories/:id` | JWT | Elimina una categoría propia sin movimientos asociados | `204`, `400`, `401`, `404` |

## Movimientos e importación CSV

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/transactions` | JWT | Lista paginada con filtros: `category_id`, `type`, `from`, `to`, `search`, `page`, `page_size` | `200`, `400`, `401` |
| `POST` | `/api/transactions` | JWT | Registra un ingreso o gasto validando que la categoría pertenezca al usuario | `201`, `400`, `401` |
| `POST` | `/api/transactions/import` | JWT | Importa movimientos desde CSV validado con Zod (máx. 200 KB y 200 filas), con reporte de errores por fila | `200`, `400`, `401`, `413` |
| `DELETE` | `/api/transactions/:id` | JWT | Elimina un movimiento propio | `204`, `400`, `401`, `404` |

## Presupuestos

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/budgets?month=YYYY-MM` | JWT | Lista presupuestos del mes con gasto acumulado | `200`, `400`, `401` |
| `POST` | `/api/budgets` | JWT | Define o actualiza el tope mensual de una categoría propia | `200`, `400`, `401` |
| `DELETE` | `/api/budgets/:id` | JWT | Elimina un presupuesto propio | `204`, `400`, `401`, `404` |

## Metas de ahorro

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/goals` | JWT | Lista metas de ahorro del usuario | `200`, `401` |
| `POST` | `/api/goals` | JWT | Crea una meta con monto objetivo y fecha opcional | `201`, `400`, `401` |
| `PATCH` | `/api/goals/:id` | JWT | Actualiza una meta propia | `200`, `400`, `401`, `404` |
| `POST` | `/api/goals/:id/contribute` | JWT | Suma una aportación al monto ahorrado de la meta | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/goals/:id` | JWT | Elimina una meta propia | `204`, `400`, `401`, `404` |

## Movimientos recurrentes

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/recurring` | JWT | Lista plantillas recurrentes del usuario | `200`, `401` |
| `POST` | `/api/recurring` | JWT | Crea una plantilla mensual o semanal | `201`, `400`, `401` |
| `POST` | `/api/recurring/generate` | JWT | Genera de forma idempotente los movimientos pendientes del mes indicado (`{ month }`) | `200`, `400`, `401` |
| `DELETE` | `/api/recurring/:id` | JWT | Elimina una plantilla propia (conserva los movimientos ya generados) | `204`, `400`, `401`, `404` |

## Reportes

| Método | Ruta | Auth | Descripción | Códigos |
|---|---|---|---|---|
| `GET` | `/api/reports/monthly?month=YYYY-MM` | JWT | Totales de ingresos, gastos, balance y presupuestos del mes | `200`, `400`, `401` |
| `GET` | `/api/reports/history?month=YYYY-MM` | JWT | Histórico de 6 meses (ingresos, gastos, balance) y desglose de gastos por categoría del mes activo | `200`, `400`, `401` |

## Cobertura del contrato

La prueba unitaria en `apps/api/src/app.test.ts` verifica que todas las rutas documentadas en `apps/api/src/openapi.ts` estén realmente registradas en Express.
