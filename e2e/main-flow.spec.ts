import { expect, test } from '@playwright/test'

test('flujo principal: demo, gráficas, filtros, meta de ahorro, modo oscuro y cierre de sesión', async ({ page }) => {
  const uniqueDescription = `Café E2E ${Date.now()}`
  const uniqueGoal = `Meta E2E ${Date.now()}`

  await page.goto('/login')
  await page.getByRole('button', { name: 'Probar demo' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Dashboard mensual' })).toBeVisible()

  // HU-05: gráficas SVG accesibles y alertas de presupuesto
  await expect(page.getByRole('heading', { name: 'Ingresos vs gastos (6 meses)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Gastos por categoría' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Gráfica de barras/i })).toBeVisible()
  await expect(page.getByRole('img', { name: /Gráfica de dona/i })).toBeVisible()

  // Movimientos: crear y filtrar por texto
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Movimientos' }).click()
  await expect(page).toHaveURL(/\/transactions$/)

  const categorySelect = page.getByLabel('Categoría').first()
  await expect(categorySelect.locator('option')).not.toHaveCount(1)
  const firstCategoryValue = await categorySelect.locator('option').nth(1).getAttribute('value')
  expect(firstCategoryValue).toBeTruthy()
  await categorySelect.selectOption(firstCategoryValue!)

  await page.getByLabel('Importe (MXN)').fill('125.50')
  await page.getByLabel('Descripción').fill(uniqueDescription)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Movimiento registrado correctamente.')).toBeVisible()

  await page.getByLabel('Buscar').fill(uniqueDescription)
  await page.getByRole('button', { name: 'Aplicar filtro' }).click()
  await expect(page.getByRole('cell', { name: uniqueDescription })).toBeVisible()

  // Metas de ahorro: crear una nueva meta
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Metas' }).click()
  await expect(page).toHaveURL(/\/goals$/)
  await page.getByLabel('Nombre').fill(uniqueGoal)
  await page.getByLabel('Objetivo (MXN)').fill('4500')
  await page.getByRole('button', { name: 'Crear meta' }).click()
  await expect(page.getByRole('heading', { name: uniqueGoal })).toBeVisible()

  // Modo oscuro
  const themeBtn = page.getByRole('button', { name: /Cambiar a modo/i })
  await themeBtn.click()
  await expect(page.locator('html')).toHaveClass(/dark/)

  // Cerrar sesión
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)
})
