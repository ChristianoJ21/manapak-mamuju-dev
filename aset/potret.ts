// Memotret tokoh 3D dari public/aset/orang.glb menjadi gambar tembus pandang untuk halaman.
// Jalankan setelah aset:orang: npm run aset:potret
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

/** [berkas, tokoh, putaran dalam derajat]. 180 berarti terlihat dari belakang. */
const SHOTS: [file: string, name: string, turn: number][] = [['orang-kamera', 'kamera', 205], ['orang-gaya', 'gaya', -14]]
const HOST = 'http://potret.local'
const PAGE = `<!doctype html><canvas></canvas><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
const gl = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), alpha: true, antialias: true, preserveDrawingBuffer: true })
gl.setSize(1100, 2000, false)
gl.toneMapping = THREE.NeutralToneMapping
gl.shadowMap.enabled = true
const { scene: all } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/orang.glb')
const scene = new THREE.Scene()
const sun = new THREE.DirectionalLight('#ffe2b8', 3.4)
sun.position.set(-2.4, 3.6, 3)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 2.2, bottom: -1.2 })
sun.shadow.normalBias = 0.012
const rim = new THREE.DirectionalLight('#bfe6ee', 1.6)
rim.position.set(3, 2, -2.4)
scene.add(sun, rim, new THREE.HemisphereLight('#e6f3f5', '#b9a582', 1.9))
const camera = new THREE.PerspectiveCamera(20, 0.55, 0.1, 20)
camera.position.set(0, 1.15, 5.6)
camera.lookAt(0, 0.9, 0)
window.potret = (name, turn) => {
  const who = all.getObjectByName(name).clone()
  who.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
  const holder = new THREE.Group().add(who)
  holder.rotation.y = (turn * Math.PI) / 180
  scene.add(holder)
  gl.render(scene, camera)
  scene.remove(holder)
  return gl.domElement.toDataURL('image/png')
}
</script>`

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.route(`${HOST}/**`, (route) => {
  const path = new URL(route.request().url()).pathname
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: PAGE })
  if (path === '/orang.glb') return route.fulfill({ body: readFileSync('public/aset/orang.glb') })
  return path.startsWith('/three/') && !path.includes('..') ? route.fulfill({ contentType: 'text/javascript', body: readFileSync(`node_modules${path}`) }) : route.fulfill({ status: 404 })
})
await page.goto(HOST)
await page.waitForFunction('window.potret')
// Argumen mengganti daftar bawaan, untuk meninjau: node aset/potret.ts folder tokoh:putaran …
const [folder = 'public/aset', ...extra] = process.argv.slice(2)
const shots = extra.length ? extra.map((s): (typeof SHOTS)[number] => [s.replace(':', '_'), s.split(':')[0], +s.split(':')[1]]) : SHOTS
for (const [file, name, turn] of shots) {
  const png = await page.evaluate(([n, t]) => (window as any).potret(n, t), [name, turn] as const)
  const { width, height, size } = await sharp(Buffer.from(png.split(',')[1], 'base64')).trim({ threshold: 1 }).webp({ quality: 84, alphaQuality: 92 }).toFile(`${folder}/${file}.webp`)
  console.log(file, `${width}×${height}`, `${(size / 1024).toFixed(0)} KB`)
}
await browser.close()
