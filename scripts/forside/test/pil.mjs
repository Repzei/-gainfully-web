// Proever pilen: et tryk ad gangen gennem hele siden, plus afbrydelse med egen scroll
import { chromium, URL_ } from './pw.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const wait = ms => new Promise(r => setTimeout(r, ms))
const open = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, deviceScaleFactor: w < 900 ? 2 : 1 })
  const errs = []; p.on('pageerror', e => errs.push(e.message))
  await p.goto(URL_); await p.waitForSelector('canvas.on'); await wait(900)
  return { p, errs }
}
const state = p => p.evaluate(() => {
  const n = document.querySelector('#next'), r = n.getBoundingClientRect()
  // Tekst, der ligger bag pilen, naar siden staar stille
  const under = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).filter(e => !n.contains(e) && /^(P|LI|H2|H3|STRONG|SMALL|A|CITE|B)$/.test(e.tagName) && getComputedStyle(e).visibility === 'visible').map(e => e.tagName + ':' + e.textContent.slice(0, 24))
  return { y: Math.round(scrollY), scene: (document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('section')?.className ?? '').replace('scene stage ', ''), klasse: n.className, under }
})
await Promise.all([[390, 844], [360, 640], [1440, 900], [1280, 720]].map(async ([w, h]) => {
  const { p, errs } = await open(w, h)
  await p.screenshot({ path: `shots/pil-${w}-0.png` })
  const log = [`${w}x${h}`]
  for (let i = 1; i < 12; i++) {
    if ((await state(p)).klasse.includes('gone')) break
    await p.click('#next')
    await wait(400)
    const t0 = Date.now()
    while ((await state(p)).klasse.includes('busy') && Date.now() - t0 < 15000) await wait(150)
    await wait(900)
    const s = await state(p)
    log.push(`  ${i}. y=${s.y} ${s.scene} klar efter ${((Date.now() - t0 - 500) / 1000).toFixed(1)} s ${s.klasse} ${s.under.length ? 'UNDER PILEN: ' + s.under.join(', ') : ''}`)
    await p.screenshot({ path: `shots/pil-${w}-${i}.png` })
  }
  console.log(log.join('\n'), '\n  fejl', errs); await p.close()
}))
// Egen scroll midt i et glid skal vinde
const { p, errs } = await open(1280, 720)
await p.click('#next'); await wait(700); await p.mouse.move(600, 300); await p.mouse.wheel(0, -200)
await wait(1800); const c = (await state(p)).y
console.log('hjul op midt i et glid gaar tilbage:', c, c === 0 ? 'OK' : 'FEJL', errs)
await b.close()
