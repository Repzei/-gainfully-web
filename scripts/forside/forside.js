// Forsidens bevaegelse: 3D-telefon, scener og scroll. Bygges med esbuild (build.mjs) til /forside/
// G saettes af siden: { screen, light: { check }, dark: { check }, count }
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { canSkive, makeSkive } from './skive.js'
import { makeScreen } from './skaerm.js'
const G = window.G
const root = document.documentElement
gsap.registerPlugin(ScrollTrigger)
const $ = s => document.querySelector(s)
const dark = matchMedia('(prefers-color-scheme: dark)')
const theme = () => dark.matches ? 'dark' : 'light'
const flat = why => { console.info('Flad udgave:', why); root.classList.add('flat'); $('.flatphone').src = `${G.screen}-${theme()}.jpg` }
const FILM = '/forside/film/'

// --- Scenerne: scroll starter dem, og saa koerer de selv een gang
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const wideMq = matchMedia('(min-width:900px)')
const size = () => wideMq.matches ? 'pc' : 'mobil'
// Skarpe telefonskaerme faar den fulde oploesning; kan enheden ikke afspille den, bruges den mindre
const net = navigator.connection
let small = !!net && (net.saveData || net.downlink < 3 || /2g|3g/.test(net.effectiveType))
const hd = () => !small && (wideMq.matches || innerWidth * devicePixelRatio > 1100) ? '-hd' : ''
const tier = () => wideMq.matches ? 'pc' : 'mobil' + hd()
if (/android/i.test(navigator.userAgent)) $('#go').href = 'https://play.google.com/store/apps/details?id=com.gainfully.app'
// Filmene hentes foerst, naar telefonen er klar, saa de ikke stjaeler nettet fra det foerste man ser
const film = $('.film video')
let filmOn = false
const pickFilm = () => {
  if (!filmOn) return
  $('.film img').src = `${FILM}laeg-${tier()}-slut.jpg`
  const start = `${FILM}laeg-${size()}-start.jpg`, src = `${FILM}laeg-${size()}.mp4?2`
  if (!film.poster.endsWith(start)) film.poster = start
  if (size() === 'mobil' && canSkive() && !skiveFejl) loadSkive()
  else if (!film.src.endsWith(src)) film.src = src
}
// Android: skivens billeder ligger klar paa grafikkortet (skive.js). Alle andre, og hvis det fejler: filmen
let skive = null, skiveFejl = '', wantFilm = false
const isDone = () => $('.film').classList.contains('done')
const dropSkive = () => { skive?.dispose(); skive = null; $('.film').classList.remove('ramme'); $('.film canvas')?.remove() }
async function loadSkive() {
  if (skive) return
  const c = document.createElement('canvas'), my = skive = makeSkive(c, `${FILM}skive.bin`)
  try {
    // Fejler udpakningen foer foerste billede, er det 'ready', der siger til
    await Promise.race([my.first, my.ready])
    if (skive !== my) return
    $('.film').append(c)
    // Startbilledet nedenunder skal vaek: ellers skinner den svaevende skive igennem, naar laerredet toner ud til sidst
    requestAnimationFrame(() => requestAnimationFrame(() => { if (skive === my) $('.film').classList.add('ramme') }))
    // Er man allerede naaet ned til skiven, starter den nu
    if (wantFilm && !isDone()) playFilm()
    await my.ready
  } catch (e) {
    if (skive !== my) return
    skiveFejl = e.message; dropSkive(); pickFilm()
    if (wantFilm && !isDone()) film.play().catch(() => {})
  }
}
const playFilm = () => {
  wantFilm = true
  // Paa langsomt net er filmen maaske ikke bestilt endnu
  loadFilm()
  if (skive && size() === 'mobil') skive.play(500).then(done => { if (done) $('.film').classList.add('done') })
  // Afbrudt (AbortError) er ikke et nej: kun hvis telefonen ikke vil spille, vises slutbilledet i stedet
  else if (film.src) film.play().catch(e => { if (e.name !== 'AbortError') film.style.display = 'none' })
}
// Telefoner faar filmen i 1080, saa den glider; naar den er faerdig, tager det skarpe stillbillede over
const rewind = () => { $('.film').classList.remove('done'); wantFilm = false; skive?.reset(); if (film.currentTime) film.currentTime = 0 }
film.addEventListener('ended', () => $('.film').classList.add('done'))
// Saa snart filmen er hentet, spilles et oejeblik, saa afspilleren er varm, naar skiftet kommer
// Er man allerede naaet til skiven, maa opvarmningen ikke standse den rigtige afspilning
film.addEventListener('loadeddata', () => { if (!wantFilm) film.play().then(() => { if (!wantFilm) { film.pause(); film.currentTime = 0 } }).catch(() => {}) }, { once: true })
// Skifter man fane midt i filmen, standser telefonen den: fortsaet, naar man er tilbage
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantFilm && !isDone() && !skive && film.src && film.paused) playFilm() })
const loadFilm = () => { if (!filmOn) { filmOn = true; pickFilm() } }
const lazy = [...document.querySelectorAll('video[data-src]')]
const grab = new Map()
const pickLazy = v => {
  if (!still && size() === 'mobil' && canSkive() && !grab.has(v)) {
    const c = document.createElement('canvas'), k = makeSkive(c, `${FILM}${v.dataset.src}.bin`)
    grab.set(v, k); k.first.then(() => v.after(c)); k.ready.catch(() => { grab.set(v, null); c.remove(); pickLazy(v); if (v.dataset.go) v.play().catch(() => {}) })
  }
  v.poster = `${FILM}${v.dataset.src}-${tier()}.jpg`; if (!still && !grab.get(v)) v.src = `${FILM}${v.dataset.src}-${tier()}.mp4`
}
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); e.target.dataset.on = 1; pickLazy(e.target) } }), { rootMargin: '200% 0px' })
lazy.forEach(v => near.observe(v))
const pickFilms = () => { pickFilm(); lazy.filter(v => v.dataset.on).forEach(pickLazy) }
const tooBig = () => { if (!small && hd()) { small = true; pickFilms(); return true } }
for (const v of [film, ...lazy]) v.addEventListener('error', () => { if (v.error) tooBig() })
wideMq.addEventListener('change', pickFilms)
if (!still) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return
    e.target.classList.add('in'); io.unobserve(e.target)
    const v = e.target.querySelector('video')
    // Hopper man direkte herned, er billederne maaske ikke bestilt endnu
    if (v && !v.dataset.on) { v.dataset.on = 1; pickLazy(v) }
    const k = grab.get(v)
    if (v) v.dataset.go = 1
    // Faerdig: sidste billede bliver staaende, men pladsen paa grafikkortet gives fri
    if (k) k.play(0).then(done => { if (done) k.dispose() })
    else v?.play().catch(() => {})
  }), { threshold: 0.35 })
  document.querySelectorAll('.four,.who,.end').forEach(el => { el.classList.add('js'); io.observe(el.querySelector('.log') ?? el) })
  new MutationObserver(() => $('.log').classList.contains('in') && $('.four').classList.add('in')).observe($('.log'), { attributeFilter: ['class'] })
}

