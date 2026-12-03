// Genererer /en/ /de/ /fr/ /es/ /pt-br/ index.html ud fra index.html (den rigtige forside).
// Koeres: node scripts/build-lang-pages.mjs  (kraever Chrome; find via CHROME_PATH)
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, extname, normalize, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://gainfully.app'

// Head-tekster pr. sprog (hentet fra de gamle sprogsider 1/10; scriptet afhaenger ikke af dem).
const HEAD = {
  en: {
    dir: 'en', locale: 'en_US',
    title: 'Gainfully: Your AI Personal Trainer App',
    description: 'AI-powered workout tracker that suggests your next weight and coaches you based on your history. 1,400+ exercises with GIFs. Free to start.',
    ogTitle: 'Gainfully: AI Workout App & Personal Trainer',
    ogDescription: 'AI-powered workout tracker that suggests your next weight and coaches you based on your history.',
    twTitle: 'Gainfully: AI Workout App & Personal Trainer',
    twDescription: 'AI-powered workout tracker. 1,400+ exercises. Free to start.',
  },
  de: {
    dir: 'de', locale: 'de_DE',
    title: 'Gainfully: Dein KI Personal Trainer',
    description: 'KI-Fitness-App, die dein nächstes Gewicht vorschlägt und dich anhand deiner Trainingshistorie coacht. 1.400+ Übungen mit GIFs. Kostenlos starten.',
    ogTitle: 'Gainfully: KI Fitness App & Personal Trainer',
    ogDescription: 'KI-gestützte Fitness-App die dein nächstes Gewicht vorschlägt und dich anhand deiner Geschichte coacht.',
    twTitle: 'Gainfully: KI Fitness App & Personal Trainer',
    twDescription: 'KI-gestützte Fitness-App die dein nächstes Gewicht vorschlägt und dich anhand deiner Geschichte coacht.',
  },
  fr: {
    dir: 'fr', locale: 'fr_FR',
    title: 'Gainfully: Votre Coach Personnel IA',
    description: 'Application de suivi fitness avec IA qui suggere ton prochain poids et te coache selon ton historique reel. 1 400+ exercices avec GIFs. Gratuit pour commencer.',
    ogTitle: 'Gainfully: Application Fitness IA & Coach Personnel',
    ogDescription: 'Application de suivi fitness avec IA. Suggere ton prochain poids, te coache selon ton historique.',
    twTitle: 'Gainfully: Application Fitness IA & Coach Personnel',
    twDescription: 'Application de suivi fitness avec IA. Suggere ton prochain poids, te coache selon ton historique.',
  },
  es: {
    dir: 'es', locale: 'es_ES',
    title: 'Gainfully: Tu Entrenador Personal con IA',
    description: 'App de seguimiento fitness con IA que sugiere tu proximo peso y te entrena segun tu historial real. Mas de 1.400 ejercicios con GIFs. Gratis para empezar.',
    ogTitle: 'Gainfully: App de Fitness con IA & Entrenador Personal',
    ogDescription: 'App de seguimiento fitness con IA. Sugiere tu proximo peso y te entrena segun tu historial.',
    twTitle: 'Gainfully: App de Fitness con IA & Entrenador Personal',
    twDescription: 'App de seguimiento fitness con IA. Sugiere tu proximo peso y te entrena segun tu historial.',
  },
  'pt-BR': {
    dir: 'pt-br', locale: 'pt_BR',
    title: 'Gainfully: Seu Personal Trainer com IA',
    description: 'App de treino com IA que sugere seu próximo peso e treina você com base no seu histórico real. Mais de 1.400 exercícios com GIFs. Grátis para começar.',
    ogTitle: 'Gainfully: App de Fitness com IA & Personal Trainer',
    ogDescription: 'App de rastreamento fitness com IA. Sugere seu proximo peso e te treina com base no seu historico.',
    twTitle: 'Gainfully: App de Fitness com IA & Personal Trainer',
    twDescription: 'App de rastreamento fitness com IA. Sugere seu proximo peso e te treina com base no seu historico.',
  },
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain', '.mp4': 'video/mp4',
}

