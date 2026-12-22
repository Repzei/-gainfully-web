// Skiven, der saettes paa, vist uden videoafspiller. I Androids indbyggede browsere (Messenger, Facebook, Instagram)
// taber <video> hvert sjette billede. Her pakkes alle billeder ud paa forhaand og ligger klar paa grafikkortet,
// saa der kun skal bladres, naar skiven kommer. Lysstyrke og farve gemmes hver for sig (halv farveoploesning som i videoen
// selv), saa det fylder under halvdelen af almindelige billeder.
// Filformat (render/skive.mjs), uint32: antal, bredde, hele hoejden, udsnittets top og hoejde, stoerrelse paa hvert billede.
// Derefter H.264-billederne i raekkefoelge. Kun udsnittet, der bevaeger sig, er med
const FPS = 60
const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float flip; void main() { uv = p; gl_Position = vec4(p.x * 2. - 1., (p.y * 2. - 1.) * flip, 0., 1.); }`
const SPLIT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform bool chroma;
void main() { vec3 c = texture(src, uv).rgb; float y = dot(c, vec3(.2126, .7152, .0722)); o = chroma ? vec4((c.b - y) / 1.8556 + .5, (c.r - y) / 1.5748 + .5, 0., 1.) : vec4(y); }`
const JOIN = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 uv; out vec4 o; uniform sampler2DArray ys, cs; uniform float n;
void main() { float y = texture(ys, vec3(uv, n)).r; vec2 c = texture(cs, vec3(uv, n)).rg - .50196; float r = y + 1.5748 * c.y, b = y + 1.8556 * c.x; o = vec4(r, (y - .2126 * r - .0722 * b) / .7152, b, 1.); }`

export const canSkive = () => /android/i.test(navigator.userAgent) && 'VideoDecoder' in window && !(navigator.deviceMemory < 4)

export function makeSkive(canvas, url) {
  const stats = { klar: 0, sprunget: 0, vist: 0, billeder: [] }
  let api = null, dead = false, waiting = null, gotFirst
  const first = new Promise(ok => { gotFirst = ok })
  const ready = open(canvas, url, stats, () => dead, gotFirst, a => { api = a; if (waiting) { const w = waiting; waiting = null; a.play(w.wait).then(w.ok) } })
  ready.catch(() => { dead = true })
  return {
    first, ready, stats,
    reset: () => { waiting?.ok(false); waiting = null; api?.reset() },
    // Er billederne ikke hentet endnu, starter bevaegelsen, saa snart de er
    play: wait => api ? api.play(wait) : new Promise(ok => { waiting?.ok(false); waiting = { wait, ok } }),
    dispose: () => { dead = true; api?.dispose() },
  }
}

async function open(canvas, url, stats, isDead, gotFirst, gotApi) {
  const t0 = performance.now(), res = await fetch(url)
  if (!res.ok) throw new Error('skive ' + res.status)
  const buf = await res.arrayBuffer(), [count, FULL_W, FULL_H, TOP, CROP_H] = new Uint32Array(buf, 0, 5), sizes = new Uint32Array(buf, 20, count)
  // De foerste bytes er 00 00 00 01 67 + profil, begraensninger og niveau
  const start = 20 + count * 4, sps = new Uint8Array(buf, start + 5, 3)
  const config = { codec: 'avc1.' + [...sps].map(b => b.toString(16).padStart(2, '0')).join(''), codedWidth: FULL_W, codedHeight: CROP_H }
  if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('skive: format')
  if (isDead()) return

  const W = navigator.deviceMemory < 8 ? FULL_W * 2 / 3 : FULL_W, scale = W / FULL_W
  canvas.width = W; canvas.height = FULL_H * scale
  const H = Math.round(CROP_H * scale / 2) * 2, Y = canvas.height - Math.round(TOP * scale) - H
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  if (!gl) throw new Error('skive: webgl')
  const program = fs => {
    const p = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s) }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('skive: shader')
    return p
  }
  const split = program(SPLIT), join = program(JOIN), at = (p, n) => gl.getUniformLocation(p, n)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const texture = (unit, target) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, k, v)
    return gl.getParameter(target === gl.TEXTURE_2D ? gl.TEXTURE_BINDING_2D : gl.TEXTURE_BINDING_2D_ARRAY)
  }
  const src = texture(0, gl.TEXTURE_2D)
  const ys = texture(1, gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, W, H, count)
  const cs = texture(2, gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RG8, W / 2, H / 2, count)
  if (gl.getError()) throw new Error('skive: hukommelse')
  const fbo = gl.createFramebuffer()
  gl.useProgram(split); gl.uniform1i(at(split, 'src'), 0); gl.uniform1f(at(split, 'flip'), 1); const chroma = at(split, 'chroma')
  gl.useProgram(join); gl.uniform1i(at(join, 'ys'), 1); gl.uniform1i(at(join, 'cs'), 2); gl.uniform1f(at(join, 'flip'), -1); const layer = at(join, 'n')

  let loaded = 0, shown = -1, run = 0, dead = false, fail
  const store = frame => {
    if (dead || isDead()) return frame.close()
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame); frame.close()
    gl.useProgram(split); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    for (const [t, w, h, c] of [[ys, W, H, 0], [cs, W / 2, H / 2, 1]]) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, loaded); gl.viewport(0, 0, w, h); gl.uniform1i(chroma, c); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (!loaded && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) fail(new Error('skive: ramme'))
    if (++loaded === 1) { draw(0); gotFirst() }
  }
  const draw = i => {
    if (i === shown || dead) return
    shown = i
    gl.useProgram(join); gl.viewport(0, Y, W, H); gl.uniform1f(layer, i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const ready = new Promise((ok, no) => {
    fail = e => { dead = true; no(e) }
    canvas.addEventListener('webglcontextlost', () => fail(new Error('skive: tabt')))
    const dec = new VideoDecoder({ output: store, error: fail })
    dec.configure(config)
    // Hoejst eet billede pr. skaermbillede, saa udpakningen ikke kan maerkes, mens man ser paa telefonen
    let i = 0, pos = start
    const feed = () => {
      if (dead || isDead()) { if (dec.state !== 'closed') dec.close(); return ok() }
      if (dec.decodeQueueSize < 3) { dec.decode(new EncodedVideoChunk({ type: i ? 'delta' : 'key', timestamp: i * 1e6 / FPS, data: new Uint8Array(buf, pos, sizes[i]) })); pos += sizes[i++] }
      if (i < count) requestAnimationFrame(feed)
      else dec.flush().then(() => { if (dec.state !== 'closed') dec.close(); stats.klar = Math.round(performance.now() - t0); loaded === count || isDead() ? ok() : fail(new Error('skive: mangler billeder')) }, fail)
    }
    feed()
  })
  gotApi({
    reset() { run++; if (loaded) draw(0) },
    dispose() { run++; if (dead) return; dead = true; for (const t of [ys, cs, src]) gl.deleteTexture(t) },
    // Lover true, naar sidste billede er vist, og false, hvis der blev spolet tilbage undervejs
    play: wait => new Promise(ok => {
      const id = ++run
      let from = 0
      requestAnimationFrame(function step(now) {
        if (id !== run || dead) return ok(false)
        from ||= now + wait
        const want = Math.max(0, Math.floor((now - from) * FPS / 1000 + 0.01)), i = Math.min(want, shown + 1, loaded - 1, count - 1)
        // Er telefonen bagud, eller er resten ikke pakket ud endnu, venter bevaegelsen i stedet for at springe
        if (i < want && i < count - 1) from = now - Math.max(0, i) * 1000 / FPS
        if (i >= 0) { if (shown >= 0 && i > shown + 1) stats.sprunget += i - shown - 1; if (i !== shown) stats.vist++; if (i !== shown) stats.billeder.push(i); draw(i) }
        if (i === count - 1) return ok(true)
        requestAnimationFrame(step)
      })
    }),
  })
  await ready
}