// --- Pilen
const next = $('#next')
let ready = false, sceneBusy = () => false, dusk = () => false, glide = null, aim = 0, glideDir = 0, glideEnd = 0
// Scenernes stop. Er en scene hoejere end skaermen, faar den flere stop, saa intet springes over
function stops() {
  const h = $('.hero').offsetHeight - innerHeight, out = ready ? [{ y: 0, t: 1.8 }, { y: h * 0.56, t: 2.3 }, { y: h * 0.9, t: 1.1 }] : [{ y: 0, t: 1.4 }]
  for (const el of document.querySelectorAll('.four,.price,.who,.end')) {
    const top = el.getBoundingClientRect().top + scrollY, rest = el.offsetHeight - innerHeight
    out.push({ y: top, t: 1.4 })
    if (rest <= innerHeight * 0.08 || el.matches('.end')) continue
    const n = Math.ceil(rest / (innerHeight * 0.8))
    for (let k = 1; k <= n; k++) out.push({ y: top + rest * k / n, t: 1.1 })
  }
  return out
}
function stopGlide() { glide?.kill(); glide = null }
function glideTo(to, t) {
  const moving = !!glide
  stopGlide(); aim = to; glideDir = Math.sign(to - scrollY)
  const pos = { y: scrollY }
  // Er siden allerede i bevaegelse, fortsaetter den uden at staa stille foerst
  glide = gsap.to(pos, { y: to, duration: t, ease: moving ? 'power2.out' : 'sine.inOut', onUpdate: () => scrollTo(0, pos.y), onComplete: () => { glide = null; glideEnd = performance.now() } })
}
// Naeste stop i en retning. Efter sidste scene (spoergsmaal og bund) er scroll helt fri
function target(dir) {
  const all = stops(), last = all.at(-1).y, slack = innerHeight * 0.04, from = glide ? aim : scrollY
  if (dir > 0) return all.find(s => s.y > from + slack)
  return from > last + innerHeight * 0.25 ? undefined : all.findLast(s => s.y < from - slack)
}
// Paa langsomt net kan man scrolle, foer telefonen er klar: vent et oejeblik, og gaa ellers videre til naeste scene
let waiting = false
const step = dir => {
  if (dir > 0 && !ready && scrollY < innerHeight * 0.2 && !waiting) {
    waiting = true
    const until = performance.now() + 1500, t = setInterval(() => { if (ready || performance.now() > until) { clearInterval(t); step(dir); waiting = false } }, 80)
    return
  }
  if (waiting && !ready && dir > 0 && glide) return
  const to = target(dir); if (to) glideTo(to.y, dir > 0 ? (glide ? Math.min(1.1, to.t) : to.t) : 1.2)
}
next.addEventListener('click', () => step(1))

