'use client'
// Kanvas persisten di belakang HTML: medan, laut, langit, dua kapal. Dimuat dinamis di klien.
import { Canvas, useLoader, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Village } from '@/lib/content/public.ts'
import { air, noiseTexture, setAir } from '@/lib/scene/air.ts'
import { createSea, createSky } from '@/lib/scene/sea.ts'
import { createMaterials, disposeAll, dressLayer, dressCrew, dressShip, skyLight, type Materials, type Quality, type Stage } from '@/lib/scene/stage.ts'
import { CHAPTERS } from '@/lib/story/chapters.ts'
import { LAYERS, type Vec3 } from '@/lib/story/path.ts'
import manifest from '@/public/geo/manifest.json'
import { SceneDirector } from './SceneDirector'

const meshopt = (loader: GLTFLoader) => void loader.setMeshoptDecoder(MeshoptDecoder)
const fileOf = (id: string) => manifest.lapisan.find((l) => l.id === id)?.file
const centres = Object.fromEntries(Object.entries(manifest.desa).map(([k, d]) => [k, [d.pusat[0], 40, d.pusat[1]]])) as Record<Village, Vec3>
const SHIP = '/aset/pinisi.glb'
const COVER = ['/geo/pantai.webp', '/geo/citra.webp']
const CREW = '/aset/orang.glb'
/** Letak di dek dan arah hadap terhadap haluan (+X). */
const ON_DECK: [name: string, at: Vec3, heading: number][] = [['peta', [2.9, 2.24, -1.5], 1.45], ['kamera', [4.3, 2.4, -2.2], 1.95], ['gaya', [3.3, 2.27, -0.55], 0]]

/** Zona bab ini dan bab berikutnya. Yang tidak tercatat di manifest tidak dimuat. */
const needed = (chapter: number) =>
  Object.entries(LAYERS)
    .filter(([id, [from, to]]) => fileOf(id) && from < (CHAPTERS[chapter + 2]?.from ?? 1) && to > CHAPTERS[chapter].from)
    .map(([id]) => id)

function Layer({ id, stage, materials, quality }: { id: string; stage: Stage; materials: Materials; quality: Quality }) {
  const { scene } = useLoader(GLTFLoader, fileOf(id)!, meshopt)
  const object = useMemo(() => dressLayer(id, scene.clone(), materials, quality), [id, scene, materials, quality])
  const { gl, scene: world, camera } = useThree()
  useEffect(() => {
    // Shader disusun di latar belakang; tanpa ini gulir membeku saat zona pertama kali digambar.
    let alive = true
    object.visible = false
    gl.compileAsync(object, camera, world).then(() => alive && stage.layers.set(id, object))
    return () => {
      alive = false
      stage.layers.delete(id)
    }
  }, [id, object, stage, gl, world, camera])
  return <primitive object={object} />
}

function Ships({ stage }: { stage: Stage }) {
  const { scene } = useLoader(GLTFLoader, SHIP, meshopt)
  const { scene: people } = useLoader(GLTFLoader, CREW, meshopt)
  const [pair, crew] = useMemo(() => {
    const first = dressShip(scene.clone())
    const second = first.clone()
    const list = ON_DECK.map(([name, at, heading]) => dressCrew(people, name, at, heading))
    dressShip(people) // satu bahan untuk ketiganya
    first.add(...list)
    return [[first, second], list]
  }, [scene, people])
  useEffect(() => {
    stage.ships = pair
    stage.crew = crew
    pair[1].getObjectByName('meja')?.traverse((o) => void (o.visible = false))
  }, [pair, crew, stage])
  return pair.map((o, i) => <primitive key={i} object={o} />)
}

