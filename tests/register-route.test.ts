import { beforeEach, describe, expect, it, vi } from 'vitest'

const inserted: Array<Record<string, unknown>> = []
let insertError: unknown = null

vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              id: 'new-user',
              email: 'siti@example.com',
              name: 'Siti Aminah',
              passwordHash: 'hashed:rahasia123',
              role: 'viewer',
              active: true,
            },
          ],
        }),
      }),
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => ({
        returning: async () => {
          if (insertError) throw insertError
          inserted.push(values)
          return [{ id: 'new-user', ...values }]
        },
      }),
    }),
  },
}))

const cookieStore = new Map<string, string>()

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (cookieStore.has(name) ? { name, value: cookieStore.get(name) } : undefined),
    set: (name: string, value: string) => {
      cookieStore.set(name, value)
    },
    delete: (name: string) => {
      cookieStore.delete(name)
    },
  }),
}))

const hash = vi.fn(async (value: string) => `hashed:${value}`)

vi.mock('bcryptjs', () => ({
  default: { hash, compare: vi.fn(async () => true) },
}))

process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret'
process.env.ALLOW_REGISTRATION = 'true'

const { POST } = await import('@/app/api/auth/register/route')

function request(body: unknown) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

const valid = {
  name: 'Siti Aminah',
  email: 'Siti@Example.com',
  password: 'rahasia123',
  confirmPassword: 'rahasia123',
}

beforeEach(() => {
  inserted.length = 0
  insertError = null
  cookieStore.clear()
  hash.mockClear()
  process.env.ALLOW_REGISTRATION = 'true'
})

describe('POST /api/auth/register', () => {
  it('membuat akun viewer dan langsung memasang sesi', async () => {
    const response = await POST(request(valid))
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ ok: true, role: 'viewer' })
    expect(inserted).toHaveLength(1)
    expect(inserted[0]).toMatchObject({
      name: 'Siti Aminah',
      email: 'siti@example.com',
      passwordHash: 'hashed:rahasia123',
      role: 'viewer',
      active: true,
    })
    expect(hash).toHaveBeenCalledWith('rahasia123', 12)
    expect(cookieStore.has('dp_session')).toBe(true)
  })

  it('mengabaikan role/active yang dikirim klien', async () => {
    const response = await POST(
      request({ ...valid, role: 'admin', active: false, passwordHash: 'palsu' }),
    )
    expect(response.status).toBe(201)
    expect(inserted[0]).toMatchObject({ role: 'viewer', active: true })
  })

  it('membalas 409 untuk email yang sudah terdaftar', async () => {
    insertError = Object.assign(new Error('duplicate key value'), { code: '23505' })
    const response = await POST(request(valid))
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Email sudah terdaftar' })
    expect(cookieStore.has('dp_session')).toBe(false)
  })

  it('membalas 409 saat error dibungkus Drizzle (kode ada di cause)', async () => {
    insertError = new Error('Failed query: insert into "users"', {
      cause: Object.assign(new Error('duplicate key value'), {
        code: '23505',
        constraint: 'users_email_unique',
      }),
    })
    const response = await POST(request(valid))
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'Email sudah terdaftar' })
  })

  it('tidak menyamarkan pelanggaran unik dari indeks lain sebagai email duplikat', async () => {
    insertError = Object.assign(new Error('duplicate key value'), {
      code: '23505',
      constraint: 'other_unique',
    })
    const response = await POST(request(valid))
    expect(response.status).toBe(500)
  })

  it('membalas 500 untuk kegagalan database lain', async () => {
    insertError = Object.assign(new Error('connection refused'), { code: 'ECONNREFUSED' })
    const response = await POST(request(valid))
    expect(response.status).toBe(500)
  })

  it('menolak input tidak valid tanpa menyentuh database', async () => {
    const cases = [
      { ...valid, password: 'pendek', confirmPassword: 'pendek' },
      { ...valid, confirmPassword: 'beda12345' },
      { ...valid, email: 'bukan-email' },
      { ...valid, name: 'A' },
      { ...valid, email: undefined },
    ]
    for (const body of cases) {
      const response = await POST(request(body))
      expect(response.status).toBe(400)
      const payload = await response.json()
      expect(typeof payload.error).toBe('string')
      expect(payload.error).not.toBe('Input tidak valid')
    }
    expect(inserted).toHaveLength(0)
    expect(hash).not.toHaveBeenCalled()
  })

  it('menolak body yang bukan JSON', async () => {
    const response = await POST(
      new Request('http://localhost/api/auth/register', { method: 'POST', body: '{oops' }),
    )
    expect(response.status).toBe(400)
  })

  it('memblokir pendaftaran bila ALLOW_REGISTRATION=false', async () => {
    process.env.ALLOW_REGISTRATION = 'false'
    const response = await POST(request(valid))
    expect(response.status).toBe(403)
    expect(inserted).toHaveLength(0)
  })
})
