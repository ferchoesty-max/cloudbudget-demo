import { z } from 'zod'

export const categoryTypeSchema = z.enum(['income', 'expense'])
export type CategoryType = z.infer<typeof categoryTypeSchema>

export const categorySchema = z.object({
  user_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, 'El nombre requiere al menos 2 caracteres').max(80),
  type: categoryTypeSchema,
})

export const transactionSchema = z.object({
  user_id: z.coerce.number().int().positive(),
  category_id: z.coerce.number().int().positive(),
  type: categoryTypeSchema,
  amount: z.coerce.number().positive('El importe debe ser mayor a 0').max(999999999.99),
  description: z.string().trim().min(2, 'Agrega una descripción breve').max(200),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha YYYY-MM-DD'),
})

export const budgetSchema = z.object({
  user_id: z.coerce.number().int().positive(),
  category_id: z.coerce.number().int().positive(),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Formato de mes YYYY-MM'),
  limit_amount: z.coerce.number().positive('El presupuesto debe ser mayor a 0').max(999999999.99),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Ingresa un correo electrónico válido'),
  password: z.string().min(8, 'La contraseña requiere al menos 8 caracteres').max(100),
})

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'El nombre requiere al menos 2 caracteres').max(120),
  email: z.string().trim().toLowerCase().email('Ingresa un correo electrónico válido').max(180),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100),
})

export const goalSchema = z.object({
  name: z.string().trim().min(2, 'El nombre requiere al menos 2 caracteres').max(100),
  target_amount: z.coerce.number().positive('El objetivo debe ser mayor a 0').max(999999999.99),
  saved_amount: z.coerce.number().min(0, 'El ahorro no puede ser negativo').max(999999999.99).optional().default(0),
  target_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha YYYY-MM-DD').nullable().optional(),
})

export const goalUpdateSchema = goalSchema.partial().refine((obj) => Object.keys(obj).length > 0, {
  message: 'Indica al menos un campo para actualizar',
})

export const goalContributionSchema = z.object({
  amount: z.coerce.number().positive('La aportación debe ser mayor a 0').max(999999999.99),
})

export const recurringFrequencySchema = z.enum(['monthly', 'weekly'])
export type RecurringFrequency = z.infer<typeof recurringFrequencySchema>

export const recurringSchema = z.object({
  category_id: z.coerce.number().int().positive(),
  type: categoryTypeSchema,
  amount: z.coerce.number().positive('El importe debe ser mayor a 0').max(999999999.99),
  description: z.string().trim().min(2, 'Agrega una descripción breve').max(200),
  frequency: recurringFrequencySchema,
  day_of_period: z.coerce.number().int().min(1).max(31),
})

export const csvImportRowSchema = z.object({
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (usa YYYY-MM-DD)'),
  category_name: z.string().trim().min(1, 'Categoría requerida').max(80),
  type: categoryTypeSchema,
  amount: z.coerce.number().positive('El importe debe ser mayor a 0').max(999999999.99),
  description: z.string().trim().min(2, 'Descripción muy corta').max(200),
})

export const CSV_MAX_BYTES = 200 * 1024
export const CSV_MAX_ROWS = 200