// --- Eet scroll = een scene, i samme tempo som pilen. Et nyt scroll undervejs gaar videre, saa ingen bliver laast
const guided = () => !root.classList.contains('flat') && !still && (window.visualViewport?.scale ?? 1) < 1.02
let wheelAt = -1e4, wheelSize = 0, touch = null
addEventListener('wheel', e => {
  if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !guided()) return
  // Et styrefelt sender efterloeb i op til et sekund, og det bliver hele tiden svagere. Et nyt scroll kommer efter en
  // pause eller er mindst lige saa kraftigt. timeStamp er haendelsens egen tid, saa en travl side ikke ligner en pause
  const dir = Math.sign(e.deltaY), size = Math.abs(e.deltaY) * (e.deltaMode ? 16 : 1), gap = e.timeStamp - wheelAt
  const strong = size > 4 && size >= wheelSize, fresh = gap > 400 || (gap > 200 && strong)
  wheelAt = e.timeStamp; wheelSize = size
  if (!target(dir)) { if (glide) e.preventDefault(); return }
  e.preventDefault()
  if (fresh || (glide ? dir !== glideDir : strong && performance.now() - glideEnd > 300)) step(dir)
}, { passive: false })
addEventListener('touchstart', e => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false } : null }, { passive: true })
addEventListener('touchmove', e => {
  if (!touch || e.touches.length > 1 || !guided()) return
  const dy = touch.y - e.touches[0].clientY, dx = touch.x - e.touches[0].clientX
  if (touch.done) { if (e.cancelable) e.preventDefault(); return }
  if (Math.abs(dx) > Math.abs(dy) || !dy || !target(Math.sign(dy)) || !e.cancelable) return
  e.preventDefault()
  if (Math.abs(dy) > 12) { touch.done = true; step(Math.sign(dy)) }
}, { passive: false })
for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, () => { touch = null }, { passive: true })
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || !guided()) return
  const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key]
  if (!dir) { stopGlide(); return }
  if (e.key === ' ' && e.target.closest?.('a,button,summary,input')) return
  if (target(dir)) { e.preventDefault(); if (!e.repeat || !glide) step(dir) }
})
// Traek i scrollbaren vinder over et glid
addEventListener('pointerdown', e => { if (e.clientX >= root.clientWidth) stopGlide() }, { passive: true })
// Lander man mellem to scener (scrollbar, fart fra bunden), glider siden paa plads
let settle
addEventListener('scroll', () => {
  clearTimeout(settle)
  settle = setTimeout(() => {
    if (glide || touch || !guided()) return
    const all = stops()
    if (scrollY >= all.at(-1).y) return
    const near = all.reduce((a, b) => Math.abs(b.y - scrollY) < Math.abs(a.y - scrollY) ? b : a)
    if (Math.abs(near.y - scrollY) > 2) glideTo(near.y, 0.7)
  }, 350)
}, { passive: true })
setInterval(() => {
  const busy = !!glide || waiting || sceneBusy()
  if (next.classList.contains('busy') && !busy) { next.classList.add('ready'); setTimeout(() => next.classList.remove('ready'), 1900) }
  next.classList.toggle('busy', busy)
  root.classList.toggle('dusk', dusk())
  const gone = $('.end').getBoundingClientRect().top < innerHeight * 0.45
  next.classList.toggle('gone', gone)
  root.classList.toggle('veil', !gone && !root.classList.contains('flat') && $('.four').getBoundingClientRect().top < innerHeight * 0.1)
}, 120)

