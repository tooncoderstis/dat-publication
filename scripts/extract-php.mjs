import { readFile, writeFile } from 'node:fs/promises'
import { load } from 'cheerio'

const html = await readFile(new URL('../data/php-output.html', import.meta.url), 'utf8')
const $ = load(html)
console.log('cards:', $('.table-card').length, 'ulasan:', $('.ulasan-card').length, 'root:', $('html').length, 'body:', $('body').length, 'div:', $('div').length, 'page:', $('.page').length)
console.log('body html head:', $('body').html()?.slice(0, 200))

const clean = (s = '') => s.replace(/\s+/g, ' ').trim()
const cell = (el) => {
  const $el = $(el)
  return {
    html: $el.html()?.trim() ?? '',
    text: clean($el.text()),
    colspan: Number($el.attr('colspan') || 1),
    rowspan: Number($el.attr('rowspan') || 1),
    class: $el.attr('class') || '',
    width: $el.attr('style') || '',
  }
}

const tables = {}
const tableOrder = []
const dropped = new Set(['4.3.2', '4.3.5', '4.4.4', '4.4.5'])
const rename = { '4.3.3': '4.3.2', '4.3.4': '4.3.3' }

$('.table-card').each((_, el) => {
  const $card = $(el)
  const id = clean($card.find('.tag-tabel').text()).replace(/^Tabel\s*/, '')
  if (!id || dropped.has(id)) return
  const newId = rename[id] || id
  const headers = []
  $card.find('thead tr').each((__, tr) => {
    headers.push($(tr).find('th').map((___, th) => cell(th)).get())
  })
  const rows = []
  $card.find('tbody tr').each((__, tr) => {
    const $tr = $(tr)
    rows.push({
      class: $tr.attr('class') || '',
      cells: $tr.find('td,th').map((___, td) => cell(td)).get(),
    })
  })
  const titleHtml = $card.find('.table-card-title h2').html()?.trim() || ''
  const titleText = clean($card.find('.table-card-title h2').text())
  const subHtml = $card.find('.table-card-title .subjudul').html()?.trim() || ''
  const subText = clean($card.find('.subjudul').text())
  const sourceHtml = $card.find('.sumber').html()?.trim() || ''
  const sourceText = clean($card.find('.sumber').text())

  tables[newId] = {
    id: newId,
    php_id: id,
    title_html: titleHtml,
    title_text: titleText,
    subtitle_html: subHtml,
    subtitle_text: subText,
    headers,
    rows,
    source_html: sourceHtml,
    source_text: sourceText,
    row_count: rows.length,
  }
  tableOrder.push(newId)
})

const ulasan = []
$('.ulasan-card').each((_, el) => {
  const $card = $(el)
  if (!$card.find('.ulasan-body').length) return
  ulasan.push({
    id: $card.find('.ulasan-id').html()?.trim() || '',
    en: $card.find('.ulasan-en').html()?.trim() || '',
    id_text: clean($card.find('.ulasan-id').text()),
    en_text: clean($card.find('.ulasan-en').text()),
  })
})

const meta = {
  kecamatan: $('.filter-group select option[selected]').first().text() || 'Taba Penanjung',
  tahun: $('select[name="tahun_akhir"] option[selected]').text() || '2025',
  tableOrder,
}

await writeFile(new URL('../data/php-extract.json', import.meta.url), JSON.stringify({ meta, tables, ulasan }, null, 2))
console.log(`tables: ${Object.keys(tables).length}, ulasan: ${ulasan.length}`)
console.log(`dropped: ${[...dropped].join(', ')}; renamed: ${JSON.stringify(rename)}`)
console.log('order:', tableOrder.join(' '))