export interface User {
  id: number
  full_name: string
  email: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface Category {
  id: number
  user_id: number
  name: string
  type: CategoryType
}

export interface TransactionItem {
  id: number
  user_id: number
  category_id: number
  category_name: string
  type: CategoryType
  amount: number
  description: string
  occurred_on: string
}

export interface PaginationMeta {
  page: number
  page_size: number
  total: number
  total_pages: number
}

export interface BudgetItem {
  id: number
  user_id: number
  category_id: number
  category_name: string
  month: string
  limit_amount: number
  spent_amount: number
  remaining_amount: number
}

export interface MonthlyReport {
  month: string
  user_id: number
  total_income: number
  total_expense: number
  balance: number
  budgets: BudgetItem[]
}

export interface MonthlyHistoryPoint {
  month: string
  total_income: number
  total_expense: number
  balance: number
}

export interface CategoryBreakdownItem {
  category_id: number
  category_name: string
  total: number
}

export interface HistoryReport {
  month: string
  months: MonthlyHistoryPoint[]
  categories: CategoryBreakdownItem[]
}

export interface SavingsGoal {
  id: number
  user_id: number
  name: string
  target_amount: number
  saved_amount: number
  target_date: string | null
}

export interface RecurringTransaction {
  id: number
  user_id: number
  category_id: number
  category_name: string
  type: CategoryType
  amount: number
  description: string
  frequency: RecurringFrequency
  day_of_period: number
}

export interface RecurringGenerationResult {
  period: string
  generated: number
  skipped: number
}

export interface CsvImportRowError {
  row: number
  message: string
}

export interface CsvImportParsedRow {
  row: number
  occurred_on: string
  category_name: string
  type: CategoryType
  amount: number
  description: string
}

export interface CsvImportResult {
  inserted: number
  errors: CsvImportRowError[]
}

// ponytail: esquemas y helpers compartidos para evitar duplicar regex y fórmulas entre API y Web
export const monthQuerySchema = z.string().regex(/^\d{4}-\d{2}$/, 'Formato de mes YYYY-MM')

export const transactionFilterSchema = z.object({
  category_id: z.coerce.number().int().positive().optional(),
  type: categoryTypeSchema.optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha YYYY-MM-DD').optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha YYYY-MM-DD').optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
}).refine((f) => !f.from || !f.to || f.from <= f.to, {
  message: 'La fecha inicial no puede ser mayor a la fecha final',
  path: ['from'],
})

export type BudgetStatus = 'ok' | 'warning' | 'exceeded'

export function currentMonth(date = new Date()): string {
  return date.toISOString().slice(0, 7)
}

export function recentMonths(anchorMonth: string, count = 6): string[] {
  const [yearStr, monthStr] = anchorMonth.split('-')
  const baseYear = Number(yearStr)
  const baseMonth = Number(monthStr) - 1
  const list: string[] = []
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1))
    list.push(d.toISOString().slice(0, 7))
  }
  return list
}

export function budgetUsagePercent(spent: number, limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0 || !Number.isFinite(spent)) return 0
  return Math.min(100, Math.max(0, Math.round((spent / limit) * 100)))
}

export function getBudgetStatus(spent: number, limit: number): BudgetStatus {
  if (!Number.isFinite(limit) || limit <= 0 || spent >= limit) return 'exceeded'
  if (spent >= limit * 0.8) return 'warning'
  return 'ok'
}

export interface TransactionSummary {
  income: number
  expense: number
  balance: number
  count: number
}

// ponytail: acumula en centavos enteros para evitar errores de punto flotante
export function summarizeTransactions(
  items: ReadonlyArray<Pick<TransactionItem, 'type' | 'amount'>>,
): TransactionSummary {
  let incomeCents = 0
  let expenseCents = 0
  for (const item of items) {
    const cents = Math.round((Number(item.amount) || 0) * 100)
    if (item.type === 'income') incomeCents += cents
    else expenseCents += cents
  }
  return {
    income: incomeCents / 100,
    expense: expenseCents / 100,
    balance: (incomeCents - expenseCents) / 100,
    count: items.length,
  }
}

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function transactionsToCsv(items: ReadonlyArray<TransactionItem>): string {
  const header = 'fecha,categoria,tipo,importe,descripcion'
  const rows = items.map((tx) =>
    [tx.occurred_on, tx.category_name, tx.type, tx.amount.toFixed(2), tx.description]
      .map(escapeCsvCell)
      .join(','),
  )
  return [header, ...rows].join('\n')
}

function splitCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current)
  return result
}

