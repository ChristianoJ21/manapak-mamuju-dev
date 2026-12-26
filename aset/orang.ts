// Dua anggota tanpa nama di dek, digambar dari belakang: satu membuka peta, satu memegang kamera.
// Tidak ada wajah yang dibuat. Jalankan: npm run aset:orang
import sharp from 'sharp'

const shade = `
  <linearGradient id="sisi" x1="0" x2="1"><stop offset="0" stop-color="#fff2d4" stop-opacity=".55"/><stop offset=".16" stop-color="#fff2d4" stop-opacity="0"/><stop offset=".6" stop-color="#04222d" stop-opacity="0"/><stop offset="1" stop-color="#04222d" stop-opacity=".42"/></linearGradient>
  <linearGradient id="turun" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#04222d" stop-opacity="0"/><stop offset="1" stop-color="#04222d" stop-opacity=".35"/></linearGradient>`

/** Bentuk yang sama digambar dua kali: warna dasar, lalu cahaya pagi dari kiri. */
const solid = (d: string, fill: string, light = 'sisi') => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#${light})"/>`
const limb = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff2d4" stroke-opacity=".28" stroke-width="${width * 0.24}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${-width * 0.28} -2)"/>`

const legs = (trousers: string, bend = 0) => `
  ${solid('M172 850q-14 26 6 28h52q10-4 6-30zM258 848q-6 30 6 32h54q16-4 2-30z', '#3b2a20')}
  ${solid(`M164 500q-6 90 2 170 4 90 4 186h62q8-100 12-186l6-120 8 118q6 90 ${8 + bend} 188h60q4-100-2-190 0-90-10-166z`, trousers)}
  <path d="M250 552q-4 90-14 296M176 700q24 8 60 0M262 704q26 8 54-2" fill="none" stroke="#04222d" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/>`

const vest = (color: string, dark: string) => `
  ${solid('M196 214q50-16 100 0 34 10 42 46 4 60-6 130-4 70 2 130-84 30-176 0 8-66 2-130-10-70-6-130 8-36 42-46z', color)}
  <path d="M170 400q78 14 154 0" fill="none" stroke="${dark}" stroke-width="7"/>
  <path d="M247 212v316" stroke="${dark}" stroke-width="4" stroke-opacity=".8"/>
  <path d="M168 460q80 16 164 0l1 22q-84 16-164 0z" fill="#fff9ec" fill-opacity=".82"/>`

const hat = (cx: number, cy: number, color: string, band: string) => `
  ${solid(`M${cx - 54} ${cy}q-4-70 54-72 60 2 56 72z`, color)}
  <path d="M${cx - 55} ${cy - 16}q56 16 112 0v18q-56 14-112 0z" fill="${band}"/>
  ${solid(`M${cx - 82} ${cy + 26}q10-32 30-34 52 14 106 0 20 4 30 36-82 26-166-2z`, color)}`

const mapReader = `
  ${legs('#33503f')}
  <g transform="rotate(-4 250 380)">
    <path d="M20 300l116-26 114 20 116-22 104 26-8 186-100-24-116 22-114-22-104 26z" fill="#fff6df"/>
    <path d="M136 274l6 186M366 272l-4 186" stroke="#bfae88" stroke-width="4"/>
    <path d="M20 300l116-26 6 186-104 26zM366 272l104 26-8 186-100-26z" fill="#5fb9ae" fill-opacity=".55"/>
    <path d="M88 282q18 40-4 74 22 34 6 116l52-12-6-186zM420 286q-22 44-4 82-20 40-6 110l-48-20 4-186z" fill="#7fa35e"/>
    <path d="M88 282q18 40-4 74 22 34 6 116M420 286q-22 44-4 82-20 40-6 110" fill="none" stroke="#fff6df" stroke-width="7"/>
  </g>
  ${limb('M182 262Q128 318 118 372L46 412', '#ead9b6', 44)}
  ${limb('M314 262Q366 318 378 366L446 396', '#ead9b6', 44)}
  <circle cx="40" cy="414" r="20" fill="#9a6644"/><circle cx="452" cy="396" r="20" fill="#8a5a3c"/>
  ${vest('#0b7681', '#07525e')}
  ${solid('M222 168h54v56q-28 16-54 0z', '#8f5d3d', 'turun')}
  ${solid('M204 92q2-50 46-50 48 2 46 54 2 74-46 88-46-12-46-92z', '#2a211d')}
  ${hat(250, 104, '#f0b445', '#c98a22')}`

const photographer = `
  ${legs('#4b3b2e', 14)}
  <path d="M316 104h68q8 0 8 8v54q0 8-8 8h-68z" fill="#1d2a30"/><path d="M334 90h32l6 16h-44z" fill="#1d2a30"/>
  <path d="M390 114h44q6 0 6 6v38q0 6-6 6h-44z" fill="#2c3d45"/><path d="M434 114h15v50h-15z" fill="#16242a"/>
  <path d="M320 110h64" stroke="#fff2d4" stroke-opacity=".5" stroke-width="4"/>
  ${limb('M184 262Q112 326 132 352L250 268 322 176', '#e9e2d2', 46)}
  <circle cx="324" cy="172" r="19" fill="#8a5a3c"/>
  ${limb('M312 262Q398 322 408 274L374 180', '#e9e2d2', 46)}
  <circle cx="371" cy="172" r="20" fill="#9a6644"/>
  ${solid('M224 150h54v74q-28 16-54 0z', '#8f5d3d', 'turun')}
  ${vest('#0b7681', '#07525e')}
  <path d="M226 214q-22 26-34 90M276 214q26 10 40 44" fill="none" stroke="#1d2a30" stroke-width="7"/>
  <path d="M298 112q16-8 16 12 0 20-16 18z" fill="#9a6644"/>
  ${solid('M202 104q2-58 50-58 50 2 50 60 0 42-18 62-32 12-62 0-20-22-20-64z', '#251d1a')}
  ${solid('M200 100q-2-62 52-62 54 4 52 62-50 18-104 0z', '#d9e4dc')}
  <path d="M232 92q20-22 40 0" fill="none" stroke="#8fa39a" stroke-width="5"/>
  ${solid('M300 82q34 0 48 14-22 10-46 8z', '#b9c9c0')}`

for (const [name, body] of [['peta', mapReader], ['kamera', photographer]]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 890" width="539" height="979"><defs>${shade}</defs>${body}</svg>`
  const { size } = await sharp(Buffer.from(svg)).webp({ quality: 86, alphaQuality: 90 }).toFile(`public/aset/orang-${name}.webp`)
  console.log(`orang-${name}.webp ${size} B`)
}
