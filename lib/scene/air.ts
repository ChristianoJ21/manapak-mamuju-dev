// Udara bersama: satu fungsi langit dipakai kubah, pantulan laut dan kabut semua bahan.
import * as THREE from 'three'
import { clamp } from '../story/chapters.ts'
import { ramp, sunAt } from '../story/path.ts'

const uniform = <T>(value: T) => ({ value })
export const air = {
  uZenit: uniform(new THREE.Color()),
  uKaki: uniform(new THREE.Color()),
  uFajar: uniform(new THREE.Color()),
  uCahaya: uniform(new THREE.Color()),
  uArah: uniform(new THREE.Vector3(0, 1, 0)),
  uRapat: uniform(0),
  uTabir: uniform(0),
  uTebal: uniform(1), // ketebalan pita cahaya di kaki langit
  uTembus: uniform(1), // seberapa terang kain layar diterangi dari belakang
  uWaktu: uniform(0),
  uDerau: uniform<THREE.Texture | null>(null),
}
export const water = { uDalam: uniform(new THREE.Color()), uDangkal: uniform(new THREE.Color()), uTerang: uniform(1) }
export const lamp = { sky: new THREE.Color(), ground: new THREE.Color(), ambient: 1, sun: 1 }

export const AIR = /* glsl */ `
uniform vec3 uZenit, uKaki, uFajar, uCahaya, uArah;
uniform float uRapat, uTabir, uWaktu, uTebal, uTembus;
uniform sampler2D uDerau;
vec3 langit(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uKaki, uZenit, 1. - exp(-h * 3.4 * uTebal));
  float s = max(dot(normalize(d.xz + 1e-5), normalize(uArah.xz)), 0.);
  return mix(c, uFajar, pow(s, 5. * uTebal) * exp(-h * 5. * uTebal) * .9);
}
vec3 kabut(vec3 c, vec3 dunia) {
  vec3 v = dunia - cameraPosition;
  float d = length(v);
  float k = 1. - exp(-d * d * uRapat * uRapat);
  return mix(c, langit(vec3(v.x, 0., v.z) / d), max(k, uTabir));
}`

type Look = { p: number; zenith: string; horizon: string; glow: string; light: string; sun: number; sky: string; ground: string; ambient: number; haze: number; deep: string; shallow: string; level: number }
const LOOKS: Look[] = [
  { p: 0, zenith: '#83c6d0', horizon: '#f6ecd6', glow: '#ffd596', light: '#ffdba8', sun: 3.06, sky: '#e2f1f0', ground: '#c7b68e', ambient: 1.40, haze: 9.5e-5, deep: '#0a7582', shallow: '#63c9bb', level: 0.86 },
  { p: 0.12, zenith: '#72bfcd', horizon: '#f2f1e0', glow: '#ffe4b4', light: '#ffe6c0', sun: 3.26, sky: '#e2f1f0', ground: '#c7b68e', ambient: 1.34, haze: 8.5e-5, deep: '#087985', shallow: '#66cdbf', level: 0.95 },
  { p: 0.23, zenith: '#58afc2', horizon: '#dcf2ea', glow: '#f1f5e4', light: '#fff3dc', sun: 3.37, sky: '#e0f0f2', ground: '#a9b08c', ambient: 1.06, haze: 5e-5, deep: '#07626f', shallow: '#5fcbbd', level: 0.92 },
  { p: 0.48, zenith: '#52a9be', horizon: '#dcf2ea', glow: '#eef4e2', light: '#fff3dc', sun: 3.37, sky: '#e0f0f2', ground: '#a9b08c', ambient: 1.06, haze: 6e-5, deep: '#07626f', shallow: '#5fcbbd', level: 0.92 },
  { p: 0.62, zenith: '#64afbe', horizon: '#f2ecd4', glow: '#ffe2ac', light: '#ffe5b8', sun: 3.26, sky: '#e4eeea', ground: '#bfae84', ambient: 1.18, haze: 8e-5, deep: '#086e7b', shallow: '#60c5b6', level: 0.92 },
  { p: 0.89, zenith: '#5b9aa8', horizon: '#f8deb0', glow: '#ffc46c', light: '#ffd596', sun: 3.47, sky: '#e6e2cf', ground: '#b99c6c', ambient: 1.18, haze: 9e-5, deep: '#0b5f6c', shallow: '#59b3a4', level: 0.8 },
  { p: 0.955, zenith: '#123c50', horizon: '#df9a63', glow: '#ffb257', light: '#ffb06a', sun: 0.8, sky: '#5c7c8a', ground: '#4a3a30', ambient: 0.42, haze: 1.1e-4, deep: '#0a3342', shallow: '#2d6a6f', level: 0.5 },
  { p: 1, zenith: '#0b2c3e', horizon: '#c97c50', glow: '#ff9f43', light: '#ff9d54', sun: 0.5, sky: '#486672', ground: '#3a2d26', ambient: 0.32, haze: 1.2e-4, deep: '#082a38', shallow: '#25585e', level: 0.42 },
]
const [a, b] = [new THREE.Color(), new THREE.Color()]

