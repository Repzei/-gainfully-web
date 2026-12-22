// Maaler hvor tungt skiftet fra telefon til skive er. Software-tegning (swiftshader) goer grafikarbejdet synligt paa en hurtig pc:
// tallene er kun til at sammenligne to udgaver. Brug: SIDE=<adresse> node skift.mjs
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true, colorScheme: 'dark' }); p.on('pageerror', e => console.log('FEJL', e.message))
await p.goto(URL_); await p.waitForSelector('canvas.on', { timeout: 40000 }); await p.waitForTimeout(3000)
const h = await p.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight)
await p.evaluate(y => scrollTo(0, y), h * 0.56); await p.waitForTimeout(9000)
const r = await p.evaluate(h => new Promise(ok => {
  const ask = document.querySelector('.ask'), fly = document.querySelector('#fly'), t = []; let last = 0, t0 = 0
  scrollTo(0, h)
  const f = n => { if (!t0 && getComputedStyle(fly).visibility === 'visible') t0 = n; if (t0) { t.push(n - last); if (n - t0 > 2200) return ok({ billeder: t.length, vaerste: Math.round(Math.max(...t.slice(1))), i_flugten: t.slice(1, 14).map(Math.round).join(' '), film: document.querySelector('.film video').videoWidth }) } last = n; requestAnimationFrame(f) }
  requestAnimationFrame(f); setTimeout(() => ok('skiftet startede ikke ' + getComputedStyle(ask).visibility), 25000)
}), h)
console.log(JSON.stringify(r)); await b.close()
