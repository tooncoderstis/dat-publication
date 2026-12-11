export type PageRecord = {
  id: string
  publicationId: string
  templateId: string | null
  parentId: string | null
  position: number
  title: string
  kind: string
  backgroundAssetId: string | null
  config: Record<string, unknown>
}

export type TemplateRecord = {
  id: string
  publicationId: string
  name: string
  backgroundAssetId: string | null
  config: Record<string, unknown>
}

export type BlockRecord = {
  id: string
  pageId: string
  type: string
  position: number
  props: Record<string, unknown>
}

export type RenderBlock = BlockRecord & { origin: 'page' | 'parent' | 'template' }

export type RenderBackground = {
  color: string | null
  assetKey: string | null
  origin: 'page' | 'parent' | 'template' | null
}

export type RenderTable = {
  tableId: string
  part: number
  printed: number | null
  meta: Record<string, unknown> | null
  geom: Record<string, unknown> | null
  layout: Record<string, unknown> | null
}

export type RenderPageModel = {
  id: string
  position: number
  title: string
  kind: string
  width: number
  height: number
  background: RenderBackground
  blocks: RenderBlock[]
  baseline: Record<string, unknown> | null
  table: RenderTable | null
  hasOverrides: boolean
  parentIds: string[]
}

export const DEFAULT_CANVAS = { width: 419.64, height: 595.32 }

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function templateBlocksFromConfig(template: TemplateRecord | undefined): BlockRecord[] {
  const raw = template?.config?.blocks
  if (!Array.isArray(raw)) return []
  return raw
    .map((item, index) => {
      const record = asRecord(item)
      if (!record) return null
      return {
        id: typeof record.id === 'string' ? record.id : `template-${index}`,
        pageId: template!.id,
        type: typeof record.type === 'string' ? record.type : 'text',
        position: asNumber(record.position) ?? index,
        props: asRecord(record.props) ?? {},
      }
    })
    .filter((block): block is BlockRecord => block !== null)
}

/** Rantai halaman dari halaman itu sendiri sampai induk terjauh. Melempar error bila ada siklus. */
export function resolvePageChain(page: PageRecord, pagesById: Map<string, PageRecord>): PageRecord[] {
  const chain: PageRecord[] = []
  const seen = new Set<string>()
  let current: PageRecord | undefined = page
  while (current) {
    if (seen.has(current.id)) {
      throw new Error('Siklus parent halaman terdeteksi')
    }
    seen.add(current.id)
    chain.push(current)
    current = current.parentId ? pagesById.get(current.parentId) : undefined
  }
  return chain
}

function backgroundOf(
  pages: PageRecord[],
  template: TemplateRecord | undefined,
  templateBlocks: BlockRecord[],
): RenderBackground {
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    if (page.backgroundAssetId) {
      return {
        color: null,
        assetKey: page.backgroundAssetId,
        origin: index === 0 ? 'page' : 'parent',
      }
    }
    const color = asString(page.config.background)
    if (color) {
      return { color, assetKey: null, origin: index === 0 ? 'page' : 'parent' }
    }
  }
  if (template?.backgroundAssetId) {
    return { color: null, assetKey: template.backgroundAssetId, origin: 'template' }
  }
  const color = template ? asString(template.config.background) : null
  if (color) return { color, assetKey: null, origin: 'template' }
  void templateBlocks
  return { color: null, assetKey: null, origin: null }
}

function originFor(index: number): 'page' | 'parent' {
  return index === 0 ? 'page' : 'parent'
}

export function resolveBlocks(
  pages: PageRecord[],
  templateBlocks: BlockRecord[],
  blocksByPage: Map<string, BlockRecord[]>,
): RenderBlock[] {
  const pageBlocks = [...(blocksByPage.get(pages[0].id) ?? [])].sort(
    (a, b) => a.position - b.position,
  )

  const inherited: RenderBlock[] = [
    ...templateBlocks.map((block) => ({ ...block, origin: 'template' as const })),
    ...pages
      .slice(1)
      .reverse()
      .flatMap((page) =>
        (blocksByPage.get(page.id) ?? []).map((block) => ({
          ...block,
          origin: 'parent' as const,
        })),
      ),
  ]

  const slotMap = new Map<string, BlockRecord>()
  for (const block of pageBlocks) {
    const slot = asString(block.props.slot)
    if (slot) slotMap.set(slot, block)
  }

  const consumed = new Set<string>()
  const merged: RenderBlock[] = []

  for (const block of inherited) {
    if (block.type !== 'placeholder') {
      merged.push(block)
      continue
    }
    const slot = asString(block.props.slot)
    if (!slot) continue
    const filled = slotMap.get(slot)
    if (!filled) continue
    consumed.add(filled.id)
    merged.push({ ...filled, position: block.position, origin: block.origin })
  }

  for (const block of pageBlocks) {
    if (consumed.has(block.id)) continue
    merged.push({ ...block, origin: originFor(0) })
  }

  const rank = { template: 0, parent: 1, page: 2 } as const
  return merged.sort(
    (a, b) => a.position - b.position || rank[a.origin] - rank[b.origin],
  )
}

export function resolvePageModels(input: {
  pages: PageRecord[]
  templates: TemplateRecord[]
  blocks: BlockRecord[]
}): RenderPageModel[] {
  const pagesById = new Map(input.pages.map((page) => [page.id, page]))
  const templatesById = new Map(input.templates.map((template) => [template.id, template]))
  const blocksByPage = new Map<string, BlockRecord[]>()
  for (const block of input.blocks) {
    const list = blocksByPage.get(block.pageId) ?? []
    list.push(block)
    blocksByPage.set(block.pageId, list)
  }

  return [...input.pages]
    .sort((a, b) => a.position - b.position)
    .map((page) => {
      const chain = resolvePageChain(page, pagesById)
      const template = page.templateId ? templatesById.get(page.templateId) : undefined
      const templateBlocks = template
        ? [...templateBlocksFromConfig(template), ...(blocksByPage.get(template.id) ?? [])]
        : []
      const baseline = asRecord(page.config.baseline)
      const templateConfig = template?.config ?? {}
      const width =
        asNumber(page.config.width) ?? asNumber(baseline?.width) ?? asNumber(templateConfig.width) ?? DEFAULT_CANVAS.width
      const height =
        asNumber(page.config.height) ??
        asNumber(baseline?.height) ??
        asNumber(templateConfig.height) ??
        DEFAULT_CANVAS.height

      const tableId = asString(page.config.table)
      const table: RenderTable | null =
        page.kind === 'table' && tableId
          ? {
              tableId,
              part: asNumber(page.config.part) ?? 0,
              printed: asNumber(page.config.printed),
              meta: asRecord(page.config.tableMeta),
              geom: asRecord(page.config.tableGeom),
              layout: asRecord(page.config.tableLayout),
            }
          : null

      const background = backgroundOf(chain, template, templateBlocks)
      const blocks = resolveBlocks(chain, templateBlocks, blocksByPage)

      return {
        id: page.id,
        position: page.position,
        title: page.title,
        kind: page.kind,
        width,
        height,
        background,
        blocks,
        baseline,
        table,
        hasOverrides:
          blocks.some((block) => block.origin === 'page') ||
          Boolean(page.backgroundAssetId) ||
          asString(page.config.background) !== null,
        parentIds: chain.slice(1).map((item) => item.id),
      }
    })
}
