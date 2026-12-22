// Langsomt net, manglende dele, sprogvalg og QR-siden. Brug: UD=<mappe> node net.mjs
import { chromium } from './pw.mjs'
const O = process.env.ORIGIN ?? 'http://127.0.0.1:8811', out = process.env.UD
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
async function load(name, { slow, block, motion, ms = 12000 } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'da-DK', colorScheme: 'dark', reducedMotion: motion ? 'reduce' : 'no-preference' }), p = await c.newPage(), cdp = await c.newCDPSession(p), errs = [], hosts = new Set()
  p.on('pageerror', e => errs.push(e.message.slice(0, 120))); p.on('request', r => hosts.add(new URL(r.url()).host))
  if (block) await p.route(block, r => r.abort())
  await cdp.send('Network.enable'); let bytes = 0; cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength })
  if (slow) { await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }) }
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => { window.__lcp = l.getEntries().at(-1) }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value })).observe({ type: 'layout-shift', buffered: true }) })
  const t = Date.now(); await p.goto(O + '/ny/', { waitUntil: 'commit' })
  const pic = p.waitForFunction(() => { const i = document.querySelector('.still img'); return i?.complete && i.naturalWidth > 0 }, null, { timeout: 30000, polling: 50 }).then(() => Date.now() - t).catch(() => null)
  const on = await p.waitForSelector('canvas.on, .flat', { timeout: slow ? 35000 : ms, state: 'attached' }).then(() => Date.now() - t).catch(() => null), kB = Math.round(bytes / 1024)
  await p.waitForTimeout(1500)
  console.log(name, JSON.stringify(await p.evaluate(() => ({ tekst: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime), lcp: Math.round(window.__lcp?.startTime), hop: +window.__cls.toFixed(3), flad: document.documentElement.classList.contains('flat') }))), 'telefonbillede', await pic, '3D/flad', on, 'kB', kB, 'vaerter', [...hosts].join(','), errs.join('|'))
  if (out) await p.screenshot({ path: `${out}/net-${name.replace(/\W+/g, '-')}.png`, fullPage: !!motion })
  await c.close()
}
async function goes(name, url, opt, want) {
  const c = await b.newContext(opt), p = await c.newPage()
  await p.route(/apple\.com|google\.com/, r => r.fulfill({ status: 200, contentType: 'text/html', body: 'butik' }))
  if (opt.saved) await p.addInitScript(l => localStorage.setItem('gainfully_lang', l), opt.saved)
  await p.goto(O + url).catch(() => {}); await p.waitForTimeout(700)
  console.log(p.url().includes(want) && (want !== '/ny/' || p.url().endsWith('/ny/')) ? 'OK  ' : 'FEJL', name, p.url()); await c.close()
}
if (process.argv[2] !== 'kun-valg') await load('langsomt', { slow: true })
await Promise.all([load('uden 3D', { block: /tre-|phone\.glb/ }), load('uden film', { block: /\.mp4/ }), load('uden bevaegelse', { motion: true })])
const iph = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', and = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36', bot = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
await Promise.all([
  goes('dansk bliver', '/ny/', { locale: 'da-DK' }, '/ny/'), goes('tysk', '/ny/', { locale: 'de-DE' }, '/ny/de/'), goes('brasiliansk', '/ny/', { locale: 'pt-BR' }, '/ny/pt-br/'), goes('svensk faar engelsk', '/ny/', { locale: 'sv-SE' }, '/ny/en/'),
  goes('engelsk har valgt dansk', '/ny/', { locale: 'en-US', saved: 'da' }, '/ny/'), goes('Google bliver paa dansk', '/ny/', { locale: 'en-US', userAgent: bot }, '/ny/'), goes('dansker paa /de/ bliver', '/ny/de/', { locale: 'da-DK' }, '/ny/de/'),
  goes('QR iPhone', '/hent/', { userAgent: iph }, 'apps.apple.com'), goes('QR Android', '/hent/', { userAgent: and }, 'play.google.com')])
await b.close()
