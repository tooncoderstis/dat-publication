import { describe, expect, it } from 'vitest'
import { pageUpdateSchema, reorderSchema, templateConfigSchema } from '@/lib/schemas'

describe('schemas', () => {
  it('accepts a valid page update with parent and template', () => {
    const parsed = pageUpdateSchema.safeParse({
      title: 'Halaman 1',
      parentId: '11111111-1111-4111-8111-111111111111',
      templateId: null,
      config: { background: '#fff' },
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects malformed ids', () => {
    expect(pageUpdateSchema.safeParse({ parentId: 'bukan-uuid' }).success).toBe(false)
    expect(reorderSchema.safeParse({ ids: ['x'] }).success).toBe(false)
    expect(reorderSchema.safeParse({ ids: [] }).success).toBe(false)
  })

  it('validates template config blocks', () => {
    const parsed = templateConfigSchema.safeParse({
      width: 419.64,
      height: 595.32,
      background: '#ffffff',
      blocks: [
        {
          id: 'b1',
          type: 'placeholder',
          position: 0,
          props: { slot: 'judul', x: 40, y: 40 },
        },
      ],
    })
    expect(parsed.success).toBe(true)

    expect(
      templateConfigSchema.safeParse({ blocks: [{ type: 'unknown', position: 0 }] }).success,
    ).toBe(false)
  })
})