const hasWebGL = () => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } }
if (matchMedia('(prefers-reduced-motion: reduce)').matches) flat('reduceret bevægelse er slået til')
else if (!hasWebGL()) flat('enheden understøtter det ikke')
else start().catch(e => { console.error(e); flat('3D kunne ikke indlæses') })

async function start() {
  const THREE = await import('./tre.js')
  const gltf = await new THREE.GLTFLoader().parseAsync(await window.GLB, '')
  const canvas = $('.stick>canvas'), stick = $('.stick')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  const FOV = 24
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000)

  // Studielys: lyse flader i et graat rum, som titanrammen spejler
  const studio = new THREE.Scene()
  const box = (w, h, x, y, z, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m)
  }
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(20), new THREE.MeshBasicMaterial({ color: 0x6a6c70, side: THREE.BackSide })))
  box(10, 5, 0, 12, 4, 7); box(5, 16, 12, 1, 1, 7); box(5, 16, -12, 2, 1, 6); box(12, 3, 0, -10, 8, 1.4)
  const light = () => { const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(studio, 0.03).texture; pmrem.dispose() }
  light()
  // Telefoner kan tage grafikken fra en fane i baggrunden. Saa vises stillbilledet, til den er tilbage
  canvas.addEventListener('webglcontextlost', () => { canvas.classList.remove('on'); root.classList.remove('live') })
  canvas.addEventListener('webglcontextrestored', () => { light(); dirty = true; if (ready) { canvas.classList.add('on'); root.classList.add('live') } })

  const phone = new THREE.Group()
  phone.add(gltf.scene)
  scene.add(phone)
  const screen = gltf.scene.getObjectByName('Screen')
  // Glasset over skaermen: sort og additivt, saa kun spejlingerne kan ses
  const glare = new THREE.Mesh(screen.geometry, new THREE.MeshStandardMaterial({ color: 0, roughness: 0.12, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.55 }))
  glare.position.z = 0.004
  screen.parent.add(glare)

  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 420
  const g = sc.getContext('2d'); g.shadowColor = '#000'; g.shadowBlur = 44; g.shadowOffsetX = 1000
  g.beginPath(); g.moveTo(-1000 + 84, 62)
  // arcTo og ikke roundRect: den findes foerst fra iOS 16
  for (const [a, b, c, d] of [[194, 62, 194, 358], [194, 358, 62, 358], [62, 358, 62, 62], [62, 62, 194, 62]]) g.arcTo(a - 1000, b, c - 1000, d, 22)
  g.fill()
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.16 * 256 / 132, 8.7 * 420 / 296), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, toneMapped: false }))
  shadow.position.set(0.15, -0.55, -1.3)
  phone.add(shadow)
  // Bunden af laerredet toner ud. Goeres i 3D-billedet selv, for en CSS-maske over hele skaermen er dyr paa telefoner
  const fade = new THREE.Scene(), fadeMat = new THREE.ShaderMaterial({
    uniforms: { h: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor,
    vertexShader: 'uniform float h; varying float y; void main() { y = uv.y * 150.; gl_Position = vec4(position.x * 2., -1. + uv.y * 300. / h, 0., 1.); }',
    fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(0., 0., 0., clamp((y - 50.) / 100., 0., 1.)); }',
  })
  fade.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fadeMat), { frustumCulled: false }))

  // --- Skaermens indhold (skaerm.js): hjemskaermen foerst, resten naar telefonen er vist
  const shot = makeScreen(THREE, renderer, { checkY: G[theme()].check.y, mips: () => wideMq.matches })
  screen.material = shot.material
  let visible = true, shown = '', dirty = true
  const loadRest = () => shot.rest([1, 2, 3].map(n => `${G.screen}-${shown}-${n}${hd()}.webp`)).then(() => { dirty = true })
  async function setTheme() {
    const th = theme()
    if (th === shown) return
    shown = th
    $('#fly rect').style.fill = th === 'dark' ? '#3BD996' : '#189665'
    shadow.material.opacity = th === 'dark' ? 0.75 : 0.28
    await shot.first(`${G.screen}-${th}${hd()}.jpg`)
    dirty = true
    if (ready) loadRest()
  }

  // --- Positurer. 1 enhed i scenen = 1 CSS-pixel, saa telefonen kan placeres efter layoutet
  const PW = 4.16, PH = 8.70
  let vw = 0, vh = 0, poses = []
  function layout() {
    vw = canvas.clientWidth; vh = canvas.clientHeight
    $('.film').style.setProperty('--film-y', filmBox().y + 'px')
    // Fuld skaermoploesning, men hoejst ca. 4 mio. pixels, saa store skaerme ikke bliver tunge
    renderer.setPixelRatio(Math.min(wideMq.matches ? Math.max(devicePixelRatio, 2) : devicePixelRatio, 4, Math.sqrt(5.2e6 / (vw * vh))))
    renderer.setSize(vw, vh, false)
    camera.aspect = vw / vh
    fadeMat.uniforms.h.value = vh
    camera.position.z = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    camera.updateProjectionMatrix()
    const wide = vw >= 900
    const btns = $('.free')
    const textEnd = btns.offsetTop + btns.offsetHeight
    // fokus = punkt paa telefonen (enheder fra midten), der skal ligge i x,y (px fra skaermens midte)
    const pose = (w, x, y, fx, fy, rx, ry, rz) => ({ k: w / PW, x, y, fx, fy, rx, ry, rz })
    const top = y => vh / 2 - y
    const capH = wide ? 0 : Math.max(...[...document.querySelectorAll('.cap')].map(c => c.offsetHeight)) + Math.min(40, Math.max(20, vh * 0.04)) + 24
    const cx = wide ? vw * 0.2 : 0
    const zoomW = wide ? Math.min(vw * 0.46, 820) : vw * 1.1
    poses = [
      pose(wide ? Math.min(400, vh * 0.46) : Math.min(330, vw * 0.76), 0, top(textEnd + (wide ? 76 : 34)), 0, PH / 2, -0.5, -0.42, 0.1),
      pose(wide ? Math.min(420, vh * 0.48) : vw * 0.82, 0, 0, 0, 0, -0.06, -0.1, 0),
      pose(zoomW, cx, wide ? 0 : top(capH + zoomW / PW * (PH / 2 - 2.24) + 10), wide ? 0 : 0, wide ? 1.75 : 2.24, 0.02, wide ? -0.16 : 0, 0),
    ]
    dirty = true
  }

  const s = { phase: 0 }
  let drawn = -1
  const lerp = (a, b, t) => a + (b - a) * t
  const focus = new THREE.Vector3()
  function place() {
    const i = Math.min(poses.length - 2, Math.floor(s.phase)), t = s.phase - i, a = poses[i], b = poses[i + 1]
    // Stoerrelsen interpoleres logaritmisk, saa zoomet foeles jaevnt
    const k = Math.exp(lerp(Math.log(a.k), Math.log(b.k), t))
    phone.scale.setScalar(k)
    phone.rotation.set(lerp(a.rx, b.rx, t), lerp(a.ry, b.ry, t), lerp(a.rz, b.rz, t))
    focus.set(lerp(a.fx, b.fx, t), lerp(a.fy, b.fy, t), 0.24).multiplyScalar(k).applyEuler(phone.rotation)
    phone.position.set(lerp(a.x, b.x, t) - focus.x, lerp(a.y, b.y, t) - focus.y, -focus.z)
  }

  // CHECK: hvor flueben nr. 2 sidder paa skaermoptagelsen
  screen.geometry.computeBoundingBox()
  const bb = screen.geometry.boundingBox, CHECK = G[theme()].check
  const fly = $('#fly')
  // Hvor fluebenet sidder paa telefonen, og hvor den groenne skive er i klippets foerste billede (maalt i billedet)
  const DISC = { mobil: {x: 0.5889, y: 0.5344, w: 0.7844}, pc: {x: 0.6987, y: 0.3806, w: 0.3762} }
  function flyFrom() {
    const keep = { ...s }
    s.phase = 2; place(); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true)
    const at = (u, v) => { const p = screen.localToWorld(new THREE.Vector3(lerp(bb.min.x, bb.max.x, u), lerp(bb.max.y, bb.min.y, v), bb.max.z)).project(camera); return [(p.x + 1) / 2 * vw, (1 - p.y) / 2 * vh] }
    const [x, y] = at(CHECK.x, CHECK.y), [x1] = at(CHECK.x - CHECK.w / 2, CHECK.y), [x2] = at(CHECK.x + CHECK.w / 2, CHECK.y)
    Object.assign(s, keep); place()
    return { x: x - 36, y: y - 36, scale: (x2 - x1) / 72 }
  }
  // Filmen er midt i det synlige felt, men rykkes ned, hvis den ellers ikke naar bunden af scenen bag telefonens bjaelker
  function filmBox() {
    const full = stick.clientHeight, ar = size() === 'pc' ? 16 / 9 : 0.5, w = Math.max(vw, full * ar), h = w / ar
    return { w, h, x: (vw - w) / 2, y: Math.max((vh - h) / 2, full - h) }
  }
  function flyTo() {
    const d = DISC[size()], f = filmBox()
    return { x: f.x + d.x * f.w - 36, y: f.y + d.y * f.h - 36, scale: d.w * f.w / 72 }
  }

  ScrollTrigger.config({ ignoreMobileResize: true })
  layout()
  await setTheme()
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 0.35, invalidateOnRefresh: true },
    onUpdate: () => {
      const p = tl.progress()
      shot.aim(p < 0.24 ? 0 : 1)
      drive(p)
      // Tegn kun, naar telefonen faktisk har flyttet sig: scroll alene aendrer ikke billedet
      if (s.phase !== drawn) dirty = true
    },
  })
  // Telefonen staar stille, mens der trykkes paa skaermen, og bevaeger sig mellem scenerne
  const cap = (id, from, to) => {
    tl.fromTo(id, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.05, ease: 'power2.out' }, from)
    if (to) tl.to(id, { autoAlpha: 0, y: -24, duration: 0.035, ease: 'power2.in' }, to)
  }
  tl.to('.intro', { autoAlpha: 0, y: () => -vh * 0.22, duration: 0.14, ease: 'power1.in' }, 0)
    .to(s, { phase: 1, duration: 0.24, ease: 'power2.inOut' }, 0.01)
    .to(s, { phase: 2, duration: 0.2, ease: 'power2.inOut' }, 0.26)
    .to({}, { duration: 0.01 }, 0.99)
  tl.fromTo('#c1', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, 0.38)

  // Skiftet fra telefon til stang koerer paa tid, saa det er lige glat uanset hvordan man scroller
  let go
  function buildGo() {
    const at = go?.progress() ?? 0
    go?.kill()
    const a = flyFrom(), b = flyTo(), move = { duration: 0.75, ease: 'power3.inOut' }
    go = gsap.timeline({ paused: true })
      .set(fly, { visibility: 'visible', opacity: 1 }, 0.001)
      .fromTo(fly, { ...a }, { ...a, scale: a.scale * 0.88, duration: 0.1, ease: 'power2.out' }, 0.001)
      .to(fly, { ...b, ...move }, 0.12)
      .fromTo('#fly rect', { attr: { rx: 18 } }, { attr: { rx: 36 }, duration: 0.45, ease: 'power2.inOut' }, 0.2)
      .fromTo('#fly path', { opacity: 1 }, { opacity: 0, duration: 0.2 }, 0.32)
      .fromTo('#c1', { opacity: 1 }, { opacity: 0, duration: 0.2 }, 0.05)
      // Laerredet flyttes som eet faerdigt billede. Blev 3D tegnet om undervejs, hakkede skiftet paa telefoner
      .fromTo(canvas, { yPercent: 0 }, { yPercent: -106, duration: 0.5, ease: 'power2.in' }, 0.08)
      .set(canvas, { visibility: 'hidden' }, 0.6)
      .fromTo('.night', { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power1.inOut' }, 0.15)
      .fromTo('.film', { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0.5)
      .to(fly, { opacity: 0, duration: 0.2 }, 0.72)
      .call(() => { if (!go.reversed()) playFilm() }, null, 0.38)
      .fromTo('.ask', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0.7)
      .fromTo('.ask h2', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.72)
      .fromTo('.ask p', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.82)
      .fromTo('.tip', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 1)
      .fromTo('.was', { opacity: 1, y: 0 }, { opacity: 0, y: -14, duration: 0.2, ease: 'power2.in' }, 2)
      .fromTo('.now', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 2.18)
    if (at) go.progress(at)
  }
  buildGo()
  // Starter foerst, naar begge saet er krydset af, medmindre man allerede er paa vej videre
  function drive(p) {
    if (!go) return
    const ticked = shot.done
    if ((p > 0.62 && ticked) || p > 0.94) { if (go.reversed() || go.progress() === 0) { if (go.progress() === 0) rewind(); shot.skip(); go.timeScale(1).play() } }
    // Stoppet foer skiven ligger paa 0,56, saa eet svirp op er nok til at faa telefonen tilbage
    else if (p < 0.6 && go.progress() > 0 && !go.reversed()) go.timeScale(2.2).reverse()
  }
  setInterval(() => { if (visible) drive(tl.progress()) }, 120)
  dusk = () => go.progress() > 0.08 && !go.reversed()
  sceneBusy = () => { const p = tl.progress(); return visible && p > 0.24 && p < 0.995 && (p <= 0.62 ? !shot.done : go.progress() < 1) }

  new ResizeObserver(() => { layout(); buildGo(); ScrollTrigger.refresh() }).observe(stick)
  document.fonts.ready.then(() => { layout(); buildGo() })
  dark.addEventListener('change', setTheme)

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; 
    // Skivens billeder fylder paa grafikkortet: de slippes, naar man er forbi, og hentes igen fra mellemlageret
    if (!visible) { shot.skip(); dropSkive() } else if (filmOn) pickFilm()
  }).observe(stick)

  // --- Tegn kun naar noget har aendret sig; maal billedtiden mens der tegnes
  const times = []
  let last = 0, wasDrawing = false, frames = 0
  if (/[?&]maal/.test(location.search)) window.__gf = { shot, grab, skive: () => skive, go: () => go, p: () => tl.progress() }
  if (/[?&]maal/.test(location.search)) maal(() => ({ p: tl.progress(), go: go.progress(), canvas: canvas.width + 'x' + canvas.height, skaerm: Math.round(shot.time), gl: renderer.getContext() }))
  function report() {
    if (times.length < 60) return
    const a = [...times].sort((x, y) => x - y)
    const fps = Math.round(1000 / (a.reduce((x, y) => x + y, 0) / a.length))
    const slow = Math.round(a.filter(x => x > a[a.length >> 1] * 1.6).length / a.length * 100)
    window.__fps = { fps, slow, n: a.length }
  }
  renderer.setAnimationLoop(now => {
    if (!visible) { wasDrawing = false; return }
    if (shot.step(now)) dirty = true
    if (!dirty) { wasDrawing = false; return }
    if (wasDrawing && now - last < 250) { times.push(now - last); if (times.length > 1200) times.shift(); if (++frames % 60 === 0) report() }
    last = now; wasDrawing = true; dirty = false; drawn = s.phase
    place()
    renderer.render(scene, camera)
    renderer.autoClear = false; renderer.render(fade, camera); renderer.autoClear = true
    if (!ready) { ready = true; canvas.classList.add('on'); root.classList.add('live'); loadRest(); if (net?.downlink < 3) setTimeout(loadFilm, 2500); else loadFilm() }
  })
}

