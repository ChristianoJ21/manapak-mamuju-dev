// Laut: jala melingkar yang mengikuti kamera, gelombang yang sama dihitung di GLSL dan di sini untuk kapal.
import * as THREE from 'three'
import { WORLD } from '../geo/world.ts'
import { air, AIR, water } from './air.ts'

const WAVES = [[62, 47, 0.3], [36, 28, 0.19], [98, 17.5, 0.11], [14, 10.2, 0.06], [124, 6.4, 0.035]].map(([bearing, length, height]) => {
  const k = (2 * Math.PI) / length
  return { x: Math.sin((bearing * Math.PI) / 180) * k, z: -Math.cos((bearing * Math.PI) / 180) * k, w: Math.sqrt(9.81 * k), a: height, length }
})
export const seaHeight = (x: number, z: number, t: number) => WAVES.reduce((y, w) => y + w.a * Math.sin(w.x * x + w.z * z - w.w * t), 0)

const f = (n: number) => n.toFixed(5)
const each = (line: (w: (typeof WAVES)[number]) => string) => WAVES.map(line).join('\n')

export const shipUniforms = {
  uKapal: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // x, z, sin dan cos haluan
  uJejak: { value: [new THREE.Vector2(0, 1), new THREE.Vector2(0, 1)] }, // panjang jejak, skala
}

