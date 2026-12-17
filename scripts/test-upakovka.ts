// Упаковка профиля без базы и без модели: npx tsx scripts/test-upakovka.ts
import assert from 'node:assert/strict'
import { upakovkaIz, pervyeStroki, pravlen, sobratTerapiyu, sobratObomne, sobratShapku, storisKakBylo, type Fakty, type TekstyModeli } from '../lib/upakovka/sborka'
import { neVlezaet } from '../lib/stories/render'
import { naVy, proverenyeTeksty } from '../lib/upakovka/upakovka-ai'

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
  assert.deepEqual(pusto.map(s => s.rol), ['oblozhka', 'spisok', 'shagi'], 'без фактов и без записи: обложка, список, встреча, в директ не зовем')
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
  // 17.12: под «С кем я работаю» только «С теми, ...»; обращение хранится кодом vy, а не словами
  assert.deepEqual(proverenyeTeksty({ vstrecha: ['Знакомимся'], sKem: ['Берешь на себя чужую работу', 'С мамами, которые устают', 'Со взрослыми дочерьми'] })!.sKem, ['С мамами, которые устают', 'Со взрослыми дочерьми'])
  assert.deepEqual(['vy', 'vy_devochki', 'ty', null].map(x => naVy(x)), [true, true, false, false]); assert.equal(naVy(null, 'По имени-отчеству'), true); assert.equal(naVy('ty', 'По имени-отчеству'), false)
  assert.equal(proverenyeTeksty({}), null)
})

ok('ревью 02.12: без выдуманных фактов, поля по роли, одна сторис как было, длинное видно', () => {
  const st = sobratTerapiyu({ skolko: 'polgoda' }, T, 'Для тех', { kak: 'direct' })
  const fakt = st.find(s => s.rol === 'fakt')!
  assert.ok(!/недел|надежно|раз в/i.test(`${fakt.cifra} ${fakt.podpis}`), `выдумка: ${fakt.podpis}`)
  assert.ok(!st.some(s => s.plashka), 'плашки «запрос формулировать не нужно» нет')
  assert.equal(sobratObomne({ imya: 'Анна' }, T, { kak: 'net' }).some(s => s.rol === 'deystvie'), false, 'без записи «Обо мне» не зовет')
  // чужие поля на роли выкидываются, длины режутся
  const u = upakovkaIz({ krugi: { terapiya: [{ rol: 'cena', cifra: '4 000 ₽', punkty: ['взлом'], tekst: 'x'.repeat(500), zag: 'Я'.repeat(200) }] } })
  const c = u.krugi!.terapiya![0]
  assert.equal(c.punkty, undefined); assert.equal(c.tekst, undefined); assert.equal(c.zag!.length, 60)
  assert.equal(upakovkaIz({ krugi: { terapiya: [{ rol: 'spisok', punkty: Array(9).fill('пункт') }] } }).krugi!.terapiya![0].punkty!.length, 5)
  // «Вернуть как было» берет сторис той же роли
  const kb = storisKakBylo({ fakty: { cena: 3000 }, teksty: T }, 'terapiya', 'cena', 'Для тех', { kak: 'direct' })!
  assert.equal(kb.cifra, '3 000 ₽')
  assert.equal(storisKakBylo({ teksty: undefined }, 'terapiya', 'cena', '', undefined), null)
  // длинная сторис видна, обычная нет
  assert.equal(neVlezaet({ rol: 'spisok', zag: 'С чем приходят', punkty: T.sChem }, 't_zametki'), false)
  assert.equal(neVlezaet({ rol: 'spisok', zag: 'С чем приходят', punkty: Array(5).fill('очень длинный пункт про то, что со мной происходит каждый вечер, когда я одна') }, 't_zametki'), true)
})

ok('17.12: первая строка на выбор, запись внутри шапки, «Как я работаю» только ее словами', () => {
  const t = { ...T, pervye: ['каждый вечер прокручиваешь разговоры?', 'Для тех, кто ждет неприятностей'] }
  assert.deepEqual(pervyeStroki('для тех, кто ждет неприятностей.', t), ['Для тех, кто ждет неприятностей', 'Каждый вечер прокручиваешь разговоры?'])
  assert.equal(pervyeStroki('для тех, кто ' + 'очень '.repeat(15) + 'устал', t)[0], T.bolKoroche, 'длинная фраза заменяется короткой')
  for (const [z, s] of [[{ kak: 'link' }, 'Запись по ссылке ниже'], [{ kak: 'tg' }, 'Запись в Telegram, ссылка ниже'], [{ kak: 'tg', adres: '@anna' }, 'Запись в Telegram: @anna'], [{ kak: 'net' }, '']] as const) {
    const bio = sobratShapku({}, T, z as any).bio
    assert.ok(!/в шапке/.test(bio)); assert.ok(s ? bio.endsWith(s) : bio === T.bolKoroche, bio)
  }
  assert.ok(sobratShapku({ stazh: '5-10' }, T, undefined, 'Моя строка').bio.startsWith('Моя строка\n5+'))
  const d = sobratShapku({ stazh: '5-10', gde: 'oba', gorod: 'Санкт-Петербург' }, T, { kak: 'tg', adres: '@anna_psy_online' } as any, 'Д'.repeat(70))
  assert.equal(d.neVoshlo, true); assert.ok(!/практики/.test(d.bio))
  assert.equal(sobratObomne({ imya: 'Анна' }, { ...T, kakRabotayu: '' }).some(s => s.zag === 'Как я работаю'), false)
  assert.equal(sobratObomne({ imya: 'Анна' }, T).find(s => s.zag === 'Как я работаю')!.tekst, T.kakRabotayu, 'у собранных раньше остается')
  assert.equal(sobratObomne({ metod: 'Говорим про то, что болит' }, T).find(s => s.zag === 'Как я работаю')!.tekst, 'Говорим про то, что болит')
  const u = upakovkaIz({ teksty: t, pervaya: 'Моя строка', sprosheno: { terapiya: true, obomne: 'x' } })
  assert.equal(u.teksty!.pervye!.length, 2); assert.equal(u.pervaya, 'Моя строка'); assert.deepEqual(u.sprosheno, { terapiya: true })
  assert.equal(upakovkaIz({ teksty: T }).teksty!.pervye, undefined)
  // правки по кругам: у старых данных без pravleny считаем правлеными оба
  assert.equal(pravlen(upakovkaIz({ pravki: true }), 'obomne'), true); assert.equal(pravlen(upakovkaIz({}), 'terapiya'), false)
  const p = upakovkaIz({ pravki: true, pravleny: { terapiya: true } }); assert.deepEqual([pravlen(p, 'terapiya'), pravlen(p, 'obomne')], [true, false])
  assert.equal(upakovkaIz({ shapka: { imya: 'А', bio: '1\n2\n3\n4\n5\n6' } }).shapka!.bio.split('\n').length, 6, 'строки «О себе» не теряются')
  const m = proverenyeTeksty({ sChem: ['Гуглю ночью'], pervye: ['Знакомо?', 'Очень длинная строка, которая никак не помещается в семьдесят знаков и режется', 'Опять переписываешь сообщение маме?', 'Вечер, телефон, двадцатая вкладка про симптомы'] })!
  assert.deepEqual(m.pervye, ['Опять переписываешь сообщение маме?', 'Вечер, телефон, двадцатая вкладка про симптомы'])
})

console.log(`все ${n} проверок упаковки прошли`)
