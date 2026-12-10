<script setup lang="ts">
import { computed } from 'vue'
import pages from '../reference/pages.json'

const props = defineProps<{ page: number }>()
const data = computed(() => (pages as any[]).find((p) => p.page === props.page))

const CHAPTER_PAGES = new Set([27, 37, 53, 65, 91, 117, 131])

const mode = computed(() => {
  if (props.page === 1) return 'image-only'
  if (data.value?.fullPageImage && CHAPTER_PAGES.has(props.page)) return 'chrome-only'
  return 'text'
})

const spans = computed(() => {
  if (mode.value === 'image-only') return []
  const all = data.value?.words?.length
    ? data.value.words
    : (data.value?.blocks ?? []).flatMap((b: any) => b.lines.flatMap((l: any) => l.spans))
  return all.filter((s: any) => {
    const text = String(s.text ?? '')
    if (!text.trim()) return false
    if (text.includes('[Type here]')) return false
    if (mode.value === 'chrome-only') return s.bbox[1] < 45 || s.bbox[1] > 550
    return true
  })
})

const images = computed(() => {
  const seen = new Set<string>()
  return (data.value?.images ?? []).filter((img: any) => {
    const key = `${img.xref}:${img.bbox.join(',')}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
})

function fontFamily(font: string) {
  if (/Calibri/i.test(font)) return 'Calibri'
  if (/SegoeUI|Segoe UI/i.test(font)) return "'Segoe UI'"
  if (/FranklinGothic/i.test(font)) return "'Franklin Gothic Demi', 'Segoe UI'"
  if (/Roboto/i.test(font)) return 'Roboto, "Segoe UI"'
  if (/Arial/i.test(font)) return 'Arial'
  if (/TimesNewRoman/i.test(font)) return '"Times New Roman"'
  return 'Calibri'
}
function isBold(font: string) {
  return /Bold|Demi|Black|Semibold/i.test(font)
}
function isItalic(font: string) {
  return /Italic|Oblique/i.test(font)
}
function spanStyle(s: any) {
  return {
    left: `${s.bbox[0]}pt`,
    top: `${s.bbox[1] + (s.size || 9) * 0.2}pt`,
    fontSize: `${s.size}pt`,
    color: s.color,
    fontFamily: fontFamily(s.font),
    fontWeight: isBold(s.font) ? 700 : 400,
    fontStyle: isItalic(s.font) ? 'italic' : 'normal',
  }
}
</script>

<template>
  <div v-if="data">
    <img
      v-if="data.raster"
      class="static-image"
      :src="data.raster"
      :style="{ left: '0pt', top: '0pt', width: data.width + 'pt', height: data.height + 'pt' }"
      alt=""
    />
    <template v-if="!data.raster">
    <img
      v-for="(img, i) in images"
      :key="`i-${i}`"
      class="static-image"
      :src="img.src"
      :style="{
        left: `${img.bbox[0]}pt`,
        top: `${img.bbox[1]}pt`,
        width: `${img.bbox[2] - img.bbox[0]}pt`,
        height: `${img.bbox[3] - img.bbox[1]}pt`,
      }"
      alt=""
    />
    <div
      v-if="data.pill"
      class="static-pill"
      :style="{
        left: data.pill[0] + 'pt',
        top: data.pill[1] + 'pt',
        width: (data.pill[2] - data.pill[0]) + 'pt',
        height: (data.pill[3] - data.pill[1]) + 'pt',
      }"
    ></div>
    <span
      v-for="(s, i) in spans"
      :key="`s-${i}`"
      class="static-span"
      :style="spanStyle(s)"
    >{{ s.text }}</span>
    </template>
  </div>
</template>

<style scoped>
.static-image {
  position: absolute;
  display: block;
  z-index: 0;
}
.static-pill {
  position: absolute;
  border-radius: 10pt;
  background: #ffcd2e;
  z-index: 0;
}
.static-span {
  position: absolute;
  white-space: pre;
  line-height: 1;
  z-index: 1;
}
</style>