const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const text = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const stripHtml = s => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      if (p.endsWith('/')) p += 'index.html'
      const file = normalize(join(ROOT, p))
      if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return }
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(body)
    } catch { res.writeHead(404).end('not found') }
  })
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, port: server.address().port })))
}

function findChrome() {
  const c = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean)
  const found = c.find(p => existsSync(p))
  if (!found) throw new Error('Chrome ikke fundet. Saet CHROME_PATH.')
  return found
}

async function freePort() {
  const { server, port } = await startServer()
  await new Promise(r => server.close(r))
  return port
}

async function openCdp(chromePath, profileDir) {
  const port = await freePort()
  const chrome = spawn(chromePath, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, 'about:blank'], { stdio: 'ignore' })
  let wsUrl
  for (let i = 0; i < 100 && !wsUrl; i++) {
    await new Promise(r => setTimeout(r, 200))
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      wsUrl = list.find(t => t.type === 'page')?.webSocketDebuggerUrl
    } catch { /* Chrome starter stadig */ }
  }
  if (!wsUrl) { chrome.kill(); throw new Error('Kunne ikke forbinde til Chrome') }
  const sock = new WebSocket(wsUrl)
  await new Promise((ok, fail) => { sock.onopen = ok; sock.onerror = () => fail(new Error('CDP-forbindelse fejlede')) })
  let id = 0
  const pending = new Map()
  const events = []
  sock.onmessage = ev => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } else if (m.method) events.push(m)
  }
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const i = ++id
    pending.set(i, m => (m.error ? fail(new Error(method + ': ' + m.error.message)) : ok(m.result)))
    sock.send(JSON.stringify({ id: i, method, params }))
  })
  return { send, events, close: () => { try { sock.close() } catch { /* ignore */ } chrome.kill() } }
}

// Retter runtime-aendringer tilbage, saa outputtet matcher den statiske kilde.
const NORMALIZE = `(async () => {
  const src = await (await fetch('/index.html')).text()
  const orig = new DOMParser().parseFromString(src, 'text/html')
  const copyAttr = (a, b, name) => { b && b.hasAttribute(name) ? a.setAttribute(name, b.getAttribute(name)) : a.removeAttribute(name) }
  const fits = [...document.querySelectorAll('.fit')], ofits = [...orig.querySelectorAll('.fit')]
  fits.forEach((el, i) => copyAttr(el, ofits[i], 'style'))
  const dots = [...document.querySelectorAll('#dots .dot')], odots = [...orig.querySelectorAll('#dots .dot')]
  dots.forEach((el, i) => copyAttr(el, odots[i], 'class'))
  copyAttr(document.getElementById('getMobile'), orig.getElementById('getMobile'), 'href')
  document.getElementById('toast')?.remove()
  return '<!DOCTYPE html>\\n' + document.documentElement.outerHTML
})()`

function replaceOnce(html, re, value, what) {
  if (!re.test(html)) throw new Error('Fandt ikke ' + what + ' i den genererede side')
  return html.replace(re, typeof value === "function" ? (...m) => value(...m) : (...m) => value.replace(/\$(\d)/g, (_, n) => m[n]))
}

function buildFaqJsonLd(items) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(it => ({
      '@type': 'Question',
      name: stripHtml(it.q),
      acceptedAnswer: { '@type': 'Answer', text: stripHtml(it.a) },
    })),
  }, null, 2).split('\n').map(l => '  ' + l).join('\n')
}

