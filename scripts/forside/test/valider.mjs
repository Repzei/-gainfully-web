// Ser forsiden igennem som et menneske: optager skaermen, mens der scrolles fra hjem til skiven, og tjekker hvert billede.
// Brug: node test/valider.mjs [runder]   (SIDE=<adresse> for en anden udgave, UD=<mappe> gemmer optagelserne)
// 1 fluebenene: ingen spring  2 skiven: hvert billede sammenlignes med renderingerne (se.py), saa spoegelser og gentagelser fanges
// 3 Android afspiller aldrig video  4 vild scroll frem og tilbage ender altid rigtigt
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import { chromium, URL_ } from './pw.mjs'
const runder = +(process.argv[2] ?? 1), UD = process.env.UD ?? fs.mkdtempSync(os.tmpdir() + '/valider-')
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android]'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1'
const enheder = {
  messenger: { width: 443, height: 840, dpr: 2.4375, ua: ANDROID, android: 1, tema: 'light' }, android: { width: 360, height: 640, dpr: 2, ua: ANDROID, android: 1, tema: 'dark', ram: 4 },
  iphone: { width: 390, height: 844, dpr: 3, ua: IPHONE, tema: 'light' }, pc: { width: 1440, height: 810, dpr: 1, tema: 'dark' },
}
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
let bad = 0
// Billederne ses igennem til sidst, saa analysen ikke forstyrrer optagelserne
const jobs = []
const se = new URL('se.py', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
const look = ([navn, runde, hvad, dir, ...x]) => new Promise(ok => execFile('python', [se, hvad, dir, navn === 'pc' ? 'pc' : 'mobil', ...x], { encoding: 'utf8' }, (err, out, e) => {
  let r; try { r = JSON.parse(out) } catch { r = { ok: false, fejl: String(e || err).slice(-300) } }
  test(`${navn} ${runde}: ${hvad} ${x}`, r.ok, JSON.stringify(r)); ok()
}))
const test = (navn, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FEJL', navn, x) }
async function run(navn, e, runde) {
  const c = await b.newContext({ viewport: { width: e.width, height: e.height }, deviceScaleFactor: e.dpr, isMobile: !!e.ua, hasTouch: !!e.ua, colorScheme: e.tema, ...(e.ua && { userAgent: e.ua }) }), p = await c.newPage(), errs = []
  p.on('pageerror', x => errs.push(x.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
  await p.addInitScript(ram => { if (ram) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => ram }); window.__video = []; const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__video.push(this.currentSrc.split('/').pop()); return o.call(this) } }, e.ram)
  const cdp = await c.newCDPSession(p); await p.goto(URL_ + '?maal'); await p.waitForSelector('.stick>canvas.on', { timeout: 40000 })
  await p.addStyleTag({ content: 'body>pre{opacity:0}#next{display:none!important}' }); await p.waitForTimeout(3000)
  const til = k => p.evaluate(k => scrollTo(0, (document.querySelector('.hero').offsetHeight - innerHeight) * k), k)
  let frames = []
  cdp.on('Page.screencastFrame', f => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
  const optag = async (del, fn, ms) => {
    const dir = `${UD}/${navn}-${runde}-${del}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); frames = []
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: e.width, maxHeight: e.height })
    const t0 = await p.evaluate(() => Date.now()); await fn(); await p.waitForTimeout(ms); await cdp.send('Page.stopScreencast')
    for (const [t, d] of frames) fs.writeFileSync(`${dir}/${String(Math.max(0, Math.round(t - t0))).padStart(5, '0')}.jpg`, Buffer.from(d, 'base64'))
    return dir
  }
  const tjek = (hvad, dir, ...x) => jobs.push([navn, runde, hvad, dir, ...x])
  tjek('flueben', await optag('flueben', () => til(0.5), 3300))
  tjek('skive', await optag('skive', () => til(1), 4300))
  // Vild scroll: 14 hop med tilfaeldige pauser, og saa helt ned, op og ned
  for (let i = 0; i < 14; i++) { await til(Math.random()); await p.waitForTimeout(60 + Math.random() * 500) }
  // Sidens egen rulning til naermeste scene kan vaere i gang: en finger ville stoppe den, saa hop igen
  await til(0); await p.waitForTimeout(700); await til(0); await p.waitForTimeout(2300)
  test(`${navn} ${runde}: hjem efter vild scroll`, await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.stick>canvas')); return c.visibility === 'visible' && Math.abs(new DOMMatrix(c.transform).m42) < 1 && +getComputedStyle(document.querySelector('.film')).opacity === 0 && (!window.__gf || __gf.shot.time === 0) }))
  tjek('skive', await optag('igen', () => til(1), 4500), 'slut')
  // Resten af siden, saa grebet ogsaa spiller, og tilbage til skiven: den maa ikke koere igen
  await p.evaluate(async () => { const v = document.querySelector('.who'); v.scrollIntoView(); await new Promise(r => setTimeout(r, 3500)) })
  if (UD) await p.screenshot({ path: `${UD}/${navn}-${runde}-greb.png` })
  if (e.android) { const g = await p.evaluate(() => [...(window.__gf?.grab.values() ?? [])].map(k => k?.stats)[0]); test(`${navn} ${runde}: grebet har spillet`, g && g.vist > 65 && g.sprunget < 3, JSON.stringify(g && { ...g, billeder: 0 })) }
  const dir = await optag('retur', () => til(1), 2500); tjek('skive', dir, 'stille')
  const v = await p.evaluate(() => window.__video)
  if (e.android) test(`${navn} ${runde}: ingen video afspilles`, !v.length, v.join())
  const sk = await p.evaluate(() => window.__gf?.skive?.()?.stats.sprunget ?? 0); test(`${navn} ${runde}: ingen fejl, intet sprunget over`, !errs.length && !sk, errs.join(' | ') + sk)
  await c.close()
}
const kun = process.env.KUN?.split(',') ?? Object.keys(enheder)
for (let r = 1; r <= runder; r++) for (let i = 0; i < kun.length; i += 2) await Promise.all(kun.slice(i, i + 2).map(n => run(n, enheder[n], r).catch(x => test(`${n} ${r}: gennemfoert`, false, x.message.slice(0, 200)))))
await b.close()
const ko = [...jobs]; await Promise.all(Array.from({ length: 6 }, async () => { while (ko.length) await look(ko.shift()) }))
console.log(bad ? `${bad} FEJL` : 'ALT OK', UD); process.exit(bad ? 1 : 0)
