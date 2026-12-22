// Alle scener i en telefons rigtige oploesning. Brug: SIDE=<adresse> node skarphed.mjs <navn> <mobil|pc> <ud-mappe>
import { chromium, URL_ } from './pw.mjs'
const [name, kind, out] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const mob = kind === 'mobil'
const p = await b.newPage({ viewport: mob ? { width: 443, height: 832 } : { width: 1440, height: 810 }, deviceScaleFactor: mob ? 3.25 : 1, isMobile: mob, hasTouch: mob, colorScheme: 'light' })
p.on('pageerror', e => console.log('FEJL', e.message)); p.on('response', r => r.status() >= 400 && console.log('mangler', r.url()))
await p.goto(URL_); await p.waitForSelector('canvas.on'); await p.waitForTimeout(1500)
const shot = async (n, y, ms) => { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(ms); await p.screenshot({ path: `${out}/${name}-${n}.png` }) }
const h = await p.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight)
await shot(1, 0, 300); await shot(2, h * 0.56, 4500); await shot(3, h, 5000)
for (const [n, q] of [[4, '.four'], [5, '.price'], [6, '.who'], [7, '.end']]) await shot(n, await p.evaluate(q => document.querySelector(q).getBoundingClientRect().top + scrollY, q), 3200)
console.log(name, JSON.stringify(await p.evaluate(() => ({ canvas: document.querySelector('.stick>canvas').width, videoer: [...document.querySelectorAll('video')].map(v => v.currentSrc.split('/').pop() + ' ' + v.videoWidth + ' fejl:' + (v.error?.code ?? 0)), billeder: [...document.images].map(i => i.currentSrc.split('/').pop()) }))))
await b.close()
