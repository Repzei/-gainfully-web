// Skaermbilleder af prototypen ved udvalgte scroll-punkter. Brug: UD=<mappe> node fps.mjs [navn:bredde:hoejde:tema ...]
import { chromium, URL_ } from './pw.mjs'
import fs from 'node:fs'
const list = process.argv.slice(2).length ? process.argv.slice(2) : ['mob:390:844:light', 'mobd:360:740:dark', 'desk:1440:900:light', 'deskd:1280:720:dark']
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const OUT = process.env.UD ?? 'shots'
fs.mkdirSync(OUT, { recursive: true })
await Promise.all(list.map(async spec => {
  const [name, w, h, colorScheme, rm] = spec.split(':')
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1.5, colorScheme, reducedMotion: rm ? 'reduce' : 'no-preference' })
  const errs = []
  let bytes = 0
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 200)))
  page.on('response', async r => { try { bytes += (await r.request().sizes()).responseBodySize } catch {} })
  page.on('response', r => r.status() >= 400 && errs.push(r.url()))
  await page.goto(URL_)
  if (rm) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); return console.log(name, errs) }
  await page.waitForSelector('canvas.on', { timeout: 20000 }).catch(() => errs.push('canvas kom aldrig'))
  await page.waitForTimeout(1500)
  const total = await page.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight)
  const top = (sel, extra = 0) => page.evaluate(([q, e]) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top + scrollY + e * innerHeight }, [sel, extra])
  const pts = [[0, 600], [total * 0.24, 700], [total * 0.52, 3000], [total * 0.75, 420], [total * 0.75, 170], [total * 0.75, 130], [total * 0.75, 250], [total * 0.75, 2300],
    [await top('.four', 0), 1800], [await top('.four .log', -0.55), 1600], [await top('.price', 0), 700], [await top('.plans', -0.3), 600], [await top('.who', 0), 1500], [await top('.end'), 1800], [await top('.faq', -0.2), 500]]
  for (const [i, [y, ms]] of pts.entries()) {
    await page.evaluate(y => scrollTo(0, y), y)
    await page.waitForTimeout(ms)
    await page.screenshot({ path: `${OUT}/${name}-${String(i).padStart(2, '0')}.png` })
  }
  console.log(name, 'skaerme', await page.evaluate(() => +(document.documentElement.scrollHeight / innerHeight).toFixed(1)))
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  console.log(name, 'kB', Math.round(bytes / 1024), 'overflow', over, 'fps', JSON.stringify(await page.evaluate(() => window.__fps)), errs)
}))
await browser.close()
