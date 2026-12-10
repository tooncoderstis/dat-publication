<script setup lang="ts">
import { computed } from 'vue'
import manifest from '../data/manifest.json'
import php from '../data/php-extract.json'
import pdfTables from '../data/pdf-tables.json'
import layoutAll from '../data/table-layout.json'
import pages from '../reference/pages.json'

const props = defineProps<{ page: number }>()

const entry = computed(() => (manifest.pages as any[]).find((p) => p.pdf === props.page))
const table = computed(() => (php.tables as any)[entry.value?.table])
const geom = computed(() => (pdfTables as any)[String(props.page)])
const pageInfo = computed(() => (pages as any[]).find((p) => p.page === props.page))
const spec = computed(() => {
  const t = entry.value?.table
  const raw = (layoutAll as any)[t] || { parts: [{ rows: [0, table.value?.row_count ?? 0] }] }
  return raw.parts[entry.value?.part ?? 0] || raw.parts[0]
})

const nCols = computed(() => {
  if (spec.value?.cols) return spec.value.cols.length
  const counts = (table.value?.rows ?? []).map((r: any) => r.cells?.length ?? 0)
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
    .replace(/\sclass="[^"]*"/g, (m) => (m.includes('en') ? ' class="en"' : ''))
}

/* ---------- header grid ---------- */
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

const phpGrid = computed(() => buildGrid(table.value?.headers ?? []))

function isNumberRow(cells: any[]) {
  return cells.length > 0 && cells.every((c) => /^\(\d+\)$/.test(String(c.text ?? '').trim()))
}

const headerRows = computed<any[][]>(() => {
  if (spec.value?.headers) {
    const rows = spec.value.headers.map((row: any[]) =>
      row.map((c) => ({
        html: `${c.text ?? ''}${c.en ? `<span class="en">${c.en}</span>` : ''}`,
        colspan: 1,
        rowspan: 1,
      })),
    )
    return isNumberRow(spec.value.headers[spec.value.headers.length - 1]) ? rows.slice(0, -1) : rows
  }
  const grid = phpGrid.value
  const hdrs = table.value?.headers ?? []
  const last = hdrs[hdrs.length - 1] ?? []
  const numberIndex = isNumberRow(last) ? hdrs.length - 1 : hdrs.length
  const out: any[][] = []
  for (let r = 0; r < numberIndex; r++) {
    const row: any[] = []
    for (let i = 0; i < colIdx.value.length; i++) {
      const c = colIdx.value[i]
      const g = grid[`${r}:${c}`]
      if (!g || !g.origin) continue
      let span = 1
      while (i + span < colIdx.value.length && colIdx.value[i + span] < c + g.cs) span++
      row.push({ html: g.cell.html, colspan: span, rowspan: g.rs })
    }
    if (row.length) out.push(row)
  }
  return out
})

const numberCells = computed<any[]>(() => {
  let count = 0
  if (spec.value?.headers) {
    const last = spec.value.headers[spec.value.headers.length - 1]
    if (isNumberRow(last)) count = last.length
  } else {
    const hdrs = table.value?.headers ?? []
    if (isNumberRow(hdrs[hdrs.length - 1] ?? [])) count = colIdx.value.length
  }
  return Array.from({ length: count }, (_, i) => ({ html: `(${i + 1})`, colspan: 1 }))
})

/* ---------- body ---------- */
const bodyRows = computed<any[]>(() => {
  const t = table.value
  if (!t) return []
  const [start, end] = spec.value?.rows ?? [0, t.row_count]
  return t.rows.slice(start, end).map((row: any, i: number) => ({
    ...row,
    index: start + i,
    cells: colIdx.value.map((c) => row.cells[c] || { html: '', text: '', colspan: 1, rowspan: 1 }),
  }))
})

function rowClass(row: any) {
  if (row.class !== 'kategori') return ''
  const label = row.cells[0]?.text ?? ''
  return /:\s*$/.test(label) ? 'kategori' : 'total'
}

const rowCountPdf = computed(() => Math.max(0, (geom.value?.rows?.length ?? 0) - 3))

const bodyHeights = computed<number[]>(() => {
  const b = geom.value?.rows ?? []
  if (b.length < 4) return []
  const n = bodyRows.value.length
  const hs = []
  for (let i = 3; i < b.length; i++) hs.push(Math.max(0, b[i] - b[i - 1]))
  if (hs.length === n) return hs
  const total = Math.max(40, (geom.value?.bbox?.[3] ?? 0) - (b[2] ?? 0))
  return Array(n).fill(total / Math.max(1, n))
})

const bodyFont = computed(() => {
  const base = geom.value?.font_size ?? 8.04
  if (bodyRows.value.length === rowCountPdf.value) return base
  const h = bodyHeights.value[0] ?? 16
  return Math.min(base, Math.max(6.2, h / 2.05))
})

const headerH = computed(() => {
  const b = geom.value?.rows ?? []
  return b.length >= 2 ? b[1] - b[0] : 40
})
const numberH = computed(() => {
  const b = geom.value?.rows ?? []
  return b.length >= 3 ? b[2] - b[1] : 15
})

const titleWidth = computed(() => {
  const g = geom.value
  if (!g?.title) return 250
  return Math.max(120, g.bbox[2] - g.title.title_x + 3)
})

const sourceWidth = computed(() => {
  const g = geom.value
  if (!g?.source) return 300
  return Math.max(140, g.bbox[2] - g.source.x + 8)
})

const sourceHtml = computed(() => String(table.value?.source_html ?? '').replace(/<\/?strong>/g, ''))

const printed = computed(() => entry.value?.printed ?? props.page - 26)
const isOdd = computed(() => printed.value % 2 === 1)
const chapter = computed(() => entry.value?.chapter ?? '')
const chapterEn = computed(() => entry.value?.chapter_en ?? '')
const headerFont = computed(() => `${Math.min(geom.value?.header_font ?? 8.04, 7.65)}pt`)
</script>

<template>
  <div v-if="table && geom" class="tp">
    <!-- chrome -->
    <div class="tp-chrome-top" :class="isOdd ? 'odd' : 'even'">
      <span v-if="isOdd">{{ chapter }}</span>
      <span v-else>KECAMATAN TABA PENANJUNG DALAM ANGKA 2026</span>
    </div>
    <div class="tp-chrome-bottom" :class="isOdd ? 'odd' : 'even'" :style="{ top: (isOdd ? 566.1 : 565.5) + 'pt' }">
      <span class="tp-footer-text">{{ isOdd ? chapterEn : 'TABA PENANJUNG DISTRICT IN FIGURES 2026' }}</span>
    </div>
    <div
      v-if="pageInfo?.pill"
      class="tp-page-pill"
      :style="{
        left: pageInfo.pill[0] + 'pt',
        top: pageInfo.pill[1] + 'pt',
        width: (pageInfo.pill[2] - pageInfo.pill[0]) + 'pt',
        height: (pageInfo.pill[3] - pageInfo.pill[1]) + 'pt',
      }"
    >{{ printed }}</div>

    <!-- section heading -->
    <div
      v-if="entry.section_heading"
      class="tp-section"
      :style="{
        left: (geom.section?.x ?? (geom.title ? geom.title.label_x - 10.5 : 56.7)) + 'pt',
        top: '56.6pt',
      }"
    >{{ entry.section_heading }}</div>

    <!-- continued heading -->
    <div
      v-if="geom.continued"
      class="tp-continued"
      :style="{ left: geom.continued.x + 'pt', top: geom.continued.y + 'pt' }"
    >Lanjutan Tabel/Continued Table {{ entry.table }}</div>

    <!-- title -->
    <template v-if="geom.title && !entry.continuation">
      <div
        class="tp-label"
        :style="{ left: geom.title.label_x + 'pt', top: geom.title.label_top + 'pt', fontSize: geom.title.label_size + 'pt' }"
      >
        <div>Tabel</div>
        <div class="en">Table</div>
      </div>
      <div
        class="tp-num"
        :style="{ left: geom.title.num_x + 'pt', top: geom.title.label_top + 'pt', fontSize: geom.title.label_size + 'pt' }"
      >{{ entry.table }}</div>
      <div
        class="tp-title-main"
        :style="{ left: geom.title.title_x + 'pt', top: geom.title.title_top + 'pt', width: titleWidth + 'pt', fontSize: geom.title.label_size + 'pt' }"
      >
        <div class="id" v-html="table.title_html"></div>
        <div class="sub" v-html="table.subtitle_html"></div>
      </div>
    </template>

    <!-- table -->
    <div
      class="tp-table"
      :style="{ left: geom.bbox[0] + 'pt', top: geom.bbox[1] + 'pt', width: (geom.bbox[2] - geom.bbox[0]) + 'pt' }"
    >
      <table class="bps-table" :style="{ fontSize: bodyFont + 'pt' }">
        <colgroup>
          <col
            v-for="(c, i) in colBounds.slice(1)"
            :key="i"
            :style="{ width: (c - colBounds[i]) + 'pt' }"
          />
        </colgroup>
        <thead>
          <tr v-for="(row, ri) in headerRows" :key="'h' + ri" :style="{ height: headerH / Math.max(1, headerRows.length) + 'pt' }">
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
            :style="{ height: bodyHeights[ri] + 'pt' }"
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

    <!-- source -->
    <div
      v-if="geom.source"
      class="tp-source"
      :style="{ left: geom.source.x + 'pt', top: geom.source.y + 'pt', width: sourceWidth + 'pt' }"
      v-html="sourceHtml"
    ></div>
  </div>
</template>

<style scoped>
.tp {
  position: absolute;
  inset: 0;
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
