// Способы «мысли в камеру» (опыт g19, 15.12): npx tsx scripts/test-sposoby.ts. Без базы и без модели.
import assert from 'node:assert/strict'
import { SPOSOBY, lichnyeSposoby, nelzyaTeme, sposobyTemy, svoiSposoby, vybratSposob, type Sposob } from '../lib/generation/zh13/sposoby'
import { GRUPPY, OBSHAYA } from '../lib/anketa'
import { GLAVNYE } from '../lib/generation/zh13/stroki-glavnye'
import { NEPONYATNYE } from '../lib/generation/zh13/stroki-krome'
import { g15Obrazcy, g17Situacii, g19Podpis } from '../lib/generation/zh13/g15'
import { dlyaAvto } from '../lib/generation/zh13/smes'
import { prompt18, prompt19, prompt19f, FORMATY19 } from '../lib/generation/zh13/prompt'
import { formatPo } from '../lib/generation/zh13/formaty'
import { ochistit13 } from '../lib/generation/zh13/tekst'
import { pometitLekciyu, pometitRodVrazboy } from '../lib/generation/zh13/pometki'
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
const ob = [{ tekst: 'Речь: Первый.' }, { tekst: 'Второй.' }, { tekst: 'Третий.' }]
const d = prompt19(a, { ...z, sposob: 'drugoy', primery: ['свекровь опять звонит'], obrazcy: ob }).user
assert.ok(d.includes(SPOSOBY.drugoy.stroka) && d.includes('«свекровь опять звонит»') && d.includes('1) Первый.') && !d.includes('Третий') && /кто что сделал, что сказал, что подумал/.test(d) && /чего он про себя не знал/.test(d) && !/Подпись|мысль в камеру|ИИ-маркер|undefined/.test(d), d)
const m = prompt19({ ...a, rod: 'm', vy: true }, { ...z, mysl: 'Тревога это сторож' }).user
assert.ok(/реши по теме/.test(m) && /на «вы»/.test(m) && m.includes('«Тревога это сторож»') && !/Что ты делаешь/.test(m), m)
const u = prompt19({ ...a, gender: 'В основном женщины', mat: 'mozhno' }, { ...z, sposob: 'krug' }).user
assert.ok(/Слушает тебя женщина/.test(u) && !/о смерти/.test(u) && /Матерись/.test(u), u)
const g = prompt19({ ...a, mat: 'mozhno' }, { ...z, tema: 'Утрата и горе', sposob: 'vina' }).user
assert.ok(/Здесь без мата/.test(g) && !/Матерись/.test(g), g)
assert.ok(/со временем/.test(prompt18(a, z).user))
// род слушателя вразбой: метим меньшинство; ровный род и «я» автора не трогаем
assert.deepEqual(pometitRodVrazboy('Ты потратила столько сил. Ты сидела голодная. И тебе самому хреново.').map(x => x.fraza), ['И тебе самому хреново.'])
assert.ok(!pometitRodVrazboy('Ты потратила столько сил. Ты сидела голодная.').length && !pometitRodVrazboy('Ты устал. Тебе самому хреново.').length)
// строки анкеты, которые не даем писателю: все настоящие, у каждой темы кроме «Знакомство с психологом» что-то остается
const vseStroki = new Set([...GRUPPY, OBSHAYA].flatMap(x => x.temy.flatMap(t => t.situacii)))
for (const x of NEPONYATNYE) assert.ok(vseStroki.has(x), `нет в анкете: ${x}`)
for (const x of [...GRUPPY, OBSHAYA]) for (const t of x.temy) assert.ok(t.tema === 'Знакомство с психологом' || t.situacii.some(y => !NEPONYATNYE.has(y)), t.tema)
for (const x of GLAVNYE) assert.ok(vseStroki.has(x) && !NEPONYATNYE.has(x), `главная строка: ${x}`)
// первый текст темы о том, что болит (где такие строки есть); дальше легких примерно каждая пятая
for (const x of [...GRUPPY, OBSHAYA]) for (const t of x.temy) if (t.situacii.some(y => GLAVNYE.has(y))) for (let i = 0; i < 5; i++) assert.ok(GLAVNYE.has(g17Situacii(t.tema, `q${i}`, [], 'mysl', true)[0]), t.tema)
{
  const T5 = ['Перфекционизм', 'Отношения без статуса', 'Вина мамы и срывы', 'Тревожная привязанность', 'Мамы и взрослые дочери', 'Переедание и срывы', '«Хорошая девочка» и быть удобной']
  let l = 0, n = 0
  for (let u = 0; u < 20; u++) { const b: string[] = []; for (let i = 0; i < 14; i++) { const r = g17Situacii(T5[i % T5.length], `w${u}`, b, 'mysl', true)[0]; b.unshift(r); n++; if (!GLAVNYE.has(r)) l++ } }
  assert.ok(l / n > 0.1 && l / n < 0.3, `легких ${l / n}`)
}
for (let i = 0; i < 30; i++) assert.ok(!NEPONYATNYE.has(g17Situacii('Вина мамы и срывы', `k${i}`, [], 'mysl', true)[0]))
for (const k of VSE) assert.ok(!/зрител|текст|крюч/i.test(SPOSOBY[k].stroka), k)
// психологу без мата образцы без мата; лекций в образцах «мысли» нет
for (let i = 0; i < 40; i++) { const o = g15Obrazcy(formatPo('mysl')!, `x${i}`, false)!; assert.ok(o.length === 3 && o.every(x => !x.mat && !pometitLekciyu(x.tekst).length)) }

