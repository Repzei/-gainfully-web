// Telefonen skal vaere tilbage paa sin plads, naar man scroller op igen efter skiftet, og filmen skal kunne spille igen
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), errs = []; p.on('pageerror', e => errs.push(e.message))
await p.goto(URL_); await p.waitForSelector('canvas.on'); await p.waitForTimeout(1500)
const h = await p.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight), go = async (y, ms) => { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(ms) }
const st = () => p.evaluate(() => { const c = document.querySelector('.stick>canvas'), v = document.querySelector('.film video'), cs = getComputedStyle(c); return { synlig: cs.visibility, y: Math.round(new DOMMatrix(cs.transform).m42), film: +v.currentTime.toFixed(2), faerdig: document.querySelector('.film').classList.contains('done') } })
const test = (navn, s, ok) => console.log(ok(s) ? 'OK  ' : 'FEJL', navn, JSON.stringify(s))
for (const n of [1, 2]) {
  await go(h * 0.56, 3500); test(n + ' foer', await st(), s => s.synlig === 'visible' && s.y === 0)
  await go(h, 4500); test(n + ' efter', await st(), s => s.synlig === 'hidden' && s.film > 1.8 && s.faerdig)
  await go(0, 2500); test(n + ' op igen', await st(), s => s.synlig === 'visible' && s.y === 0)
}
console.log('fejl', errs); await b.close()