export function parseTransactionsCsv(raw: string): {
  validRows: CsvImportParsedRow[]
  errors: CsvImportRowError[]
  limitError?: string
} {
  if (new TextEncoder().encode(raw).byteLength > CSV_MAX_BYTES) {
    return { validRows: [], errors: [], limitError: 'El archivo CSV supera el límite de 200 KB' }
  }
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim() !== '')
  if (lines.length === 0) {
    return { validRows: [], errors: [{ row: 1, message: 'El archivo CSV está vacío' }] }
  }
  const firstCells = splitCsvLine(lines[0] ?? '').map((c) => c.trim().toLowerCase())
  const hasHeader = firstCells[0] === 'fecha' || firstCells[0] === 'occurred_on'
  const dataLines = hasHeader ? lines.slice(1) : lines
  if (dataLines.length > CSV_MAX_ROWS) {
    return { validRows: [], errors: [], limitError: `El archivo CSV supera el límite de ${CSV_MAX_ROWS} filas` }
  }

  const validRows: CsvImportParsedRow[] = []
  const errors: CsvImportRowError[] = []

  dataLines.forEach((line, idx) => {
    const rowNum = idx + (hasHeader ? 2 : 1)
    const cells = splitCsvLine(line)
    if (cells.length < 5) {
      errors.push({ row: rowNum, message: 'Se requieren 5 columnas: fecha,categoria,tipo,importe,descripcion' })
      return
    }
    const parsed = csvImportRowSchema.safeParse({
      occurred_on: cells[0]?.trim(),
      category_name: cells[1]?.trim(),
      type: cells[2]?.trim().toLowerCase(),
      amount: cells[3]?.trim(),
      description: cells[4]?.trim(),
    })
    if (!parsed.success) {
      const msg = parsed.error.issues.map((issue) => issue.message).join('; ')
      errors.push({ row: rowNum, message: msg })
      return
    }
    validRows.push({ row: rowNum, ...parsed.data })
  })

  return { validRows, errors }
}

function escapePdfText(input: string): string {
  // Normaliza acentos a ASCII legible para la fuente Helvetica estándar de PDF 1.4
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

// ponytail: generador PDF 1.4 mínimo sin dependencias externas para exportar reportes en el navegador
export function buildMonthlyReportPdf(
  report: MonthlyReport,
  categories: ReadonlyArray<CategoryBreakdownItem>,
  userName: string,
): Uint8Array {
  const lines: string[] = [
    `CloudBudget - Reporte Mensual ${report.month}`,
    `Usuario: ${userName}`,
    '',
    `Ingresos totales: MXN ${report.total_income.toFixed(2)}`,
    `Gastos totales:   MXN ${report.total_expense.toFixed(2)}`,
    `Balance neto:     MXN ${report.balance.toFixed(2)}`,
    '',
    'Presupuestos del mes:',
  ]

  if (report.budgets.length === 0) {
    lines.push('  Sin presupuestos configurados.')
  } else {
    for (const b of report.budgets) {
      const pct = budgetUsagePercent(b.spent_amount, b.limit_amount)
      const status = getBudgetStatus(b.spent_amount, b.limit_amount)
      lines.push(`  - ${b.category_name}: ${b.spent_amount.toFixed(2)} / ${b.limit_amount.toFixed(2)} (${pct}%, ${status})`)
    }
  }

  lines.push('', 'Gastos por categoria:')
  if (categories.length === 0) {
    lines.push('  Sin gastos registrados en el periodo.')
  } else {
    for (const c of categories) {
      lines.push(`  - ${c.category_name}: MXN ${c.total.toFixed(2)}`)
    }
  }

  const contentCommands = ['BT', '/F1 12 Tf', '50 760 Td', '18 TL']
  lines.forEach((line, idx) => {
    if (idx === 0) {
      contentCommands.push('/F1 16 Tf')
      contentCommands.push(`(${escapePdfText(line)}) Tj`)
      contentCommands.push('/F1 11 Tf')
    } else {
      contentCommands.push(`T* (${escapePdfText(line)}) Tj`)
    }
  })
  contentCommands.push('ET')
  const stream = contentCommands.join('\n')

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(pdf.length)
    pdf += obj
  }
  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}
