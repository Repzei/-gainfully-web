// Tager stillbillederne af telefonen (vises, indtil 3D er klar) fra den rigtige side.
// Brug: node telefon.mjs <port> [sprog ...]   (siden skal vaere bygget og serveret; koer build igen bagefter)
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import T from './tekster.mjs'
const { chromium } = createRequire(new URL('../../../hero-prototype/package.json', import.meta.url))('playwright')
const port = process.argv[2], langs = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(T)
const out = decodeURIComponent(new URL('../../forside/telefon/', import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1')
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const jobs = langs.flatMap(l => ['light', 'dark'].flatMap(th => ['mobil', 'pc'].map(size => ({ l, th, size }))))
async function one({ l, th, size }) {
  const pc = size === 'pc', vp = pc ? { width: 1400, height: 1000 } : { width: 720, height: 1000 }
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: 3, colorScheme: th, locale: 'da-DK' }), p = await c.newPage()
  await p.goto(`http://127.0.0.1:${port}/ny/${T[l].dir}`)
  await p.waitForSelector('canvas.on', { timeout: 30000 })
  const te = await p.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--te')))
  await p.addStyleTag({ content: 'html,body,.stick,.hero{background:none!important}.intro,nav,#next,.still,.film,.night,.ask,.cap,#fly,main::after{visibility:hidden!important}.stage,footer{display:none!important}canvas{mask-image:none!important;transition:none!important}' })
  await p.waitForTimeout(300)
  const w = pc ? Math.min(400, vp.height * 0.46) : Math.min(330, vp.width * 0.76)
  const clip = { x: vp.width / 2 - w, y: te + (pc ? 76 : 34) - 0.1 * w, width: 2 * w, height: Math.min(2.2 * w, vp.height - te - (pc ? 76 : 34) + 0.1 * w) }
  const png = await p.screenshot({ clip, omitBackground: true })
  await c.close()
  const f = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', '-', '-vf', `scale=${pc ? 1600 : 1500}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', `${out}${l}-${th}-${size}.webp`], { stdio: ['pipe', 'inherit', 'inherit'] })
  f.stdin.end(png); await new Promise(r => f.on('close', r))
}
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await one(j).catch(e => console.log(JSON.stringify(j), e.message.slice(0, 200))) }))
await b.close()
