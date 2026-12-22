// Proever, at eet scroll stopper ved hver scene: svirp paa mobil, musehjul og styrefelt paa pc
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const wait = ms => new Promise(r => setTimeout(r, ms))
let failed = false
const check = (n, ok, d = '') => { if (!ok) failed = true; console.log(`${ok ? 'OK  ' : 'FEJL'} ${n}${d !== '' ? ' - ' + d : ''}`) }
const open = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, deviceScaleFactor: w < 900 ? 2 : 1 })
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message))
  await p.goto(URL_); await p.waitForSelector('canvas.on'); await wait(900)
  p.y = () => p.evaluate(() => Math.round(scrollY))
  p.stops = await p.evaluate(() => { const h = document.querySelector('.hero').offsetHeight - innerHeight, o = [0, h * .56, h * .9]; for (const el of document.querySelectorAll('.four,.price,.who,.end')) { const t = el.getBoundingClientRect().top + scrollY, r = el.offsetHeight - innerHeight; o.push(t); if (r > innerHeight * .08 && !el.matches('.end')) { const n = Math.ceil(r / (innerHeight * .8)); for (let k = 1; k <= n; k++) o.push(t + r * k / n) } } return o.map(Math.round) })
  p.rest = async () => { let a = -1; for (let i = 0; i < 60; i++) { const c = await p.y(); if (c === a) return c; a = c; await wait(220) } return a }
  p.index = async () => { const y = await p.rest(); return p.stops.findIndex(s => Math.abs(s - y) <= 3) }
  const cdp = await p.context().newCDPSession(p)
  p.swipe = async (dist, ms = 160) => {
    const x = w / 2, y0 = dist > 0 ? h * 0.75 : h * 0.25, n = 8, pt = y => [{ x, y }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(y0) })
    for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(y0 - dist * i / n) }); await wait(ms / n) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  return p
}
const phone = async (w, h) => {
  const p = await open(w, h), n = p.stops.length, seen = []
  for (let i = 1; i < n; i++) { await p.swipe(i % 2 ? 420 : 120, i % 2 ? 110 : 260); seen.push(await p.index()); await p.screenshot({ path: `shots/rul-${w}-${i}.png` }) }
  check(`${w}x${h}: hvert svirp lander paa naeste scene`, seen.every((v, k) => v === k + 1), seen.join(' '))
  const end = await p.y(); await p.swipe(300); await wait(900)
  check(`${w}x${h}: fri scroll efter sidste scene`, await p.y() > end + 100, await p.y() - end)
  await p.evaluate(y => scrollTo(0, y), end); await wait(500)
  await p.swipe(-300); check(`${w}x${h}: svirp op gaar en scene tilbage`, await p.index() === n - 2)
  await p.evaluate(() => scrollTo(0, 0)); await wait(700)
  await p.swipe(300); await wait(150); await p.swipe(300); await wait(150); await p.swipe(300)
  check(`${w}x${h}: tre hurtige svirp gaar tre scener frem`, await p.index() === 3, await p.y())
  await p.swipe(300); await wait(300); await p.swipe(-300)
  check(`${w}x${h}: svirp tilbage undervejs vender`, await p.index() === 3)
  check(`${w}x${h}: ingen JS-fejl`, !p.errs.length, p.errs.join()); await p.close()
}
const mouse = async (w, h) => {
  const p = await open(w, h); await p.mouse.move(w / 2, h / 2)
  await p.mouse.wheel(0, 100); check(`${w}: eet hak paa hjulet = een scene`, await p.index() === 1, await p.y())
  for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 100); await wait(60) }
  check(`${w}: fem hak i traek = een scene`, await p.index() === 2, await p.y())
  await p.evaluate(() => new Promise(r => { let i = 0, d = 120; const k = setInterval(() => { document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: Math.max(1, d), bubbles: true, cancelable: true })); d *= 0.94; if (++i > 90) { clearInterval(k); r() } }, 16) }))
  check(`${w}: styrefelt med efterloeb = een scene`, await p.index() === 3, await p.y())
  for (let i = 0, d = 120; i < 25; i++, d *= 0.85) { p.mouse.wheel(0, Math.max(1, d)); await wait(16) }
  check(`${w}: ogsaa med rigtige haendelser`, await p.index() === 4, await p.y())
  await p.keyboard.press('ArrowUp'); await p.rest()
  await p.keyboard.press('ArrowUp'); check(`${w}: pil op paa tastaturet`, await p.index() === 2)
  await p.keyboard.press('Space'); check(`${w}: mellemrum`, await p.index() === 3)
  await p.click('#next'); check(`${w}: pilen virker stadig`, await p.index() === 4)
  await p.evaluate(y => scrollTo(0, y), Math.round(p.stops[1] * 1.12)); await wait(1600)
  check(`${w}: skaevt mellem scener glider paa plads`, await p.index() === 1, await p.y())
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await wait(700); const y = await p.y()
  await p.mouse.wheel(0, -200); await wait(600); check(`${w}: bunden scroller frit`, Math.abs(await p.y() - (y - 200)) < 30, y - await p.y())
  check(`${w}: ingen JS-fejl`, !p.errs.length, p.errs.join()); await p.close()
}
const calm = async () => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  await p.goto(URL_); await wait(1500); await p.mouse.move(600, 300); await p.mouse.wheel(0, 150); await wait(900)
  check('reduceret bevaegelse: almindelig scroll', await p.evaluate(() => Math.abs(scrollY - 150) < 5)); await p.close()
}
await Promise.all([phone(390, 844), phone(360, 640), mouse(1440, 900)])
await Promise.all([phone(844, 390), mouse(1280, 720), calm()])
await b.close(); process.exit(failed ? 1 : 0)
