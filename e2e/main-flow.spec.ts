import { expect, test } from '@playwright/test'

test('flujo principal: login demo, dashboard, crear movimiento y cerrar sesión', async ({ page }) => {
  const uniqueDescription = `Café E2E ${Date.now()}`

  await page.goto('/login')
  await page.getByRole('button', { name: 'Probar demo' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Dashboard mensual' })).toBeVisible()

  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Movimientos' }).click()
  await expect(page).toHaveURL(/\/transactions$/)
  await expect(page.getByRole('heading', { name: 'Ingresos y gastos' })).toBeVisible()

  const categorySelect = page.getByLabel('Categoría').first()
  await expect(categorySelect.locator('option')).not.toHaveCount(1)
  const firstCategoryValue = await categorySelect.locator('option').nth(1).getAttribute('value')
  expect(firstCategoryValue).toBeTruthy()
  await categorySelect.selectOption(firstCategoryValue!)

  await page.getByLabel('Importe (MXN)').fill('125.50')
  await page.getByLabel('Descripción').fill(uniqueDescription)
  await page.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByText('Movimiento registrado correctamente.')).toBeVisible()
  await expect(page.getByRole('cell', { name: uniqueDescription })).toBeVisible()

  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login$/)
})
