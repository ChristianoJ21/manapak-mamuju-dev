'use client'
// Satu-satunya pengendali gulir: ScrollTrigger membaca posisi, modul ini mengubahnya menjadi kemajuan cerita.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isPlainClick, markUrl, pushUrl, rememberPlace, replaceUrl, saved } from '../riwayat.ts'
import { chapterAt, chapterIndex, CHAPTERS, progressToScroll, scrollToProgress, type ChapterId } from './chapters.ts'
import { journey } from './journey.ts'
import { ramp, WIDE } from './path.ts'

gsap.registerPlugin(ScrollTrigger)
const urlOf = (id: string) => (id === 'beranda' ? '/' : `/#${id}`)

export function useJourney(root: React.RefObject<HTMLElement | null>, animated: boolean) {
  const [chapter, setChapter] = useState(0)
  const [covered, setCovered] = useState(false)
  const jump = useRef<(id: ChapterId, how?: { push?: boolean; smooth?: boolean }) => void>(() => {})
  const motion = useRef(animated)
  motion.current = animated

  useEffect(() => {
    const el = root.current!
    const sections = CHAPTERS.map((c) => document.getElementById(c.id)!)
    // Layar tim sampai akhir bagian kertas menutup kanvas sepenuhnya, jadi render bisa berhenti.
    const sail = el.querySelector('[data-menutup]')!
    const paper = sail.closest('.kertas')!
    const follow = gsap.quickTo(journey, 'p', { duration: 0.35, ease: 'power3.out' })
    let tops: number[] = []
    let end = 1
    let target = 0
    let width = window.innerWidth
    let current = 0
    // Tujuan perpindahan terakhir. Dipegang sampai pembaca bertindak sendiri, karena huruf, gambar atau peta
    // yang datang belakangan bisa mendorong bab ke bawah dan tidak semua Safari menahan posisi gulir.
    let pinned: number | null = null
    let measuring = false // GSAP menggulir sebentar ke nol saat mengukur ulang; itu bukan pembaca
    const nextState = history.state
    history.scrollRestoration = 'manual'

    // Layar lebar: teks di atas adegan muncul saat kamera tiba dan larut sebelum kamera pergi.
    const texts = [...el.querySelectorAll<HTMLElement>('.bab > .isi')]
    const floating = texts.filter((t) => !t.closest('[data-latar="layar"]'))
    const wide = matchMedia(WIDE)
    const over = new Map<HTMLElement, number>() // tinggi teks yang melebihi layar
    let nav = 0
    const dissolve = () => {
      const fading = wide.matches && motion.current
      // Semua posisi dibaca sebelum ada gaya yang ditulis, supaya tata letak dihitung sekali saja.
      const at = fading ? floating.map((text) => text.getBoundingClientRect().top) : []
      floating.forEach((text, i) => {
        let shown = 1
        if (fading) {
          const top = at[i]
          const [coming, going] = [top - nav, nav - over.get(text)! - top].map((px) => px / window.innerHeight)
          shown = coming > 0 ? 1 - ramp(coming, 0.08, 0.42) : 1 - ramp(going, 0.02, 0.2)
        }
        text.style.opacity = shown < 1 ? shown.toFixed(3) : ''
        text.style.pointerEvents = shown < 0.05 ? 'none' : ''
      })
    }

    const measure = () => {
      nav = document.querySelector<HTMLElement>('.kepala')!.offsetHeight
      for (const text of texts) {
        over.set(text, Math.max(0, text.offsetHeight + nav - window.innerHeight))
        text.style.setProperty('--lebih', `${over.get(text)}px`)
      }
      tops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY)
      end = document.documentElement.scrollHeight - window.innerHeight
    }
    const update = (instant = false) => {
      // Lebar baru saja berganti: posisi gulir peramban belum berarti sampai onRefresh memulihkannya.
      if (measuring || window.innerWidth !== width) return
      if (pinned !== null && Math.abs(window.scrollY - progressToScroll(pinned, tops, end)) > 2) pinned = null
      target = scrollToProgress(window.scrollY, tops, end)
      if (instant || !motion.current) {
        follow.tween.pause()
        journey.p = target
      } else follow(target)
      const next = chapterAt(target)
      if (next !== current) setChapter((current = next))
      setCovered(sail.getBoundingClientRect().top <= -60 && paper.getBoundingClientRect().bottom >= window.innerHeight)
      dissolve()
    }
    const scrollTo = (y: number, smooth = false) => window.scrollTo({ top: y, behavior: smooth && motion.current ? 'smooth' : 'instant' })
    let landing = 0
    // Alamat yang sudah diurus di sini. Bila berbeda, peramban sedang berpindah dan popstate belum selesai diurus.
    let here = location.href
    const move = (p: number, instant = false) => {
      // Perpindahan terbaru yang berlaku: pendaratan sebelumnya yang masih menunggu dibatalkan.
      clearTimeout(landing)
      delete el.dataset.beralih
      const land = () => {
        measure() // tata letak bisa berubah selama menunggu
        scrollTo(progressToScroll((pinned = p), tops, end))
        update(true)
      }
      if (instant || !motion.current || Math.abs(window.scrollY - progressToScroll(p, tops, end)) < 2) return land()
      // Pindah bab yang jauh: larut singkat, bukan terbang melewati semua bab.
      el.dataset.beralih = ''
      landing = window.setTimeout(() => {
        land()
        requestAnimationFrame(() => requestAnimationFrame(() => delete el.dataset.beralih))
      }, 180)
    }
    const focusTitle = (id: string) => document.getElementById(`judul-${id}`)?.focus({ preventScroll: true })

    jump.current = (id, { push = true, smooth = false } = {}) => {
      if (window.innerWidth !== width) onRefresh()
      const i = chapterIndex(id)
      if (push) {
        replaceUrl()
        pushUrl(urlOf(id), { sceneId: id, progress: CHAPTERS[i].from, scrollY: Math.round(tops[i]) })
        here = location.href
      }
      smooth && motion.current ? scrollTo(tops[i], true) : move(CHAPTERS[i].from)
      focusTitle(id)
    }
    rememberPlace(() => ({ sceneId: CHAPTERS[chapterAt(target)].id, progress: +target.toFixed(5) }))

    const restore = (instant = false) => {
      if (window.innerWidth !== width) onRefresh()
      const state = saved()
      const hash = chapterIndex(location.hash.slice(1))
      if (state.progress !== undefined) move(state.progress, instant)
      else if (hash >= 0) {
        move(CHAPTERS[hash].from, instant)
        focusTitle(CHAPTERS[hash].id)
      }
    }
    function onRefresh() {
      measuring = false
      const [before, was] = [pinned ?? target, width]
      measure()
      width = window.innerWidth
      // Lebar berubah: bab dan kemajuan relatif dipertahankan, bukan angka pikselnya.
      if (was !== width || pinned !== null) scrollTo(progressToScroll(before, tops, end))
      update(was !== width)
    }
    measure() // lebih dahulu: ScrollTrigger langsung memanggil onUpdate bila halaman dibuka lewat hash
    const trigger = ScrollTrigger.create({ trigger: el, start: 0, end: 'max', onUpdate: () => update(), onRefresh })
    const onRefreshInit = () => void (measuring = true)
    ScrollTrigger.addEventListener('refreshInit', onRefreshInit)
    ScrollTrigger.config({ ignoreMobileResize: true })
    const observer = new ResizeObserver(() => ScrollTrigger.refresh())
    observer.observe(el)

    // Penanda pasif: satu replaceState setelah gulir berhenti, tidak menambah riwayat.
    const settle = () => {
      if (location.pathname !== '/' || saved().panel || el.dataset.beralih !== undefined) return
      if (location.href === here) markUrl(urlOf(CHAPTERS[chapterAt(target)].id), nextState)
      here = location.href
    }
    ScrollTrigger.addEventListener('scrollEnd', settle)

    // Setelah tugas ini selesai, karena peramban memindahkan gulir dan fokus sesudah popstate bila hash diketik.
    const onPop = () => {
      here = ''
      setTimeout(() => {
        here = location.href
        if (location.pathname === '/' && !saved().panel) restore()
      })
    }
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]')
      if (!link || !isPlainClick(e) || link.dataset.panel !== undefined) return
      const url = new URL(link.href)
      const id = url.hash.slice(1) || 'beranda'
      if (url.origin !== location.origin || url.pathname !== '/' || chapterIndex(id) < 0) return
      e.preventDefault()
      jump.current(id as ChapterId, { smooth: link.dataset.halus !== undefined })
    }
    const listening = new AbortController()
    const { signal } = listening
    window.addEventListener('popstate', onPop, { signal })
    document.addEventListener('click', onClick, { signal })
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => void (pinned = null), { signal })
    restore(true)
    update(true)
    document.fonts.ready.then(() => ScrollTrigger.refresh())

    return () => {
      clearTimeout(landing)
      trigger.kill()
      follow.tween.kill()
      observer.disconnect()
      ScrollTrigger.removeEventListener('scrollEnd', settle)
      ScrollTrigger.removeEventListener('refreshInit', onRefreshInit)
      listening.abort()
      history.scrollRestoration = 'auto'
      journey.p = 0
    }
  }, [root])

  useEffect(() => {
    const id = CHAPTERS[chapter].id
    for (const a of document.querySelectorAll('[data-nav]')) a.getAttribute('data-nav') === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
  }, [chapter])

  return { chapter, covered, goTo: useCallback<(typeof jump)['current']>((id, how) => jump.current(id, how), []) }
}
