import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
import { db } from '@/db'
import { users } from '@/db/schema'
import { sessionCookie, signSession, verifySession, type Role, type SessionUser } from './jwt'
import { DuplicateEmailError, isDuplicateEmailError } from './users'

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(sessionCookie.name)?.value
  if (!token) return null
  return verifySession(token)
}

export async function requireUser(roles?: Role[]) {
  const user = await getSession()
  if (!user) redirect('/login')
  if (roles && !roles.includes(user.role)) redirect('/studio?error=forbidden')
  return user
}

export async function login(email: string, password: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)
  if (!user || !user.active) return null
  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) return null
  const session = await signSession({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
  const store = await cookies()
  store.set(sessionCookie.name, session, sessionCookie.options)
  return user
}

export async function registerUser(input: { name: string; email: string; password: string }) {
  const passwordHash = await bcrypt.hash(input.password, 12)
  try {
    const [user] = await db
      .insert(users)
      .values({
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
        // Role & status tidak pernah berasal dari input pengguna.
        role: 'viewer',
        active: true,
      })
      .returning()
    return user
  } catch (error) {
    if (isDuplicateEmailError(error)) throw new DuplicateEmailError()
    throw error
  }
}

export async function logout() {
  const store = await cookies()
  store.delete(sessionCookie.name)
}
