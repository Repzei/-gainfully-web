// Proever skiftet fra telefon til stang ved hurtig scroll, langsom scroll og baglaens
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const run = async (navn, f) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(URL_); await p.waitForSelector('canvas.on'); await p.waitForTimeout(800)
  const hero = await p.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight)
  const glid = async (til, ms) => p.evaluate(([til, ms]) => new Promise(r => { const a = scrollY, t0 = performance.now(); const k = t => { const u = Math.min(1, (t - t0) / ms); scrollTo(0, a + (til - a) * u); u < 1 ? requestAnimationFrame(k) : r() }; requestAnimationFrame(k) }), [til, ms])
  const st = () => p.evaluate(() => ({ film: +getComputedStyle(document.querySelector('.film')).opacity, tid: +document.querySelector('.film video').currentTime.toFixed(2), tekst: getComputedStyle(document.querySelector('.ask')).visibility, nu: +getComputedStyle(document.querySelector('.now')).opacity, flueben: +getComputedStyle(document.querySelector('#fly')).opacity }))
  await f({ p, hero, glid, st, shot: n => p.screenshot({ path: `shots/x-${n}.png` }) }); console.log(navn, 'fejl', errs); await p.close()
}
await Promise.all([
  run('eet hurtigt svirp', async ({ hero, glid, st, shot }) => { await glid(hero * 0.99, 700); for (const ms of [400, 1000, 1800]) { await new Promise(r => setTimeout(r, ms)); console.log('svirp', await st()) } await shot('svirp') }),
  run('frem og tilbage', async ({ hero, glid, st, shot, p }) => { await glid(hero * 0.75, 2500); await p.waitForTimeout(3500); console.log('frem', await st()); await glid(hero * 0.4, 600); await p.waitForTimeout(1800); console.log('tilbage', await st()); await shot('tilbage'); await glid(hero * 0.8, 600); await p.waitForTimeout(3200); console.log('frem igen', await st()); await shot('igen') }),
  run('helt forbi og op', async ({ hero, glid, st, shot, p }) => { await glid(hero * 3, 900); await p.waitForTimeout(600); await glid(hero * 0.9, 700); await p.waitForTimeout(2500); console.log('op', await st()); await shot('op'); await p.evaluate(() => document.querySelector('#start').scrollIntoView()); await p.waitForTimeout(1800); await shot('slut') }),
])
await b.close()
