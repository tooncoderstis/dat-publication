import { isAbsolute, relative, resolve } from 'node:path'

export const LOCAL_ARTIFACT_PREFIX = 'local:'

export function localOutputDir() {
  return process.env.EXPORT_OUTPUT_DIR?.trim() || null
}

export function localArtifactKey(relativePath: string) {
  return `${LOCAL_ARTIFACT_PREFIX}${relativePath.replace(/\\/g, '/')}`
}

/**
 * Mengubah artifactKey `local:<relative>` menjadi path absolut yang dijamin
 * berada di dalam EXPORT_OUTPUT_DIR (mencegah path traversal).
 */
export function resolveLocalArtifact(key: string): string | null {
  const root = localOutputDir()
  if (!root) return null
  if (!key.startsWith(LOCAL_ARTIFACT_PREFIX)) return null
  const relativePath = key.slice(LOCAL_ARTIFACT_PREFIX.length)
  if (!relativePath || isAbsolute(relativePath)) return null
  const rootAbs = resolve(root)
  const target = resolve(rootAbs, relativePath)
  const inside = relative(rootAbs, target)
  if (inside.startsWith('..') || isAbsolute(inside)) return null
  return target
}
