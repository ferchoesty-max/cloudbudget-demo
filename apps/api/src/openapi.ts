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
