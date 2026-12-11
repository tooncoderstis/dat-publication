import 'dotenv/config'
import { mkdir, writeFile } from 'node:fs/promises'
import { eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import {
  assets,
  blocks,
  dataSnapshots,
  pageTemplates,
  pages,
  publications,
  regions,
} from '@/db/schema'
import { buildDeckBundle, buildDeckMarkdown } from '@/lib/deck'
import { publicUrl, presignDownload } from '@/lib/s3'

async function main() {
  const regionCode = process.argv[2] ?? process.env.IMPORT_REGION_CODE ?? '1709030'
  const year = Number(process.argv[3] ?? process.env.IMPORT_YEAR ?? 2025)
  const edition = Number(process.argv[4] ?? process.env.IMPORT_EDITION ?? 2026)

  const [found] = (
    await db
      .select({
        id: publications.id,
        title: publications.title,
        year: publications.year,
        edition: publications.edition,
        regionName: regions.name,
      })
      .from(publications)
      .innerJoin(regions, eq(publications.regionId, regions.id))
      .where(eq(regions.code, regionCode))
  ).filter((row) => row.year === year && row.edition === edition)
  if (!found) throw new Error('Publikasi tidak ditemukan')

  const pageRows = await db.select().from(pages).where(eq(pages.publicationId, found.id))
  const pageIds = pageRows.map((page) => page.id)
  const templateRows = await db
    .select()
    .from(pageTemplates)
    .where(eq(pageTemplates.publicationId, found.id))
  const blockRows = pageIds.length ? await db.select().from(blocks).where(inArray(blocks.pageId, pageIds)) : []
  const snapshotRows = await db
    .select()
    .from(dataSnapshots)
    .where(eq(dataSnapshots.publicationId, found.id))
  const assetRows = await db.select().from(assets).where(eq(assets.publicationId, found.id))

  const assetUrls = new Map<string, string>()
  for (const asset of assetRows) {
    if (asset.key.startsWith('ref/')) {
      assetUrls.set(asset.id, `/${asset.key}`)
      continue
    }
    const publicLink = publicUrl(asset.key)
    if (publicLink) {
      assetUrls.set(asset.id, publicLink)
      continue
    }
    try {
      assetUrls.set(asset.id, await presignDownload(asset.key))
    } catch {
      // aset tanpa URL dibiarkan kosong
    }
  }

  const bundle = buildDeckBundle({
    publication: found,
    pages: pageRows,
    templates: templateRows,
    blocks: blockRows,
    snapshots: snapshotRows,
    assetUrls,
  })

  const dir = '.deck/cli'
  await mkdir(dir, { recursive: true })
  await writeFile(`${dir}/deck.json`, JSON.stringify(bundle), 'utf8')
  const entry = '.deck-slides-cli.md'
  await writeFile(
    entry,
    buildDeckMarkdown(bundle, { dataImport: `./${dir}/deck.json` }),
    'utf8',
  )
  console.log(JSON.stringify({ entry, pages: bundle.pages.length }))
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
