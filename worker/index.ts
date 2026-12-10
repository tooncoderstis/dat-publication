import 'dotenv/config'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { PgBoss } from 'pg-boss'
import { db } from '@/db'
import { exportJobs } from '@/db/schema'
import { EXPORT_QUEUE } from '@/lib/queue'
import { uploadBuffer } from '@/lib/s3'

type ExportPayload = { publicationId: string; jobId: string }

const TIMEOUT_MS = Number(process.env.EXPORT_TIMEOUT_MS ?? 15 * 60 * 1000)

async function updateJob(jobId: string, values: Partial<typeof exportJobs.$inferInsert>) {
  await db
    .update(exportJobs)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(exportJobs.id, jobId))
}

function runSlidev(output: string) {
  const binary = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const args = [
    'slidev',
    'export',
    '--format',
    'pdf',
    '--per-slide',
    '--wait',
    '200',
    '--output',
    output,
  ]
  if (process.env.CHROMIUM_PATH) {
    args.push('--executable-path', process.env.CHROMIUM_PATH)
  }
  return new Promise<void>((resolve, reject) => {
    const child = spawn(binary, args, {
      stdio: 'inherit',
      env: process.env,
    })
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('Ekspor melewati batas waktu'))
    }, TIMEOUT_MS)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('exit', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(`Slidev keluar dengan kode ${code}`))
    })
  })
}

async function handle(payload: ExportPayload) {
  const { publicationId, jobId } = payload
  const dir = await mkdtemp(join(tmpdir(), 'dat-publication-'))
  const output = join(dir, 'publication.pdf')

  try {
    await updateJob(jobId, { status: 'running', progress: 10, error: null })
    await runSlidev(output)
    await updateJob(jobId, { progress: 80 })
    const pdf = await readFile(output)
    const key = `exports/${publicationId}/${Date.now()}.pdf`
    await uploadBuffer(key, pdf, 'application/pdf')
    await updateJob(jobId, { status: 'done', progress: 100, artifactKey: key })
    console.log(`[worker] selesai ${jobId} -> ${key}`)
  } catch (error) {
    console.error('[worker] gagal', error)
    await updateJob(jobId, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'Ekspor gagal',
    })
    throw error
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL belum diset')

  const boss = new PgBoss({ connectionString, schema: 'pgboss' })
  boss.on('error', (error: Error) => console.error('[worker][pg-boss]', error))
  await boss.start()
  await boss.createQueue(EXPORT_QUEUE)

  await boss.work<ExportPayload>(EXPORT_QUEUE, async (jobs: Array<{ data: ExportPayload }>) => {
    for (const job of jobs) {
      await handle(job.data)
    }
  })

  console.log(`[worker] menunggu antrean ${EXPORT_QUEUE}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
