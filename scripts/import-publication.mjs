import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const extract = JSON.parse(await readFile('data/php-extract.json', 'utf8'))
const manifest = JSON.parse(await readFile('data/manifest.json', 'utf8'))

function statusFor(table) {
  const rows = table.rows?.length ?? 0
  const headers = table.headers?.length ?? 0
  if (rows === 0) return 'empty'
  if (headers === 0) return 'partial'
  return 'complete'
}

async function main() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const regionCode = process.env.IMPORT_REGION_CODE ?? '1709030'
    const regionName = process.env.IMPORT_REGION_NAME ?? 'Taba Penanjung'
    const year = Number(process.env.IMPORT_YEAR ?? 2025)
    const edition = Number(process.env.IMPORT_EDITION ?? 2026)
    const title =
      process.env.IMPORT_TITLE ?? 'Kecamatan Taba Penanjung Dalam Angka 2026'

    const region = await client.query(
      `INSERT INTO regions (code, name) VALUES ($1,$2)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [regionCode, regionName],
    )
    const regionId = region.rows[0].id

    let publication = await client.query(
      `SELECT id FROM publications WHERE region_id=$1 AND year=$2 AND edition=$3`,
      [regionId, year, edition],
    )
    if (publication.rows.length === 0) {
      publication = await client.query(
        `INSERT INTO publications (region_id, year, edition, title, status)
         VALUES ($1,$2,$3,$4,'draft') RETURNING id`,
        [regionId, year, edition, title],
      )
    }
    const publicationId = publication.rows[0].id

    let template = await client.query(
      `SELECT id FROM page_templates WHERE publication_id=$1 ORDER BY created_at LIMIT 1`,
      [publicationId],
    )
    if (template.rows.length === 0) {
      template = await client.query(
        `INSERT INTO page_templates (publication_id, name, config)
         VALUES ($1,$2,$3) RETURNING id`,
        [publicationId, 'Baseline A5', JSON.stringify({ width: 419.64, height: 595.32 })],
      )
    }
    const templateId = template.rows[0].id

    for (const table of Object.values(extract.tables)) {
      await client.query(
        `INSERT INTO data_snapshots (publication_id, table_id, title, payload, status, row_count)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (publication_id, table_id) DO UPDATE
         SET title=EXCLUDED.title, payload=EXCLUDED.payload, status=EXCLUDED.status,
             row_count=EXCLUDED.row_count, updated_at=now()`,
        [
          publicationId,
          table.id,
          table.title_text,
          JSON.stringify({
            title_html: table.title_html,
            title_text: table.title_text,
            subtitle_html: table.subtitle_html,
            subtitle_text: table.subtitle_text,
            headers: table.headers,
            rows: table.rows,
            source_html: table.source_html,
          }),
          statusFor(table),
          table.rows?.length ?? 0,
        ],
      )
    }

    for (const page of manifest.pages) {
      const table = page.table ? extract.tables[page.table] : null
      const kind = page.type === 'table' ? 'table' : 'static'
      const pageTitle = table?.title_text ?? `Halaman ${page.pdf}`
      await client.query(
        `INSERT INTO pages (publication_id, template_id, position, title, kind, config)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (publication_id, position) DO UPDATE
         SET title=EXCLUDED.title, kind=EXCLUDED.kind, template_id=EXCLUDED.template_id`,
        [
          publicationId,
          templateId,
          page.pdf,
          pageTitle,
          kind,
          JSON.stringify({
            pdfPage: page.pdf,
            table: page.table ?? null,
            part: page.part ?? 0,
            printed: page.printed ?? null,
          }),
        ],
      )
    }

    await client.query('COMMIT')
    console.log(`Impor selesai. publicationId=${publicationId}`)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
