// Способы «мысли в камеру» (опыт g19, 15.12): npx tsx scripts/test-sposoby.ts. Без базы и без модели.
import assert from 'node:assert/strict'
import { SPOSOBY, sposobyTemy, vybratSposob, type Sposob } from '../lib/generation/zh13/sposoby'
import { GRUPPY, OBSHAYA } from '../lib/anketa'
import { prompt18 } from '../lib/generation/zh13/prompt'
import { formatPo } from '../lib/generation/zh13/formaty'
import { ochistit13 } from '../lib/generation/zh13/tekst'
import dannye from '../lib/generation/zh13/dannye.json'

const temy = [...GRUPPY, OBSHAYA].flatMap(g => g.temy.map(t => t.tema))
for (const t of temy) { const s = sposobyTemy(t); assert.ok(s.length >= 2 && new Set(s).size === s.length && s.every(x => SPOSOBY[x]), t) }
// горе и апатия: не спорим, не крутим по кругу
for (const t of ['Утрата и горе', 'Депрессия и апатия']) assert.ok(!sposobyTemy(t).some(x => x === 'spor' || x === 'krug'), t)

// один психолог, одна тема подряд: способы чередуются и все подходящие пройдены
for (const t of ['Перфекционизм', 'Ревность', 'Утрата и горе', 'Своя тема про котов']) {
  const bylo: { tema: string; sposob: Sposob }[] = []
  for (let i = 0; i < 6; i++) bylo.unshift({ tema: t, sposob: vybratSposob(t, 'u1', bylo)! })
  const ryad = bylo.map(x => x.sposob).reverse()
  ryad.slice(1).forEach((x, i) => assert.notEqual(x, ryad[i], `${t}: ${ryad}`))
  assert.equal(new Set(ryad).size, sposobyTemy(t).length, `${t}: ${ryad}`)
}
// разные темы подряд: соседние тексты не одним способом
const p: { tema: string; sposob: Sposob }[] = []
for (let i = 0; i < 40; i++) p.unshift({ tema: temy[i % temy.length], sposob: vybratSposob(temy[i % temy.length], 'u2', p)! })
p.slice(1).forEach((x, i) => assert.notEqual(x.sposob, p[i].sposob))
const dolya = p.reduce<Record<string, number>>((o, x) => ({ ...o, [x.sposob]: (o[x.sposob] || 0) + 1 }), {})
assert.ok(Object.keys(dolya).length === 6 && Math.max(...Object.values(dolya)) <= 16, JSON.stringify(dolya))
// разные психологи на одной теме начинают с разного
assert.ok(new Set(Array.from({ length: 30 }, (_, i) => vybratSposob('Перфекционизм', `x${i}`, []))).size >= 3)
assert.equal(vybratSposob(null, 'u', []), null)

// задание: с способом нет общей строки «что происходит со временем», у третьего лица своя строка про зрителя
process.env.ZH13_OPYT = 'g15,g16,g17,g18,g19'
const a: any = { vy: false, rod: 'f', mat: 'net', manera: [] }
const z: any = { f: formatPo('mysl'), tema: 'Ревность', mysl: null, primery: [], opora: '', huk: '', obrazcy: [], kusok: '' }
const bez = prompt18(a, z).user, s = prompt18(a, { ...z, sposob: 'drugoy' }).user, v = prompt18(a, { ...z, sposob: 'vina' }).user
assert.ok(/со временем/.test(bez) && !/со временем/.test(s) && /почти весь текст не о нем/.test(s) && /, на ты, /.test(v) && s.includes(SPOSOBY.drugoy.stroka))

// тире: «это» там, где оно стояло вместо «это», запятая в остальных местах
for (const [a, b] of [['Тревога — не диагноз.', 'Тревога это не диагноз.'], ['Тревога — это сигнал', 'Тревога это сигнал'], ['А разговоры о них — нет.', 'А разговоры о них нет.'],
  ['Аня — вымышленная героиня.', 'Аня это вымышленная героиня.'], ['А в голове — совещание.', 'А в голове совещание.'], ['Закончили одно — скорее нужно следующее', 'Закончили одно, скорее нужно следующее'],
  ['Он звонит — не бери.', 'Он звонит, не бери.'], ['Технически — да.', 'Технически, да.'], ['Сел — и будто предъявить нечего', 'Сел, и будто предъявить нечего']]) assert.equal(ochistit13(a), b)

// образцы генератора без повторов (scripts/zh13-dubli.py)
const o = (dannye as any).obrazcy.filter((x: any) => x.format !== 'carousel').map((x: any) => ({ id: x.id, s: new Set(x.tekst.toLowerCase().match(/[а-яё]{4,}/g) || []) }))
for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) {
  const m = Math.min(o[i].s.size, o[j].s.size); if (m <= 8) continue
  let n = 0; for (const w of o[i].s) if (o[j].s.has(w)) n++
  assert.ok(n / m <= .6, `повтор: ${o[i].id} и ${o[j].id}`)
}
console.log('способы: все проверки прошли; доли на 40 текстах', dolya)