// тире: «это» там, где оно стояло вместо «это», запятая в остальных местах
for (const [a, b] of [['Тревога — не диагноз.', 'Тревога это не диагноз.'], ['Тревога — это сигнал', 'Тревога это сигнал'], ['А разговоры о них — нет.', 'А разговоры о них нет.'],
  ['Аня — вымышленная героиня.', 'Аня это вымышленная героиня.'], ['А в голове — совещание.', 'А в голове совещание.'], ['Закончили одно — скорее нужно следующее', 'Закончили одно, скорее нужно следующее'],
  ['А пристыдить тебя — можно.', 'А пристыдить тебя можно.'], ['Просто полежать — не считается.', 'Просто полежать не считается.'], ['При гостях — обнимает. Дома — третий день молчит.', 'При гостях обнимает. Дома третий день молчит.'],
  ['И самое обидное — он занялся делами.', 'И самое обидное: он занялся делами.'], ['А чем закончится попытка — пока неизвестно.', 'А чем закончится попытка, пока неизвестно.'], ['Спросишь прямо — и придется услышать ответ.', 'Спросишь прямо, и придется услышать ответ.'],
  ['Он звонит — не бери.', 'Он звонит, не бери.'], ['Согласилась — значит, терпи.', 'Согласилась, значит, терпи.'], ['Живет в пяти часах лёта от вас.', 'Живет в пяти часах полета от вас.'], ['Сказать маме: «Не поеду» — нет.', 'Сказать маме: «Не поеду», нет.'], ['Технически — да.', 'Технически, да.'], ['Сел — и будто предъявить нечего', 'Сел, и будто предъявить нечего']]) assert.equal(ochistit13(a), b)

// короткая основа «Сценки» и «Перевожу»: мамы не матерятся, кому больно, не дает повода, без «мат можно» лишней строки нет
assert.deepEqual([...FORMATY19].sort(), ['karusel_chuvstvo', 'karusel_krug', 'karusel_mysl', 'karusel_nachalo', 'karusel_perevod', 'karusel_prorab', 'karusel_sovet', 'karusel_tipy', 'karusel_tozhe', 'perevod', 'scenka'])
const f19 = (kod: string, mat: any) => prompt19f({ ...a, mat }, { ...z, f: { kod } as any, tema: 'Мамы и взрослые дочери', obrazcy: ob }).user
assert.ok(f19('scenka', 'mozhno').includes('свекровь у тебя не матерятся')); assert.ok(f19('scenka', 'mozhno').includes('сам виноват'))
for (const t of [f19('scenka', 'net'), f19('perevod', 'mozhno')]) assert.ok(!t.includes('не матерятся'))
for (const t of [f19('scenka', 'mozhno'), f19('perevod', 'net')]) { assert.ok(!/undefined|—|ё/.test(t.split('Вот как это делают')[0]), t.slice(0, 300)); assert.ok(t.split('Вот как это делают')[0].split(/\s+/).length < 370) }

