// Способы «мысли в камеру» (опыт g19, 15.12): npx tsx scripts/test-sposoby.ts. Без базы и без модели.
import assert from 'node:assert/strict'
import { SPOSOBY, lichnyeSposoby, nelzyaTeme, sposobyTemy, svoiSposoby, vybratSposob, type Sposob } from '../lib/generation/zh13/sposoby'
import { GRUPPY, OBSHAYA } from '../lib/anketa'
import { prompt18 } from '../lib/generation/zh13/prompt'
import { formatPo } from '../lib/generation/zh13/formaty'
import { ochistit13 } from '../lib/generation/zh13/tekst'
import { pometitLekciyu } from '../lib/generation/zh13/pometki'
import dannye from '../lib/generation/zh13/dannye.json'

const temy = [...GRUPPY, OBSHAYA].flatMap(g => g.temy.map(t => t.tema))
for (const t of temy) { const s = sposobyTemy(t); assert.ok(s.length >= 2 && new Set(s).size === s.length && s.every(x => SPOSOBY[x]), t) }
const VSE = Object.keys(SPOSOBY) as Sposob[]
for (const t of temy) assert.ok(!sposobyTemy(t).some(x => nelzyaTeme(t).includes(x)) && nelzyaTeme(t).length < 6, t)

// психолог пишет 60 текстов по кругу тем: свои способы около 7 из 10, запрещенного теме нет, тройных повторов не больше, чем нужно
type T = { tema: string; sposob: Sposob }
const blog = (manera: string[], temyP: string[], n = 60, id = 'u', lichno = {}) => {
  const p: T[] = []
  for (let i = 0; i < n; i++) { const tema = temyP[i % temyP.length]; p.unshift({ tema, sposob: vybratSposob(tema, id, p.slice(0, 30), { manera, lichno })! }) }
  return p.reverse()
}
const TEMY = ['Перфекционизм', 'Ревность', 'Тревога и накручивание', 'Мамы и взрослые дочери', 'Выгорание', 'Переедание и срывы', 'Обида']
for (const m of [['pryamo'], ['berezhno'], ['ironiya'], ['obyasnyayu'], ['posvoyski'], ['ironiya', 'posvoyski'], ['berezhno', 'pryamo'], []]) for (const id of ['a', 'b', 'c']) {
  const svoi = svoiSposoby(m), p = blog(m, TEMY, 60, id), d = p.filter(x => svoi.includes(x.sposob)).length / p.length
  assert.equal(svoi.length, 2); assert.ok(d >= 0.6 && d <= 0.8, `${m} ${id}: свои ${d}`)
  assert.ok(new Set(p.map(x => x.sposob)).size >= 4, `${m}: мало разных`)
  for (let i = 3; i < p.length; i++) assert.ok(!(p[i].sposob === p[i - 1].sposob && p[i].sposob === p[i - 2].sposob && p[i].sposob === p[i - 3].sposob), `${m}: четыре подряд`)
}
assert.deepEqual(svoiSposoby(['pryamo']), ['spor', 'drugoy']); assert.deepEqual(svoiSposoby(['berezhno', 'pryamo']), ['vina', 'spor'])

// тема важнее манеры: прямой психолог про горе не спорит, даже если спор его способ
for (const x of blog(['pryamo', 'ironiya'], ['Утрата и горе'], 20)) assert.ok(['vina', 'obyasnit'].includes(x.sposob), x.sposob)
for (const t of temy) for (const x of blog(['pryamo', 'ironiya'], [t], 8)) assert.ok(!nelzyaTeme(t).includes(x.sposob), `${t}: ${x.sposob}`)

// реакции: две «Не совсем» без плюса убирают способ, устойчивая удача делает чужой способ своим, одна не делает
const R = (sposob: string, x: object, n = 1) => Array.from({ length: n }, () => ({ sposob, ...x }))
const ne = lichnyeSposoby(R('spor', { verdict: 'not_like', reasons: ['слишком умно'] }, 2))
assert.equal(ne.spor, -4); assert.ok(!svoiSposoby(['pryamo'], ne).includes('spor') && blog(['pryamo'], TEMY, 30, 'u', ne).every(x => x.sposob !== 'spor'))
assert.ok(!lichnyeSposoby(R('spor', { verdict: 'not_like', reasons: ['не та тема'] }, 2)).spor)
assert.deepEqual(svoiSposoby(['pryamo'], lichnyeSposoby(R('krug', { opublikovan: true }))), ['spor', 'drugoy'])
assert.ok(svoiSposoby(['pryamo'], lichnyeSposoby(R('krug', { opublikovan: true }, 3))).includes('krug'))
assert.deepEqual(lichnyeSposoby([...R('vina', { opublikovan: true, skopirovan: true }), ...R('vina', { skopirovan: true }), ...R('net', { opublikovan: true }), ...R(null as any, { opublikovan: true })]), { vina: 3 })
// все способы не зашли: все равно что-то выбираем, но не запрещенное теме
const vseNe = Object.fromEntries(VSE.map(k => [k, -4])); assert.ok(['vina', 'obyasnit'].includes(vybratSposob('Утрата и горе', 'u', [], { lichno: vseNe })!))
assert.equal(vybratSposob(null, 'u', []), null); assert.ok(vybratSposob('Своя тема про котов', 'u', []))
// у разных психологов одной манеры на одной теме начало разное
assert.ok(new Set(Array.from({ length: 30 }, (_, i) => vybratSposob('Перфекционизм', `x${i}`, [], { manera: ['berezhno'] }))).size === 2)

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

// голос лектора: метим свое, живых почти не трогаем, реплики в кавычках не смотрим
for (const f of ['Так бывает, когда вы привыкли оценивать себя по делам.', 'Помощь приносит Ане облегчение.', 'Злиться в такой момент вполне естественно.', 'При тревожной привязанности неизвестность мучает.']) assert.ok(pometitLekciyu(f).length, f)
for (const f of ['Он реально не может вспомнить ничего остального.', 'Мама говорит: «Со временем пройдет».', 'Когда такой человек злится, он забывает все хорошее о вас.', 'Если вам стыдно отдыхать, вы не ленивая.']) assert.ok(!pometitLekciyu(f).length, f)
const zhiv = (dannye as any).obrazcy as { tekst: string }[]
assert.ok(zhiv.filter(x => pometitLekciyu(x.tekst).length).length / zhiv.length <= 0.04)

// образцы генератора без повторов (scripts/zh13-dubli.py)
const o = (dannye as any).obrazcy.filter((x: any) => x.format !== 'carousel').map((x: any) => ({ id: x.id, s: new Set(x.tekst.toLowerCase().match(/[а-яё]{4,}/g) || []) }))
for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) {
  const m = Math.min(o[i].s.size, o[j].s.size); if (m <= 8) continue
  let n = 0; for (const w of o[i].s) if (o[j].s.has(w)) n++
  assert.ok(n / m <= .6, `повтор: ${o[i].id} и ${o[j].id}`)
}
console.log('способы: все проверки прошли')
if (process.argv.includes('--pokazat')) for (const m of [['pryamo'], ['berezhno'], ['ironiya']]) console.log(m[0], blog(m, TEMY, 12).map(x => `${x.tema}: ${SPOSOBY[x.sposob].imya}`))
