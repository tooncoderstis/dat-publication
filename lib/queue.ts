import { PgBoss } from 'pg-boss'

export const EXPORT_QUEUE = 'export-publication'

let boss: PgBoss | null = null

export async function getBoss() {
  if (boss) return boss
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL belum diset')
  boss = new PgBoss({ connectionString, schema: 'pgboss' })
  boss.on('error', (error: Error) => console.error('[pg-boss]', error))
  await boss.start()
  await boss.createQueue(EXPORT_QUEUE)
  return boss
}

export async function enqueueExport(publicationId: string, jobId: string) {
  const queue = await getBoss()
  await queue.send(EXPORT_QUEUE, { publicationId, jobId })
}
