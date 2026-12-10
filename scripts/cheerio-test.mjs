import { readFile } from 'node:fs/promises'
import { load } from 'cheerio'
const html = await readFile('data/php-output.html', 'utf8')
console.log('len', html.length, 'codes', [...html.slice(0, 5)].map(c => c.charCodeAt(0)))
console.log('startsWith', html.startsWith('<!DOCTYPE html>'))
const $ = load(html)
console.log('cards:', $('.table-card').length, 'body:', $('body').length)
console.log('body html:', $('body').html()?.slice(0, 100))
const $2 = load(html, { xml: false })
console.log('cards2:', $2('.table-card').length)
