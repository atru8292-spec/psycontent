// Калибровка «голоса лектора» (15.12, опыт g19): сколько фраз метим у живых и у наших. Без модели и без денег.
// npx tsx scripts/zh19-lekciya.ts [папка прогона, например S6a]
import { readFileSync, existsSync } from 'fs'
import { pometitLekciyu } from '../lib/generation/zh13/pometki'
import dannye from '../lib/generation/zh13/dannye.json'
const O = '_знания/мозг-генератора/zh13-prod/opyt15/'
const chitat = (d: string): string[] => !existsSync(`${O}${d}/rezultaty.json`) ? [] : (Object.values(JSON.parse(readFileSync(`${O}${d}/rezultaty.json`, 'utf8'))) as any[]).map(r => r.glavnoe || r.tekst || '').filter(t => t.split(/\s+/).length > 40)
const schet = (imya: string, ts: string[], pokazat = 0) => {
  const m = ts.map(t => pometitLekciyu(t)), s = m.filter(x => x.length)
  console.log(`${imya}: текстов ${ts.length}, с пометкой ${s.length}, фраз ${m.flat().length}, больше трех в тексте ${m.filter(x => x.length > 3).length}`)
  for (const x of m.flat().slice(0, pokazat)) console.log('   ', x.fraza.slice(0, 170))
}
schet('живые образцы', (dannye as any).obrazcy.map((x: any) => x.tekst), 20)
const p = process.argv[2]
if (p) schet(p, chitat(p), 40)
else for (const d of ['S6a', 'S6b', 'M10a', 'M18b', 'V18', 'X3b', 'X3c']) schet(d, chitat(d), d.startsWith('S6') ? 20 : 0)
