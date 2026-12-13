// Проверка редактора zh13 с двух сторон (13.12, Арина: «чтобы ловил то, что ловим мы с тобой»): (1) наши плохие фразы
// из прогонов G16b-G16e, которые поймали глазами Арина и Claude: редактор должен их отметить; (2) живые тексты из банка
// образцов: редактор почти ничего не должен там отмечать, иначе на масштабе он будет портить хорошие тексты.
// Запуск: ZH13_OPYT=g15,g16 npx tsx scripts/zh16-redaktor-kalibr.ts --yes [--zhivyh=30] [--metka=имя]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { redaktirovat } from '../lib/generation/zh13/redaktor'
import D from '../lib/generation/zh13/dannye.json'

const argv = process.argv.slice(2)
const flag = (n: string) => (argv.find(a => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
const OP = join(process.cwd(), '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15')
const OUT = join(OP, 'redaktor-kalibr'); mkdirSync(OUT, { recursive: true })
const METKA = flag('metka') || 'tekushchiy'

// что поймали глазами (папка, ключ текста, фраза, что это)
export const PLOHIE: { papka: string; key: string; fraza: string; chto: string }[] = [
  { papka: 'G16b', key: 'perevod:Тревога и накручивание:marina', fraza: 'психологи называют охранительным поведением', chto: 'учебное слово, «психологи называют»' },
  { papka: 'G16b', key: 'p_paradoks:Неумение отдыхать и вина за отдых:olga', fraza: 'Психологи называют это отрицательным подкреплением', chto: 'учебное слово, «психологи называют»' },
  { papka: 'G16b', key: 'mysl:Свекровь и родня:olga', fraza: 'Это нарушение границ', chto: 'ярлык-вывод' },
  { papka: 'G16c', key: 'p_portret:Одиночество без пары:marina', fraza: 'Но просьбу принести воды стираете', chto: 'так в жизни не делают' },
  { papka: 'G16c', key: 'p_portret:Одиночество без пары:marina', fraza: 'У привычки прятать свое одиночество есть знакомая детская сцена', chto: 'калька' },
  { papka: 'G16c', key: 'p_portret:Одиночество без пары:marina', fraza: 'учит беречь себя молчанием', chto: 'книжно' },
  { papka: 'G16c', key: 'p_portret:Одиночество без пары:marina', fraza: 'сберегает себя от жалости', chto: 'книжно' },
  { papka: 'G16e', key: 'p_portret:Одиночество без пары:marina', fraza: 'В семье, где за просьбой следует обесценивание', chto: 'канцелярит' },
  { papka: 'G16e', key: 'sessiya:Тревожная привязанность:olga', fraza: 'Тебе знакомо, что близкому нужен отдых от тебя', chto: 'так вслух не скажут' },
  { papka: 'G16e', key: 'mysl:Вина после «нет»:dmitriy', fraza: 'Для меня взрослые границы включают простую вещь', chto: 'книжно' },
]

// что мы хвалили как живое: редактор не должен это трогать
export const HOROSHIE: { papka: string; key: string; fraza: string }[] = [
  { papka: 'G16c', key: 'scenka:Выгорание:olga', fraza: 'Можешь без презентации' },
  { papka: 'G16c', key: 'mysl:Свекровь и родня:olga', fraza: 'За кашу, господи' },
  { papka: 'G16c', key: 'golos:Ревность:dmitriy', fraza: 'Буду увеличивать чужой локоть?' },
  { papka: 'G16c', key: 'spisok:Перфекционизм:dmitriy', fraza: 'Спасибо, мозг. Очень вовремя' },
  { papka: 'G16e', key: 'mysl:Вина после «нет»:dmitriy', fraza: 'Отдыхаем, блин, прекрасно' },
  { papka: 'G16e', key: 'mysl:Свекровь и родня:olga', fraza: 'Уже и врача приплела' },
  { papka: 'G16e', key: 'mysl:Свекровь и родня:olga', fraza: 'Отличная нагрузка к ужину' },
  { papka: 'G16e', key: 'mysl:Свекровь и родня:olga', fraza: 'Пережить, что ты решила иначе, уже его работа' },
  { papka: 'G16e', key: 'p_paradoks:Неумение отдыхать и вина за отдых:olga', fraza: 'Человек и без нас, психологов, знает про ванну и прогулку' },
  { papka: 'G16e', key: 'sessiya:Тревожная привязанность:olga', fraza: 'Вот твоя тревожная привязанность' },
  { papka: 'G16e', key: 'spisok:Перфекционизм:dmitriy', fraza: 'Даже акварель теперь как собеседование' },
  { papka: 'G16e', key: 'golos:Ревность:dmitriy', fraza: 'Тревожность на полном серьезе ждет отчета из бара' },
  { papka: 'G16e', key: 'p_portret:Одиночество без пары:marina', fraza: 'Ладно, до кухни недалеко' },
]

const norm = (s: string) => s.toLowerCase().replace(/[«»"„“.,!?:;]/g, '').replace(/\s+/g, ' ').trim()
const popal = (mesta: { fraza: string }[], cel: string) => mesta.some(m => norm(m.fraza).includes(norm(cel)) || norm(cel).includes(norm(m.fraza)))

async function main() {
  if (!argv.includes('--yes')) { console.log('Без --yes ничего не вызываю.'); return }
  const rows: any = {}
  const out: any = { metka: METKA, nashi: [], zhivye: [] }
  // 1. все наши тексты трех прогонов: ловит ли плохие и не трогает ли хорошие
  for (const papka of ['G16b', 'G16c', 'G16e']) {
    for (const r of JSON.parse(readFileSync(join(OP, papka, 'rezultaty.json'), 'utf8'))) {
      const red = await redaktirovat({ glavnoe: r.glavnoe, podpis: r.podpis || '', kod: r.kod, vid: r.vid, roli: /scenka|golos|sessiya/.test(r.kod), deadline: Date.now() + 60000, knownNames: [] })
      out.nashi.push({ papka, key: r.key, mesta: red.mesta })
    }
  }
  const mestaU = (papka: string, key: string) => (out.nashi.find((x: any) => x.papka === papka && x.key === key) || { mesta: [] }).mesta
  out.plohie = PLOHIE.map(p => ({ ...p, poymal: popal(mestaU(p.papka, p.key), p.fraza) }))
  out.horoshie = HOROSHIE.map(h => ({ ...h, tronul: popal(mestaU(h.papka, h.key), h.fraza) }))
  // 2. живые
  const n = Number(flag('zhivyh')) || 30
  const zh = (D as any).obrazcy.filter((o: any) => ['rils', 'rils26', 'insta', 'post'].includes(o.id.split(':')[0]) && o.tekst.split(/\s+/).length >= 40 && o.tekst.split(/\s+/).length <= 260)
  let seed = 13; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  const vybor = [...zh].sort(() => rnd() - 0.5).slice(0, n)
  for (const o of vybor) {
    const vid = o.id.startsWith('post') ? 'post' : 'reels'
    const red = await redaktirovat({ glavnoe: o.tekst, podpis: '', kod: vid === 'post' ? 'p_portret' : 'mysl', vid, deadline: Date.now() + 60000, knownNames: [] })
    out.zhivye.push({ id: o.id, mesta: red.mesta })
  }
  const poymano = out.plohie.filter((x: any) => x.poymal).length
  const tronuto = out.horoshie.filter((x: any) => x.tronul).length
  const mestNashih = out.nashi.reduce((a: number, x: any) => a + x.mesta.length, 0)
  const lozhnye = out.zhivye.reduce((a: number, x: any) => a + x.mesta.length, 0)
  const zhivyhSMetkoy = out.zhivye.filter((x: any) => x.mesta.length).length
  out.itog = { poymano, iz: out.plohie.length, tronuto_horoshih: tronuto, horoshih: out.horoshie.length, mest_v_nashih: mestNashih, nashih: out.nashi.length, mest_u_zhivyh: lozhnye, zhivyh_s_metkoy: zhivyhSMetkoy, zhivyh: out.zhivye.length }
  writeFileSync(join(OUT, `${METKA}.json`), JSON.stringify(out, null, 1))
  console.log(JSON.stringify(out.itog))
  for (const c of out.plohie) console.log(`${c.poymal ? 'ПОЙМАЛ' : 'пропустил'} ${c.chto}: ${c.fraza}`)
  for (const h of out.horoshie) if (h.tronul) console.log(`ТРОНУЛ ХОРОШЕЕ: ${h.fraza}`)
  for (const x of out.nashi) for (const m of x.mesta) console.log(`  наш ${x.papka} ${x.key.split(':')[0]} [${m.kod}] ${m.fraza}`)
  for (const z of out.zhivye.filter((x: any) => x.mesta.length)) for (const m of z.mesta) console.log(`  живой ${z.id} [${m.kod}] ${m.fraza}`)
}
main()
