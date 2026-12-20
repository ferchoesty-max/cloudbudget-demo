# CloudBudget - Backlog Sprint 4

Fecha de auditoría: 2026-12-14. Solo lectura: sin commits, push, forks ni cambios de código.

## 1. Estado actual

- La carpeta local NO es un repo git y es un snapshot viejo: no tiene `.github/`, `.gitignore` ni `.env.example`, y varios archivos de `apps/api` y `apps/web` difieren del remoto (la copia local no incluye los endpoints de auth y login/registro vigentes en `main`).
- La auditoría de build, pruebas y seguridad se hizo sobre un clon de solo lectura de `main` (commit `dedce37`, merge del PR #18) en una carpeta temporal fuera del proyecto.
- Funcionalidad en `main`: categorías, transacciones, presupuestos, reporte mensual, registro/login/`/auth/me` con scrypt + JWT HS256, UI Nuxt con login/registro, dashboard con barras CSS (sin librería de gráficas), exportación CSV.
- Pruebas: 22 pruebas Vitest en un solo archivo (`app.test.ts`), sin base de datos real.

## 2. Remoto y dueño

- Repo: https://github.com/ferchoesty-max/cloudbudget (público, rama por defecto `main`, también `develop` y 13 ramas `feature/*`).
- Dueño: la cuenta `ferchoesty-max` (Fernando). No es un fork (`isFork: false`, sin `parent`) y nadie ha hecho fork de él.
- Colaboradores/contribuyentes: ferchoesty-max (15 commits), Eladio1234 (11), Sheby400 (11).
- `gh search repos cloudbudget` devuelve ~30 repos ajenos con nombre parecido; ninguno es de este equipo.
- Conclusión: el "fork a ferchoesty-max" no aplica; el repo ya vive en la cuenta de Fernando. No se puede hacer fork de un repo propio. Ver HU-01.
- Última ejecución de CI: success en `main` (2026-12-04). Protección de ramas con 1 aprobación requerida en `main`.

## 3. Estado de los deploys (curl -sI, 2026-12-14)

| URL | Resultado |
|---|---|
| https://cloudbudget-computoenlanube.netlify.app | HTTP/2 200 (vivo) |
| https://cloudbudget-api.onrender.com/ | 404 JSON (esperado, no hay ruta raíz) |
| https://cloudbudget-api.onrender.com/health | HTTP/2 200 |
| https://cloudbudget-api.onrender.com/api/health | HTTP/2 200 |
| Origin `https://evil.com` contra la API | 403 (CORS bloquea correctamente) |

Ambos deploys están vivos. Render plan free: riesgo de cold start (el smoke ya usa timeout de 90 s).

## 4. Resultados de build y pruebas (clon de `main`)

| Paso | Resultado |
|---|---|
| `npm ci` | OK. Avisos: 17 vulnerabilidades (1 low, 11 moderate, 2 high, 3 critical) en `npm audit`; aviso de scripts de esbuild |
| `npm run lint` | OK, pero solo ejecuta `node --check scripts/smoke.mjs` (no hay linter real) |
| `npm run typecheck` (build shared + api + `nuxt typecheck`) | OK |
| `npm test` (Vitest) | OK: 1 archivo, 22 pruebas pasadas, 2.59 s. Aviso en stderr: "DATABASE_URL no configurada" (pruebas sin BD) |
| `npm run build:web` (Nuxt generate) | OK: 9 rutas prerenderizadas, `.output/public` generado, 7.40 s |
| Docker: `docker compose up -d postgres` | El puerto 5433 estaba ocupado por otro contenedor ajeno (`gradecloud-postgres`); se repitió en el clon con puerto 5544 |
| `db:migrate` / `db:seed` | OK ("Migraciones ... aplicadas", "Datos semilla ... cargados") |
| `npm run smoke` contra API local | 7/7 OK (`/api/health`, `/ready`, `/api/users`, categories, transactions, budgets, reports) |
| Limpieza | `docker compose down -v` ejecutado; sin contenedores de cloudbudget restantes |

No existen pruebas de integración contra BD ni E2E de navegador. El "smoke" solo se corre a mano, no en CI.

## 5. Hallazgos priorizados

### Críticos / altos
1. **Las rutas de datos no exigen autenticación.** Existe login/JWT, pero `/api/users`, `/categories`, `/transactions`, `/budgets`, `/reports/monthly` aceptan `user_id` por query/body sin token. Cualquiera puede leer, crear y borrar datos de otro usuario (IDOR). Verificado: `GET /api/users` en producción devuelve nombres y correos de los usuarios sin token.
2. **Secreto JWT con valor por defecto.** `auth.ts` cae a `cloudbudget-dev-secret-change-in-prod` si falta `AUTH_SECRET`, y `render.yaml` no declara `AUTH_SECRET`. Si no está configurado a mano en Render, los tokens son falsificables.
3. **Seed en producción con contraseña conocida.** El `CMD` del Dockerfile de la API corre `db:seed:prod` en cada arranque, y el seed asigna `CloudBudget2026!` (literal en el repo público) a usuarios sin contraseña. Las cuentas demo de producción son accesibles.
4. **Dependencias vulnerables:** `npm audit` reporta 3 críticas y 2 altas (p. ej. `ws`).

### Medios
5. **CI débil:** usa `npm install` en lugar de `npm ci`; el lint no es un linter; no hay servicio Postgres, ni smoke, ni `npm audit`, ni cobertura; no hay gate de deploy (Render/Netlify despliegan al hacer merge, aparte de la CI).
6. **Docker:** la imagen de API corre como root, usa `npm install` y no es multi-stage (incluye devDependencies y fuentes); no hay `.dockerignore`; `web.Dockerfile` ejecuta `nuxt dev` (no apto para producción); `compose.yaml` fija el puerto 5433, que choca con otros proyectos locales.
7. **Hardening a medias:** cabeceras manuales (sin CSP ni HSTS), rate limit global en memoria (120/min, sin límite específico para login/registro, se reinicia por instancia), contraseña mínima de 6 caracteres, JWT guardado en `localStorage`.
8. **Observabilidad básica:** hay `X-Request-Id`, `/ready` y logs con `console.log` en texto plano; sin logs estructurados, sin métricas, sin monitor de uptime ni alertas.
9. **Dashboard sin gráficas reales:** solo barras CSS de presupuesto (`chartBars`); no hay serie temporal ni distribución por categoría.

### Bajos / documentales
10. El README atribuye a Fernando la arquitectura/Docker/CI/CD pero no aclara el rol de forma visible ni la relación con la cuenta `ferchoesty-max`; el README lo llama "Daniel" y los docs (`backlog.md`, `api.md`) no reflejan auth ni la protección de rutas.
11. `.gitignore` incluye `_agents/` (correcto: la guía no se publica). No hay `.env` versionado (solo `.env.example`, con valores de desarrollo). No se encontraron secretos reales en el repo; sí la contraseña demo del punto 3.
12. La copia local está desfasada del remoto (ver sección 1).

## 6. Historias de usuario

Escala de puntos: 1, 2, 3, 5, 8.

### HU-01 · Aclarar rol de Fernando y estado del repo (1 pt) · label: `docs`
Como reclutador que revisa el portafolio, quiero ver quién hizo qué, para entender el rol de Fernando.
- Nota: el repo ya es de `ferchoesty-max`; GitHub no permite fork de un repo propio. Si se quiere una copia de portafolio, se usa un repo/plantilla separado o un pin del repo, previa decisión de Fernando.
- Criterios de aceptación:
  - El README tiene una sección "Mi rol" con Fernando Daniel Tolentino Uribe: arquitectura, Docker, CI/CD, despliegue; y el crédito de Eladio (BD/API/tests) y Puga (UI).
  - El README enlaza el repo, ambos deploys y un resumen de la historia de PRs.
  - Se decide y documenta si habrá fork/copia de portafolio o solo el repo actual fijado en el perfil.
  - Local y remoto quedan sincronizados (clon limpio con `.github/`, `.gitignore`, `.env.example`).

### HU-02 · Autenticación obligatoria y aislamiento por usuario (8 pts) · label: `security`
Como usuario, quiero que solo yo vea y modifique mis datos.
- Criterios de aceptación:
  - Middleware que valida el JWT en todas las rutas salvo `/health`, `/ready`, `/auth/register` y `/auth/login`; sin token o token inválido devuelve 401.
  - `user_id` se toma del token, no del query/body; los recursos ajenos devuelven 404/403.
  - `GET /api/users` deja de ser público (eliminado o restringido).
  - Pruebas Vitest cubren 401, acceso cruzado entre usuarios y happy path de cada recurso.
  - El frontend envía el token en todas las llamadas y redirige a login ante 401.
  - `scripts/smoke.mjs` se adapta (login previo y token).

### HU-03 · Secretos de producción y seed seguro (3 pts) · label: `security`
Como equipo, quiero que producción no tenga secretos por defecto ni cuentas conocidas.
- Criterios de aceptación:
  - La API se niega a arrancar con `NODE_ENV=production` si falta `AUTH_SECRET` o es el valor por defecto.
  - `render.yaml` declara `AUTH_SECRET` (`generateValue: true` o `sync: false`).
  - El arranque de producción no ejecuta el seed demo; el seed queda como comando manual solo para desarrollo.
  - Se rota `AUTH_SECRET` en Render y se eliminan o resetean las cuentas demo en la BD de producción.

### HU-04 · Hardening HTTP y de dependencias (5 pts) · label: `security`
Como equipo, quiero reducir la superficie de ataque de la API.
- Criterios de aceptación:
  - Rate limit estricto para `/auth/login` y `/auth/register` (p. ej. 10/min por IP) con prueba.
  - Cabeceras de seguridad adicionales (HSTS, CSP para la API, Permissions-Policy) con prueba.
  - Contraseña mínima de 8 caracteres en el esquema Zod compartido.
  - `npm audit --omit=dev` sin vulnerabilidades altas ni críticas, o excepciones documentadas.
  - Se documenta la decisión sobre `localStorage` vs cookie httpOnly para el token.

### HU-05 · Gráficas en el dashboard (5 pts) · label: `feature`
Como usuario, quiero ver gráficas de mis finanzas del mes.
- Criterios de aceptación:
  - Gráfica de ingresos vs gastos por mes (últimos 6 meses) y de distribución de gastos por categoría.
  - Datos obtenidos del reporte de la API; si falta algún dato, se amplía el endpoint de reportes con prueba.
  - Estados de carga, vacío y error; texto alternativo y tabla accesible de respaldo.
  - Responsive en móvil (375 px) y escritorio sin desbordes.
  - `nuxt typecheck` y `build:web` en verde.

### HU-06 · Smoke E2E en CI con Postgres (5 pts) · label: `ci`
Como equipo, quiero que cada PR verifique la API contra una BD real.
- Criterios de aceptación:
  - Job de CI con servicio `postgres:17` que ejecuta migraciones, seed de prueba, levanta la API y corre `npm run smoke` (con login).
  - El job falla si falla cualquier chequeo y publica el log de la API como artefacto.
  - Duración total del job menor a 5 minutos.
  - El job es requisito de la protección de ramas de `main` y `develop`.

### HU-07 · Calidad de CI y lint real (3 pts) · label: `ci`
Como equipo, quiero una CI que detecte problemas de calidad reales.
- Criterios de aceptación:
  - Se usa `npm ci` con caché; el lint pasa a ESLint (o equivalente) sobre `apps/` y `packages/`.
  - Paso de `npm audit --omit=dev --audit-level=high` (informativo o bloqueante, decidido por el equipo).
  - Reporte de cobertura de Vitest como artefacto.
  - Los workflows usan permisos mínimos (`permissions: contents: read`).

### HU-08 · Pruebas de integración de la API con BD real (3 pts) · label: `testing`
Como equipo (Eladio), quiero pruebas que ejerciten SQL y migraciones reales.
- Criterios de aceptación:
  - Suite de integración con Postgres (servicio de CI o contenedor local) que corre migraciones desde cero.
  - Cubre CRUD de categorías, transacciones y presupuestos, el cálculo de saldo del reporte mensual y las restricciones de BD (23505, 23503, 23514).
  - El aviso "DATABASE_URL no configurada" desaparece de la salida de `npm test`.
  - Se documenta cómo correrla en local sin conflicto de puertos (puerto configurable por variable).

### HU-09 · Observabilidad básica (3 pts) · label: `ops`
Como equipo, quiero saber si la API está sana y diagnosticar fallos.
- Criterios de aceptación:
  - Logs JSON estructurados (método, ruta, estado, duración, request id) sin datos sensibles.
  - `/ready` reporta estado de BD y versión/commit; endpoint de métricas mínimas o contador de errores 5xx.
  - Monitor de uptime externo gratuito configurado sobre `/api/health`, con alerta por correo.
  - Los 500 incluyen el request id en la respuesta para correlacionar logs.

### HU-10 · Deploy estable y contenedores endurecidos (5 pts) · label: `devops`
Como equipo, quiero despliegues repetibles y estables.
- Criterios de aceptación:
  - `api.Dockerfile` multi-stage, `npm ci --omit=dev`, usuario no root, `HEALTHCHECK`; se agrega `.dockerignore`.
  - `web.Dockerfile` sirve el build estático (no `nuxt dev`).
  - `compose.yaml` toma el puerto de Postgres de una variable (`POSTGRES_PORT`) para evitar choques.
  - Migraciones se ejecutan una sola vez al desplegar, sin seed.
  - Estrategia contra cold start del plan free (keep-alive o aviso en UI) y `CORS_ORIGIN` verificado en Render.
  - Deploy de Netlify/Render solo después de CI en verde (auto-deploy tras checks) y documentado en `docs/architecture.md`.

### HU-11 · Pasada de diseño con UI UX Pro Max y Taste (5 pts) · label: `design`
Como usuario, quiero una interfaz coherente, legible y accesible.
- Criterios de aceptación:
  - Auditoría de las 6 pantallas (login, registro, dashboard, transacciones, categorías, presupuestos) con los lineamientos de UI UX Pro Max (contraste AA, foco visible, objetivos táctiles de 44 px, estados vacíos/errores).
  - Sistema de diseño unificado (tokens de color, tipografía, espaciado) siguiendo los criterios de Taste; fuentes autoalojadas o con carga optimizada.
  - Sin regresiones: `typecheck` y `build:web` en verde; revisión visual en 375, 768 y 1280 px.
  - Lighthouse de accesibilidad mayor o igual a 90 en dashboard y login.
  - Coordinar con Puga (dueño de la UI) y registrar capturas antes/después en `docs/`.

### HU-12 · Documentación sincronizada (2 pts) · label: `docs`
Como colaborador nuevo, quiero documentación que refleje el sistema real.
- Criterios de aceptación:
  - `docs/api.md` documenta auth (register/login/me), el requisito de token y los códigos de error.
  - `docs/architecture.md` y `docs/backlog.md` se actualizan (auth, CI, deploy, decisiones); este backlog se enlaza desde el README.
  - README: variables de entorno completas (`AUTH_SECRET`, `RATE_LIMIT_MAX`) y nota de conflicto del puerto 5433.
  - Se retira la contraseña demo del texto público o se marca como solo desarrollo.

## 7. Resumen de puntos

| HU | Título | Pts |
|---|---|---|
| HU-01 | Rol de Fernando y estado del repo | 1 |
| HU-02 | Autenticación obligatoria y aislamiento | 8 |
| HU-03 | Secretos de producción y seed seguro | 3 |
| HU-04 | Hardening HTTP y dependencias | 5 |
| HU-05 | Gráficas en el dashboard | 5 |
| HU-06 | Smoke E2E en CI con Postgres | 5 |
| HU-07 | Calidad de CI y lint real | 3 |
| HU-08 | Pruebas de integración con BD real | 3 |
| HU-09 | Observabilidad básica | 3 |
| HU-10 | Deploy estable y contenedores | 5 |
| HU-11 | Pasada de diseño (UI UX Pro Max y Taste) | 5 |
| HU-12 | Documentación sincronizada | 2 |
| **Total** | **12 historias** | **48** |

Cuenta: 1 + 8 + 3 + 5 + 5 + 5 + 3 + 3 + 3 + 5 + 5 + 2 = 48.

Orden sugerido: HU-03 y HU-02 primero (seguridad), luego HU-08, HU-06, HU-07 (calidad/CI), después HU-04, HU-10, HU-09, y al final HU-05, HU-11, HU-01, HU-12.
