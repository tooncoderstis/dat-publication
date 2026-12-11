<script setup lang="ts">
import { computed } from 'vue'

type Span = {
  text: string
  bbox: [number, number, number, number]
  font?: string
  size?: number
  color?: string
}
type Baseline = {
  width?: number
  height?: number
  spans?: Span[]
  images?: { src: string; bbox: [number, number, number, number] }[]
  raster?: string | null
  pill?: [number, number, number, number] | null
  fullPageImage?: boolean
}
type Block = {
  id: string
  type: string
  position: number
  props: Record<string, unknown>
}
type TableMeta = {
  chapter?: string
  chapterEn?: string
  printed?: number | null
  continuation?: boolean
  sectionHeading?: string | null
}
type TableGeom = {
  bbox?: [number, number, number, number]
  cols?: number[]
  rows?: number[]
  title?: { label_x: number; label_top: number; num_x: number; title_x: number; title_top: number; label_size: number }
  section?: { x: number; y: number; text?: string } | null
  continued?: { x: number; y: number } | null
  source?: { x: number; y: number } | null
  font_size?: number
  header_font?: number
}
type TableLayout = {
  parts?: { rows?: [number, number]; cols?: number[]; headers?: unknown[] }[]
}
type TableData = {
  title_html?: string
  subtitle_html?: string
  source_html?: string
  headers?: { html?: string; text?: string; colspan?: number; rowspan?: number }[][]
  rows?: { class?: string; cells?: { html?: string; text?: string; colspan?: number; rowspan?: number }[] }[]
  row_count?: number
}
type DeckPage = {
  id: string
  position: number
  title: string
  kind: string
  width: number
  height: number
  background: { color?: string | null; assetUrl?: string | null; origin?: string | null }
  blocks: Block[]
  baseline: Baseline | null
  table: { tableId: string; part: number; printed: number | null; meta: TableMeta | null; geom: TableGeom | null; layout: TableLayout | null } | null
  tableData: TableData | null
}

const props = defineProps<{ data: DeckPage }>()