/** Menyetel seluruh cahaya untuk kemajuan p, dari pagi ke senja. */
export function setAir(p: number) {
  let i = 0
  while (i < LOOKS.length - 2 && p > LOOKS[i + 1].p) i++
  const [from, to] = [LOOKS[i], LOOKS[i + 1]]
  const t = clamp((p - from.p) / (to.p - from.p))
  const color = (out: THREE.Color, k: 'zenith' | 'horizon' | 'glow' | 'light' | 'sky' | 'ground' | 'deep' | 'shallow') => out.copy(a.set(from[k])).lerp(b.set(to[k]), t)
  const number = (k: 'sun' | 'ambient' | 'haze' | 'level') => from[k] + (to[k] - from[k]) * t
  color(air.uZenit.value, 'zenith')
  color(air.uKaki.value, 'horizon')
  color(air.uFajar.value, 'glow')
  color(air.uCahaya.value, 'light')
  color(water.uDalam.value, 'deep')
  color(water.uDangkal.value, 'shallow')
  color(lamp.sky, 'sky')
  color(lamp.ground, 'ground')
  lamp.ambient = number('ambient')
  lamp.sun = number('sun')
  water.uTerang.value = number('level')
  air.uRapat.value = number('haze')
  air.uArah.value.set(...sunAt(p))
  air.uTebal.value = 1 + 1.7 * ramp(p, 0.9, 0.955)
  air.uTembus.value = clamp((air.uArah.value.y - 0.03) / 0.1)
  // Kabut tipis tersingkap saat kamera naik ke udara (03) dan saat turun ke laut lepas (09).
  air.uTabir.value = 0.8 * ramp(p, 0.187, 0.209) * (1 - ramp(p, 0.212, 0.236)) + 0.5 * ramp(p, 0.9, 0.925) * (1 - ramp(p, 0.928, 0.955))
}

/** Menambah kabut bersama ke bahan bawaan three, dengan sisipan opsional. */
export function haze<M extends THREE.Material>(material: M, extra: { vertex?: string; vertexHead?: string; fragment?: string; fragmentHead?: string; normal?: string; uniforms?: Record<string, THREE.IUniform> } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, extra.uniforms)
    shader.vertexShader = `varying vec3 vDunia;\n${extra.vertexHead ?? ''}\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra.vertex ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 duniaIni = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          duniaIni = instanceMatrix * duniaIni;
        #endif
        vDunia = (modelMatrix * duniaIni).xyz;`)
    shader.fragmentShader = `varying vec3 vDunia;\n${AIR}\n${extra.fragmentHead ?? ''}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>\n${extra.fragment ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${extra.normal ?? ''}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = kabut(gl_FragColor.rgb, vDunia);')
  }
  material.customProgramCacheKey = () => JSON.stringify([extra.vertex, extra.fragment])
  return material
}

/** Derau berkala 256²: RG = kemiringan riak, B dan A = awan dan buih. */
export function noiseTexture() {
  const N = 256
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const waves = Array.from({ length: 34 }, () => {
    const [kx, ky] = [Math.round((rand() - 0.5) * 22), Math.round((rand() - 0.35) * 22)]
    return { kx, ky, phase: rand() * 6.283, a: 1 / Math.max(3, Math.hypot(kx, ky)) }
  })
  const grid = (cells: number) => {
    const g = Array.from({ length: cells * cells }, rand)
    return (x: number, y: number) => {
      const [u, v] = [(x / N) * cells, (y / N) * cells]
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const [s, t] = [u - i, v - j].map((k) => k * k * (3 - 2 * k))
      const at = (q: number, w: number) => g[(w % cells) * cells + (q % cells)]
      return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
    }
  }
  const octaves = [4, 9, 19, 41, 83].map(grid)
  const others = [6, 13, 29, 61].map(grid)
  const fbm = (list: typeof octaves, x: number, y: number) => list.reduce((sum, f, i) => sum + f(x, y) * 0.5 ** (i + 1), 0) / (1 - 0.5 ** list.length)
  const data = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let [dx, dy] = [0, 0]
      for (const w of waves) {
        const c = Math.cos(((x * w.kx + y * w.ky) / N) * 6.28319 + w.phase) * w.a
        dx += c * w.kx
        dy += c * w.ky
      }
      data.set([dx, dy].map((v) => clamp(127.5 + v * 11, 0, 255)).concat([fbm(octaves, x, y) * 255, fbm(others, x, y) * 255]), (y * N + x) * 4)
    }
  const texture = new THREE.DataTexture(data, N, N, THREE.RGBAFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
