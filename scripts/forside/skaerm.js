// Telefonens skaerm: fire stillbilleder, og al bevaegelse imellem dem tegnes live i skaermens egen hastighed.
// Foer var det en video. Den hakkede i Androids indbyggede browsere, og optagelsen sprang fra tilstand til tilstand i eet billede.
// Maal er i optagelsens pixels (1560 x 3376), ens paa alle sprog; kun fluebenenes hoejde skifter (check.y)
const W = 1560, H = 3376
// Tidslinje i ms: tryk paa start, saet 1, saet 2
const TAP = [170, 930, 1630]
export const END = 2150
const ease = { sine: t => (1 - Math.cos(Math.PI * t)) / 2, out: t => 1 - (1 - t) ** 3, quint: t => 1 - (1 - t) ** 5, back: t => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2 }
const span = (t, from, ms, f = x => x) => f(Math.min(1, Math.max(0, (t - from) / ms)))

const FRAG = `
varying vec2 vUv;
uniform sampler2D s0, s1, s2, s3;
uniform vec3 mixes, touch, green;
uniform vec4 touchAt;
uniform vec2 pop, popA, b1, b2;
uniform float sheet, settle, home;
vec3 enc(vec4 c) { return mix(1.055 * pow(max(c.rgb, 0.), vec3(1. / 2.4)) - .055, c.rgb * 12.92, vec3(lessThanEqual(c.rgb, vec3(.0031308)))); }
// Aendringen breder sig som en ring fra fluebenet. Toner man det hele over paa een gang, staar tallene dobbelt undervejs
float ring(vec2 p, vec2 from, float t) { float r = t * 1750.; return t <= 0. ? 0. : t >= 1. ? 1. : 1. - smoothstep(r - 90., r, length((p - from) * vec2(1., 1.7))); }
float box(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 p = vUv * vec2(${W}., ${H}.), dx = dFdx(vUv), dy = dFdy(vUv);
  float aa = max(length(vec2(dFdx(p.x), dFdy(p.x))), 1.);
  vec3 c0 = enc(texture2D(s0, vUv)), c1 = enc(texture2D(s1, vUv)), c2 = enc(texture2D(s2, vUv)), c3 = enc(texture2D(s3, vUv));
  // Hviletimeren glider op bag fanerne. Dens plads holdes fri i billedet nedenunder, til den er landet
  vec2 mid = vec2(780., 2635.5), hs = vec2(716., 275.);
  float zone = 1. - smoothstep(0., 60., box(p - mid, hs + 20., 100.));
  // Fra hjem til traening: samme ring, men fra startknappen forneden og op over hele skaermen
  float rs = mixes.x * 3300., open_ = mixes.x >= 1. ? 1. : 1. - smoothstep(rs - 260., rs, length(p - vec2(780., 2888.)));
  vec3 c = mix(mix(c0, c1, open_), c2, ring(p, b1, mixes.y) * (1. - zone * (1. - settle)));
  float off = (1. - sheet) * 700., d = box(p - mid - vec2(0., off), hs, 84.), above = 1. - smoothstep(3037., 3040., p.y);
  c *= 1. - .16 * above * step(.001, sheet) * (1. - settle) * (1. - smoothstep(0., 70., d - 6.));
  vec3 cs = enc(textureGrad(s2, vUv - vec2(0., off / ${H}.), dx, dy));
  c = mix(c, cs, above * step(.001, sheet) * (1. - settle) * (1. - smoothstep(-aa, 0., d)));
  c = mix(c, c3, ring(p, b2, mixes.z));
  // Fluebenene: den groenne knap springer frem under fingeren
  for (int i = 0; i < 2; i++) {
    vec2 b = i == 0 ? b1 : b2; float k = i == 0 ? pop.x : pop.y, a = i == 0 ? popA.x : popA.y;
    vec2 q = (p - b) / max(k, .01); float e = (1. - smoothstep(-aa, 0., box(q, vec2(95.), 47.) * k)) * a;
    vec2 at = (b + q) / vec2(${W}., ${H}.);
    c = mix(c, i == 0 ? enc(textureGrad(s2, at, dx, dy)) : enc(textureGrad(s3, at, dx, dy)), e);
  }
  // Fingeren
  float r = length(p - touchAt.xy), R = 88. * touchAt.z;
  c = mix(c, touch, touchAt.w * (.38 * (1. - smoothstep(R - aa, R + aa, r)) + .3 * (1. - smoothstep(2., 2. + aa, abs(r - R)))));
  gl_FragColor = vec4(mix(c, c0, home), 1.);
}`

