import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('..', import.meta.url)
const read = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'))

const manifest = await read('data/manifest.json')
const slides = []

for (const page of manifest.pages) {
  const body =
    page.type === 'table'
      ? `<TablePage :page="${page.pdf}" />`
      : `<StaticPage :page="${page.pdf}" />`
  slides.push(`---\nlayout: bps\n---\n${body}\n`)
}

// Headmatter presentasi digabung dengan frontmatter slide pertama agar tidak
// menghasilkan slide kosong.
const headmatter = `---
theme: '@slidev/theme-default'
canvasWidth: 560
canvasHeight: 794
aspectRatio: 0.7049
title: Kecamatan Taba Penanjung Dalam Angka 2026
fonts:
  sans: 'Calibri, Segoe UI, Arial, sans-serif'
  mono: 'Consolas, monospace'
layout: bps
---
`

const md = slides[0].replace('---\nlayout: bps\n---\n', headmatter) + '\n' + slides.slice(1).join('\n')
await writeFile(new URL('slides.md', root), md, 'utf8')
console.log(`slides.md: ${manifest.pages.length} halaman`)
