import { beforeAll, describe, expect, it } from 'vitest'
import { signSession, verifySession } from '@/lib/jwt'

beforeAll(() => {
  process.env.AUTH_SECRET = 'test-secret-yang-cukup-panjang-32-karakter'
})

describe('session jwt', () => {
  it('menandatangani dan memverifikasi sesi', async () => {
    const token = await signSession({
      id: 'user-1',
      email: 'admin@example.com',
      name: 'Admin',
      role: 'admin',
    })
    const session = await verifySession(token)
    expect(session?.email).toBe('admin@example.com')
    expect(session?.role).toBe('admin')
  })

  it('menolak token rusak', async () => {
    const session = await verifySession('token-palsu')
    expect(session).toBeNull()
  })
})
