import { describe, expect, it } from 'vitest'
import {
  resolveBlocks,
  resolvePageChain,
  resolvePageModels,
  type BlockRecord,
  type PageRecord,
  type TemplateRecord,
} from '@/lib/render'

function page(overrides: Partial<PageRecord> & { id: string; position: number }): PageRecord {
  return {
    publicationId: 'pub',
    templateId: null,
    parentId: null,
    title: '',
    kind: 'static',
    backgroundAssetId: null,
    config: {},
    ...overrides,
  }
}

function block(overrides: Partial<BlockRecord> & { id: string; pageId: string }): BlockRecord {
  return { type: 'text', position: 0, props: {}, ...overrides }
}

describe('resolvePageChain', () => {
  it('walks parents from nearest to furthest', () => {
    const pages = new Map(
      [
        page({ id: 'child', position: 3, parentId: 'mid' }),
        page({ id: 'mid', position: 2, parentId: 'root' }),
        page({ id: 'root', position: 1 }),
      ].map((item) => [item.id, item]),
    )
    expect(resolvePageChain(pages.get('child')!, pages).map((item) => item.id)).toEqual([
      'child',
      'mid',
      'root',
    ])
  })

  it('throws on a parent cycle', () => {
    const pages = new Map(
      [
        page({ id: 'a', position: 1, parentId: 'b' }),
        page({ id: 'b', position: 2, parentId: 'a' }),
      ].map((item) => [item.id, item]),
    )
    expect(() => resolvePageChain(pages.get('a')!, pages)).toThrow(/Siklus/)
  })
})

describe('resolvePageModels', () => {
  const template: TemplateRecord = {
    id: 'tpl',
    publicationId: 'pub',
    name: 'A5',
    backgroundAssetId: 'asset-tpl',
    config: { width: 400, height: 600, background: '#eeeeee' },
  }

  it('inherits template background and canvas when the page has no override', () => {
    const [model] = resolvePageModels({
      pages: [page({ id: 'p1', position: 1, templateId: 'tpl' })],
      templates: [template],
      blocks: [],
    })
    expect(model.background).toEqual({ color: null, assetKey: 'asset-tpl', origin: 'template' })
    expect(model.width).toBe(400)
    expect(model.height).toBe(600)
    expect(model.hasOverrides).toBe(false)
  })

  it('lets the page override parent, parent override template', () => {
    const models = resolvePageModels({
      pages: [
        page({ id: 'root', position: 1, templateId: 'tpl', config: { background: '#111111' } }),
        page({ id: 'child', position: 2, parentId: 'root', config: { background: '#222222' } }),
        page({ id: 'grand', position: 3, parentId: 'child' }),
      ],
      templates: [template],
      blocks: [],
    })
    const child = models[1]
    const grand = models[2]
    expect(child.background.color).toBe('#222222')
    expect(child.background.origin).toBe('page')
    expect(grand.background.color).toBe('#222222')
    expect(grand.background.origin).toBe('parent')
  })

  it('fills placeholders with page blocks and appends unmatched page blocks', () => {
    const pages = [
      page({ id: 'child', position: 2, parentId: 'parent' }),
      page({ id: 'parent', position: 1, templateId: 'tpl' }),
    ]
    const blocks = [
      block({ id: 'ph-1', pageId: 'parent', type: 'placeholder', position: 2, props: { slot: 'judul' } }),
      block({ id: 'ph-2', pageId: 'parent', type: 'placeholder', position: 3, props: { slot: 'kosong' } }),
      block({ id: 'body', pageId: 'parent', position: 1, props: { text: 'warisan' } }),
      block({ id: 'fill', pageId: 'child', position: 9, props: { slot: 'judul', text: 'anak' } }),
      block({ id: 'extra', pageId: 'child', position: 10, props: { text: 'tambahan' } }),
    ]
    const resolved = resolveBlocks(pages, [], new Map([['parent', blocks.filter((item) => item.pageId === 'parent')], ['child', blocks.filter((item) => item.pageId === 'child')]]))
    expect(resolved.map((item) => [item.id, item.position, item.origin])).toEqual([
      ['body', 1, 'parent'],
      ['fill', 2, 'parent'],
      ['extra', 10, 'page'],
    ])
  })

  it('reads template blocks from template config', () => {
    const [model] = resolvePageModels({
      pages: [page({ id: 'child', position: 1, templateId: 'tpl' })],
      templates: [
        {
          ...template,
          config: {
            width: 400,
            height: 600,
            blocks: [
              { id: 'tpl-text', type: 'text', position: 0, props: { text: 'dari template' } },
              { id: 'tpl-slot', type: 'placeholder', position: 1, props: { slot: 'isi' } },
            ],
          },
        },
      ],
      blocks: [],
    })
    expect(model.blocks.map((block) => [block.id, block.origin])).toEqual([
      ['tpl-text', 'template'],
    ])
  })

  it('builds table models from page config', () => {    const [model] = resolvePageModels({
      pages: [
        page({
          id: 't1',
          position: 33,
          kind: 'table',
          config: {
            table: '1.1',
            part: 0,
            printed: 7,
            tableMeta: { chapter: 'GEOGRAFI' },
            tableGeom: { bbox: [0, 0, 10, 10] },
          },
        }),
      ],
      templates: [template],
      blocks: [],
    })
    expect(model.table).toMatchObject({ tableId: '1.1', part: 0, printed: 7 })
    expect(model.table?.meta?.chapter).toBe('GEOGRAFI')
  })
})
