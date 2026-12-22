// Android-udgaven af skiven (skive.js): ingen video hentes, intet billede springes over ved 4x langsommere processor,
// den kan spilles igen, og siden falder tilbage til filmen, hvis browseren ikke kan. UD=<mappe> gemmer billeder
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const UA = 'Mozilla/5.0 (Linux; Android 16; Pixel 10; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android]'
let bad = 0
const test = (navn, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FEJL', navn, x) }
async function run(navn, { init, rate = 1, hurtig, igen, dpr = 2.4375 } = {}) {
  const c = await b.newContext({ viewport: { width: 443, height: 840 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, colorScheme: 'light', userAgent: UA }), p = await c.newPage(), errs = [], hent = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => /laeg-.*mp4|skive\.bin/.test(r.url()) && hent.push(r.url().split('/').pop()))
  if (init) await p.addInitScript(init)
  await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate })
  await p.goto(URL_ + '?maal'); await p.waitForSelector('.stick>canvas.on', { timeout: 40000 })
  const bund = () => p.evaluate(() => scrollTo(0, document.querySelector('.hero').offsetHeight - innerHeight)), slut = () => p.waitForSelector('.film.done', { timeout: 15000, state: 'attached' }).then(() => true, () => false)
  if (!hurtig) await p.waitForTimeout(3500)
  await bund(); test(navn + ': skiven kommer paa', await slut())
  if (igen) { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(2500); await bund(); test(navn + ': igen', await slut()) }
  await p.waitForTimeout(700)
  const tal = (await p.locator('body>pre').textContent()).split('\n').slice(-4)
  if (process.env.UD) await p.screenshot({ path: `${process.env.UD}/skive-${navn.replace(/\W/g, '')}.png` })
  await c.close(); return { hent, errs, tal, sprunget: +(tal.at(-1).match(/sprunget over (\d+)/)?.[1] ?? -1) }
}
const [a, d, e, f, g] = await Promise.all([
  run('almindelig', { rate: 4 }).then(async x => x), run('straks', { hurtig: 1 }), run('uden WebCodecs', { init: () => { delete window.VideoDecoder } }),
  run('udpakning fejler', { init: () => { VideoDecoder.prototype.decode = () => { throw new Error("nej") } } }), run('lidt hukommelse', { init: () => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 4 }) }),
])
const h = await run('alene, 4x langsom', { rate: 4, igen: 1 })
for (const [n, r, film] of [['almindelig', a], ['straks', d], ['lidt hukommelse', g], ['alene', h], ['uden WebCodecs', e, 1], ['udpakning fejler', f, 1]]) {
  test(n + ': henter ' + (film ? 'filmen' : 'kun skiven'), film ? r.hent.some(x => /mp4/.test(x)) : r.hent.join() === 'skive.bin', r.hent.join()); test(n + ': ingen fejl', !r.errs.length, r.errs.join(' | ')); console.log('    ', r.tal.join(' // '))
}
test('intet sprunget over', h.sprunget === 0, h.sprunget); console.log(bad ? bad + ' FEJL' : 'ALT OK'); await b.close()
