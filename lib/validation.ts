export type SnapshotStatus = 'complete' | 'partial' | 'empty'

export type SnapshotLike = {
  tableId: string
  title?: string
  rowCount: number
  payload: Record<string, unknown>
}

export type ValidationResult = {
  tableId: string
  title: string
  status: SnapshotStatus
  rowCount: number
  message: string
}

export function evaluateSnapshot(snapshot: SnapshotLike): ValidationResult {
  const payload = snapshot.payload ?? {}
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  const headers = Array.isArray(payload.headers) ? payload.headers : []
  const rowCount = snapshot.rowCount || rows.length

  let status: SnapshotStatus = 'complete'
  let message = 'Data lengkap'

  const headerColumns = Array.isArray(headers[0]) ? Math.max(...headers.map((h) => h.length)) : headers.length
  const cellCount = (row: unknown) => {
    if (Array.isArray(row)) return row.length
    if (row && typeof row === 'object' && Array.isArray((row as { cells?: unknown[] }).cells)) {
      return (row as { cells: unknown[] }).cells.length
    }
    return 0
  }

  if (rowCount === 0) {
    status = 'empty'
    message = 'Tabel belum memiliki baris data'
  } else if (headerColumns === 0) {
    status = 'partial'
    message = 'Header tabel belum tersedia'
  } else if (rows.some((row) => cellCount(row) < headerColumns)) {
    status = 'partial'
    message = 'Ada baris dengan kolom kurang dari header'
  }

  return {
    tableId: snapshot.tableId,
    title: snapshot.title ?? snapshot.tableId,
    status,
    rowCount,
    message,
  }
}

export function summarize(snapshots: SnapshotLike[], requiredTables: string[]) {
  const results = snapshots.map(evaluateSnapshot)
  const byId = new Map(results.map((result) => [result.tableId, result]))
  const missing = requiredTables
    .filter((tableId) => !byId.has(tableId))
    .map<ValidationResult>((tableId) => ({
      tableId,
      title: tableId,
      status: 'empty',
      rowCount: 0,
      message: 'Snapshot tabel belum diimpor',
    }))
  const all = [...results, ...missing]
  return {
    results: all,
    complete: all.filter((result) => result.status === 'complete').length,
    partial: all.filter((result) => result.status === 'partial').length,
    empty: all.filter((result) => result.status === 'empty').length,
    canExport: all.length > 0 && all.every((result) => result.status === 'complete'),
  }
}
