import { describe, expect, it } from 'vitest'
import { createPublicationSchema, publicationPath } from '@/lib/publications'

describe('createPublicationSchema', () => {
  it('menerima input valid dan mengubah tipe angka', () => {
    const parsed = createPublicationSchema.parse({
      regionCode: '1709030',
      regionName: 'Taba Penanjung',
      year: '2025',
      edition: '2026',
      title: 'Kecamatan Taba Penanjung Dalam Angka 2026',
    })
    expect(parsed.year).toBe(2025)
    expect(parsed.edition).toBe(2026)
  })

  it('menolak tahun di luar rentang', () => {
    const result = createPublicationSchema.safeParse({
      regionCode: '1709030',
      regionName: 'Taba Penanjung',
      year: 1900,
      title: 'X',
    })
    expect(result.success).toBe(false)
  })
})

describe('publicationPath', () => {
  it('membuat path publik', () => {
    expect(publicationPath('1709030', 2025)).toBe('/1709030/2025')
  })
})
