import 'dotenv/config'
import { spawn } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { eq, inArray } from 'drizzle-orm'
import { PgBoss } from 'pg-boss'
import { db } from '@/db'
import {
  assets,
  blocks,
  dataSnapshots,
  exportJobs,
  pageTemplates,
  pages,
  publications,
  regions,
} from '@/db/schema'
import { localArtifactKey, localOutputDir } from '@/lib/artifact'
import { buildDeckBundle, buildDeckMarkdown } from '@/lib/deck'
import { EXPORT_QUEUE } from '@/lib/queue'
import { presignDownload, publicUrl, uploadBuffer, ensureBucket } from '@/lib/s3'

type ExportPayload = { publicationId: string; jobId: string }

const TIMEOUT_MS = Number(process.env.EXPORT_TIMEOUT_MS ?? 15 * 60 * 1000)
const DECK_SOURCE = process.env.DECK_SOURCE ?? 'db'

async function updateJob(jobId: string, values: Partial<typeof exportJobs.$inferInsert>) {
  await db
    .update(exportJobs)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(exportJobs.id, jobId))
}

function runSlidev(entry: string, output: string) {
  const binary = 'npx'
  const args = [
    'slidev',
    'export',
    entry,
    '--format',
    'pdf',
    '--per-slide',
    '--wait',
    '1000',
    '--wait-until',
    'load',
    '--timeout',
    String(TIMEOUT_MS),
    '--output',
    output,
  ]
  if (process.env.CHROMIUM_PATH) {
    args.push('--executable-path', process.env.CHROMIUM_PATH)
  }
  return new Promise<void>((resolvePromise, reject) => {
    const child = spawn(binary, args, {
      stdio: 'inherit',
      env: process.env,
      shell: process.platform === 'win32',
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
      if (code === 0) resolvePromise()
      else reject(new Error(`Slidev keluar dengan kode ${code}`))
    })
  })
}

async function resolveAssetUrls(publicationId: string) {
  const rows = await db.select().from(assets).where(eq(assets.publicationId, publicationId))
  const urls = new Map<string, string>()
  for (const asset of rows) {
    if (asset.key.startsWith('ref/')) {
      urls.set(asset.id, `/${asset.key}`)
      continue
    }
    const publicLink = publicUrl(asset.key)
    if (publicLink) {
      urls.set(asset.id, publicLink)
      continue
    }
    try {
      urls.set(asset.id, await presignDownload(asset.key))
    } catch (error) {
      console.warn(`[worker] aset ${asset.key} tidak punya URL:`, (error as Error).message)
    }
  }
  return urls
}

async function buildDeckFiles(publicationId: string, jobId: string) {
  const [publication] = await db
    .select({
      id: publications.id,
      title: publications.title,
      year: publications.year,
      edition: publications.edition,
      regionName: regions.name,
    })
    .from(publications)
    .innerJoin(regions, eq(publications.regionId, regions.id))
    .where(eq(publications.id, publicationId))
    .limit(1)

  if (!publication) throw new Error('Publikasi tidak ditemukan')

  const pageRows = await db.select().from(pages).where(eq(pages.publicationId, publicationId))
  const pageIds = pageRows.map((page) => page.id)
  const templateRows = await db
    .select()
    .from(pageTemplates)
    .where(eq(pageTemplates.publicationId, publicationId))
  const blockRows = pageIds.length
    ? await db.select().from(blocks).where(inArray(blocks.pageId, pageIds))
    : []
  const snapshotRows = await db
    .select()
    .from(dataSnapshots)
    .where(eq(dataSnapshots.publicationId, publicationId))
  const assetUrls = await resolveAssetUrls(publicationId)

  const bundle = buildDeckBundle({
    publication: {
      id: publication.id,
      title: publication.title,
      year: publication.year,
      edition: publication.edition,
      regionName: publication.regionName,
    },
    pages: pageRows,
    templates: templateRows,
    blocks: blockRows,
    snapshots: snapshotRows,
    assetUrls,
  })

  const dataDir = join('.deck', jobId)
  const dataFile = join(dataDir, 'deck.json')
  const entry = `.deck-slides-${jobId}.md`
  await mkdir(dataDir, { recursive: true })
  await writeFile(dataFile, JSON.stringify(bundle), 'utf8')
  const markdown = buildDeckMarkdown(bundle, {
    dataImport: `./${dataFile.replace(/\\/g, '/')}`,
  })
  await writeFile(entry, markdown, 'utf8')
  return { entry, dataDir, pageCount: bundle.pages.length }
}

async function handle(payload: ExportPayload) {
  const { publicationId, jobId } = payload
  const dir = await mkdtemp(join(tmpdir(), 'dat-publication-'))
  const output = join(dir, 'publication.pdf')
  let generated: { entry: string; dataDir: string } | null = null

  try {
    await updateJob(jobId, { status: 'running', progress: 10, error: null })

    let entry = 'slides.md'
    if (DECK_SOURCE === 'db') {
      generated = await buildDeckFiles(publicationId, jobId)
      entry = generated.entry
      await updateJob(jobId, { progress: 40 })
    }

    const maxAttempts = 3
    let lastError: Error | null = null
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await runSlidev(entry, output)
        lastError = null
        break
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        console.warn(`[worker] ekspor percobaan ${attempt}/${maxAttempts} gagal:`, lastError.message)
        if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 5000))
      }
    }
    if (lastError) throw lastError

    await updateJob(jobId, { progress: 80 })
    const pdf = await readFile(output)

    const outputDir = localOutputDir()
    let artifactKey: string
    if (outputDir) {
      const relativePath = `${publicationId}/${Date.now()}.pdf`
      const target = resolve(outputDir, relativePath)
      await mkdir(dirname(target), { recursive: true })
      await copyFile(output, target)
      artifactKey = localArtifactKey(relativePath)
    } else {
      const key = `exports/${publicationId}/${Date.now()}.pdf`
      await uploadBuffer(key, pdf, 'application/pdf')
      artifactKey = key
    }

    await updateJob(jobId, { status: 'done', progress: 100, artifactKey })
    console.log(`[worker] selesai ${jobId} (${DECK_SOURCE}) -> ${artifactKey}`)
  } catch (error) {
    console.error('[worker] gagal', error)
    await updateJob(jobId, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'Ekspor gagal',
    })
    throw error
  } finally {
    await rm(dir, { recursive: true, force: true })
    if (generated) {
      await rm(generated.entry, { force: true })
      await rm(generated.dataDir, { recursive: true, force: true })
    }
  }
}

async function main() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL belum diset')

  const boss = new PgBoss({ connectionString, schema: 'pgboss' })
  boss.on('error', (error: Error) => console.error('[worker][pg-boss]', error))
  await boss.start()
  await boss.createQueue(EXPORT_QUEUE)

  if (process.env.S3_ENDPOINT && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY) {
    try {
      const result = await ensureBucket()
      console.log(`[worker] bucket ${result.bucket} ${result.created ? 'dibuat' : 'siap'}`)
    } catch (error) {
      console.warn('[worker] gagal memastikan bucket:', (error as Error).message)
    }
  }

  await boss.work<ExportPayload>(EXPORT_QUEUE, async (jobs: Array<{ data: ExportPayload }>) => {
    for (const job of jobs) {
      await handle(job.data)
    }
  })

  console.log(`[worker] menunggu antrean ${EXPORT_QUEUE} (DECK_SOURCE=${DECK_SOURCE})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