const baseline = computed(() => props.data.baseline ?? {})
const spans = computed(() => (baseline.value.spans ?? []).filter((span) => String(span.text ?? '').trim() !== ''))
const images = computed(() => {
  const seen = new Set<string>()
  return (baseline.value.images ?? []).filter((image) => {
    const key = `${image.bbox?.join(',')}:${image.src}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
})

const isTable = computed(() => props.data.kind === 'table' && props.data.table?.geom && props.data.tableData)
const backgroundStyle = computed(() => ({
  backgroundColor: props.data.background?.color || '#ffffff',
}))
const backgroundImage = computed(() => props.data.background?.assetUrl ?? null)

function fontFamily(font = '') {
  if (/Calibri/i.test(font)) return 'Calibri'
  if (/SegoeUI|Segoe UI/i.test(font)) return "'Segoe UI'"
  if (/FranklinGothic/i.test(font)) return "'Franklin Gothic Demi', 'Segoe UI'"
  if (/Roboto/i.test(font)) return 'Roboto, "Segoe UI"'
  if (/Arial/i.test(font)) return 'Arial'
  if (/TimesNewRoman/i.test(font)) return '"Times New Roman"'
  return 'Calibri'
}
function isBold(font = '') {
  return /Bold|Demi|Black|Semibold/i.test(font)
}
function isItalic(font = '') {
  return /Italic|Oblique/i.test(font)
}
function spanStyle(span: Span) {
  return {
    left: `${span.bbox[0]}pt`,
    top: `${span.bbox[1] + (span.size || 9) * 0.2}pt`,
    fontSize: `${span.size}pt`,
    color: span.color,
    fontFamily: fontFamily(span.font),
    fontWeight: isBold(span.font) ? 700 : 400,
    fontStyle: isItalic(span.font) ? 'italic' : 'normal',
  }
}

function blockStyle(block: Block) {
  const p = block.props ?? {}
  const num = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback)
  return {
    left: `${num(p.x, 40)}pt`,
    top: `${num(p.y, 40)}pt`,
    width: `${num(p.width, 240)}pt`,
    fontSize: `${num(p.size, 12)}pt`,
  }
}
function blockImage(block: Block) {
  const p = block.props ?? {}
  return typeof p.assetUrl === 'string' ? p.assetUrl : typeof p.src === 'string' ? p.src : null
}

/* ---------- table ---------- */
const tableData = computed(() => props.data.tableData ?? {})
const geom = computed(() => props.data.table?.geom ?? {})
const spec = computed(() => {
  const parts = props.data.table?.layout?.parts ?? []
  const part = props.data.table?.part ?? 0
  return parts[part] ?? parts[0] ?? { rows: [0, tableData.value.row_count ?? 0] }
})

const nCols = computed(() => {
  if (spec.value?.cols) return spec.value.cols.length
  const counts = (tableData.value.rows ?? []).map((row) => row.cells?.length ?? 0)
  return Math.max(0, ...counts) || ((geom.value?.cols?.length ?? 2) - 1)
})
const colIdx = computed<number[]>(() => spec.value?.cols ?? [...Array(nCols.value).keys()])
const colBounds = computed<number[]>(() => {
  const cols: number[] = geom.value?.cols ?? []
  const bbox = geom.value?.bbox ?? [0, 0, 0, 0]
  const n = nCols.value
  if (cols.length === n + 1) return cols
  if (cols.length > n + 1) return [...cols.slice(0, n), bbox[2]]
  const left = bbox[0]
  const width = bbox[2] - left
  return Array.from({ length: n + 1 }, (_, i) => left + (width * i) / n)
})

function clean(html = '') {
  return html
    .replace(/\sstyle="[^"]*"/g, '')
    .replace(/<br\s*\/?>\s*/gi, '/')
    .replace(/\sclass="[^"]*"/g, (match) => (match.includes('en') ? ' class="en"' : ''))
}

type GridCell = { cell: any; cs: number; rs: number; origin: boolean }
function buildGrid(rows: any[][]): Record<string, GridCell> {
  const grid: Record<string, GridCell> = {}
  const occupied: Record<string, boolean> = {}
  rows.forEach((cells, r) => {
    let c = 0
    for (const cell of cells) {
      while (occupied[`${r}:${c}`]) c++
      const cs = Number(cell.colspan || 1)
      const rs = Number(cell.rowspan || 1)
      for (let dr = 0; dr < rs; dr++)
        for (let dc = 0; dc < cs; dc++) {
          occupied[`${r + dr}:${c + dc}`] = true
          if (dr) grid[`${r + dr}:${c + dc}`] = { cell, cs, rs, origin: false }
        }
      grid[`${r}:${c}`] = { cell, cs, rs, origin: true }
      for (let dc = 1; dc < cs; dc++) grid[`${r}:${c + dc}`] = { cell, cs, rs, origin: false }
      c += cs
    }
  })
  return grid
}
const phpGrid = computed(() => buildGrid(tableData.value.headers ?? []))
function isNumberRow(cells: any[]) {
  return cells.length > 0 && cells.every((cell) => /^\(\d+\)$/.test(String(cell.text ?? '').trim()))
}
const headerRows = computed<any[][]>(() => {
  if ((spec.value as any)?.headers) {
    const rows = (spec.value as any).headers.map((row: any[]) =>
      row.map((cell) => ({
        html: `${cell.text ?? ''}${cell.en ? `<span class="en">${cell.en}</span>` : ''}`,
        colspan: 1,
        rowspan: 1,
      })),
    )
    return isNumberRow((spec.value as any).headers[(spec.value as any).headers.length - 1]) ? rows.slice(0, -1) : rows
  }
  const grid = phpGrid.value
  const headers = tableData.value.headers ?? []
  const last = headers[headers.length - 1] ?? []
  const numberIndex = isNumberRow(last) ? headers.length - 1 : headers.length
  const out: any[][] = []
  for (let r = 0; r < numberIndex; r++) {
    const row: any[] = []
    for (let i = 0; i < colIdx.value.length; i++) {
      const c = colIdx.value[i]
      const cell = grid[`${r}:${c}`]
      if (!cell || !cell.origin) continue
      let span = 1
      while (i + span < colIdx.value.length && colIdx.value[i + span] < c + cell.cs) span++
      row.push({ html: cell.cell.html, colspan: span, rowspan: cell.rs })
    }
    if (row.length) out.push(row)
  }
  return out
})
const numberCells = computed<any[]>(() => {
  let count = 0
  if ((spec.value as any)?.headers) {
    const last = (spec.value as any).headers[(spec.value as any).headers.length - 1]
    if (isNumberRow(last)) count = last.length
  } else {
    const headers = tableData.value.headers ?? []
    if (isNumberRow(headers[headers.length - 1] ?? [])) count = colIdx.value.length
  }
  return Array.from({ length: count }, (_, i) => ({ html: `(${i + 1})`, colspan: 1 }))
})
const bodyRows = computed<any[]>(() => {
  const data = tableData.value
  const [start, end] = (spec.value as any)?.rows ?? [0, data.row_count ?? 0]
  return (data.rows ?? []).slice(start, end).map((row, i) => ({
    ...row,
    index: start + i,
    cells: colIdx.value.map((c) => row.cells?.[c] || { html: '', text: '', colspan: 1, rowspan: 1 }),
  }))
})
function rowClass(row: any) {
  if (row.class !== 'kategori') return ''
  const label = row.cells[0]?.text ?? ''
  return /:\s*$/.test(label) ? 'kategori' : 'total'
}
const rowCountPdf = computed(() => Math.max(0, (geom.value?.rows?.length ?? 0) - 3))
const bodyHeights = computed<number[]>(() => {
  const rows = geom.value?.rows ?? []
  if (rows.length < 4) return []
  const n = bodyRows.value.length
  const heights: number[] = []
  for (let i = 3; i < rows.length; i++) heights.push(Math.max(0, rows[i] - rows[i - 1]))
  if (heights.length === n) return heights
  const total = Math.max(40, (geom.value?.bbox?.[3] ?? 0) - (rows[2] ?? 0))
  return Array(n).fill(total / Math.max(1, n))
})
const bodyFont = computed(() => {
  const base = geom.value?.font_size ?? 8.04
  if (bodyRows.value.length === rowCountPdf.value) return base
  const height = bodyHeights.value[0] ?? 16
  return Math.min(base, Math.max(6.2, height / 2.05))
})
const headerH = computed(() => {
  const rows = geom.value?.rows ?? []
  return rows.length >= 2 ? rows[1] - rows[0] : 40
})
const numberH = computed(() => {
  const rows = geom.value?.rows ?? []
  return rows.length >= 3 ? rows[2] - rows[1] : 15
})
const titleWidth = computed(() => {
  const g = geom.value
  if (!g?.title) return 250
  return Math.max(120, (g.bbox?.[2] ?? 380) - g.title.title_x + 3)
})
const sourceWidth = computed(() => {
  const g = geom.value
  if (!g?.source) return 300
  return Math.max(140, (g.bbox?.[2] ?? 380) - g.source.x + 8)
})
const sourceHtml = computed(() => String(tableData.value.source_html ?? '').replace(/<\/?strong>/g, ''))
const printed = computed(() => props.data.table?.printed ?? props.data.table?.meta?.printed ?? props.data.position - 26)
const isOdd = computed(() => printed.value % 2 === 1)
const chapter = computed(() => props.data.table?.meta?.chapter ?? '')
const chapterEn = computed(() => props.data.table?.meta?.chapterEn ?? '')
const headerFont = computed(() => `${Math.min(geom.value?.header_font ?? 8.04, 7.65)}pt`)
</script>

<template>
  <div class="dbp" :style="backgroundStyle">
    <img
      v-if="backgroundImage"
      class="dbp-bg"
      :src="backgroundImage"
      :style="{ width: data.width + 'pt', height: data.height + 'pt' }"
      alt=""
    />

    <!-- halaman tabel dari snapshot DB -->
    <div v-if="isTable" class="tp">
      <div class="tp-chrome-top" :class="isOdd ? 'odd' : 'even'">
        <span v-if="isOdd">{{ chapter }}</span>
        <span v-else>KECAMATAN TABA PENANJUNG DALAM ANGKA 2026</span>
      </div>
      <div
        class="tp-chrome-bottom"
        :class="isOdd ? 'odd' : 'even'"
        :style="{ top: (isOdd ? 566.1 : 565.5) + 'pt' }"
      >
        <span class="tp-footer-text">{{ isOdd ? chapterEn : 'TABA PENANJUNG DISTRICT IN FIGURES 2026' }}</span>
      </div>
      <div
        v-if="baseline.pill"
        class="tp-page-pill"
        :style="{
          left: baseline.pill[0] + 'pt',
          top: baseline.pill[1] + 'pt',
          width: (baseline.pill[2] - baseline.pill[0]) + 'pt',
          height: (baseline.pill[3] - baseline.pill[1]) + 'pt',
        }"
      >{{ printed }}</div>

      <div
        v-if="data.table?.meta?.sectionHeading"
        class="tp-section"
        :style="{
          left: ((geom as any).section?.x ?? ((geom as any).title ? (geom as any).title.label_x - 10.5 : 56.7)) + 'pt',
          top: '56.6pt',
        }"
      >{{ data.table.meta.sectionHeading }}</div>

      <div
        v-if="(geom as any).continued"
        class="tp-continued"
        :style="{ left: (geom as any).continued.x + 'pt', top: (geom as any).continued.y + 'pt' }"
      >Lanjutan Tabel/Continued Table {{ data.table?.tableId }}</div>

      <template v-if="(geom as any).title && !data.table?.meta?.continuation">
        <div
          class="tp-label"
          :style="{
            left: (geom as any).title.label_x + 'pt',
            top: (geom as any).title.label_top + 'pt',
            fontSize: (geom as any).title.label_size + 'pt',
          }"
        >
          <div>Tabel</div>
          <div class="en">Table</div>
        </div>
        <div
          class="tp-num"
          :style="{
            left: (geom as any).title.num_x + 'pt',
            top: (geom as any).title.label_top + 'pt',
            fontSize: (geom as any).title.label_size + 'pt',
          }"
        >{{ data.table?.tableId }}</div>
        <div
          class="tp-title-main"
          :style="{
            left: (geom as any).title.title_x + 'pt',
            top: (geom as any).title.title_top + 'pt',
            width: titleWidth + 'pt',
            fontSize: (geom as any).title.label_size + 'pt',
          }"
        >
          <div class="id" v-html="tableData.title_html"></div>
          <div class="sub" v-html="tableData.subtitle_html"></div>
        </div>
      </template>

      <div
        class="tp-table"
        :style="{
          left: ((geom as any).bbox?.[0] ?? 63.9) + 'pt',
          top: ((geom as any).bbox?.[1] ?? 126.7) + 'pt',
          width: (((geom as any).bbox?.[2] ?? 382.9) - ((geom as any).bbox?.[0] ?? 63.9)) + 'pt',
        }"
      >
        <table class="bps-table" :style="{ fontSize: bodyFont + 'pt' }">
          <colgroup>
            <col v-for="(c, i) in colBounds.slice(1)" :key="i" :style="{ width: (c - colBounds[i]) + 'pt' }" />
          </colgroup>
          <thead>
            <tr
              v-for="(row, ri) in headerRows"
              :key="'h' + ri"
              :style="{ height: headerH / Math.max(1, headerRows.length) + 'pt' }"
            >
              <th
                v-for="(cell, ci) in row"
                :key="'hc' + ci"
                :colspan="cell.colspan"
                :rowspan="cell.rowspan"
                :style="{ fontSize: headerFont }"
                v-html="cell.html"
              />
            </tr>
            <tr v-if="numberCells.length" class="nomor" :style="{ height: numberH + 'pt' }">
              <th v-for="(cell, ci) in numberCells" :key="'n' + ci" :colspan="cell.colspan">{{ cell.html }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, ri) in bodyRows"
              :key="'b' + ri"
              :class="rowClass(row)"
              :style="{ height: (bodyHeights[ri] ?? 12) + 'pt' }"
            >
              <td
                v-for="(cell, ci) in row.cells"
                :key="'bc' + ci"
                :colspan="cell.colspan || 1"
                :rowspan="cell.rowspan || 1"
                v-html="clean(cell.html)"
              />
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="(geom as any).source"
        class="tp-source"
        :style="{
          left: (geom as any).source.x + 'pt',
          top: (geom as any).source.y + 'pt',
          width: sourceWidth + 'pt',
        }"
        v-html="sourceHtml"
      ></div>
    </div>

    <!-- halaman statis dari baseline DB -->
    <template v-else>
      <img
        v-if="baseline.raster"
        class="static-image"
        :src="baseline.raster"
        :style="{ left: '0pt', top: '0pt', width: data.width + 'pt', height: data.height + 'pt' }"
        alt=""
      />
      <template v-if="!baseline.raster">
        <img
          v-for="(image, i) in images"
          :key="`i-${i}`"
          class="static-image"
          :src="image.src"
          :style="{
            left: image.bbox[0] + 'pt',
            top: image.bbox[1] + 'pt',
            width: image.bbox[2] - image.bbox[0] + 'pt',
            height: image.bbox[3] - image.bbox[1] + 'pt',
          }"
          alt=""
        />
        <div
          v-if="baseline.pill"
          class="static-pill"
          :style="{
            left: baseline.pill[0] + 'pt',
            top: baseline.pill[1] + 'pt',
            width: baseline.pill[2] - baseline.pill[0] + 'pt',
            height: baseline.pill[3] - baseline.pill[1] + 'pt',
          }"
        ></div>
        <span v-for="(span, i) in spans" :key="`s-${i}`" class="static-span" :style="spanStyle(span)">{{ span.text }}</span>
      </template>
    </template>

    <!-- blok override dari studio -->
    <template v-for="block in data.blocks" :key="block.id">
      <img
        v-if="block.type === 'image' && blockImage(block)"
        class="dbp-block-image"
        :src="blockImage(block)!"
        :style="blockStyle(block)"
        alt=""
      />
      <div v-else-if="block.type === 'text'" class="dbp-block" :style="blockStyle(block)">
        {{ block.props.text ?? '' }}
      </div>
    </template>
  </div>
</template>

<style scoped>
.dbp {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.dbp-bg {
  position: absolute;
  left: 0;
  top: 0;
  object-fit: cover;
  display: block;
  z-index: 0;
}
.static-image {
  position: absolute;
  display: block;
  z-index: 1;
}
.static-pill {
  position: absolute;
  border-radius: 10pt;
  background: #ffcd2e;
  z-index: 1;
}
.static-span {
  position: absolute;
  white-space: pre;
  line-height: 1;
  z-index: 2;
}
.dbp-block {
  position: absolute;
  white-space: pre-wrap;
  line-height: 1.2;
  z-index: 3;
  font-family: Calibri, 'Segoe UI', sans-serif;
  color: #000;
}
.dbp-block-image {
  position: absolute;
  display: block;
  z-index: 3;
}
.tp {
  position: absolute;
  inset: 0;
  z-index: 1;
}
.tp-chrome-top {
  position: absolute;
  top: 30pt;
  font-family: Calibri, 'Segoe UI', sans-serif;
  font-size: 8.04pt;
  line-height: 1;
  color: #ffa50c;
  white-space: nowrap;
}
.tp-chrome-top.odd {
  right: 40.6pt;
}
.tp-chrome-top.even {
  left: 42.6pt;
}
.tp-chrome-bottom {
  position: absolute;
  font-family: Calibri, 'Segoe UI', sans-serif;
  font-size: 8.04pt;
  line-height: 1;
  color: #ffc000;
  white-space: nowrap;
}
.tp-chrome-bottom.odd {
  right: 67.4pt;
}
.tp-chrome-bottom.even {
  left: 69.9pt;
}
.tp-page-pill {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10pt;
  background: #ffcd2e;
  color: #fff;
  font-family: Calibri, 'Segoe UI', sans-serif;
  font-size: 9pt;
  font-weight: 700;
  line-height: 1;
}
.tp-footer-text {
  font-style: italic;
  letter-spacing: 0.1pt;
}
.tp-section {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-size: 10.5pt;
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
}
.tp-continued {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-size: 9.96pt;
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
}
.tp-label {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-weight: 700;
  line-height: 1.33;
}
.tp-label .en {
  font-style: italic;
}
.tp-num {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-weight: 700;
  line-height: 1.33;
  white-space: nowrap;
}
.tp-title-main {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-weight: 700;
  line-height: 1.33;
  text-align: justify;
}
.tp-title-main .sub {
  font-style: italic;
  font-weight: 700;
  display: block;
  margin-top: 0.3pt;
}
.tp-title-main :deep(sup),
.tp-table :deep(sup),
.tp-source :deep(sup) {
  font-size: 60%;
  vertical-align: super;
  line-height: 0;
}
.tp-source {
  position: absolute;
  font-family: 'Segoe UI', Calibri, sans-serif;
  font-size: 6.96pt;
  line-height: 1.25;
}
.tp-source :deep(.en) {
  font-style: italic;
}
.tp-table {
  position: absolute;
}
.bps-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-family: 'Segoe UI', Calibri, sans-serif;
  color: #000;
}
.bps-table th,
.bps-table td {
  border: 1.2pt solid #fff;
  padding: 0 2.4pt;
  vertical-align: middle;
  line-height: 1.05;
  text-align: center;
  overflow-wrap: normal;
  word-break: normal;
  overflow: hidden;
}
.bps-table thead th {
  background: #ffcc31;
  font-weight: 700;
  text-align: center;
  padding: 0 1pt;
}
.bps-table thead th :deep(.en) {
  display: block;
  font-style: italic;
  font-weight: 700;
}
.bps-table thead tr.nomor th {
  background: #ffde8a;
  font-weight: 700;
}
.bps-table tbody tr td {
  background: #fff7e7;
}
.bps-table tbody tr:nth-child(odd) td {
  background: #fff2d4;
}
.bps-table tbody tr.kategori td {
  background: #fff7e7;
  font-weight: 700;
}
.bps-table tbody tr.total td {
  background: #ffcd2f;
  font-weight: 700;
}
.bps-table tbody td:first-child {
  text-align: left;
}
.bps-table tbody td :deep(span) {
  font-style: italic;
}
.bps-table tbody td :deep(i) {
  font-style: italic;
}
</style>