export function createSea(rings: number, sides: number, coast: THREE.Texture, satellite: THREE.Texture) {
  const g = new THREE.BufferGeometry()
  const position = [0, 0, 0]
  const index: number[] = []
  for (let r = 0; r < rings; r++) {
    const radius = 1.2 * (52000 / 1.2) ** (r / (rings - 1))
    for (let s = 0; s < sides; s++) {
      const a = ((s + (r % 2) / 2) / sides) * Math.PI * 2
      position.push(Math.cos(a) * radius, 0, Math.sin(a) * radius)
      const [here, next] = [1 + r * sides + s, 1 + r * sides + ((s + 1) % sides)]
      if (r === 0) index.push(0, next, here)
      else index.push(here - sides, next - sides, here, next - sides, next, here)
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  const spacing = f((Math.PI * 2) / sides)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...air,
      ...water,
      ...shipUniforms,
      uPusat: { value: new THREE.Vector2() },
      uPantai: { value: coast },
      uCitra: { value: satellite },
      uWilayah: { value: new THREE.Vector4(WORLD.minX, WORLD.minZ, 1 / (WORLD.maxX - WORLD.minX), 1 / (WORLD.maxZ - WORLD.minZ)) },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uPusat;
      uniform float uWaktu;
      varying vec3 vDunia;
      varying vec2 vDatar;
      void main() {
        vec2 x = position.xz + uPusat;
        float sel = length(position.xz) * ${spacing};
        vec3 o = vec3(x.x, 0., x.y);
        float a, k;
        ${each((w) => `a = ${f(w.x)} * x.x + ${f(w.z)} * x.y - ${f(w.w)} * uWaktu; k = ${f(w.a)} * smoothstep(${f(w.length * 0.34)}, ${f(w.length * 0.16)}, sel); o += k * vec3(${f((w.x / Math.hypot(w.x, w.z)) * 0.8)} * cos(a), sin(a), ${f((w.z / Math.hypot(w.x, w.z)) * 0.8)} * cos(a));`)}
        vDatar = x;
        vDunia = o;
        gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      uniform vec3 uDalam, uDangkal;
      uniform float uTerang;
      uniform sampler2D uPantai, uCitra;
      uniform vec4 uWilayah;
      uniform vec4 uKapal[2];
      uniform vec2 uJejak[2];
      varying vec3 vDunia;
      varying vec2 vDatar;
      // Buih di lambung dan jejak yang memanjang. n = derau halus, supaya tepinya pecah alami.
      float buihKapal(vec4 k, vec2 j, float n) {
        vec2 d = (vDatar - k.xy) / j.y;
        float a = d.x * k.z - d.y * k.w;
        float b = abs(d.x * k.w + d.y * k.z);
        float lambung = length(vec2(a / 13.4, b / 3.4));
        float tepi = smoothstep(1.28, .97, lambung) * (.35 + .65 * smoothstep(3., 11., a));
        float s = -a - 9.;
        float ekor = 0.;
        if (s > 0. && j.x > 1.) {
          float luruh = exp(-s / j.x) * smoothstep(0., 8., s);
          float lebar = 2.2 + s * .07;
          ekor = luruh * max(.85 * smoothstep(lebar, lebar * .3, b), .7 * smoothstep(1.1 + s * .02, 0., abs(b - 2.4 - s * .27)));
        }
        float kuat = max(tepi, ekor);
        return kuat * smoothstep(.62 - .42 * kuat, .78 - .28 * kuat, n);
      }
      void main() {
        vec3 v = cameraPosition - vDunia;
        float d = length(v);
        v /= d;
        vec2 lereng = vec2(0.);
        float a, tinggi = 0.;
        ${each((w) => `a = ${f(w.x)} * vDatar.x + ${f(w.z)} * vDatar.y - ${f(w.w)} * uWaktu; { float k = ${f(w.a)} * exp(-d / ${f(w.length * 46)}); lereng += k * cos(a) * vec2(${f(w.x)}, ${f(w.z)}); tinggi += k * sin(a); }`)}
        vec4 r1 = texture2D(uDerau, vDatar / 17. + uWaktu * vec2(.019, .012));
        vec4 r2 = texture2D(uDerau, vDatar.yx / 41. - uWaktu * vec2(.011, -.009));
        vec4 r3 = texture2D(uDerau, vDatar / 230. + uWaktu * vec2(.0016, .0011));
        vec4 r4 = texture2D(uDerau, vDatar.yx / 1900. + uWaktu * vec2(.0002, .0003));
        lereng += (r1.xy - .5) * .3 * exp(-d / 260.) + (r2.xy - .5) * .3 * exp(-d / 900.) + (r3.xy - .5) * .24 * exp(-d / 2600.) + (r4.xy - .5) * .04;
        vec3 n = normalize(vec3(-lereng.x, 1., -lereng.y));

        vec2 uv = vec2((vDatar.x - uWilayah.x) * uWilayah.z, 1. - (vDatar.y - uWilayah.y) * uWilayah.w);
        // Diambil di luar cabang supaya turunan teksturnya utuh di tepi petak.
        float contoh = texture2D(uPantai, uv).r;
        vec3 citra = texture2D(uCitra, uv).rgb;
        vec2 dalamPetak = smoothstep(vec2(0.), vec2(.012), uv) * smoothstep(vec2(1.), vec2(.988), uv);
        float dalam = mix(1., contoh, dalamPetak.x * dalamPetak.y);
        float pantai = dalam * dalam * 900.;
        float dangkal = exp(-pantai / 150.) * .85 + exp(-pantai / 26.) * .15;

        vec3 badan = mix(uDalam, uDangkal, clamp(dangkal + (r4.z - .5) * .12, 0., 1.));
        // Makin jauh dari pantai makin dalam dan gelap.
        badan *= uTerang * mix(1., .62, smoothstep(.35, 1., dalam)) * (1. + .16 * (r3.z - .5) + .16 * (r4.w - .5));
        // Terumbu dan gosong pasir yang sebenarnya, dibaca dari citra.
        float terumbu = smoothstep(.035, .2, citra.g) * dalamPetak.x * dalamPetak.y * smoothstep(1., .82, dalam);
        badan = mix(badan, (citra * vec3(.62, .95, .95) + uDangkal * .16) * uTerang, terumbu * .8);
        badan += uDangkal * uTerang * clamp(tinggi * .32, 0., .3) * exp(-d / 500.);

        float muka = max(dot(n, v), 0.);
        float pantul = .02 + .98 * pow(1. - muka, 5.) * mix(1., .5, smoothstep(40., 1800., d));
        vec3 r = reflect(-v, n);
        r.y = abs(r.y) + .015;
        vec3 warna = mix(badan, langit(normalize(r)), pantul);

        vec3 halus = normalize(vec3(n.x + (r1.y - .5) * .22 * exp(-d / 120.), n.y, n.z + (r1.x - .5) * .22 * exp(-d / 120.)));
        vec3 rk = reflect(-v, halus);
        rk.y = abs(rk.y) + .01;
        float kilau = pow(max(dot(normalize(rk), uArah), 0.), mix(900., 110., smoothstep(30., 3000., d)));
        warna += uCahaya * kilau * (.95 - .5 * smoothstep(300., 6000., d)) * smoothstep(-.02, .08, uArah.y);

        float serat = r1.w * .42 + texture2D(uDerau, vDatar / 5.3 + uWaktu * vec2(-.02, .03)).z * .34 + texture2D(uDerau, vDatar.yx / 2.1 - uWaktu * vec2(.03, .02)).w * .24;
        serat = mix(serat, .55, smoothstep(300., 2500., d));
        float sisir = pantai + (r2.z - .5) * 26.;
        float pecah = pow(fract(uWaktu * .045 + sisir / 34.), 7.) * smoothstep(74., 12., sisir) * smoothstep(.3, .62, serat);
        float tepi = smoothstep(17., 1., sisir) * smoothstep(.22, .6, serat + .25);
        float buih = max(max(pecah * .8, tepi * .92), max(buihKapal(uKapal[0], uJejak[0], serat), buihKapal(uKapal[1], uJejak[1], serat)));
        warna = mix(warna, vec3(.93, .97, .94) * (uTerang * .9 + .08) , clamp(buih, 0., 1.) * .92);

        gl_FragColor = vec4(kabut(warna, vDunia), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(g, material)
  mesh.frustumCulled = false
  return { mesh, follow: (x: number, z: number) => material.uniforms.uPusat.value.set(x, z) }
}

export function createSky() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: air,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vArah; void main() { vArah = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }',
      fragmentShader: /* glsl */ `
        ${AIR}
        varying vec3 vArah;
        void main() {
          vec3 d = normalize(vArah);
          vec3 c = langit(d);
          // Gumpalan awan dengan sisi terang menghadap matahari dan dasar kelabu.
          vec2 q = d.xz / (max(d.y, 0.) + .22) + uWaktu * .0009;
          vec2 arah = normalize(uArah.xz + 1e-4) * .035;
          float tebal = texture2D(uDerau, q * .055).z * .56 + texture2D(uDerau, q.yx * .16).w * .28 + texture2D(uDerau, q * .47).z * .16;
          float sisi = texture2D(uDerau, (q + arah) * .055).z * .56 + texture2D(uDerau, (q + arah).yx * .16).w * .28 + texture2D(uDerau, (q + arah) * .47).z * .16;
          float awan = smoothstep(.49, .61, tebal) * smoothstep(.02, .16, d.y);
          vec3 kapas = mix(uKaki, vec3(1.), .55) * mix(vec3(1.), uCahaya, .4) * clamp(.93 + (tebal - sisi) * 3.2 - smoothstep(.6, .85, tebal) * .16, .6, 1.12);
          c = mix(c, kapas, awan * .72);
          float m = max(dot(d, uArah), 0.);
          c += uCahaya * (pow(m, 26.) * .12 + pow(m, 260.) * .3 + smoothstep(.99984, .99991, m) * vec3(2.2, 1.9, 1.35));
          c = mix(c, langit(vec3(d.x, 0., d.z)), uTabir);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return mesh
}
