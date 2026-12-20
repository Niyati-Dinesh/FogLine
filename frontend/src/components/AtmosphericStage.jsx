import { useEffect, useRef, useState } from 'react'
import { Snow } from './FogScene'

/* ---------- helpers shared with the pages ---------- */

function clamp01(v) {
  return Math.max(0, Math.min(1, v))
}

function smooth(a, b, x) {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function bump(h, c, w) {
  return Math.exp(-(((h - c) / w) ** 2))
}

// The sky follows the real clock. For demos, add ?sky=day or ?sky=night to the URL.
function readMode() {
  try {
    const q = new URLSearchParams(window.location.search).get('sky')
    return q === 'day' || q === 'night' ? q : 'auto'
  } catch {
    return 'auto'
  }
}

export function skyTargets(mode = 'auto', date = new Date()) {
  if (mode === 'day') return { day: 1, dusk: 0.35 }
  if (mode === 'night') return { day: 0, dusk: 0 }
  const h = date.getHours() + date.getMinutes() / 60
  return {
    day: smooth(5.6, 7.4, h) * (1 - smooth(17.2, 19.0, h)),
    dusk: Math.max(bump(h, 6.4, 0.7), bump(h, 18.0, 0.7), 0.25),
  }
}

export function resolveIsDay(mode = 'auto') {
  return skyTargets(mode).day > 0.5
}

export function computeStormFromVisibility(visibilityMeters) {
  const vis = Number(visibilityMeters ?? 1800)
  if (vis <= 600) return Math.min(1, 0.78 + ((600 - Math.max(100, vis)) / 500) * 0.22)
  if (vis <= 1200) return 0.34 + ((1200 - vis) / 600) * 0.44
  return Math.max(0.06, 0.34 - ((Math.min(3000, vis) - 1200) / 1800) * 0.28)
}

/* ---------- shader: golden-hour cloudscape that thickens into fog ---------- */

const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform float uDay;
uniform float uStorm;
uniform float uDusk;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm4(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
float fbm3(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

vec2 cloudQ(vec2 p, float t){ return vec2(p.x * 1.1 + t * 1.5, p.y * 1.9); }

/* returns (density, base noise) */
vec2 cloud(vec2 p, float t, float cover){
  vec2 q = cloudQ(p, t);
  float b = fbm4(q * 1.2);
  float dt = fbm3(q * 3.0 + vec2(-t * 2.0, t) + b * 1.4);
  float d = b * 0.65 + dt * 0.45;
  float th = mix(0.66, 0.22, cover);
  return vec2(smoothstep(th, th + 0.26, d), b);
}

vec3 cloudColor(float d1, float bdiff, float k, vec2 p, vec2 bp){
  float edge = clamp(bdiff * k + 0.38, 0.0, 1.0);
  vec3 shadow = mix(vec3(0.07, 0.09, 0.19), vec3(0.36, 0.31, 0.44), uDay);
  vec3 litDay = mix(vec3(1.0, 0.95, 0.88), vec3(1.0, 0.70, 0.38), 0.55 + 0.45 * uDusk);
  vec3 lit = mix(vec3(0.58, 0.66, 0.90), litDay, uDay);
  vec3 c = mix(shadow, lit, edge);
  c += vec3(1.0, 0.8, 0.5) * exp(-length(p - bp) * 2.4) * 0.35 * uDay * d1;
  vec3 mist = mix(vec3(0.17, 0.22, 0.31), vec3(0.68, 0.73, 0.80), uDay);
  return mix(c, mist, uStorm * 0.8);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float night = 1.0 - uDay;
  float t = uTime * 0.02;

  /* sky */
  vec3 top = mix(vec3(0.012, 0.025, 0.09), vec3(0.14, 0.38, 0.80), uDay);
  vec3 hor = mix(vec3(0.09, 0.13, 0.30), vec3(0.80, 0.86, 0.94), uDay);
  vec3 col = mix(hor, top, smoothstep(0.05, 0.95, uv.y));
  col = mix(col, vec3(1.0, 0.58, 0.34), uDusk * smoothstep(0.6, 0.0, uv.y) * 0.55 * uDay);

  /* sun and moon share one anchor */
  vec2 bp = vec2(0.28 * min(aspect, 1.5), 0.22 - uDusk * 0.1);
  float d = length(p - bp);
  float sunGlow = exp(-d * 4.0) * 0.55 + exp(-d * 13.0) * 0.8;
  col += vec3(1.0, 0.88, 0.62) * sunGlow * uDay * 0.7;
  col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.05, 0.044, d) * uDay);

  /* stars */
  vec2 sp = uv * vec2(aspect, 1.0) * 90.0;
  vec2 id = floor(sp);
  vec2 gv = fract(sp) - 0.5;
  float rnd = hash(id);
  vec2 off = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.5;
  float star = step(0.987, rnd) * smoothstep(0.22, 0.0, length(gv - off));
  star *= (0.6 + 0.4 * sin(uTime * (1.0 + rnd * 3.0) + rnd * 40.0)) * smoothstep(0.25, 0.8, uv.y);
  col += vec3(0.85, 0.9, 1.0) * star * night * (1.0 - uStorm);

  /* moon */
  col += vec3(0.55, 0.68, 0.95) * (exp(-d * 8.0) * 0.22 + exp(-d * 28.0) * 0.25) * night;
  float mr = 0.058;
  vec2 q = (p - bp) / mr;
  float r = length(q);
  if (r < 1.03 && night > 0.01) {
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(q, z);
    vec3 L3 = normalize(vec3(-0.55, 0.35, 0.75));
    float lit = smoothstep(-0.12, 0.35, dot(n, L3));
    float mare = smoothstep(0.45, 0.62, fbm3(q * 1.7 + vec2(4.0, 2.0)));
    float surf = (1.0 - 0.38 * mare) * (0.88 + 0.2 * fbm3(q * 9.0));
    vec3 mc = vec3(0.94, 0.93, 0.89) * surf * (0.08 + 0.92 * lit) + vec3(0.03, 0.04, 0.06) * (1.0 - lit);
    col = mix(col, mc, smoothstep(1.0, 0.94, r) * night);
  }

  /* clouds: far layer, then near layer, lit from the sun side */
  float cover = clamp(0.42 + uStorm * 0.7, 0.0, 1.0);
  vec2 L = normalize(bp + vec2(0.0, 0.1));

  vec2 pf = p * 1.7 + vec2(3.1, -0.4);
  vec2 cf = cloud(pf, t * 0.7, cover * 0.9);
  float bf2 = fbm4(cloudQ(pf + L * 0.05, t * 0.7) * 1.2);
  col = mix(col, cloudColor(cf.x, cf.y - bf2, 8.0, p, bp), cf.x * 0.8);

  vec2 pn = p * vec2(0.95, 1.2) + vec2(-1.7, 0.2);
  float mask = 0.55 + 0.45 * (1.0 - uv.y);
  vec2 cn = cloud(pn, t, cover);
  float bn2 = fbm4(cloudQ(pn + L * 0.045, t) * 1.2);
  col = mix(col, cloudColor(cn.x * mask, cn.y - bn2, 8.5, p, bp), cn.x * mask * 0.95);

  /* ground fog that takes over as visibility drops */
  float dens = clamp(0.06 + uStorm * 1.05, 0.0, 1.0);
  float low = pow(1.0 - uv.y, 1.4);
  float vert = mix(0.2 + 0.8 * low, 1.0, uStorm);
  vec2 fp = vec2(p.x * 1.3, p.y * 2.6);
  float n1 = fbm3(fp * 1.6 + vec2(t * 2.0, 0.0));
  float n2 = fbm3(fp * 3.4 + vec2(-t * 3.0, t) + n1 * 1.4);
  float shape = n1 * 0.55 + n2 * 0.45;
  float fogAmt = clamp(dens * vert * (0.3 + 1.1 * shape), 0.0, 0.94);
  vec3 fc = mix(vec3(0.17, 0.22, 0.31), vec3(0.70, 0.75, 0.82), uDay);
  fc += vec3(1.0, 0.85, 0.6) * exp(-d * 2.5) * 0.14 * uDay;
  fc += vec3(0.3, 0.4, 0.6) * exp(-d * 3.0) * 0.10 * night;
  fc *= 0.9 + 0.2 * n2;
  col = mix(col, fc, fogAmt);

  col *= 1.0 - 0.14 * uStorm * uDay;
  col *= 1.0 - 0.4 * dot(uv - 0.5, uv - 0.5);
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.02;
  gl_FragColor = vec4(col, 1.0);
}
`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s))
    return null
  }
  return s
}

export default function AtmosphericStage({ stormIntensity = 0.1, veil = 0 }) {
  const canvasRef = useRef(null)
  const target = useRef({ storm: 0, mode: 'auto' })
  const [fallback, setFallback] = useState(false)

  target.current.storm = clamp01(stormIntensity)

  useEffect(() => {
    target.current.mode = readMode()
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) {
      setFallback(true)
      return undefined
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) {
      setFallback(true)
      return undefined
    }
    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const U = {
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      day: gl.getUniformLocation(prog, 'uDay'),
      storm: gl.getUniformLocation(prog, 'uStorm'),
      dusk: gl.getUniformLocation(prog, 'uDusk'),
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const initial = skyTargets(target.current.mode)
    const cur = { storm: target.current.storm, day: initial.day, dusk: initial.dusk }

    // Clouds are soft, so render at half size and let the browser upscale.
    function resize() {
      const scale = 0.5
      canvas.width = Math.max(2, Math.floor(window.innerWidth * scale))
      canvas.height = Math.max(2, Math.floor(window.innerHeight * scale))
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize()
    window.addEventListener('resize', resize)

    let raf = 0
    let last = performance.now()
    let lastDraw = 0
    let clock = 12.0

    function frame(now) {
      raf = requestAnimationFrame(frame)
      if (document.hidden) {
        last = now
        return
      }
      if (now - lastDraw < 33) return // 30 fps is plenty for slow clouds
      lastDraw = now
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!reduced) clock += dt

      const goal = skyTargets(target.current.mode)
      const k = 1 - Math.exp(-dt * 2.0)
      cur.storm += (target.current.storm - cur.storm) * k
      cur.day += (goal.day - cur.day) * k
      cur.dusk += (goal.dusk - cur.dusk) * k

      gl.uniform2f(U.res, canvas.width, canvas.height)
      gl.uniform1f(U.time, clock)
      gl.uniform1f(U.day, cur.day)
      gl.uniform1f(U.storm, cur.storm)
      gl.uniform1f(U.dusk, cur.dusk)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  const isDay = resolveIsDay(readMode())

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{ background: isDay ? 'linear-gradient(#2f6db3, #e8b98a)' : 'linear-gradient(#050a1a, #13243f)' }}
      />
      {!fallback && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ transform: 'translateZ(0)' }} />}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(8,12,26,0.26) 0%, rgba(8,12,26,0.12) 40%, rgba(8,12,26,0.5) 100%)',
        }}
      />
      {veil > 0 && <div className="absolute inset-0" style={{ background: `rgba(8,12,26,${veil})` }} />}
      <Snow count={60} />
    </div>
  )
}