// Alle sprog paa lille og almindelig telefon og pc: vandret overloeb, tekst udenfor skaermen, tekst under pilen, fejl.
// Brug: UD=<mappe> node sprog.mjs [sprogmapper ...]
import { chromium, webkit } from './pw.mjs'
const base = process.env.BASE ?? 'http://127.0.0.1:8811/', out = process.env.UD
const langs = process.argv.length > 2 ? process.argv.slice(2) : ['', 'en/', 'de/', 'fr/', 'es/', 'pt-br/']
const sizes = [[360, 640, 'dark'], [390, 844, 'light'], [1440, 810, 'dark'], [1024, 700, 'light']]
const b = process.env.MOTOR === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const jobs = langs.flatMap(l => sizes.map(s => [l, ...s]))
async function run([l, w, h, th]) {
  const mob = w < 900, c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob, colorScheme: th, locale: 'da-DK' }), p = await c.newPage(), fejl = []
  p.on('pageerror', e => fejl.push(e.message.slice(0, 120))); p.on('response', r => r.status() >= 400 && fejl.push(r.status() + ' ' + r.url()))
  await p.goto(base + l); await p.waitForSelector('canvas.on', { timeout: 20000 }).catch(() => fejl.push('3D kom ikke')); await p.waitForTimeout(500)
  const id = `${l.replace('/', '') || 'da'}-${w}`, shot = n => out && p.screenshot({ path: `${out}/${id}-${n}.png` })
  const hero = await p.evaluate(() => document.querySelector('.hero').offsetHeight - innerHeight)
  const tops = await p.evaluate(() => ['.four', '.price', '.who', '.end', '.faq', 'footer'].map(q => document.querySelector(q).getBoundingClientRect().top + scrollY))
  await shot(0)
  for (const [n, y, ms] of [[1, hero * 0.56, 3000], [2, hero, 2800], ...tops.map((y, i) => [i + 3, y, i < 4 ? 1300 : 300])]) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(ms); await shot(n) }
  for (const s of await p.evaluate(() => {
    const bad = []
    if (document.documentElement.scrollWidth > innerWidth) bad.push('vandret overloeb')
    for (const e of document.querySelectorAll('h1,h2,h3,p,li,strong,small,blockquote,summary,a,cite')) {
      if (e.closest('.qr,.lang div,.flatphone') || !e.offsetWidth) continue
      const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect()
      if (q.right > innerWidth + 1 || q.left < -1) bad.push('udenfor: ' + e.textContent.slice(0, 40))
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') bad.push('for bred: ' + e.textContent.slice(0, 40))
    }
    return bad
  })) fejl.push(s)
  console.log(id, fejl.length ? [...new Set(fejl)] : 'OK'); await c.close()
}
await Promise.all([0, 1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) await run(j).catch(e => console.log(j, e.message.slice(0, 200))) }))
await b.close()
