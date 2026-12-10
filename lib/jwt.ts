import { SignJWT, jwtVerify } from 'jose'

export type Role = 'admin' | 'editor' | 'viewer'

export type SessionUser = {
  id: string
  email: string
  name: string
  role: Role
}

const COOKIE_NAME = 'dp_session'
const MAX_AGE = 60 * 60 * 24 * 7

function secret() {
  const value = process.env.AUTH_SECRET
  if (!value) throw new Error('AUTH_SECRET belum diset')
  return new TextEncoder().encode(value)
}

export async function signSession(user: SessionUser) {
  return new SignJWT({ email: user.email, name: user.name, role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret())
}

export async function verifySession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret())
    if (!payload.sub || typeof payload.role !== 'string') return null
    return {
      id: payload.sub,
      email: String(payload.email ?? ''),
      name: String(payload.name ?? ''),
      role: payload.role as Role,
    }
  } catch {
    return null
  }
}

export const sessionCookie = {
  name: COOKIE_NAME,
  maxAge: MAX_AGE,
  options: {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  },
}

export function canEdit(role: Role | undefined) {
  return role === 'admin' || role === 'editor'
}
