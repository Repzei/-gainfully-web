// Bliver telefonens skaerm sort, naar stillbilledet afloeses af videoen? Laeser lysstyrken midt paa skaermen efter hvert tegnet billede.
// Videoens foerste billede forsinkes 120 ms, som paa en langsom telefon. Lyst tema, saa sort er tydeligt
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true, colorScheme: 'light' }); p.on('pageerror', e => console.log('FEJL', e.message))
await p.addInitScript(() => {
  const o = HTMLVideoElement.prototype.requestVideoFrameCallback
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { return o.call(this, (...a) => setTimeout(() => f(...a), this.__set ? 0 : (this.__set = 1, 120))) }
  window.__lys = []
  const g = WebGL2RenderingContext.prototype, cl = g.clear; let gl
  g.clear = function (...a) { gl = this; return cl.apply(this, a) }
  const raf = window.requestAnimationFrame
  window.requestAnimationFrame = f => raf(t => { f(t); if (gl && window.__maal && gl.getParameter(gl.FRAMEBUFFER_BINDING) === null) { const px = new Uint8Array(4); gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight * 0.3, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3]) window.__lys.push(px[0]) } })
})
await p.goto(URL_); await p.waitForSelector('canvas.on'); await p.waitForTimeout(1500)
await p.evaluate(() => { window.__maal = 1 }); await p.locator('#next').click(); await p.waitForTimeout(4500)
const l = await p.evaluate(() => window.__lys)
// Appens moerke tekst er 23 og op; helt sort (under 15) findes ikke paa skaermen i lyst tema
console.log(l.filter(x => x < 15).length ? 'FEJL' : 'OK  ', 'sorte billeder:', l.filter(x => x < 15).length, 'af', l.length, 'laveste', Math.min(...l)); await b.close()
