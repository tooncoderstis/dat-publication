import 'dotenv/config'
import { readFile, stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const read = async (path) => JSON.parse(await readFile(path, 'utf8'))

const reference = await read('reference/pages.json')
const manifest = await read('data/manifest.json')
const pdfTables = await read('data/pdf-tables.json')
const tableLayout = await read('data/table-layout.json')

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

function flattenSpans(page) {
  const words = Array.isArray(page.words) ? page.words : []
  const source = words.length
    ? words
    : (page.blocks ?? []).flatMap((block) => (block.lines ?? []).flatMap((line) => line.spans ?? []))
  return source
    .filter((span) => typeof span.text === 'string' && span.text.trim() !== '')
    .map((span) => ({
      text: span.text,
      bbox: span.bbox,
      font: span.font,
      size: span.size,
      color: span.color,
    }))
}

function baselineFor(page) {
  return {
    width: page.width,
    height: page.height,
    spans: flattenSpans(page),
    images: (page.images ?? []).map((image) => ({
      src: image.src,
      bbox: image.bbox,
      xref: image.xref,
    })),
    raster: page.raster ?? null,
    pill: page.pill ?? null,
    fullPageImage: Boolean(page.fullPageImage),
  }
}

async function assetSize(key) {
  try {
    const info = await stat(key)
    return info.size
  } catch {
    return 0
  }
}

async function main() {
  const regionCode = process.env.IMPORT_REGION_CODE ?? '1709030'
  const year = Number(process.env.IMPORT_YEAR ?? 2025)
  const edition = Number(process.env.IMPORT_EDITION ?? 2026)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const publication = await client.query(
      `SELECT p.id
         FROM publications p
         JOIN regions r ON r.id = p.region_id
        WHERE r.code = $1 AND p.year = $2 AND p.edition = $3`,
      [regionCode, year, edition],
    )
    if (publication.rows.length === 0) {
      throw new Error(
        `Publikasi ${regionCode}/${year}/${edition} tidak ditemukan. Jalankan npm run db:import dulu.`,
      )
    }
    const publicationId = publication.rows[0].id

    const existing = await client.query(
      `SELECT id FROM page_templates WHERE publication_id = $1 ORDER BY created_at LIMIT 1`,
      [publicationId],
    )
    let templateId = existing.rows[0]?.id
    if (!templateId) {
      const template = await client.query(
        `INSERT INTO page_templates (publication_id, name, config)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [publicationId, 'Baseline A5', JSON.stringify({ width: 419.64, height: 595.32 })],
      )
      templateId = template.rows[0].id
    }

    const referenceByPosition = new Map(reference.map((page) => [page.page, page]))
    const manifestByPosition = new Map(manifest.pages.map((page) => [page.pdf, page]))

    let updated = 0
    let missing = 0

    for (const entry of manifest.pages) {
      const position = entry.pdf
      const page = referenceByPosition.get(position)
      if (!page) {
        missing += 1
        continue
      }

      const patch = {
        baseline: baselineFor(page),
        source: 'baseline',
      }
      if (entry.type === 'table') {
        patch.tableGeom = pdfTables[String(position)] ?? null
        patch.tableLayout = entry.table ? (tableLayout[entry.table] ?? null) : null
        patch.tableMeta = {
          chapter: entry.chapter ?? '',
          chapterEn: entry.chapter_en ?? '',
          parity: entry.parity ?? 'odd',
          printed: entry.printed ?? null,
          continuation: Boolean(entry.continuation),
          section: entry.section ?? null,
          sectionHeading: entry.section_heading ?? null,
        }
      }

      const result = await client.query(
        `UPDATE pages
            SET config = config || $1::jsonb,
                template_id = COALESCE(template_id, $2)
          WHERE publication_id = $3 AND position = $4
          RETURNING id`,
        [JSON.stringify(patch), templateId, publicationId, position],
      )
      if (result.rowCount === 0) missing += 1
      else updated += 1
    }

    await client.query(
      `UPDATE page_templates SET config = config || $1::jsonb WHERE id = $2`,
      [JSON.stringify({ width: 419.64, height: 595.32, canvas: 'A5' }), templateId],
    )

    const assets = new Map()
    for (const page of reference) {
      for (const image of page.images ?? []) {
        if (image?.src) assets.set(image.src.replace(/^\//, ''), image.src)
      }
      if (page.raster) assets.set(page.raster.replace(/^\//, ''), page.raster)
    }

    let assetCount = 0
    for (const key of assets.keys()) {
      const candidate = `public/${key}`
      const size = await assetSize(candidate)
      if (size === 0) continue
      await client.query(
        `INSERT INTO assets (publication_id, key, mime, size)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (key) DO UPDATE SET mime = EXCLUDED.mime, size = EXCLUDED.size`,
        [publicationId, key, MIME[extname(key).toLowerCase()] ?? 'application/octet-stream', size],
      )
      assetCount += 1
    }

    await client.query('COMMIT')
    console.log(
      `Baseline diimpor: ${updated} halaman, ${assetCount} aset, ${missing} halaman tanpa referensi. publicationId=${publicationId}`,
    )
    if (missing > 0) process.exitCode = 2
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => pool.end())