// --- Sprogmenu og pris i den valuta, butikken viser
addEventListener('click', e => { const m = $('.lang'); if (m.open && !m.contains(e.target)) m.open = false })
addEventListener('keydown', e => { if (e.key === 'Escape') $('.lang').open = false })
document.querySelectorAll('[data-lang]').forEach(a => a.addEventListener('click', () => { try { localStorage.setItem('gainfully_lang', a.dataset.lang) } catch { a.search = '?lang=' + a.dataset.lang } }))
// --- Optaelling uden cookies: kun "en person gjorde X i dag", aldrig hvem
// Kun paa den rigtige adresse, og ikke fra robotter og egne tests
if (G.count && location.hostname === 'gainfully.app' && !navigator.webdriver && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
  const seen = new Set()
  const count = event => {
    if (seen.has(event)) return
    seen.add(event)
    fetch(G.count.url, { method: 'POST', keepalive: true, headers: { apikey: G.count.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_event: event, p_lang: root.lang }) }).catch(() => {})
  }
  count('besoeg')
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); count('bund') } }, { threshold: 0.3 }).observe($('.end'))
  document.querySelectorAll('a[href*="apps.apple.com"],a[href*="play.google.com"]').forEach(a => a.addEventListener('click', () => count(a.href.includes('apple') ? 'iphone' : 'android')))
}

