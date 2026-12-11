import { describe, expect, it } from 'vitest'
import { buildDeckBundle, buildDeckMarkdown } from '@/lib/deck'
import type { BlockRecord, PageRecord, TemplateRecord } from '@/lib/render'

const publication = {
  id: 'pub',
  title: 'Kecamatan Uji Dalam Angka 2026',
  year: 2025,
  edition: 2026,
  regionName: 'Uji',
}

function page(overrides: Partial<PageRecord> & { id: string; position: number }): PageRecord {
  return {
    publicationId: 'pub',
    templateId: 'tpl',
    parentId: null,
    title: '',
    kind: 'static',
    backgroundAssetId: null,
    config: {},
    ...overrides,
  }
}

const template: TemplateRecord = {
  id: 'tpl',
  publicationId: 'pub',
  name: 'A5',
  backgroundAssetId: null,
  config: { width: 419.64, height: 595.32 },
}

describe('buildDeckBundle', () => {
  it('orders pages, attaches snapshots and resolves asset urls', () => {
    const bundle = buildDeckBundle({
      publication,
      templates: [template],
      pages: [
        page({ id: 'p2', position: 2, kind: 'table', config: { table: '1.1', part: 0 } }),
        page({ id: 'p1', position: 1, backgroundAssetId: 'asset-1' }),
        page({ id: 'p3', position: 3, backgroundAssetId: 'asset-ref' }),
      ],
      blocks: [
        { id: 'b1', pageId: 'p1', type: 'text', position: 0, props: { text: 'Halo' } } as BlockRecord,
      ],
      snapshots: [
        {
          tableId: '1.1',
          title: 'Luas',
          rowCount: 12,
          payload: { headers: [], rows: [], title_html: '<b>Luas</b>' },
        },
      ],
      assetUrls: new Map([
        ['asset-1', 'https://cdn/asset-1.png'],
        ['asset-ref', ''],
      ]),
    })

    expect(bundle.pages.map((item) => item.position)).toEqual([1, 2, 3])
    expect(bundle.pages[0].backgroundUrl).toBe('https://cdn/asset-1.png')
    expect(bundle.pages[0].blocks[0].props.text).toBe('Halo')
    expect(bundle.pages[1].tableData).toMatchObject({ row_count: 12 })
    expect(bundle.pages[2].backgroundUrl).toBeNull()
    expect(bundle.title).toBe(publication.title)
  })

  it('resolves background color when no asset is set', () => {
    const bundle = buildDeckBundle({
      publication,
      templates: [template],
      pages: [
        page({
          id: 'p1',
          position: 1,
          config: { background: '#fff' },
        }),
      ],
      blocks: [],
      snapshots: [],
      assetUrls: new Map(),
    })
    expect(bundle.pages[0].background.color).toBe('#fff')
    expect(bundle.pages[0].backgroundUrl).toBeNull()
  })
})

describe('buildDeckMarkdown', () => {
  it('emits one slide per page with DbPage and the data import', () => {
    const bundle = buildDeckBundle({
      publication,
      templates: [template],
      pages: [
        page({ id: 'p1', position: 1 }),
        page({ id: 'p2', position: 2 }),
      ],
      blocks: [],
      snapshots: [],
      assetUrls: new Map(),
    })
    const markdown = buildDeckMarkdown(bundle, { dataImport: './.deck/job/deck.json' })
    expect(markdown).toContain("import deck from './.deck/job/deck.json'")
    expect(markdown.match(/<DbPage :data="deck\.pages\[\d\]" \/>/g)).toHaveLength(2)
    expect(markdown).toContain("layout: bps")
    expect(markdown).toContain(publication.title)
  })
})
