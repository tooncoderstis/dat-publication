import { afterEach, describe, expect, it } from 'vitest'
import { localArtifactKey, resolveLocalArtifact } from '@/lib/artifact'

const previous = process.env.EXPORT_OUTPUT_DIR

afterEach(() => {
  if (previous === undefined) delete process.env.EXPORT_OUTPUT_DIR
  else process.env.EXPORT_OUTPUT_DIR = previous
})

describe('resolveLocalArtifact', () => {
  it('returns null when EXPORT_OUTPUT_DIR is not set', () => {
    delete process.env.EXPORT_OUTPUT_DIR
    expect(resolveLocalArtifact('local:pub/1.pdf')).toBeNull()
  })

  it('resolves paths inside the export directory', () => {
    process.env.EXPORT_OUTPUT_DIR = 'dist/exports'
    const resolved = resolveLocalArtifact(localArtifactKey('pub/1.pdf'))
    expect(resolved).not.toBeNull()
    expect(resolved!.replace(/\\/g, '/')).toMatch(/dist\/exports\/pub\/1\.pdf$/)
  })

  it('rejects traversal and absolute paths', () => {
    process.env.EXPORT_OUTPUT_DIR = 'dist/exports'
    expect(resolveLocalArtifact('local:../../secret.pdf')).toBeNull()
    expect(resolveLocalArtifact('local:C:/Windows/win.ini')).toBeNull()
    expect(resolveLocalArtifact('exports/pub/1.pdf')).toBeNull()
  })
})
