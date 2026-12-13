import { describe, expect, it } from 'vitest'
import { createPublicationSchema } from '@/lib/publications'
import { pageUpdateSchema, reorderSchema, templateConfigSchema } from '@/lib/schemas'
import { firstIssueMessage, registerSchema } from '@/lib/users'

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

  it('validates publication input', () => {
    expect(
      createPublicationSchema.safeParse({
        regionCode: '1709030',
        regionName: 'Taba Penanjung',
        year: 2025,
        edition: 2026,
        title: 'Kecamatan Taba Penanjung Dalam Angka 2026',
      }).success,
    ).toBe(true)
  })
})

describe('registerSchema', () => {
  const valid = {
    name: 'Siti Aminah',
    email: 'siti@example.com',
    password: 'rahasia123',
    confirmPassword: 'rahasia123',
  }

  it('menerima input valid', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true)
  })

  it('menolak password pendek, konfirmasi beda, email tidak valid, nama kosong', () => {
    expect(
      registerSchema.safeParse({ ...valid, password: 'pendek', confirmPassword: 'pendek' }).success,
    ).toBe(false)
    expect(registerSchema.safeParse({ ...valid, confirmPassword: 'beda12345' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...valid, email: 'bukan-email' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...valid, name: ' ' }).success).toBe(false)
  })

  it('membatasi password maksimal 72 karakter (batas bcrypt)', () => {
    const long = 'x'.repeat(73)
    expect(registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }).success).toBe(
      false,
    )
    const max = 'x'.repeat(72)
    expect(registerSchema.safeParse({ ...valid, password: max, confirmPassword: max }).success).toBe(
      true,
    )
  })

  it('menormalkan spasi dan huruf besar email', () => {
    const parsed = registerSchema.parse({
      ...valid,
      name: '  Siti Aminah ',
      email: '  Siti@Example.COM ',
    })
    expect(parsed.name).toBe('Siti Aminah')
    expect(parsed.email).toBe('siti@example.com')
  })

  it('memberi pesan error berbahasa Indonesia', () => {
    const result = registerSchema.safeParse({ ...valid, password: 'pendek', confirmPassword: 'beda' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(firstIssueMessage(result.error.flatten())).toBe('Password minimal 8 karakter')
    }

    const empty = registerSchema.safeParse({})
    expect(empty.success).toBe(false)
    if (!empty.success) {
      expect(firstIssueMessage(empty.error.flatten())).toBe('Nama wajib diisi')
    }
  })
})
