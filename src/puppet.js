import body from './atlas.json'
import vampire from './vampire-atlas.json'
import vampireImage from './vampire-atlas.webp'
import xmas from './xmas-atlas.json'
import xmasImage from './xmas-atlas.webp'

const COSTUMES = { vampire: { ...vampire, src: vampireImage }, xmas: { ...xmas, src: xmasImage } }

const PAD = { eyeL: 26, eyeR: 26, mouth: 26 }
const KIND = Object.fromEntries(['shadow', 'bow', 'leaves', 'base', 'eyeL', 'eyeR', 'mouth', 'hair', 'armL', 'armR', 'cape', 'hat'].map((name, i) => [name, i]))
const ORDER = ['shadow', 'bow', 'leaves', 'base', 'cape', 'eyeL', 'eyeR', 'mouth', 'hair', 'hat', 'armL', 'armR']
const GRID = 22

const VERT = `#version 300 es
precision highp float;
precision highp int;
in vec2 g;
uniform vec4 rect;
uniform vec2 view, turn, squash, head, hair, leaf, foot, arm;
uniform vec3 root, roll;
uniform float ground, time, tilt, lean, hip, breath, bow, armTurn, wind, flare, twirl;
uniform int kind;
out vec2 P;
out vec2 G;

vec2 spin(vec2 p, vec2 c, float a) {
  float s = sin(a), k = cos(a);
  p -= c;
  return c + vec2(p.x * k - p.y * s, p.x * s + p.y * k);
}

void main() {
  vec2 c = vec2(668., 1194.);
  vec2 p = rect.xy + g * rect.zw;
  P = p;
  G = g;
  if (kind == 0) {
    float s = 1. - clamp(root.y / 520., 0., .55);
    vec2 q = (g - .5) * vec2(820., 150.) * s;
    gl_Position = vec4((vec2(root.x, ground) + q * root.z) / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    return;
  }
  float w = kind == 3 ? smoothstep(850., 750., p.y) : kind == 10 ? .55 * smoothstep(900., 740., p.y) : kind == 1 || kind == 8 || kind == 9 ? 0. : 1.;
  float depth = 0.;

  if (kind == 1) {
    float r = clamp((p.x - 940.) / 180., 0., 1.);
    p = spin(p, vec2(962., 800.), (bow + sin(time * 1.9 + r * 2.) * .035 * wind) * r);
    depth = -.35;
  } else if (kind == 2) {
    vec2 d = p - vec2(652., 330.);
    float r = length(d) / 330.;
    float a = atan(d.x, -d.y);
    float bend = leaf.x * r + leaf.y * a * r * .35 + sin(time * 1.4 + a * 2.6) * .034 * r * wind;
    p = spin(p, vec2(652., 330.), bend * smoothstep(.06, .55, r));
    depth = -.3;
  } else if (kind == 3) {
    float u = (p.x - 658.) / 350.;
    depth = w * .55 * (1. - u * u);
    p.x += (p.x - 668.) * breath * exp(-pow((p.y - 990.) / 170., 2.));
    p.x += hip * exp(-pow((p.y - 1010.) / 150., 2.));
    float f = smoothstep(1112., 1180., p.y);
    p.y -= f * mix(foot.x, foot.y, smoothstep(620., 720., p.x));
  } else if (kind == 7) {
    float side = (p.x - 652.) / 420.;
    float hang = smoothstep(330., 900., p.y);
    float free = hang * (.3 + abs(side));
    p.x += hair.x * free + sin(time * 1.6 + p.y * .012 + side * 2.) * 7. * free * wind;
    p.y += hair.y * free;
    depth = mix(-.3, mix(.95, .1, clamp(abs(side) * 1.1, 0., 1.)), smoothstep(275., 470., p.y));
  } else if (kind == 8 || kind == 9) {
    vec2 o = kind == 8 ? vec2(512., 890.) : vec2(839., 880.);
    p = spin(p, o + vec2(kind == 8 ? -40. : 40., 60.), armTurn) + arm;
    p.x += hip * .6;
    depth = .3;
  } else if (kind == 10) {
    float side = (p.x - 665.) / 560.;
    float hang = smoothstep(780., 1190., p.y);
    float free = hang * abs(side);
    p.x += (p.x - 668.) * breath * exp(-pow((p.y - 990.) / 170., 2.)) + hip * .7 * hang;
    p.x += (hair.x + side * flare * 150.) * free + sin(time * 1.8 + p.y * .012 + side * 4.) * 10. * free * wind;
    p.y += hair.y * .6 * free - flare * free * (170. + sin(time * 11. + side * 2.) * 26. * wind);
    depth = .2;
  } else if (kind == 11) {
    float tail = smoothstep(1000., 1130., p.x) * smoothstep(170., 460., p.y);
    p = spin(p, vec2(1090., 190.), (bow * 1.3 - hair.x * .0035 + sin(time * 1.9) * .035 * wind) * tail);
    depth = mix(-.3, .35, smoothstep(120., 520., p.y));
  } else {
    depth = kind == 6 ? 1.1 : .95;
  }

  p += turn * depth;
  p = spin(p, vec2(660., 815.), tilt * w) + head * w;
  p = c + (p - c) * squash * vec2(twirl, 1.);
  p = spin(p, c, lean);
  p = spin(p, vec2(660., roll.y), roll.x);
  p.y += abs(sin(roll.x)) * 118. * roll.z;
  vec2 s = vec2(root.x, ground - root.y * root.z) + (p - c) * root.z;
  gl_Position = vec4(s / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`

const FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 P;
in vec2 G;
uniform sampler2D tex;
uniform vec4 part;
uniform vec2 atlas, gaze, extent;
uniform vec4 tint;
uniform float blink, grin, open, height, rage, frown, lip;
uniform int kind;
out vec4 color;

vec4 pick(vec2 p) {
  vec2 l = p - part.zw;
  if (kind > 3 && kind < 7 && (l.x < 1. || l.y < 1. || l.x > extent.x - 1. || l.y > extent.y - 1.)) return vec4(0.);
  return texture(tex, (l + part.xy) / atlas);
}

vec3 dye(vec3 c) {
  float m = smoothstep(0., .05, min(c.r, c.b) - c.g) * tint.a;
  float v = dot(c, vec3(.3, .5, .2));
  vec3 k = v < .24 ? mix(tint.rgb * .22, tint.rgb, v / .24) : mix(tint.rgb, mix(tint.rgb, vec3(1.), .72), min(1., (v - .24) / .5));
  return mix(c, k, m);
}

void main() {
  if (kind == 0) {
    float d = length((G - .5) * 2.);
    color = vec4(.1, .05, .07, 1.) * (1. - smoothstep(.1, 1., d)) * .62 * mix(1., .45, clamp(height / 300., 0., 1.));
    return;
  }
  vec2 p = P;
  if (kind == 4 || kind == 5) {
    vec2 c = kind == 4 ? vec2(500., 639.) : vec2(820., 590.);
    vec2 r = kind == 4 ? vec2(82., 75.) : vec2(84., 73.);
    float s = -.1047;
    vec2 q = p - c;
    vec2 u = vec2(q.x * cos(s) + q.y * sin(s), -q.x * sin(s) + q.y * cos(s)) / r;
    float shut = smoothstep(.72, .98, blink);
    float k = mix(1., .06, blink);
    vec2 v = vec2(p.x, c.y + (p.y - c.y - blink * 18.) / k);
    vec2 e = (v - c) / r;
    v -= gaze * (1. - smoothstep(.3, .98, dot(e, e)));
    vec4 t = pick(v) * (1. - shut);
    if (rage > .01 && t.a > .003) {
      vec3 k3 = t.rgb / t.a;
      float iris = smoothstep(.03, .14, k3.g - k3.b) * smoothstep(-.03, .05, k3.g - k3.r);
      t.rgb = mix(k3, vec3(k3.g * 1.2, k3.r * .13, k3.b * .3), iris * rage) * t.a;
    }
    float y = mix(.38 - .42 * u.x * u.x, -.28 + .62 * u.x * u.x, grin);
    float th = .105 * (1. - .7 * u.x * u.x);
    float line = (1. - smoothstep(th - .035, th + .035, abs(u.y - y))) * (1. - smoothstep(.84, .92, abs(u.x)));
    float a = line * shut;
    float brow = mix(-1.5, -.46, rage) + .46 * rage * u.x * (kind == 4 ? 1. : -1.);
    t *= smoothstep(brow - .02, brow + .02, u.y);
    float ridge = (1. - smoothstep(.07, .13, abs(u.y - brow))) * (1. - smoothstep(.86, .96, abs(u.x))) * smoothstep(.2, .7, rage) * (1. - shut);
    a = max(a, ridge);
    color = t * (1. - a) + vec4(.17, .07, .16, 1.) * a;
    return;
  }
  if (kind == 6) {
    float flip = mix(1., -1., frown);
    p.y = 680. + (p.y - 680.) / (abs(flip) < .1 ? .1 : flip);
    float top = lip;
    float k = mix(.3, 1.28, open);
    p.y = p.y < top ? p.y : top + (p.y - top) / k;
    p.x = 660. + (p.x - 660.) / mix(.92, 1.06, open);
  }
  vec4 t = pick(p);
  if (t.a > .003) {
    vec3 c = kind > 9 ? t.rgb / t.a : dye(t.rgb / t.a);
    if (kind == 3) c = mix(c, c * vec3(1.05, .8, .72), rage * .75 * smoothstep(800., 640., P.y));
    t.rgb = c * t.a;
  }
  color = t;
}`

const compile = (gl, type, source) => {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
  return shader
}

export const createPuppet = async (canvas, src) => {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true })
  if (!gl) throw new Error('webgl2 unavailable')
  const sheets = { body: { ...body, src } }
  const fetchSheet = async sheet => {
    const image = new Image()
    image.src = sheet.src
    await image.decode()
    sheet.image = image
    return sheet
  }
  await fetchSheet(sheets.body)
  let costume = null

  const upload = sheet => {
    gl.bindTexture(gl.TEXTURE_2D, sheet.texture = gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  let u = {}
  const setup = () => {
    const program = gl.createProgram()
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    u = Object.fromEntries(Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }, (_, i) => {
      const { name } = gl.getActiveUniform(program, i)
      return [name, gl.getUniformLocation(program, name)]
    }))

    const points = Float32Array.from({ length: (GRID + 1) ** 2 * 2 }, (_, i) =>
      (i % 2 ? Math.floor(i / 2 / (GRID + 1)) : (i / 2) % (GRID + 1)) / GRID)
    const cells = Uint16Array.from(Array.from({ length: GRID * GRID }, (_, i) => {
      const a = Math.floor(i / GRID) * (GRID + 1) + (i % GRID)
      return [a, a + 1, a + GRID + 1, a + 1, a + GRID + 2, a + GRID + 1]
    }).flat())
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cells, gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, 'g')
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)

    Object.values(sheets).forEach(upload)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  setup()
  canvas.addEventListener('webglcontextlost', e => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)

  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 2)
    const [w, h] = [canvas.clientWidth, canvas.clientHeight]
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    gl.viewport(0, 0, canvas.width, canvas.height)
    return [w, h]
  }

  const draw = (pose, view) => {
    if (gl.isContextLost()) return
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(u.view, ...view)
    for (const [name, value] of Object.entries(pose.uniforms)) {
      if (Array.isArray(value)) gl[`uniform${value.length}f`](u[name], ...value)
      else gl.uniform1f(u[name], value)
    }
    gl.uniform1f(u.lip, costume ? 672 : 655)
    for (const name of ORDER) {
      const sheet = costume?.parts[name] ? costume : sheets.body
      if (name !== 'shadow' && (!sheet.parts[name] || (costume && name === 'bow'))) continue
      gl.bindTexture(gl.TEXTURE_2D, sheet.texture)
      gl.uniform2f(u.atlas, ...sheet.size)
      gl.uniform1i(u.kind, KIND[name])
      if (name !== 'shadow') {
        const [ax, ay, w, h, x, y] = sheet.parts[name]
        const pad = PAD[name] ?? 0
        gl.uniform4f(u.rect, x - pad, y - pad, w + pad * 2, h + pad * 2)
        gl.uniform4f(u.part, ax, ay, x, y)
        gl.uniform2f(u.extent, w, h)
      }
      const arm = pose.arms[name]
      if (arm) {
        gl.uniform2f(u.arm, arm.x, arm.y)
        gl.uniform1f(u.armTurn, arm.a)
      }
      gl.drawElements(gl.TRIANGLES, GRID * GRID * 6, gl.UNSIGNED_SHORT, 0)
    }
  }

  const load = async name => {
    if (sheets[name]) return
    const sheet = await fetchSheet({ ...COSTUMES[name] })
    if (!gl.isContextLost()) upload(sheet)
    sheets[name] = sheet
  }

  return { draw, resize, load, wear(name) { costume = sheets[name] ?? null } }
}
