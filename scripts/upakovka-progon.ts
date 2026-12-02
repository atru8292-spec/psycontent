// Живой прогон упаковки без базы: тексты модели, сборка кругов и шапки, картинки в test/stories/png/progon-*.png
// npx tsx scripts/upakovka-progon.ts --yes (ключ OPENAI_API_KEY в окружении; около 1 ₽)
import fs from 'fs'
import path from 'path'
// @ts-ignore: внутренний модуль Next без типов
import { ImageResponse } from 'next/dist/compiled/@vercel/og/index.node.js'
import { napisatUpakovku } from '../lib/upakovka/upakovka-ai'
import { sobratTerapiyu, sobratObomne, sobratShapku, type Fakty } from '../lib/upakovka/sborka'
import { renderStory, SW, SH } from '../lib/stories/render'
import { fontsFor } from '../lib/carousel/fonts'

if (!process.argv.includes('--yes')) { console.log('один психолог, около 1 ₽; запуск с --yes'); process.exit(0) }
const bol = 'Для тех, кто постоянно ждет неприятностей и не может расслабиться'
const grani = ['Тревога и накручивание', 'Панические атаки', 'Страх ошибиться', 'Контроль и неопределенность', 'Тревога о здоровье', 'Мысли перед сном и бессонница']
const fakty: Fakty = { imya: 'Анна', metod: 'разбираемся, откуда берется тревога, и пробуем по чуть-чуть жить с ней иначе, через маленькие шаги', stazh: '5-10', obrazovanie: 'Клинический психолог, МГУ, обучение КПТ', gde: 'online', dlit: 50, cena: 4000, otmena: '24', znakomstvo: true, skolko: '10-20' }
;(async () => {
  const t0 = Date.now()
  const t = await napisatUpakovku({ bol, grani, metod: fakty.metod, profile: { klienty: { groups: ['trevoga'], age: ['25-35'], gender: 'В основном женщины', format: [] } }, userId: '', knownNames: ['Анна'] })
  console.log(`тексты за ${Date.now() - t0} мс:`, JSON.stringify(t, null, 1))
  if (!t) return
  const zapis = { kak: 'direct' as const }
  console.log('шапка:', JSON.stringify(sobratShapku(fakty, t, zapis), null, 1))
  const out = path.join(process.cwd(), 'test', 'stories', 'png'); fs.mkdirSync(out, { recursive: true })
  const fonts = await fontsFor('t_zametki')
  for (const [kod, st] of [['terapiya', sobratTerapiyu(fakty, t, bol, zapis)], ['obomne', sobratObomne(fakty, t)]] as const) {
    for (let i = 0; i < st.length; i++) {
      const el = renderStory({ story: st[i], nomer: i + 1, vsego: st.length, krug: kod === 'terapiya' ? 'Терапия' : 'Обо мне', style: 't_zametki', data: '2 декабря', imya: 'Анна' })
      fs.writeFileSync(path.join(out, `progon-${kod}-${i + 1}.png`), Buffer.from(await new ImageResponse(el, { width: SW, height: SH, fonts }).arrayBuffer()))
    }
    console.log(kod, st.length, 'сторис')
  }
})()