function postProcess(html, lang, faqItems) {
  const h = HEAD[lang]
  const url = `${SITE}/${h.dir}/`
  html = replaceOnce(html, /<html lang="[^"]*"[^>]*>/, `<html lang="${lang}" data-page-lang="${lang}">`, '<html>')
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${text(h.title)}</title>`, 'title')
  html = replaceOnce(html, /(<meta name="description" content=")[^"]*(")/, `$1${attr(h.description)}$2`, 'description')
  html = replaceOnce(html, /(<meta property="og:title" content=")[^"]*(")/, `$1${attr(h.ogTitle)}$2`, 'og:title')
  html = replaceOnce(html, /(<meta property="og:description" content=")[^"]*(")/, `$1${attr(h.ogDescription)}$2`, 'og:description')
  html = replaceOnce(html, /(<meta name="twitter:title" content=")[^"]*(")/, `$1${attr(h.twTitle)}$2`, 'twitter:title')
  html = replaceOnce(html, /(<meta name="twitter:description" content=")[^"]*(")/, `$1${attr(h.twDescription)}$2`, 'twitter:description')
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`, 'canonical')
  html = replaceOnce(html, /(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`, 'og:url')
  html = replaceOnce(html, /(<meta property="og:type" content="website">)/, `$1\n  <meta property="og:locale" content="${h.locale}">`, 'og:type')
  html = html.replace(/\s*<meta name="keywords" content="[^"]*">/, '')
  html = replaceOnce(html, /(<script type="application\/ld\+json">)\s*\{\s*"@context": "https:\/\/schema\.org",\s*"@type": "FAQPage"[\s\S]*?(<\/script>)/,
    (_, open, close) => `${open}\n${buildFaqJsonLd(faqItems)}\n  ${close}`, 'FAQPage JSON-LD')
  return html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- Genereret af scripts/build-lang-pages.mjs fra index.html. Ret ikke i hånden. -->\n')
}

async function main() {
  const { server, port } = await startServer()
  const profileDir = await mkdtemp(join(tmpdir(), 'gainfully-lang-'))
  let cdp
  const failures = []
  try {
    cdp = await openCdp(findChrome(), profileDir)
    const { send, events } = cdp
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
    const evalJs = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result.value
    }
    let scriptId
    for (const lang of Object.keys(HEAD)) {
      events.length = 0
      if (scriptId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptId })
      scriptId = (await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `try { localStorage.setItem('gainfully_lang', ${JSON.stringify(lang)}) } catch (e) {}`,
      })).identifier
      await send('Page.navigate', { url: `http://127.0.0.1:${port}/` })
      let ready = false
      for (let i = 0; i < 100 && !ready; i++) {
        await new Promise(r => setTimeout(r, 100))
        ready = await evalJs(`document.readyState === 'complete' && typeof TRANSLATIONS !== 'undefined' &&
          document.getElementById('langCode').textContent === TRANSLATIONS[${JSON.stringify(lang)}].langCode &&
          document.documentElement.lang === ${JSON.stringify(lang)}`).catch(() => false)
      }
      if (!ready) throw new Error('applyLang kørte ikke for ' + lang)
      const faqItems = await evalJs(`TRANSLATIONS[${JSON.stringify(lang)}].faq.items`)
      const html = postProcess(await evalJs(NORMALIZE), lang, faqItems)
      for (const e of events) {
        if (e.method === 'Runtime.exceptionThrown') failures.push(lang + ': exception ' + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text))
        if (e.method === 'Network.responseReceived' && e.params.response.url.startsWith(`http://127.0.0.1:${port}`) && e.params.response.status >= 400) {
          failures.push(lang + ': ' + e.params.response.status + ' ' + e.params.response.url)
        }
      }
      const dir = join(ROOT, HEAD[lang].dir)
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, 'index.html'), html, 'utf8')
      console.log('skrev ' + HEAD[lang].dir + '/index.html (' + html.length + ' tegn)')
    }
  } finally {
    cdp?.close()
    await new Promise(r => server.close(r))
    await new Promise(r => setTimeout(r, 300))
    await rm(profileDir, { recursive: true, force: true }).catch(() => {})
  }
  if (failures.length) throw new Error('Fejl under generering:\n' + failures.join('\n'))
}

main().then(() => process.exit(0), err => { console.error(err.message || err); process.exit(1) })
