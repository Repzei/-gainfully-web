// Bygger forsiden paa 6 sprog som faerdige, statiske sider.
//   node build.mjs ny     -> testadressen gainfully.app/ny/ (noindex, ikke i sitemap)
//   node build.mjs live   -> de rigtige forsider: /, /en/, /de/, /fr/, /es/, /pt-br/
// Kilder: tekster.mjs (al tekst), stil.css, forside.js, tre.js. Billeder og film ligger i /forside/.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import QRCode from 'qrcode'
import T, { PRICES } from './tekster.mjs'

const live = process.argv[2] === 'live'
if (!live && process.argv[2] !== 'ny') throw new Error('Skriv "ny" eller "live"')
const HERE = new URL('.', import.meta.url), ROOT = new URL('../../', HERE)
const path = (rel, base = HERE) => decodeURIComponent(new URL(rel, base).pathname).replace(/^\/([A-Z]:)/, '$1')
const PREFIX = live ? '/' : '/ny/'
const SITE = 'https://gainfully.app'
const IOS = 'https://apps.apple.com/app/gainfully/id6775987256', PLAY = 'https://play.google.com/store/apps/details?id=com.gainfully.app'
// Optaelling uden cookies (maaling.sql, koert 22/12-2026). Noeglen er den offentlige; null slukker
const COUNT = { url: 'https://qhqppvfyksfmcurpoyqf.supabase.co/rest/v1/rpc/count_web', key: 'sb_publishable_msBu3acUCYQ1h6U2Um2brQ_7idvwo2e' }

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// Tal og enhed maa ikke skilles ad ved linjeskift
const t = s => esc(s).replace(/(\d) (kg|kr|reps|dage|days|Tage|jours|días|dias|md|€)/g, '$1&nbsp;$2').replace(/ ([?!:])/g, '&nbsp;$1')

// --- JS og CSS
const JS = path('forside/', ROOT)
// Gamle udgaver bliver liggende et doegn, saa en side i browserens mellemlager stadig finder sin kode
for (const f of fs.readdirSync(JS)) if (/\.js$/.test(f) && Date.now() - fs.statSync(JS + f).mtimeMs > 864e5) fs.rmSync(JS + f)
const js = await build({ entryPoints: [path('forside.js')], outdir: JS, bundle: true, splitting: true, format: 'esm', minify: true, target: ['safari15.4', 'chrome111'], entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true, legalComments: 'none' })
const outs = Object.entries(js.metafile.outputs).map(([file, o]) => ({ file: '/forside/' + file.split('/').pop(), entry: o.entryPoint ?? '' }))
const entry = outs.find(o => o.entry.endsWith('forside.js')).file, three = outs.filter(o => !o.entry.endsWith('forside.js')).map(o => o.file)
const css = (await build({ entryPoints: [path('stil.css')], bundle: true, write: false, minify: true, target: ['safari15.4', 'chrome111'], external: ['/forside/*'] })).outputFiles[0].text.trim()
fs.mkdirSync(JS + 'skrift', { recursive: true })
for (const f of ['inter-tight', 'manrope']) fs.copyFileSync(path(`node_modules/@fontsource-variable/${f}/files/${f}-latin-wght-normal.woff2`), `${JS}skrift/${f}.woff2`)
const v = file => `${file}?v=${createHash('md5').update(fs.readFileSync(path('.' + file, ROOT))).digest('hex').slice(0, 6)}`
const qr = (await QRCode.toString(SITE + '/hent/', { type: 'svg', margin: 0, color: { dark: '#17181B', light: '#0000' } })).replace(/<\?xml.*?\?>|<!DOCTYPE[^>]*>/g, '').replace('<svg ', '<svg role="img" aria-label="QR" ').trim()

