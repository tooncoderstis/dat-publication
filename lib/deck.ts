import {
  resolvePageModels,
  type BlockRecord,
  type PageRecord,
  type RenderBlock,
  type RenderPageModel,
  type TemplateRecord,
} from './render'

export type SnapshotRecord = {
  tableId: string
  title: string
  rowCount: number
  payload: Record<string, unknown>
}

export type DeckInput = {
  publication: {
    id: string
    title: string
    year: number
    edition: number
    regionName: string
  }
  pages: PageRecord[]
  templates: TemplateRecord[]
  blocks: BlockRecord[]
  snapshots: SnapshotRecord[]
  assetUrls: Map<string, string>
}

export type DeckPage = RenderPageModel & {
  backgroundUrl: string | null
  tableData: Record<string, unknown> | null
}

export type DeckBundle = {
  publicationId: string
  title: string
  year: number
  edition: number
  regionName: string
  generatedAt: string
  pages: DeckPage[]
}

function assetUrlFor(assetId: string | null | undefined, assetUrls: Map<string, string>) {
  if (!assetId) return null
  return assetUrls.get(assetId) || null
}

function resolveBlockAssets(block: RenderBlock, assetUrls: Map<string, string>): RenderBlock {
  const props = { ...block.props }
  const assetId = typeof props.assetId === 'string' ? props.assetId : null
  if (assetId) {
    const url = assetUrlFor(assetId, assetUrls)
    if (url) props.assetUrl = url
  }
  return { ...block, props }
}

export function buildDeckBundle(input: DeckInput): DeckBundle {
  const models = resolvePageModels({
    pages: input.pages,
    templates: input.templates,
    blocks: input.blocks,
  })
  const snapshots = new Map(input.snapshots.map((snapshot) => [snapshot.tableId, snapshot]))

  const pages: DeckPage[] = models.map((model) => {
    const backgroundKey = model.background.assetKey
    const backgroundUrl = assetUrlFor(backgroundKey, input.assetUrls)
    const tableData = model.table ? (snapshots.get(model.table.tableId)?.payload ?? null) : null

    return {
      ...model,
      blocks: model.blocks.map((block) => resolveBlockAssets(block, input.assetUrls)),
      backgroundUrl,
      tableData: tableData ? { ...tableData, row_count: snapshots.get(model.table!.tableId)?.rowCount } : null,
    }
  })

  return {
    publicationId: input.publication.id,
    title: input.publication.title,
    year: input.publication.year,
    edition: input.publication.edition,
    regionName: input.publication.regionName,
    generatedAt: new Date().toISOString(),
    pages,
  }
}

export function buildDeckMarkdown(bundle: DeckBundle, options: { dataImport: string }): string {
  const headmatter = `---
theme: '@slidev/theme-default'
canvasWidth: 560
canvasHeight: 794
aspectRatio: 0.7049
title: '${bundle.title.replace(/'/g, "''")}'
fonts:
  sans: 'Calibri, Segoe UI, Arial, sans-serif'
  mono: 'Consolas, monospace'
layout: bps
---
`

  const contents = bundle.pages.map((_, index) => {
    const script = `<script setup>\nimport deck from '${options.dataImport}'\n</script>`
    return `${script}\n<DbPage :data="deck.pages[${index}]" />`
  })

  if (contents.length === 0) return headmatter

  const slides = contents
    .slice(1)
    .map((content) => `---\nlayout: bps\n---\n${content}`)
    .join('\n\n')

  return `${headmatter}\n${contents[0]}${slides ? `\n\n${slides}` : ''}\n`
}
