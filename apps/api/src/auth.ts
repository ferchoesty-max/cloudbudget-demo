import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

export interface AuthTokenPayload {
  sub: number
  email: string
  full_name: string
  iat: number
  exp: number
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 días
const ephemeralDevSecret = randomBytes(32).toString('hex')

export function assertAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET es obligatorio cuando NODE_ENV=production')
  }
  return ephemeralDevSecret
}

function getAuthSecret(): string {
  return assertAuthSecret()
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false

  const [, salt, expectedHex] = parts
  if (!salt || !expectedHex) return false

  const expected = Buffer.from(expectedHex, 'hex')
  const actual = scryptSync(password, salt, 64)
  if (expected.length !== actual.length) return false

  return timingSafeEqual(expected, actual)
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

export function signToken(user: { id: number; email: string; full_name: string }): string {
  const now = Math.floor(Date.now() / 1000)
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = encodeBase64Url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      full_name: user.full_name,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    } satisfies AuthTokenPayload),
  )
  const signature = createHmac('sha256', getAuthSecret())
    .update(`${header}.${payload}`)
    .digest('base64url')

  return `${header}.${payload}.${signature}`
}

export function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [header, payload, signature] = parts
  if (!header || !payload || !signature) return null

  const expectedSig = createHmac('sha256', getAuthSecret())
    .update(`${header}.${payload}`)
    .digest('base64url')

  const actualBuf = Buffer.from(signature)
  const expectedBuf = Buffer.from(expectedSig)
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthTokenPayload
    const now = Math.floor(Date.now() / 1000)
    if (!Number.isInteger(parsed.sub) || parsed.sub <= 0) return null
    if (!parsed.exp || parsed.exp < now) return null
    return parsed
  } catch {
    return null
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.header('authorization')
  if (!header) return null
  const [scheme, token] = header.split(/\s+/)
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null
  return token.trim()
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req)
  if (!token) {
    res.status(401).json({ error: { message: 'Sesión no iniciada' } })
    return
  }

  const payload = verifyToken(token)
  if (!payload) {
    res.status(401).json({ error: { message: 'Token inválido o expirado' } })
    return
  }

  req.authUser = payload
  next()
}

export function getAuthUserId(req: AuthenticatedRequest): number {
  const userId = req.authUser?.sub
  if (!Number.isInteger(userId) || !userId || userId <= 0) {
    throw new Error('Contexto de autenticación inválido')
  }
  return userId
}