const pic = name => `<picture class="fade"><source media="(min-width:900px)" srcset="/forside/film/${name}-pc.jpg"><img src="/forside/film/${name}-mobil.jpg" srcset="/forside/film/${name}-mobil.jpg 1080w, /forside/film/${name}-mobil-hd.jpg 1440w" sizes="100vw" alt="" loading="lazy" decoding="async"></picture>`
function weeks(d) {
  let i = 0
  return [[4, 4, 3], [4, 4, 4], [5, 4, 4], [5, 5, 4]].map((sets, w) => {
    const bars = sets.map((n, k) => '<i>' + Array.from({ length: n }, (_, r) => r >= [4, 4, 3][k] ? `<u class="new" style="--i:${i++}"></u>` : '<u></u>').join('') + '</i>').join('')
    const label = d.weeks[5].replace('{a}', sets[0]).replace('{b}', sets[1]).replace('{c}', sets[2])
    return `<li><span>${d.weeks[3]} ${w + 1}</span><b>80&nbsp;kg</b><div class="sets" role="img" aria-label="${label}">${bars}</div></li>`
  }).join('\n      ')
}
const price = (d, cur) => d.proPlan[0].replace('{m}', PRICES[cur][0]).replace('{y}', PRICES[cur][1])
const links = list => list.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')
const langLinks = lang => Object.entries(T).map(([l, x]) => `<a href="${PREFIX}${x.dir}" hreflang="${l}" lang="${l}" data-lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${x.name}</a>`).join('')

