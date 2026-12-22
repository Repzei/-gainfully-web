// Forsiden i Safaris motor (WebKit). Brug: node test/safari.mjs   (serv paa 8811, UD=<mappe> gemmer billeder)
// Playwright kan ikke standse video i WebKit, saa filerne gaar gennem en mellemserver, der kan forsinke og fjerne dem.
// Kan ikke proeves her: rigtig iPhone-hastighed, Safaris egne bjaelker og gummibaandet. De kraever en iPhone
import http from 'node:http'
import fs from 'node:fs'
import { webkit } from './pw.mjs'
const UD = process.env.UD, KILDE = 'http://127.0.0.1:8811'
if (UD) fs.mkdirSync(UD, { recursive: true })
let bad = 0
const test = (navn, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FEJL', navn, x) }
const vent = ms => new Promise(ok => setTimeout(ok, ms))

// regel(sti) giver { ms, status, ret }: vent, svar med fejl, eller ret i teksten
const mellem = regel => new Promise(ok => {
  const hentet = [], s = http.createServer(async (q, r) => {
    const { ms = 0, status, ret } = regel(q.url) ?? {}
    hentet.push(q.url)
    if (ms) await vent(ms)
    if (status) { r.writeHead(status); return r.end() }
    const h = { ...q.headers }; delete h.host; delete h['accept-encoding']; delete h['if-none-match']
    http.get(KILDE + q.url, { headers: h }, async k => {
      const hoved = { ...k.headers, 'cache-control': 'max-age=600' }
      if (!ret) { r.writeHead(k.statusCode, hoved); return k.pipe(r) }
      let t = ''; for await (const d of k.setEncoding('utf8')) t += d
      t = ret(t); delete hoved['content-length']; delete hoved['transfer-encoding']; r.writeHead(k.statusCode, hoved); r.end(t)
    }).on('error', () => r.destroy())
  }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/en/?maal`, hentet, luk: () => { s.closeAllConnections(); s.close() } }))
})

const b = await webkit.launch()
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1'
async function proev(navn, { regel = () => {}, w = 393, h = 659, tema = 'light', foer, ctx = {} }, fn) {
  const m = await mellem(regel), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 900 ? 2 : 1, isMobile: w < 900, hasTouch: w < 900, colorScheme: tema, ...(w < 900 && { userAgent: IPHONE }), ...ctx }), p = await c.newPage(), errs = []
  p.on('pageerror', e => errs.push(e.message))
  p.til = k => p.evaluate(k => scrollTo(0, (document.querySelector('.hero').offsetHeight - innerHeight) * k), k)
  p.klar = () => p.waitForSelector('.stick>canvas.on', { timeout: 40000 }).then(() => p.waitForTimeout(1200))
  p.faerdig = (ms = 15000) => p.waitForSelector('.film.done', { state: 'attached', timeout: ms }).then(() => true, () => false)
  p.foto = n => p.screenshot({ scale: 'css', ...(UD && { path: `${UD}/${n}.png` }) })
  // Et svirp, som siden selv ser det: finger ned, 40 px, finger op
  p.svirp = dir => p.evaluate(dir => {
    const send = (type, y) => { const e = new Event(type, { bubbles: true, cancelable: true }); e.touches = type === 'touchend' ? [] : [{ clientX: 200, clientY: y }]; document.body.dispatchEvent(e) }
    send('touchstart', 400); for (let i = 1; i <= 5; i++) send('touchmove', 400 - dir * i * 8); send('touchend')
  }, dir)
  try { if (foer) await p.addInitScript(foer); await p.goto(m.url); await fn(p, m); test(navn + ': ingen JavaScript-fejl', !errs.length, errs.join(' | ')) } catch (e) { test(navn + ': gennemfoert', false, e.message.slice(0, 200)) }
  await c.close(); m.luk()
}
const film = p => p.evaluate(() => ({ video: getComputedStyle(document.querySelector('.film video')).display, film: +getComputedStyle(document.querySelector('.film')).opacity, slut: document.querySelector('.film img').naturalWidth }))
const slutbillede = f => f.video === 'none' && f.film === 1 && f.slut > 0

const alle = [
  () => proev('hentning', { regel: u => /glb/.test(u) ? { ms: 900 } : null }, async (p, m) => {
    await p.klar(); await p.til(1); await p.faerdig(); await vent(500)
    const n = {}; for (const u of m.hentet) n[u] = (n[u] ?? 0) + 1
    const to = Object.entries(n).filter(([u, x]) => x > 1 && !/mp4/.test(u)); test('intet hentes to gange', !to.length, to.join(' '))
  }),
  () => proev('film 5 s forsinket', { regel: u => /laeg-.*mp4/.test(u) ? { ms: 5000 } : null }, async p => { await p.klar(); await p.til(1); test('film 5 s forsinket: skiven kommer paa', await p.faerdig(25000)) }),
  () => proev('film mangler', { regel: u => /laeg-.*mp4/.test(u) ? { status: 404 } : null }, async p => { await p.klar(); await p.til(1); await vent(4000); const f = await film(p); test('film mangler: slutbilledet vises', slutbillede(f), JSON.stringify(f)) }),
  () => proev('stroembesparelse', { foer: () => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('nej', 'NotAllowedError')) } }, async p => {
    await p.klar(); await p.til(1); await vent(4000); const f = await film(p); test('stroembesparelse: slutbilledet vises', slutbillede(f), JSON.stringify(f)); await p.foto('stroem-skive')
    await p.evaluate(() => document.querySelector('.who').scrollIntoView()); await vent(1500); await p.foto('stroem-greb')
  }),
  () => proev('svirp', {}, async p => {
    await p.klar(); const maal = await p.evaluate(() => { const h = document.querySelector('.hero').offsetHeight - innerHeight; return [h * 0.56, h * 0.9, document.querySelector('.four').getBoundingClientRect().top + scrollY] })
    const faaet = []; for (let i = 0; i < 3; i++) { await p.svirp(1); await vent(4300); faaet.push(await p.evaluate(() => scrollY)) }
    test('svirp ned: een scene ad gangen', maal.every((m, i) => Math.abs(m - faaet[i]) < 4), faaet.map(Math.round) + ' maal ' + maal.map(Math.round))
    await p.svirp(-1); await vent(2500); await p.svirp(-1); await vent(3500)
    test('svirp op: telefonen er tilbage', await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.stick>canvas')); return c.visibility === 'visible' && Math.abs(new DOMMatrix(c.transform).m42) < 1 }))
  }),
  // Safaris bjaelker: 100svh er kortere end det, man kan se. Efterlignes ved at regne svh ud fra 659 px i et vindue paa 745
  ...['light', 'dark'].map(tema => () => proev('bjaelker ' + tema, { h: 745, tema, regel: u => /\.css|\/en\/\?/.test(u) ? { ret: t => t.replace(/([\d.]+)svh/g, (_, n) => +(n * 6.59).toFixed(2) + 'px') } : null }, async p => {
    await p.klar(); await p.foto(`bjaelke-${tema}-0`); await p.til(0.56); await vent(3500); await p.foto(`bjaelke-${tema}-1`)
    await p.til(1); test(`bjaelker ${tema}: skiven kommer paa`, await p.faerdig()); await vent(1500); await p.foto(`bjaelke-${tema}-2`)
    const f = await p.evaluate(() => { const e = document.querySelector('.film'), i = e.querySelector('img'), r = e.getBoundingClientRect(), h = i.naturalHeight * Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight); return { film: Math.round(r.bottom), billede: Math.round(r.top + parseFloat(getComputedStyle(i).objectPosition.split(' ')[1]) + h), skaerm: innerHeight } })
    test(`bjaelker ${tema}: filmen gaar helt ned, ingen stribe`, f.film >= f.skaerm - 1 && f.billede >= f.skaerm - 1, JSON.stringify(f))
    for (const [i, q] of ['.four', '.price', '.who', '.end'].entries()) { await p.evaluate(q => document.querySelector(q).scrollIntoView(), q); await vent(1300); await p.foto(`bjaelke-${tema}-${i + 3}`) }
  })),
  () => proev('uden bevaegelse', { ctx: { reducedMotion: 'reduce' } }, async p => { await vent(1500); test('uden bevaegelse: flad udgave med billede', await p.evaluate(() => document.documentElement.classList.contains('flat') && document.querySelector('.flatphone').naturalWidth > 0)); await p.foto('flad') }),
]
// Hoejst to ad gangen: WebKit tegner uden grafikkort paa pc'en, og flere giver falske fejl
await Promise.all([0, 1].map(async () => { while (alle.length) await alle.shift()() }))
await b.close(); console.log(bad ? `${bad} FEJL` : 'ALT OK'); process.exit(bad ? 1 : 0)