type WorldProps = { chapter: number; quality: Quality; onReady: () => void; onSlow: () => void }
function World({ chapter, quality, onReady, onSlow, onBusy }: WorldProps & { onBusy: () => void }) {
  const [coast, satellite] = useLoader(THREE.TextureLoader, COVER)
  const stage = useMemo<Stage>(() => ({ layers: new Map(), ships: [], crew: [] }), [])
  const sky = useMemo(createSky, [])
  const materials = useMemo(() => {
    satellite.colorSpace = THREE.SRGBColorSpace
    satellite.anisotropy = 8
    air.uDerau.value = noiseTexture()
    return createMaterials(satellite)
  }, [satellite])
  const sea = useMemo(() => (quality === 'tinggi' ? createSea(190, 220, coast, satellite) : createSea(120, 120, coast, satellite)), [coast, satellite, quality])
  const lights = useMemo(() => {
    const sun = new THREE.DirectionalLight()
    sun.castShadow = quality === 'tinggi'
    sun.shadow.mapSize.set(2048, 2048)
    return { sun, hemi: new THREE.HemisphereLight() }
  }, [quality])
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    setAir(0.12)
    const light = skyLight(gl, sky)
    scene.environment = light.texture
    return () => {
      scene.environment = null
      light.dispose()
    }
  }, [gl, scene, sky])
  // Shader rumah, pohon dan jalan disusun selagi pembaca masih di beranda, sebelum berkas zonanya diunduh.
  useEffect(() => {
    const shape = new THREE.PlaneGeometry()
    shape.deleteAttribute('uv')
    const painted = shape.clone().setAttribute('color', shape.attributes.normal)
    const many = (m: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(shape, m, 1)
      mesh.setColorAt(0, new THREE.Color())
      return mesh
    }
    const samples = new THREE.Group().add(new THREE.Mesh(painted, materials.plain), many(materials.flat), many(materials.thin), many(materials.leaf))
    samples.traverse((o) => void (o.receiveShadow = true))
    const timer = setTimeout(() => gl.compileAsync(samples, camera, scene), 300)
    return () => clearTimeout(timer)
  }, [gl, scene, camera, materials, lights])
  // Kualitas berganti: ombak dan lampu lama dilepas dari GPU.
  useEffect(() => () => (sea.mesh.geometry.dispose(), (sea.mesh.material as THREE.Material).dispose()), [sea])
  useEffect(() => () => lights.sun.dispose(), [lights])
  const first = useRef(needed(chapter)).current
  const loaded = useRef(new Set(first))
  for (const id of needed(chapter)) loaded.current.add(id)

  return (
    <>
      <primitive object={sky} />
      <primitive object={sea.mesh} />
      <primitive object={lights.hemi} />
      <primitive object={lights.sun} />
      <primitive object={lights.sun.target} />
      <Ships stage={stage} />
      {/* Zona pertama ikut ditunggu sebelum poster larut. Zona berikutnya menyusul tanpa menahan adegan. */}
      {[...loaded.current].map((id) => {
        const layer = <Layer key={id} id={id} stage={stage} materials={materials} quality={quality} />
        return first.includes(id) ? layer : <Suspense key={id} fallback={null}>{layer}</Suspense>
      })}
      <SceneDirector stage={stage} sea={sea} {...lights} centres={centres} quality={quality} onSlow={onSlow} onBusy={onBusy} />
      <Ready onReady={onReady} />
    </>
  )
}

/** Menunggu shader siap, supaya bingkai pertama tidak tersendat saat poster larut. */
function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let alive = true
    gl.compileAsync(scene, camera).then(() => requestAnimationFrame(() => requestAnimationFrame(() => alive && onReady())))
    return () => void (alive = false)
  }, [gl, scene, camera, onReady])
  return null
}

function Cleanup({ onLost }: { onLost: () => void }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault()
      onLost()
    }
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', lost)
      disposeAll(scene)
      useLoader.clear(GLTFLoader, [SHIP, CREW, ...manifest.lapisan.map((l) => l.file)])
      useLoader.clear(THREE.TextureLoader, COVER)
    }
  }, [gl, scene, onLost])
  return null
}

/** Kerapatan piksel mengikuti luas layar: ponsel digambar rapat, monitor besar tidak membebani GPU. */
const BUDGET: Record<Quality, number> = { tinggi: 4.1e6, rendah: 1.5e6 }
const density = (quality: Quality) => Math.max(1, Math.min(devicePixelRatio, 2.5, Math.sqrt(BUDGET[quality] / (innerWidth * innerHeight))))

export default function GeoScene({ paused, onLost, ...world }: WorldProps & { paused: boolean; onLost: () => void }) {
  const [sharpness, setSharpness] = useState(1)
  const soften = useCallback(() => setSharpness((s) => s * 0.8), [])
  return (
    <Canvas
      aria-hidden
      frameloop={paused ? 'never' : 'always'}
      dpr={Math.max(1, density(world.quality) * sharpness)}
      shadows={{ type: THREE.PCFShadowMap, autoUpdate: false }}
      onCreated={({ gl }) => void (gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production')}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      camera={{ manual: true } as never}
    >
      <Cleanup onLost={onLost} />
      <Suspense fallback={null}>
        <World {...world} onBusy={soften} />
      </Suspense>
    </Canvas>
  )
}
