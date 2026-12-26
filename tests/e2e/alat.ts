import { expect, type Page } from '@playwright/test'
import sharp from 'sharp'

/** Safari di macOS melewati tautan kecuali dengan Option+Tab. */
export const tabKey = (page: Page) => (page.context().browser()!.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab')

/** Menekan Tab sampai fokus tiba di elemen yang dicari, seperti pengguna papan ketik. */
export async function tabTo(page: Page, selector: string, limit = 60) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press(tabKey(page))
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return
  }
  throw new Error(`Fokus tidak pernah tiba di ${selector}`)
}
export const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
export const ready = (page: Page) => expect(page.locator('.cerita')).toHaveAttribute('data-renderer', 'ringan')

const luminance = (rgb: ArrayLike<number>) => {
  const [r, g, b] = [0, 1, 2].map((i) => ((rgb[i] / 255) <= 0.04045 ? rgb[i] / 255 / 12.92 : ((rgb[i] / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Kontras setiap baris teks yang terlihat terhadap piksel di belakangnya: nilai yang dicapai 95% piksel. */
export async function measureContrast(page: Page, selector: string) {
  const lines = await page.evaluate((s) => {
    const out: { text: string; color: number[]; need: number; x: number; y: number; w: number; h: number }[] = []
    const nav = document.querySelector('.kepala')!.getBoundingClientRect().bottom
    for (const root of document.querySelectorAll(s)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const [node, el] = [walker.currentNode, walker.currentNode.parentElement!]
        if (!node.textContent!.trim() || !el.checkVisibility({ visibilityProperty: true })) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const style = getComputedStyle(el)
        const size = parseFloat(style.fontSize)
        const need = size >= 24 || (size >= 18.66 && +style.fontWeight >= 700) ? 3 : 4.5
        for (const r of range.getClientRects())
          if (r.width > 6 && r.top >= nav && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)
            out.push({ text: node.textContent!.trim().slice(0, 40), color: style.color.match(/[\d.]+/g)!.map(Number), need, x: r.x, y: r.y, w: r.width, h: r.height })
      }
    }
    return out
  }, selector)
  const hide = await page.addStyleTag({ content: `:is(${selector}), :is(${selector}) * { color: transparent !important; text-decoration-color: transparent !important; }` })
  const { data, info } = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  await hide.evaluate((el) => (el as Element).remove())
  return lines.map(({ text, color, need, x, y, w, h }) => {
    const ink = luminance(color)
    const ratios: number[] = []
    for (let j = Math.ceil(y); j < y + h - 1; j++)
      for (let i = Math.ceil(x); i < x + w - 1; i++) {
        const back = luminance(data.subarray((j * info.width + i) * 3))
        ratios.push((Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05))
      }
    ratios.sort((a, b) => a - b)
    return { text, need, ratio: +ratios[Math.floor(ratios.length * 0.05)].toFixed(2) }
  })
}