function head(lang, d) {
  const url = `${SITE}/${d.dir}`
  if (!live) return `<meta name="robots" content="noindex, nofollow">`
  const app = {
    '@context': 'https://schema.org', '@type': ['SoftwareApplication', 'MobileApplication'], name: 'Gainfully', alternateName: 'Gainfully: AI Personal Trainer',
    description: d.description, url, inLanguage: lang, applicationCategory: 'HealthApplication', applicationSubCategory: 'Fitness', operatingSystem: 'iOS, Android',
    featureList: [...d.freePlan[2], ...d.proPlan[1]], screenshot: [1, 2, 3, 4, 5, 6].map(n => `${SITE}/screenshots/slide-${n}.jpg`),
    offers: [['Free', '0', 'DKK'], ['Pro Monthly', '99', 'DKK'], ['Pro Annual', '799', 'DKK']].map(([name, p, c]) => ({ '@type': 'Offer', name, price: p, priceCurrency: c })),
    installUrl: [IOS, PLAY], downloadUrl: [IOS, PLAY],
    publisher: { '@type': 'Organization', name: 'Gainfully', url: SITE, logo: { '@type': 'ImageObject', url: SITE + '/icon.png' } },
  }
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: d.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
  const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`
  return `<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
${Object.entries(T).map(([l, x]) => `<link rel="alternate" hreflang="${l}" href="${SITE}/${x.dir}">`).join('\n')}
<meta property="og:type" content="website">
<meta property="og:locale" content="${d.locale}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Gainfully">
<meta property="og:title" content="${esc(d.title)}">
<meta property="og:description" content="${esc(d.description)}">
<meta property="og:image" content="${SITE}/forside/deling.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${ld(app)}
${ld(faq)}`
}

// Kun paa forsiden uden sprog i adressen: send videre til besoegendes sprog, medmindre de har valgt dansk.
// Soegerobotter bliver, saa Google ser den danske side paa den danske adresse
const redirect = `(()=>{if(/[?&]lang=da/.test(location.search))return;if(/bot|crawl|spider|slurp|lighthouse|facebookexternalhit/i.test(navigator.userAgent))return;let s;try{s=localStorage.getItem('gainfully_lang')}catch(e){}const m={en:'en/',de:'de/',fr:'fr/',es:'es/','pt-BR':'pt-br/',pt:'pt-br/'},n=(navigator.language||'en').toLowerCase().slice(0,2);const to=s==='da'?'':s?m[s]:n==='da'?'':m[n]||'en/';if(to)location.replace('${PREFIX}'+to+location.search+location.hash)})()`

function page(lang, d) {
  const cap = n => JSON.parse(fs.readFileSync(path(`forside/skaerm/${lang}-${n}.json`, ROOT)))
  const G = { screen: `/forside/skaerm/${lang}`, light: cap('light'), dark: cap('dark'), count: COUNT }
  const still = (th, size) => v(`/forside/telefon/${lang}-${th}-${size}.webp`)
  const other = lang === 'en' || lang === 'pt-BR'
  return `<!DOCTYPE html>
<!-- Genereret af scripts/forside/build.mjs. Ret teksterne i scripts/forside/tekster.mjs, ikke her. -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(d.title)}</title>
<meta name="description" content="${esc(d.description)}">
${head(lang, d)}
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#17181B" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#EFEFF1" media="(prefers-color-scheme: light)">
<link rel="icon" type="image/png" href="/icon.png">
<link rel="apple-touch-icon" href="/icon.png">
<script>if(location.hash.includes('type=recovery'))location.replace('/reset-password/'+location.hash)</script>
${lang === 'da' ? `<script>${redirect}</script>\n` : ''}<link rel="preload" href="/forside/skrift/inter-tight.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/forside/skrift/manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="modulepreload" href="${entry}">
<style>${css}</style>
</head>
<body>
<main>
<section class="hero">
  <nav><a class="logo" href="${PREFIX}${d.dir}">Gainfully</a><div class="nav-r"><details class="lang"><summary aria-label="${esc(d.choose)}">${d.code}</summary><div>${langLinks(lang)}</div></details><a class="go" href="#start">${t(d.start)}</a></div></nav>
  <div class="stick">
    <div class="still" aria-hidden="true"><picture><source media="(min-width:900px) and (prefers-color-scheme:light)" srcset="${still('light', 'pc')}"><source media="(min-width:900px)" srcset="${still('dark', 'pc')}"><source media="(prefers-color-scheme:light)" srcset="${still('light', 'mobil')}"><img src="${still('dark', 'mobil')}" alt="" width="1500" height="1650" fetchpriority="high"></picture></div>
    <div class="night"></div>
    <div class="film" aria-hidden="true"><img alt=""><video muted playsinline preload="auto"></video></div>
    <canvas aria-hidden="true"></canvas>
    <div class="intro">
      <h1>${t(d.h1).replace('. ', '.<br>')}</h1>
      <p class="lede">${t(d.lede)}</p>
      <div class="btns"><a href="${IOS}">${t(d.ios)}</a><a href="${PLAY}">${t(d.android)}</a></div>
      <p class="free">${t(d.free)}</p>
    </div>
    <script>{const f=document.querySelector('.free'),s=()=>document.documentElement.style.setProperty('--te',f.offsetTop+f.offsetHeight+'px');s();new ResizeObserver(s).observe(f.parentElement)}</script>
    <img class="flatphone" width="1080" height="2338" alt="${esc(d.phone)}">
    <div class="cap" id="c1"><h2>${t(d.tap[0])}</h2><p>${t(d.tap[1])}</p></div>
    <svg id="fly" viewBox="0 0 72 72" aria-hidden="true"><rect width="72" height="72" rx="18"/><path d="M25 37 32 44 47 27"/></svg>
    <div class="ask">
      <div><h2 class="big">${t(d.ask[0])}</h2><p>${t(d.ask[1])}</p></div>
      <div class="tip"><div class="was"><small>${t(d.tip[0])}</small><strong>${t(d.tip[1])}</strong></div><div class="now"><small>${t(d.tip[2])}</small><strong>${t(d.tip[3])}</strong></div></div>
    </div>
  </div>
</section>

<section class="scene stage four">
  ${pic('raekke')}
  <div class="wrap head"><h2 class="big" style="max-width:none">${t(d.weeks[0])}<br>${t(d.weeks[1])}</h2></div>
  <div class="wrap rest">
    <p class="lead">${t(d.weeks[2])}</p>
    <ol class="log">
      ${weeks(d)}
    </ol>
    <p class="note" style="margin-top:12px">${t(d.weeks[4])}</p>
  </div>
</section>

