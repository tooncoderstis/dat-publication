import 'dotenv/config'
import { Pool } from 'pg'
import { PgBoss } from 'pg-boss'

const EXPORT_QUEUE = 'export-publication'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

async function main() {
  const regionCode = process.argv[2] ?? process.env.IMPORT_REGION_CODE ?? '1709030'
  const year = Number(process.argv[3] ?? process.env.IMPORT_YEAR ?? 2025)
  const edition = Number(process.argv[4] ?? process.env.IMPORT_EDITION ?? 2026)

  const found = await pool.query(
    `SELECT p.id, p.title
       FROM publications p
       JOIN regions r ON r.id = p.region_id
      WHERE r.code = $1 AND p.year = $2 AND p.edition = $3`,
    [regionCode, year, edition],
  )
  if (found.rows.length === 0) {
    throw new Error(`Publikasi ${regionCode}/${year}/${edition} tidak ditemukan`)
  }
  const publication = found.rows[0]

  const job = await pool.query(
    `INSERT INTO export_jobs (publication_id, status) VALUES ($1, 'queued') RETURNING id`,
    [publication.id],
  )
  const jobId = job.rows[0].id

  const boss = new PgBoss({ connectionString: process.env.DATABASE_URL, schema: 'pgboss' })
  boss.on('error', (error) => console.error('[pg-boss]', error))
  await boss.start()
  await boss.createQueue(EXPORT_QUEUE)
  await boss.send(EXPORT_QUEUE, { publicationId: publication.id, jobId })
  await boss.stop()

  console.log(JSON.stringify({ publicationId: publication.id, jobId, title: publication.title }))
  await pool.end()
}

main().catch(async (error) => {
  console.error(error)
  await pool.end()
  process.exit(1)
})
