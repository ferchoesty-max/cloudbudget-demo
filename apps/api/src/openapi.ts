export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'CloudBudget API',
    version: '1.0.0',
    description: 'API REST de finanzas personales: autenticación JWT, categorías, movimientos, presupuestos y reporte mensual.',
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Estado básico de la API', responses: { '200': { description: 'OK' } } },
    },
    '/api/health': {
      get: { summary: 'Estado básico de la API', responses: { '200': { description: 'OK' } } },
    },
    '/ready': {
      get: {
        summary: 'Readiness con chequeo de BD, versión, commit y errores 5xx',
        responses: {
          '200': { description: 'Lista para tráfico' },
          '503': { description: 'Base de datos no disponible' },
        },
      },
    },
    '/metrics': {
      get: { summary: 'Métricas mínimas de proceso y contador 5xx', responses: { '200': { description: 'OK' } } },
    },
    '/api/auth/register': {
      post: {
        summary: 'Registrar usuario (contraseña mínima 8 caracteres)',
        responses: {
          '201': { description: 'Usuario creado con token JWT' },
          '400': { description: 'Datos inválidos' },
          '409': { description: 'Correo ya registrado' },
          '429': { description: 'Límite de intentos excedido' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Iniciar sesión con correo y contraseña',
        responses: {
          '200': { description: 'Token JWT y usuario' },
          '401': { description: 'Credenciales inválidas' },
          '429': { description: 'Límite de intentos excedido' },
        },
      },
    },
    '/api/auth/demo': {
      post: {
        summary: 'Crear o reutilizar cuenta demo aislada y devolver token JWT',
        responses: {
          '200': { description: 'Token JWT y cuenta demo' },
          '429': { description: 'Límite de intentos excedido' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        summary: 'Perfil del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Usuario autenticado' },
          '401': { description: 'No autenticado' },
        },
      },
    },
    '/api/categories': {
      get: {
        summary: 'Listar categorías del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Lista de categorías' }, '401': { description: 'No autenticado' } },
      },
      post: {
        summary: 'Crear categoría',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Categoría creada' },
          '400': { description: 'Datos inválidos' },
          '401': { description: 'No autenticado' },
          '409': { description: 'Categoría duplicada' },
        },
      },
    },
    '/api/categories/{id}': {
      delete: {
        summary: 'Eliminar categoría propia',
        security: [{ bearerAuth: [] }],
        responses: {
          '204': { description: 'Eliminada' },
          '400': { description: 'ID inválido o en uso' },
          '401': { description: 'No autenticado' },
          '404': { description: 'No encontrada para el usuario' },
        },
      },
    },
    '/api/transactions': {
      get: {
        summary: 'Listar movimientos del usuario autenticado con filtros opcionales',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Lista de movimientos' }, '401': { description: 'No autenticado' } },
      },
      post: {
        summary: 'Registrar ingreso o gasto',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Movimiento creado' },
          '400': { description: 'Datos inválidos o categoría ajena' },
          '401': { description: 'No autenticado' },
        },
      },
    },
    '/api/transactions/{id}': {
      delete: {
        summary: 'Eliminar movimiento propio',
        security: [{ bearerAuth: [] }],
        responses: {
          '204': { description: 'Eliminado' },
          '401': { description: 'No autenticado' },
          '404': { description: 'No encontrado para el usuario' },
        },
      },
    },
    '/api/budgets': {
      get: {
        summary: 'Listar presupuestos mensuales del usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Lista de presupuestos' }, '401': { description: 'No autenticado' } },
      },
      post: {
        summary: 'Crear o actualizar presupuesto mensual',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Presupuesto guardado' },
          '400': { description: 'Datos inválidos o categoría ajena' },
          '401': { description: 'No autenticado' },
        },
      },
    },
    '/api/budgets/{id}': {
      delete: {
        summary: 'Eliminar presupuesto propio',
        security: [{ bearerAuth: [] }],
        responses: {
          '204': { description: 'Eliminado' },
          '401': { description: 'No autenticado' },
          '404': { description: 'No encontrado para el usuario' },
        },
      },
    },
    '/api/reports/monthly': {
      get: {
        summary: 'Reporte mensual de ingresos, gastos, saldo y presupuestos',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Reporte mensual' }, '401': { description: 'No autenticado' } },
      },
    },
    '/api/reports/history': {
      get: {
        summary: 'Histórico de ingresos vs gastos (últimos 6 meses) y desglose de gastos por categoría',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Histórico y desglose' }, '401': { description: 'No autenticado' } },
      },
    },
    '/api/transactions/import': {
      post: {
        summary: 'Importar movimientos desde CSV con validación Zod y reporte de errores por fila',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Resumen de importación' }, '400': { description: 'CSV inválido o fuera de límite' }, '401': { description: 'No autenticado' } },
      },
    },
    '/api/goals': {
      get: {
        summary: 'Listar metas de ahorro del usuario',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Lista de metas' }, '401': { description: 'No autenticado' } },
      },
      post: {
        summary: 'Crear meta de ahorro',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Meta creada' }, '400': { description: 'Datos inválidos' }, '401': { description: 'No autenticado' } },
      },
    },
    '/api/goals/{id}': {
      patch: {
        summary: 'Actualizar meta de ahorro propia',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Meta actualizada' }, '401': { description: 'No autenticado' }, '404': { description: 'No encontrada' } },
      },
      delete: {
        summary: 'Eliminar meta de ahorro propia',
        security: [{ bearerAuth: [] }],
        responses: { '204': { description: 'Eliminada' }, '401': { description: 'No autenticado' }, '404': { description: 'No encontrada' } },
      },
    },
    '/api/goals/{id}/contribute': {
      post: {
        summary: 'Registrar aportación a una meta de ahorro propia',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Meta actualizada' }, '400': { description: 'Monto inválido' }, '401': { description: 'No autenticado' }, '404': { description: 'No encontrada' } },
      },
    },
    '/api/recurring': {
      get: {
        summary: 'Listar plantillas de movimientos recurrentes del usuario',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Lista de plantillas' }, '401': { description: 'No autenticado' } },
      },
      post: {
        summary: 'Crear plantilla recurrente (mensual o semanal)',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Plantilla creada' }, '400': { description: 'Datos inválidos' }, '401': { description: 'No autenticado' } },
      },
    },
    '/api/recurring/{id}': {
      delete: {
        summary: 'Eliminar plantilla recurrente propia',
        security: [{ bearerAuth: [] }],
        responses: { '204': { description: 'Eliminada' }, '401': { description: 'No autenticado' }, '404': { description: 'No encontrada' } },
      },
    },
    '/api/recurring/generate': {
      post: {
        summary: 'Generar de forma idempotente los movimientos pendientes del periodo',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Resumen de generación' }, '401': { description: 'No autenticado' } },
      },
    },
  },
} as const

export const docsHtml = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>CloudBudget API Docs</title>
  </head>
  <body>
    <script id="api-reference" data-url="/api/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`
