import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = await readFile(resolve(root, 'kcda.php'), 'utf8')
const out = src.replace('new PDO(', 'new PgShim(')

await writeFile(
  resolve(root, 'scripts/php/kcda_db.php'),
  `<?php\n// AUTO-GENERATED from kcda.php. Jangan edit manual.\n// Perubahan: new PDO -> new PgShim (cache PostgreSQL offline).\n${out.replace(/^<\?php\s*/, '')}`,
  'utf8'
)
console.log('scripts/php/kcda_db.php diperbarui')