export function makeScreen(THREE, renderer, { checkY, mips }) {
  const y2 = checkY * H, v2 = (x, y) => new THREE.Vector2(x, y), blank = new THREE.Texture()
  const u = Object.fromEntries(Object.entries({
    s0: blank, s1: blank, s2: blank, s3: blank, mixes: new THREE.Vector3(), touch: new THREE.Vector3(0.49, 0.502, 0.529), touchAt: new THREE.Vector4(), pop: v2(1, 1), popA: v2(0, 0),
    b1: v2(1296, y2 - 304), b2: v2(1296, y2), sheet: 0, settle: 0, home: 0,
  }).map(([k, value]) => [k, { value }]))
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG, toneMapped: false })
  const wrap = (tex, image) => Object.assign(tex, image && { image }, { colorSpace: THREE.SRGBColorSpace, flipY: false, generateMipmaps: mips(), minFilter: mips() ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, anisotropy: renderer.capabilities.getMaxAnisotropy(), needsUpdate: true })
  const image = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.blob(); return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b)) }
  const again = url => image(url).catch(() => new Promise(ok => setTimeout(ok, 1500)).then(() => image(url)))
  const set = (k, tex) => { const old = u[k].value; u[k].value = tex; if (old !== blank && !Object.values(u).some(x => x.value === old)) old.dispose() }
  const frame = () => new Promise(requestAnimationFrame)

  let t = 0, goal = 0, home = 0, last = 0, full = false, failed = false, job = 0
  function pose() {
    const [a, b, c] = TAP
    u.mixes.value.set(span(t, a, 420, ease.sine), span(t, b + 30, 460, ease.sine), span(t, c + 30, 460, ease.sine))
    u.sheet.value = span(t, b + 40, 520, ease.quint); u.settle.value = span(t, b + 420, 160)
    u.pop.value.set(0.55 + 0.45 * span(t, b, 380, ease.back), 0.55 + 0.45 * span(t, c, 380, ease.back))
    // Knappen slippes foerst, naar billedet nedenunder er helt skiftet
    u.popA.value.set(span(t, b, 70) * (t < b + 380), span(t, c, 70) * (t < c + 380))
    const i = t < a + 220 ? 0 : t < b + 220 ? 1 : 2, x = TAP[i], at = [[780, 2888], [1296, y2 - 304], [1296, y2]][i]
    const down = span(t, x - 170, 170, ease.out), up = span(t, x, 210, ease.out)
    u.touchAt.value.set(at[0], at[1], 1.35 - 0.4 * down + 0.3 * up, down * (1 - up))
    u.home.value = home
  }
  pose()
  return {
    material, uniforms: u,
    // Kan billederne ikke hentes, gaar siden videre uden flueben i stedet for at haenge
    get done() { return failed || t >= END - 220 }, get time() { return t }, get ready() { return full },
    // Foerst hjemskaermen, saa telefonen kan vises med det samme
    async first(url) { const my = ++job, tex = await new THREE.TextureLoader().loadAsync(url); if (my !== job) return; full = failed = false; set('s0', wrap(tex)) },
    // Resten, eet billede pr. skaermbillede, saa det ikke kan maerkes
    async rest(urls) {
      const my = job, imgs = await Promise.all(urls.map(again)).catch(e => { console.info('Skaerm:', e.message) })
      if (!imgs) { failed = my === job; return }
      for (const [i, img] of imgs.entries()) { const tex = wrap(new THREE.Texture(), img); await frame(); if (my !== job) return; renderer.initTexture(tex); set('s' + (i + 1), tex) }
      full = true
    },
    aim(i) { goal = i },
    // Hop til enden: man er allerede videre, saa det maa ikke halte efter
    skip() { if (goal && full) { t = END; home = 0; pose() } },
    // Kaldes for hvert skaermbillede; svarer om der skal tegnes
    step(now) {
      const dt = Math.min(50, now - last); last = now
      if (!full) return false
      if (!goal) {
        if (!t) return false
        home = Math.min(1, home + dt / 220); if (home === 1) t = home = 0
      } else if (home) home = Math.max(0, home - dt / 220)
      else if (t < END) t = Math.min(END, t + dt)
      else return false
      pose(); return true
    },
  }
}