// --- Maaling paa en rigtig telefon: aabn siden med ?maal. Viser billedtider for zoom, udflyvning og skive
function maal(state) {
  const box = document.body.appendChild(document.createElement('pre'))
  box.style.cssText = 'position:fixed;z-index:99;left:8px;top:60px;margin:0;padding:10px;background:#000c;color:#fff;font:12px/1.5 monospace;pointer-events:none;white-space:pre-wrap;max-width:92vw'
  const D = { rolig: [], zoom: [], flugt: [], skive: [] }, late = []
  let last = 0, asked = 0, n = 0
  film.addEventListener('play', () => { asked = performance.now() }); film.addEventListener('playing', () => { if (asked) late.push(Math.round(performance.now() - asked)); asked = 0 })
  requestAnimationFrame(function f(t) {
    requestAnimationFrame(f)
    const d = t - last, q = state(); last = t
    if (d > 1000) return
    ;(q.go > 0 && q.go < 1 ? (q.go < 0.3 ? D.flugt : D.skive) : q.p > 0.005 && q.p < 0.47 ? D.zoom : D.rolig).push(d)
    if (++n % 30) return
    const line = k => { const a = [...D[k]].sort((x, y) => x - y); return a.length < 5 ? '' : `\n${k}: ${Math.round(1000 / (a.reduce((x, y) => x + y, 0) / a.length))} b/s, vaerst ${Math.round(a.at(-1))} ms, sene ${a.filter(x => x > 25).length}/${a.length}` }
    const v = film.getVideoPlaybackQuality?.(), k = skive?.stats, e = q.gl.getExtension('WEBGL_debug_renderer_info')
    box.textContent = `${innerWidth}x${innerHeight} @${devicePixelRatio} laerred ${q.canvas} skaerm ${q.skaerm} ms\n${e ? q.gl.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 50) : ''}${Object.keys(D).map(line).join('')}\n${k ? `skive uden film: klar ${k.klar} ms, vist ${k.vist}, sprunget over ${k.sprunget}` : `film ${skiveFejl}: start ${late.join(',')} ms, tabt ${v?.droppedVideoFrames}/${v?.totalVideoFrames}`}`
  })
}
