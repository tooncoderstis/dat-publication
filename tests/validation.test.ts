import { describe, expect, it } from 'vitest'
import { evaluateSnapshot, summarize } from '@/lib/validation'

describe('evaluateSnapshot', () => {
  it('menandai tabel kosong', () => {
    const result = evaluateSnapshot({ tableId: '1.1', rowCount: 0, payload: {} })
    expect(result.status).toBe('empty')
  })

  it('menandai tabel lengkap', () => {
    const result = evaluateSnapshot({
      tableId: '1.1',
      rowCount: 2,
      payload: {
        headers: [{ text: 'Desa' }, { text: 'Luas' }],
        rows: [[{ text: 'A' }, { text: '1' }], [{ text: 'B' }, { text: '2' }]],
      },
    })
    expect(result.status).toBe('complete')
  })

  it('menandai baris yang kolomnya kurang', () => {
    const result = evaluateSnapshot({
      tableId: '1.2',
      rowCount: 1,
      payload: {
        headers: [{ text: 'Desa' }, { text: 'Luas' }],
        rows: [[{ text: 'A' }]],
      },
    })
    expect(result.status).toBe('partial')
  })
})

describe('summarize', () => {
  it('menambahkan tabel wajib yang belum diimpor', () => {
    const summary = summarize(
      [{ tableId: '1.1', rowCount: 1, payload: { headers: [{}], rows: [[{}]] } }],
      ['1.1', '1.2'],
    )
    expect(summary.complete).toBe(1)
    expect(summary.empty).toBe(1)
    expect(summary.canExport).toBe(false)
  })

  it('mengizinkan ekspor hanya bila semua lengkap', () => {
    const summary = summarize(
      [{ tableId: '1.1', rowCount: 1, payload: { headers: [{}], rows: [[{}]] } }],
      ['1.1'],
    )
    expect(summary.canExport).toBe(true)
  })
})
