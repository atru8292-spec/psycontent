// Рендер карусели-пары в стилях без базы и без модели: npx tsx scripts/zh13-karusel-render.tsx папка файл.json номер стили [вариант]; файл: [{ raw: текст }]
import fs from 'fs'
// @ts-ignore
import { ImageResponse } from 'next/dist/compiled/@vercel/og/index.node.js'
import { renderSlide, W, H } from '../lib/carousel/slides'
import { fallbackLayout } from '../lib/carousel/layout'
import { parseCarouselText } from '../lib/carousel/parse'
import { resolvePalette } from '../lib/carousel/styles'
import { fontsFor } from '../lib/carousel/fonts'
import { paryNaSlaydy } from '../lib/generation/zh13/pishi'
import { ochistit13 } from '../lib/generation/zh13/tekst'
const img = (f: string) => fs.existsSync('public/carousel/' + f) ? `data:image/jpeg;base64,${fs.readFileSync('public/carousel/' + f).toString('base64')}` : null
async function main() {
  const out = process.argv[2], D = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), k = Number(process.argv[4] || 2)
  const { slides } = parseCarouselText(D[k].gotovo || ochistit13(paryNaSlaydy(D[k].raw)))
  fs.mkdirSync(out, { recursive: true })
  for (const style of process.argv[5].split(',') as any[]) {
    const fonts = await fontsFor(style), layout = fallbackLayout(slides, style).map(x => ({ ...x, accent: D[k].akc?.[x.n] || x.accent })), { pal } = resolvePalette(style, process.env.PAL ? JSON.parse(process.env.PAL) : null)
    for (const s of layout) {
      const el = renderSlide({ style, slide: s, total: layout.length, pal, handle: 'olga.psy', name: 'Ольга', about: 'Психолог', signature: true, fontPair: Number(process.env.SHRIFT || 0), opts: process.env.OPTS ? JSON.parse(process.env.OPTS) : undefined, avatar: null, kartinki: process.env.KART && s.n > Number(process.env.KART_S || 0) && s.n < layout.length ? { l: `data:image/jpeg;base64,${fs.readFileSync(process.env.KART.split(',')[(s.n - 1) % process.env.KART.split(',').length]).toString('base64')}`, r: null } : null, photos: (process.env.FOTO || '').split(',').filter(Boolean).map(f => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`), paper: img('paper.jpg'), chalk: img('doska.jpg'), variant: Number(process.argv[6] || 0), decor: 'none', long: layout.some((x: any) => (x.small || '').length > 160), all: layout } as any)
      fs.writeFileSync(`${out}/${style}-${s.n}.png`, Buffer.from(await new ImageResponse(el, { width: W, height: H, fonts: fonts as any }).arrayBuffer()))
    }
    console.log(style, layout.map(x => x.role).join())
  }
}
main().catch(e => { console.error(e); process.exit(1) })
