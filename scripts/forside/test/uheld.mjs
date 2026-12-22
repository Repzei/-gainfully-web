// Naar noget gaar galt: film, der kommer sent, billeder, der mangler, tabt grafik, eet svirp op fra skiven, glemt adgangskode
import { chromium, webkit, URL_ } from './pw.mjs'
const WK = process.env.MOTOR === 'webkit', b = WK ? await webkit.launch() : await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
let bad = 0
const test = (navn, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FEJL', navn, x) }
const side = async (foer, { url = URL_ + '?maal', w = 390, h = 844 } = {}) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push(e.message)); await foer?.(p); await p.goto(url)
  p.til = k => p.evaluate(k => scrollTo(0, (document.querySelector('.hero').offsetHeight - innerHeight) * k), k)
  return p
}
const klar = p => p.waitForSelector('.stick>canvas.on', { timeout: 40000 }).then(() => p.waitForTimeout(1500))
const done = (p, ms = 15000) => p.waitForSelector('.film.done', { state: 'attached', timeout: ms }).then(() => true, () => false)
const vent = ms => new Promise(ok => setTimeout(ok, ms))
await Promise.all([
  // Playwright kan ikke standse video i WebKit: filmen proeves dér i safari.mjs
  ...(WK ? [] : [390, 1440]).map(async w => { const p = await side(p => p.route(/laeg-.*mp4/, async r => { await vent(6000); await r.continue() }), { w }); await klar(p); await p.til(1); test(`film 6 s forsinket, ${w} px: skiven kommer paa`, await done(p)) }),
  !WK && (async () => { const p = await side(p => p.route(/laeg-.*mp4/, r => r.abort())); await klar(p); await p.til(1); await p.waitForTimeout(3500); test('film mangler: slutbilledet vises', await p.evaluate(() => getComputedStyle(document.querySelector('.film video')).display === 'none' && +getComputedStyle(document.querySelector('.film')).opacity === 1 && document.querySelector('.film img').naturalWidth > 0)) })(),
  (async () => { let n = 0; const p = await side(p => p.route(/-2(-hd)?\.webp/, r => n++ ? r.continue() : r.abort())); await klar(p); await p.til(0.56); await p.waitForTimeout(5500); test('et billede fejler een gang: proever igen', await p.evaluate(() => __gf.shot.time > 2000)) })(),
  (async () => { const p = await side(p => p.addInitScript(() => Object.defineProperty(NetworkInformation.prototype, 'downlink', { get: () => 1 }))); await klar(p); await p.til(1); test('langsomt net, direkte til skiven', await done(p)) })(),
  (async () => { const p = await side(p => p.route(/-2(-hd)?\.webp/, r => r.abort())); await klar(p); await p.til(0.9); test('et billede mangler helt: siden gaar videre', await done(p)) })(),
])
await Promise.all([
  (async () => { const p = await side(); await klar(p); await p.til(0.9); await done(p); await p.til(0.56); await p.waitForTimeout(2500); test('eet svirp op fra skiven: telefonen er tilbage', await p.evaluate(() => __gf.go().progress() === 0 && getComputedStyle(document.querySelector('.stick>canvas')).visibility === 'visible')) })(),
  (async () => { const p = await side(); await klar(p); const foer = await p.screenshot({ path: process.env.UD && process.env.UD + '/foer.png' })
    await p.evaluate(() => { const gl = document.querySelector('.stick>canvas').getContext('webgl2'); window.__x = gl.getExtension('WEBGL_lose_context'); __x.loseContext() }); await p.waitForTimeout(500)
    test('tabt grafik: stillbilledet vises', await p.evaluate(() => !document.documentElement.classList.contains('live')))
    await p.evaluate(() => __x.restoreContext()); await p.waitForTimeout(2500); const efter = await p.screenshot({ path: process.env.UD && process.env.UD + '/efter.png' })
    test('grafik tilbage: telefonen tegnes igen', await p.evaluate(() => document.documentElement.classList.contains('live')) && Math.abs(foer.length - efter.length) < foer.length * 0.06, foer.length + ' / ' + efter.length) })(),
  (async () => { const p = await side(p => p.addInitScript(() => { delete CanvasRenderingContext2D.prototype.roundRect })); await klar(p); test('uden roundRect (iOS 15): 3D virker', !(await p.evaluate(() => document.documentElement.classList.contains('flat')))) })(),
  (async () => { const p = await side(p => p.route(/reset-password/, r => r.fulfill({ status: 200, contentType: 'text/html', body: 'nulstil' })), { url: URL_ + '#access_token=x&type=recovery' }); await p.waitForTimeout(800); test('glemt adgangskode sendes videre', p.url().includes('/reset-password/#access_token=x&type=recovery')) })(),
  (async () => { const p = await side(); await klar(p); for (const [w, h] of [[844, 390], [390, 844], [1024, 768], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700) } await p.til(1); test('roteret frem og tilbage: skiven kommer paa', await done(p) && !p.errs.length, p.errs.join()) })(),
  (async () => { const p = await side(); await klar(p); await p.til(0.4); for (const t of ['dark', 'light', 'dark']) { await p.emulateMedia({ colorScheme: t }); await p.waitForTimeout(900) } await p.til(0.9); test('temaskift undervejs: skiven kommer paa', await done(p) && !p.errs.length, p.errs.join()) })(),
])
console.log(bad ? bad + ' FEJL' : 'ALT OK'); await b.close(); process.exit(bad ? 1 : 0)