<section class="scene stage price" id="download">
  ${pic('ende')}
  <div class="wrap">
    <h2 class="big" style="max-width:11ch">${t(d.price)}</h2>
    <div class="plans">
      <div><h3>${d.freePlan[0]}<span id="p0">${d.freePlan[1] === '0' ? '$0' : t(d.freePlan[1])}</span></h3><ul>${d.freePlan[2].map(x => `<li>${t(x)}</li>`).join('')}</ul></div>
      <div><h3>Pro<span id="p1">${t(price(d, d.cur))}</span></h3><ul>${d.proPlan[1].map(x => `<li>${t(x)}</li>`).join('')}</ul></div>
    </div>
    <p class="trial">${t(d.trial)}</p>
    <p class="note">${t(d.after)}</p>
  </div>
</section>
${other ? `<script>{const r=(navigator.language.split('-')[1]||'').toUpperCase(),p=r==='DK'?${JSON.stringify(['0 kr.', price(d, 'DKK')])}:/^(DE|FR|ES|PT|IT|NL|BE|AT|FI|IE|GR|LU|MT|CY|SI|SK|EE|LV|LT)$/.test(r)?${JSON.stringify(['€0', price(d, 'EUR')])}:0;if(p){p0.textContent=p[0];p1.textContent=p[1]}}</script>\n` : ''}
<section class="scene stage who">
  <div class="pic fade"><video muted playsinline preload="metadata" data-src="greb"></video></div>
  <div class="wrap">
    <blockquote>${t(d.quote)}</blockquote>
    <p class="lead">${t(d.promise)}</p>
    <cite>${t(d.by)}</cite>
    <p class="note" style="margin-top:22px">${t(d.yours)}<br>${t(d.write)} <a href="mailto:support@gainfully.app">support@gainfully.app</a></p>
  </div>
</section>

<section class="scene stage end" id="start">
  <div class="pic fade" aria-hidden="true">${pic('gulv').replace('<picture class="fade">', '<picture>').replace(/gulv-(pc|mobil-hd|mobil)\.jpg/g, 'gulv-$1-000.jpg')}${pic('gulv').replace('class="fade"', 'class="on"').replace(/gulv-(pc|mobil-hd|mobil)\.jpg/g, 'gulv-$1-001.jpg')}</div>
  <div class="wrap"><h2 class="big">${t(d.end[0])}</h2>
    <p class="lead">${t(d.end[1])}</p>
    <a class="cta" href="${IOS}" id="go">${t(d.start)}</a>
    <p class="stores"><a href="${IOS}">iPhone</a><a href="${PLAY}">Android</a></p>
    <div class="qr">${qr}<span>${t(d.scan)}</span></div>
  </div>
</section>
<section class="stage faq" id="faq"><div class="wrap">
${d.faq.map(([q, a]) => `  <details><summary>${t(q)}</summary><p>${t(a)}</p></details>`).join('\n')}
</div></section>
</main>
<footer class="stage"><div class="wrap">
  <div><h2>${t(d.foot[0])}</h2>${links(d.calc)}</div>
  <div class="guides"><h2>${t(d.foot[1])}</h2><div>${links(d.guides)}</div></div>
  <div><h2>${t(d.foot[2])}</h2>${langLinks(lang)}</div>
  <div class="base">${links(d.legal)}<a href="mailto:support@gainfully.app">support@gainfully.app</a><span>© ${new Date().getFullYear()} Gainfully</span></div>
</div></footer>
<button id="next" type="button" aria-label="${esc(d.next)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 7 8-7"/></svg></button>
<script>window.G=${JSON.stringify(G)};for(const h of ${JSON.stringify(three)}){const l=document.createElement('link');l.rel='modulepreload';l.href=h;document.head.append(l)}{const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='';l.href='/forside/phone.glb';document.head.append(l)}</script>
<script type="module" src="${entry}"></script>
</body>
</html>
`
}

for (const [lang, d] of Object.entries(T)) {
  const html = page(lang, d)
  if (html.includes('\u2014') || /undefined|NaN/.test(html)) throw new Error('Em dash eller manglende tekst i ' + lang)
  const dir = path('.' + PREFIX + d.dir, ROOT)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(dir + 'index.html', html)
  console.log(PREFIX + d.dir, Math.round(html.length / 1024), 'kB')
}
for (const f of [entry, ...three]) console.log(f, Math.round(fs.statSync(path('.' + f, ROOT)).size / 1024), 'kB')
