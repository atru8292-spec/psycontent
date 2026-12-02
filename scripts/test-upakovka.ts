// Упаковка профиля без базы и без модели: npx tsx scripts/test-upakovka.ts
import assert from 'node:assert/strict'
import { upakovkaIz, sobratTerapiyu, sobratObomne, sobratShapku, type Fakty, type TekstyModeli } from '../lib/upakovka/sborka'
import { proverenyeTeksty } from '../lib/upakovka/upakovka-ai'

let n = 0
const ok = (name: string, fn: () => void) => { fn(); n++; console.log('ok', name) }
const T: TekstyModeli = { tema: 'тревога, бессонница', bolKoroche: 'Для тех, кто ждет неприятностей', sChem: ['«Гуглю симптомы ночью»', '«Проверяю работу по пять раз»'], kakRabotayu: 'Разбираемся, откуда тревога.', vstrecha: ['Знакомимся', 'Говорим, что беспокоит'], sKem: ['С теми, кто не спит ночами'] }

ok('хранимое чистится: значения из списка, длины, мусор и ё', () => {
  const u = upakovkaIz({ fakty: { imya: 'Алёна — психолог', stazh: '100', cena: 50, dlit: 50, otmena: '24', gde: 'online', mysor: 1 }, krugi: { terapiya: [{ rol: 'cena', cifra: '4 000 ₽' }, { rol: 'vzlom' }] }, stil: { style: 'nety' } })
  assert.equal(u.fakty?.imya, 'Алена, психолог')
  assert.equal(u.fakty?.stazh, undefined); assert.equal(u.fakty?.cena, undefined, 'цена меньше 100 не берется')
  assert.equal(u.fakty?.dlit, 50); assert.equal((u.fakty as any).mysor, undefined)
  assert.equal(u.krugi?.terapiya?.length, 1, 'неизвестная роль выкинута')
  assert.equal(u.stil, undefined)
  assert.equal(upakovkaIz({ fakty: { cena: null } }).fakty?.cena, null, '«не пишу цену» сохраняется')
})

ok('круг «Терапия»: пропущенный факт не дает сторис, цена с пробелом, действие по записи', () => {
  const pusto = sobratTerapiyu({}, T, 'Для тех, кто ждет', undefined)
  assert.deepEqual(pusto.map(s => s.rol), ['oblozhka', 'spisok', 'shagi', 'deystvie'], 'без фактов только обложка, список, встреча и действие')
  const f: Fakty = { cena: 4000, dlit: 50, otmena: '24', znakomstvo: true, skolko: '10-20', gde: 'oba', gorod: 'Казань' }
  const st = sobratTerapiyu(f, T, 'Для тех, кто ждет', { kak: 'tg', adres: '@anna_psy' })
  assert.deepEqual(st.map(s => s.rol), ['oblozhka', 'spisok', 'shagi', 'fakt', 'pravila', 'cena', 'deystvie'])
  const cena = st.find(s => s.rol === 'cena')!
  assert.equal(cena.cifra, '4 000 ₽'); assert.equal(cena.podpis, '50 минут, онлайн и очно, Казань')
  assert.equal(st[st.length - 1].tekst, '@anna_psy')
  assert.equal(sobratTerapiyu({ ...f, skolko: 'raznoe', cena: null }, T, '', undefined).some(s => s.rol === 'fakt' || s.rol === 'cena'), false, 'по-разному и без цены: этих сторис нет')
  for (const s of st) for (const t of [s.zag, s.podpis, s.tekst, s.plashka, ...(s.punkty || [])]) if (t) assert.ok(!/[ёЁ—–]/.test(t), t)
})

ok('«Обо мне» и шапка: до 150 знаков, имя под поиск, без факта если не влезает', () => {
  const ob = sobratObomne({ imya: 'Анна', stazh: '5-10', obrazovanie: 'Клинический психолог', gde: 'online' }, T)
  assert.equal(ob[0].rol, 'foto'); assert.equal(ob[0].zag, 'Анна'); assert.ok(ob.length <= 5)
  const sh = sobratShapku({ imya: 'Анна', stazh: '5-10', gde: 'online' }, T, { kak: 'direct' })
  assert.equal(sh.imya, 'Анна | психолог | тревога, бессонница')
  assert.equal(sh.bio, 'Для тех, кто ждет неприятностей\n5+ лет практики, онлайн\nЗапись в директ')
  const dlinno = sobratShapku({ imya: 'Анна', stazh: '5-10', gde: 'oba', gorod: 'Санкт-Петербург' }, { ...T, bolKoroche: 'Для тех, кто постоянно ждет неприятностей и никак не может расслабиться даже в отпуске' }, { kak: 'tg', adres: '@anna_psy_online' })
  assert.ok(dlinno.bio.length <= 150, String(dlinno.bio.length))
})

ok('тексты модели через код: реклама, «не X, а Y», термины, кавычки, длина', () => {
  const t = proverenyeTeksty({
    tema: 'Тревога, ПТСР', bolKoroche: 'для тех, кто ждет неприятностей',
    sChem: ['Гуглю симптомы ночью', '«Проверяю работу»', 'Избавлю от тревоги навсегда', 'Это не тревога, а усталость, которая копилась годами и годами и годами'],
    kakRabotayu: 'Гарантирую результат за 5 сессий', vstrecha: ['Знакомимся'], sKem: ['С теми, у кого тревожное расстройство', 'С теми, кто не спит'],
  })!
  assert.equal(t.tema, '', 'термин в теме не берем')
  assert.equal(t.bolKoroche, 'Для тех, кто ждет неприятностей')
  assert.deepEqual(t.sChem, ['«Гуглю симптомы ночью»', '«Проверяю работу»'])
  assert.equal(t.kakRabotayu, '')
  assert.deepEqual(t.sKem, ['С теми, кто не спит'])
  assert.equal(proverenyeTeksty({}), null)
})

console.log(`все ${n} проверок упаковки прошли`)
