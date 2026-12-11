import { beforeEach, describe, expect, it, vi } from 'vitest'

const rows = [
  { id: '11111111-1111-4111-8111-111111111111' },
  { id: '22222222-2222-4222-8222-222222222222' },
]
const updates: unknown[] = []

vi.mock('@/lib/auth', () => ({
  getSession: vi.fn(async () => ({ id: 'user', role: 'editor' })),
}))

vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: async () => rows,
      }),
    }),
    transaction: async (callback: (tx: unknown) => Promise<void>) =>
      callback({
        update: () => ({
          set: (values: unknown) => ({
            where: async () => {
              updates.push(values)
            },
          }),
        }),
      }),
  },
}))

const { PATCH } = await import('@/app/api/studio/publications/[id]/pages/reorder/route')

function request(body: unknown) {
  return new Request('http://localhost/api/studio/publications/pub/pages/reorder', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

const params = Promise.resolve({ id: 'pub' })

beforeEach(() => {
  updates.length = 0
})

describe('PATCH reorder halaman', () => {
  it('menolak daftar duplikat', async () => {
    const response = await PATCH(request({ ids: [rows[0].id, rows[0].id] }), { params })
    expect(response.status).toBe(400)
    expect(updates).toHaveLength(0)
  })

  it('menolak daftar yang tidak cocok dengan isi publikasi', async () => {
    const response = await PATCH(request({ ids: [rows[0].id] }), { params })
    expect(response.status).toBe(400)
  })

  it('menyimpan posisi dalam dua fase', async () => {
    const response = await PATCH(request({ ids: [rows[1].id, rows[0].id] }), { params })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, count: 2 })
    expect(updates).toEqual([
      { position: -1 },
      { position: -2 },
      { position: 1 },
      { position: 2 },
    ])
  })
})
