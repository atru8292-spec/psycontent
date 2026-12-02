// Обложки стилей для ленты «Стиль каруселей» в «Настройках» (ревью 02.12: 14 живых превью на каждое открытие
// «Настроек» грузили сервер, где рядом Razbor). Рисуются один раз, без имени, ника и фото: у всех одинаковые.
// Запуск: npx tsx scripts/carousel-stili-png.ts -> public/carousel/stili/<стиль>.webp (168x224, 2x для 84x112)
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { TEMPLATE_STYLES } from '../lib/carousel/styles'
import { loadImages, renderPng, type Branding } from '../lib/carousel/server'

const COVER = 'Почему мы откладываем самое важное'
const branding: Branding = {
  about: '', handle: '', name: '', avatarPath: null, photoPaths: [], palette: null, decor: 'none', fullName: '',
  aboutSet: false, nameSet: false, myDesign: null, canSaveMine: false, tone: { intensity: null, profanity: null },
}

;(async () => {
  const out = path.join(process.cwd(), 'public', 'carousel', 'stili')
  fs.mkdirSync(out, { recursive: true })
  for (const style of TEMPLATE_STYLES) {
    const images = await loadImages(null as any, branding, style)
    const png = await renderPng({ style, slide: { n: 1, role: 'cover', big: COVER, small: '', accent: null, photo: false }, total: 7, colors: null, variant: 0, decor: 'none', branding, images })
    const f = path.join(out, `${style}.webp`)
    await sharp(Buffer.from(png)).resize(168, 224).webp({ quality: 82 }).toFile(f)
    console.log(style, (fs.statSync(f).size / 1024).toFixed(1) + ' КБ')
  }
})()