// «Перевожу»: одно задание всем, образцы только настоящие переводы
assert.ok(['net', 'mozhno'].every(m => f19('perevod', m).includes('дома на кухне') && f19('perevod', m).includes('сериальчики') && !f19('perevod', m).includes('1) Первый')))

assert.ok(f19('perevod', 'net').includes('Язык придумай') && !/YAZYK|обнаглевш|охуевш/.test(f19('perevod', 'mozhno')))
for (const [tema, da] of [['Стареющие родители и уход за ними', false], ['Ревность', true], ['Мамы и взрослые дочери', true]] as const) assert.equal(dlyaAvto(formatPo('perevod')!, { fakty: false, scena: false, tema }), da, tema)

// голос лектора: метим свое, живых почти не трогаем, реплики в кавычках не смотрим
for (const f of ['Так бывает, когда вы привыкли оценивать себя по делам.', 'Помощь приносит Ане облегчение.', 'Злиться в такой момент вполне естественно.', 'При тревожной привязанности неизвестность мучает.']) assert.ok(pometitLekciyu(f).length, f)
for (const f of ['Он реально не может вспомнить ничего остального.', 'Мама говорит: «Со временем пройдет».', 'Когда такой человек злится, он забывает все хорошее о вас.', 'Если вам стыдно отдыхать, вы не ленивая.']) assert.ok(!pometitLekciyu(f).length, f)
const zhiv = (dannye as any).obrazcy as { tekst: string }[]
assert.ok(zhiv.filter(x => pometitLekciyu(x.tekst).length).length / zhiv.length <= 0.04)

// строка о себе: фраза с приглашением не больше трех раз в месяц по Москве
const prof = { o_sebe_stroka: 'Я Ольга, психолог. Тут про тревогу без соплей. Места в терапию есть, пиши в директ' }, dek = Date.parse('2026-12-15T09:00:00Z')
const byl = (n: number, d = '2026-12-02T09:00:00Z') => Array.from({ length: n }, () => ({ created_at: d, podpis: prof.o_sebe_stroka }))
assert.equal(g19Podpis(prof, byl(2), dek), prof.o_sebe_stroka); assert.equal(g19Podpis(prof, byl(3), dek), 'Я Ольга, психолог. Тут про тревогу без соплей.')
assert.equal(g19Podpis(prof, byl(5, '2026-11-20T09:00:00Z'), dek), prof.o_sebe_stroka); assert.equal(g19Podpis({}, [], dek), ''); assert.equal(g19Podpis({ o_sebe_stroka: 'Дмитрий, психолог' }, byl(9), dek), 'Дмитрий, психолог')

// образцы генератора без повторов (scripts/zh13-dubli.py)
const o = (dannye as any).obrazcy.filter((x: any) => x.format !== 'carousel').map((x: any) => ({ id: x.id, s: new Set(x.tekst.toLowerCase().match(/[а-яё]{4,}/g) || []) }))
for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) {
  const m = Math.min(o[i].s.size, o[j].s.size); if (m <= 8) continue
  let n = 0; for (const w of o[i].s) if (o[j].s.has(w)) n++
  assert.ok(n / m <= .6, `повтор: ${o[i].id} и ${o[j].id}`)
}
console.log('способы: все проверки прошли')
if (process.argv.includes('--pokazat')) for (const m of [['pryamo'], ['berezhno'], ['ironiya']]) console.log(m[0], blog(m, TEMY, 12).map(x => `${x.tema}: ${SPOSOBY[x.sposob].imya}`))
