// Образцы сторис «Актуального» и обложек без модели и без базы: npx tsx scripts/render-stories-samples.tsx
// Результат: test/stories/png (папка в .gitignore вместе с test/karuseli/png)
import fs from 'fs'
import path from 'path'
// @ts-ignore: внутренний модуль Next без типов
import { ImageResponse } from 'next/dist/compiled/@vercel/og/index.node.js'
import { renderStory, renderCover, SW, SH, COVER, IKONY, type Story } from '../lib/stories/render'
import { fontsFor } from '../lib/carousel/fonts'
import type { TemplateStyle } from '../lib/carousel/styles'

const KRUG: Story[] = [
  { rol: 'oblozhka', zag: 'Терапия со мной', podpis: 'Для тех, кто постоянно ждет неприятностей и не может расслабиться' },
  { rol: 'spisok', zag: 'С чем приходят', punkty: ['«Прокручиваю разговор весь вечер»', '«Проверяю работу по пять раз»', '«Не могу уснуть, пока не решу все в голове»', '«Боюсь, что со мной что-то не так»'] },
  { rol: 'shagi', zag: 'Первая встреча', punkty: ['Знакомимся и говорим, что беспокоит', 'Я задаю вопросы, вы отвечаете в своем темпе', 'Решаем, как будем работать дальше'], plashka: 'Запрос формулировать не нужно, разберемся вместе' },
  { rol: 'fakt', zag: 'Сколько встреч', cifra: '10-20', podpis: 'Обычно столько, но у всех по-разному. Обсудим на первой встрече' },
  { rol: 'pravila', zag: 'Правила', punkty: ['Отмена или перенос за 24 часа', 'Оплата перед сессией', 'Первая встреча-знакомство бесплатно, 20 минут'] },
  { rol: 'cena', zag: 'Стоимость', cifra: '4 000 ₽', podpis: '50 минут, онлайн по видеосвязи' },
  { rol: 'deystvie', zag: 'Напиши в директ слово «встреча»', tekst: 'Отвечу сама и предложу время' },
]
const VIDY: { style: TemplateStyle; colors?: any; imya: string }[] = [
  { style: 't_redakciya', imya: 'redakciya' },
  { style: 't_zametki', imya: 'zametki' },
  { style: 't_vozduh', colors: { bg: '#F5EFE4', text: '#3B2A22', accent: '#33472B' }, imya: 'vozduh' },
]
async function main() {
  const out = path.join(process.cwd(), 'test', 'stories', 'png')
  fs.mkdirSync(out, { recursive: true })
  for (const v of VIDY) {
    const fonts = await fontsFor(v.style)
    for (let i = 0; i < KRUG.length; i++) {
      const el = renderStory({ story: KRUG[i], nomer: i + 1, vsego: KRUG.length, krug: 'Терапия', style: v.style, colors: v.colors, data: '2 декабря', imya: 'Анна' })
      const buf = Buffer.from(await new ImageResponse(el, { width: SW, height: SH, fonts }).arrayBuffer())
      fs.writeFileSync(path.join(out, `${v.imya}-${i + 1}.png`), buf)
    }
    for (const ik of IKONY) {
      const el = renderCover({ ikona: ik.kod, style: v.style, colors: v.colors, bukva: 'А' })
      fs.writeFileSync(path.join(out, `${v.imya}-cover-${ik.kod}.png`), Buffer.from(await new ImageResponse(el, { width: COVER, height: COVER, fonts }).arrayBuffer()))
    }
    console.log('ok', v.imya)
  }
}
main().catch(e => { console.error(e); process.exit(1) })
