import { normOptions } from '../lib/carousel/server'
// Находки ревью 15.12 перед выкаткой нового генератора: npx tsx scripts/test-revyu15.ts. Без базы и без модели.
import { svoyaKartinka, tipKartinki } from '../lib/carousel/svoya'
import { suggestStyles } from '../lib/carousel/suggest'
import { tyazhelo19 } from '../lib/generation/zh13/tyazhelo'
import assert from 'node:assert/strict'
import { formatPo, formatG16, HUK_TEKST } from '../lib/generation/zh13/formaty'
import { prompt13, prompt19, prompt19f, TYAZHELO, ZHIVYE_PEREVODY } from '../lib/generation/zh13/prompt'
import { dostupen } from '../lib/generation/zh13/smes'
import { spisokOpytov } from '../lib/generation/zh13/opyt'
import { ochistit13 } from '../lib/generation/zh13/tekst'
import { fallbackLayout, paryPodStil, slideTextOf } from '../lib/carousel/layout'
import { kolonkiOf, tozheOf, krugOf, daNetOf, chastiKartochki, paraOf } from '../lib/carousel/para-razbor'
import { parseCarouselText } from '../lib/carousel/parse'
import { PEREVOD_PRAVIM, paryNaSlaydy, svoeIz, otdelitOpisanie, opisanieGoditsya, prostayaPodpis } from '../lib/generation/zh13/pishi'
import { YA_DELAYU } from '../lib/generation/zh13/perepis'
import { proverit } from '../lib/generation/zh13/proverka'

delete process.env.ZH13_OPYT; delete process.env.ZH13_OPYT_EMAILS
const a: any = { vy: false, rod: 'f', mat: 'mozhno', manera: ['pryamo'], golos: 'прямо', gruppy: [], age: [], format: [], gender: 'Все' }
const z = (kod: string, x: any = {}): any => ({ f: formatPo(kod), tema: 'Ревность', mysl: null, primery: [], opora: 'взгляд', huk: HUK_TEKST.vopros, obrazcy: [], kusok: '', ...x })

// 1. без опыта общие форматы прежние, новые варианты только через formatG16
for (const k of ['mysl', 'perevod', 'p_portret']) assert.notEqual(formatPo(k)!.kak, formatG16(formatPo(k)!).kak, k)
assert.equal(formatG16(formatPo('spisok')!), formatPo('spisok'))
assert.ok(prompt13(a, z('perevod')).user.includes('Несколько фраз по очереди'))

process.env.ZH13_OPYT = 'g15,g16,g17,g18,g19'
// 2. утрата без мата в любом задании; обычные слова рядом не мешают
const utrata = ['Полгода назад у меня умерла мама', 'Муж погиб, а мне говорят держись', 'Выкидыш на десятой неделе', 'Папы не стало весной', 'Я потеряла ребенка', 'Его хоронили без меня', 'Мамы больше нет', 'Мамы нет уже год', 'Папы нет в живых', 'Дедушка ушел из жизни', 'Он скончался весной', 'Я вдова', 'Брата убили', 'У мамы рак', 'Прервали беременность', 'Не стало моей любимой бабушки', 'Папа умёр', 'Он бил и насиловал', 'Муж меня бил, а мама говорила терпи', 'Он бьет посуду и меня', 'Он поднял на меня руку']
const net = ['Умеренно ем и все равно полнею', 'Умираю от смеха, когда он так говорит', 'Легче не стало', 'Мне не стало легче после отпуска', 'Потеряла ключи и накричала на мужа', 'Он меня не слышит', 'Сердце бьется, и страшно', 'Я любила его молча', 'Забила на все', 'Потеряла другую сумку', 'Потеряла женственность', 'Утратила интерес к сексу', 'В самом разгоре ссоры', 'Он прервал меня на полуслове', 'Я убила на это весь день', 'Убитая усталостью, я легла', 'Мужа нет, и я счастлива', 'Мужа нет дома до ночи', 'Мамы нет рядом, когда нужна']
for (const m of utrata) { assert.ok(TYAZHELO.test(m), m); for (const mat of ['mozhno', 'tochechno']) for (const p of [prompt19({ ...a, mat }, z('mysl', { tema: null, mysl: m })), prompt19f({ ...a, mat }, z('scenka', { tema: null, mysl: m }))]) assert.ok(/Здесь без мата/.test(p.user) && !/Матерись|можно точечно/.test(p.user), `${m} ${mat}`) }
for (const m of net) assert.ok(!TYAZHELO.test(m), m)
assert.ok(/Матерись/.test(prompt19(a, z('mysl', { tema: null, mysl: net[5] })).user))

// 3. мысли о смерти: «Перевожу» недоступен, сценка заканчивается спокойно
const u = { fakty: false, scena: false, tema: 'Депрессия и апатия' }
assert.equal(dostupen(formatPo('perevod')!, { ...u, smert: true }), false); assert.equal(dostupen(formatPo('perevod')!, u), true)
assert.ok(/закончи спокойно/.test(prompt19f(a, z('scenka', { smert: true })).user))

// 4. «Не совсем» и рубрика доходят до коротких заданий
for (const p of [prompt19({ ...a, popravki: 'ПОПРАВКА.' }, z('mysl', { rubrika: 'Моя рубрика' })), prompt19f({ ...a, popravki: 'ПОПРАВКА.' }, z('perevod', { rubrika: 'Моя рубрика' })), prompt19f({ ...a, popravki: 'ПОПРАВКА.' }, z('scenka', { rubrika: 'Моя рубрика' }))])
  assert.ok(p.user.includes('ПОПРАВКА.') && p.user.includes('«Моя рубрика»'))
assert.ok(!/undefined|рубрик/.test(prompt19(a, z('mysl')).user))

// 5. списанный живой перевод виден проверке
const t = `Перевожу с маминого на человеческий.\n«Позвони».\nПереводится как: ${ZHIVYE_PEREVODY[0]}`
const pr = proverit({ f: formatPo('perevod')!, syroe: t, tekst: t, glavnoe: t, podpis: '', nadpis: '', obrazcy: ZHIVYE_PEREVODY, kusok: '', opora: '', poslednyayaOpora: null, auditoriyaZhenshiny: true })
assert.ok(pr.problemy.some(x => /kopiya/.test(x)), pr.problemy.join())

// 7. запятая остается, где слева уже целая фраза
for (const [x, y] of [['У меня спросили — я ответила.', 'У меня спросили, я ответила.'], ['За столом молчат — никто не начинает.', 'За столом молчат, никто не начинает.'], ['В душе пусто — хочется лечь.', 'В душе пусто, хочется лечь.'],
  ['При нем молчишь — потом плачешь.', 'При нем молчишь, потом плачешь.'], ['Он кричит — это пугает.', 'Он кричит, это пугает.'], ['Муж — дома.', 'Муж, дома.'], ['Муж и др., все молчат.', 'Муж и др., все молчат.'],
  ['Это — любовь.', 'Это любовь.'], ['Вот это — забота.', 'Вот это забота.'], ['Тебе страшно — это нормально.', 'Тебе страшно, это нормально.'], ['Мама права — это бесит.', 'Мама права, это бесит.'], ['Твои границы — это забота.', 'Твои границы это забота.'],
  ['При гостях — обнимает. Дома — третий день молчит.', 'При гостях обнимает. Дома третий день молчит.'], ['Тревога — это сигнал.', 'Тревога это сигнал.'], ['Злиться — это нормально.', 'Злиться это нормально.'], ['Любовь — это работа.', 'Любовь это работа.']]) assert.equal(ochistit13(x), y)

// «Перевожу»: правим лекцию, кальку и ИИ-маркеры, а род и образы чужой речи нет
for (const k of ['lekciya', 'sovet_konec', 'knizhno', 'ne_a']) assert.ok(PEREVOD_PRAVIM.has(k), k)
for (const k of ['rod', 'obraz', 'giperbola', 'pervaya']) assert.ok(!PEREVOD_PRAVIM.has(k), k)
assert.ok(YA_DELAYU.test('Но тогда я сделаю вид, что вы плохой человек.') && !['Хоть ненадолго дать тебе тишину.', 'Я за твою маму.', 'Я в школу.', 'Я такую боль.', 'Я снова одну таблетку.'].some(x => YA_DELAYU.test(x)))
assert.equal(prostayaPodpis({ full_name: 'Психолог Анна Иванова' }), 'Я Анна, психолог.'); assert.equal(prostayaPodpis({}), '')
for (const [x, y] of [['Клинический психолог Мария', 'Мария'], ['Врач-психотерапевт Анна', 'Анна'], ['Гештальт-терапевт Оля', 'Оля'], ['Психологический центр Гармония', ''], ['Иванова Анна', 'Анна'], ['Анна, психолог', 'Анна'], ['анна', 'Анна'], ['Любовь Петрова', 'Любовь'], ['Аэлита', 'Аэлита'], ['Аэлита Зорге', '']]) assert.equal(prostayaPodpis({ full_name: x }), y ? `Я ${y}, психолог.` : '', x)

// «Совет и как на деле»: разбор в пары, раскладка, тяжелые темы
const ks = paryNaSlaydy('Слайд 1: «Заблокируй его.» / Заблокировала. Смотрю со второго.\nСлайд 2: «Займи себя»\nУбрала квартиру.\nПлачу в чистой.\nПоследний слайд: Тебе просто больно.')
assert.equal(ks, 'Слайд 1: «Заблокируй его»\n\nЗаблокировала. Смотрю со второго.\nСлайд 2: «Займи себя»\n\nУбрала квартиру. Плачу в чистой.\nСлайд 3: Тебе просто больно.')
const ksL = fallbackLayout(parseCarouselText(ks).slides, 't_vozduh' as any)
assert.deepEqual(ksL.map(s => s.role), ['cover', 'pair', 'final']); assert.equal(ksL[0].big, '«Заблокируй его»'); assert.equal(ksL[1].small, 'Убрала квартиру. Плачу в чистой.')
for (const [tema, da] of [['Расставание и тоска по бывшему', true], ['Неумение отдыхать и вина за отдых', true], ['Вина мамы и срывы', true], ['Переедание и срывы', false], ['Утрата и горе', false], ['Депрессия и апатия', false], ['Абьюз и манипуляции', false]] as const) assert.equal(dostupen(formatPo('karusel_sovet')!, { fakty: false, scena: false, tema }), da, tema)
assert.equal(dostupen(formatPo('karusel_sovet')!, { fakty: false, scena: false, tema: 'Одиночество', tyazhelo: true }), false)
const kp = prompt19f(a, z('karusel_sovet', { primery: ['не можешь отпустить бывшего'] })).user
assert.ok(/мама, подруга, коллега/.test(kp) && kp.includes('не можешь отпустить') && !/undefined|—/.test(kp))

const P = (x: string) => paryNaSlaydy(`${x}\nСлайд 2: «Б» / б.\nСлайд 3: «В» / в.\nСлайд 4 — последний: Тепло.`)
for (const x of ['Слайд 1: «Не думай» / Не думала.', '**Слайд 1:** «Не думай» / Не думала.', 'Слайд 1\n«Не думай»\nНе думала.', 'Слайд 1. «Не думай» — Не думала.', 'Слайд 1: «Не думай» Не думала.', 'Слайд 1: "Не думай" / Не думала.', 'Слайд 1: Не думай / Не думала.', '### Слайд 1: «Не думай» / Не думала.', 'Слайд 1/4: «Не думай» / Не думала.', 'Слайд 1 (первый): «Не думай.» / Не думала.'])
  assert.equal(P(x), 'Слайд 1: «Не думай»\n\nНе думала.\nСлайд 2: «Б»\n\nб.\nСлайд 3: «В»\n\nв.\nСлайд 4: Тепло.', x)
assert.ok(P('Слайд 1: «Скажи ему «нет» и все» / Сказала «да».').startsWith('Слайд 1: «Скажи ему «нет» и все»\n\nСказала «да».'))
assert.equal(paryNaSlaydy('Просто текст без слайдов'), 'Просто текст без слайдов')
// смена стиля: первый слайд-пара встает как надо в обе стороны, текст не меняется
const v1 = fallbackLayout(parseCarouselText(ks).slides, 't_vozduh' as any), per = paryPodStil(v1, 't_perepiska' as any)
assert.deepEqual([v1[0].role, per[0].role, paryPodStil(per, 't_vozduh' as any)[0].role], ['cover', 'pair', 'cover']); assert.equal(slideTextOf(v1[0]), slideTextOf(per[0]))
// своя мысль со словом «психолог» не тяжелая, утрата в любой тяжелая
for (const [m, da] of [['Как психолог часто слышу: не грузи меня', true], ['В самом разгоре ссоры он уходит', true], ['У меня горе, и все советуют держаться', false]] as const) assert.equal(dostupen(formatPo('karusel_sovet')!, { fakty: false, scena: false, tema: m, mysl: true }), da, m)

// две колонки: разбор, раскладка, текст обратно
const kk = paryNaSlaydy('Слайд 1: Простой: Семь минут молчит. Я обидела? / Проработанный: Потом ответит.\nСлайд 2: Простой: Ой / Проработанный: Ну и ладно.\nСлайд 3: Прости\nБывает.\nПоследний слайд: Обнимаю.', ['Простой', 'Проработанный'])
assert.equal(kk, 'Слайд 1: Простой: Семь минут молчит. Я обидела?\n\nПроработанный: Потом ответит.\nСлайд 2: Простой: Ой\n\nПроработанный: Ну и ладно.\nСлайд 3: Простой: Прости\n\nПроработанный: Бывает.\nСлайд 4: Обнимаю.')
const kkL = fallbackLayout(parseCarouselText(kk).slides, 't_poloviny' as any)
assert.deepEqual(kkL.map(s => !!kolonkiOf(s)), [true, true, true, false]); assert.equal(kolonkiOf(kkL[0])!.tr, 'Потом ответит.'); assert.equal(slideTextOf(kkL[0]), parseCarouselText(kk).slides[0])
// обложка называет положение, на слайде сверху ситуация (Арина 15.12: «сути не понятно»)
const ko = paryNaSlaydy('Слайд 1: Когда он долго не отвечает.\nСлайд 2: Молчит три часа / Все, я ему надоела. / Ответит.\nСлайд 3: Ситуация: Пришло «понятно»\nПростой: Что я сделала?\nПроработанный: Понятно ему.\nСлайд 4: Обнимаю.', ['Простой', 'Проработанный'])
assert.equal(ko, 'Слайд 1: Когда он долго не отвечает\nЧто думает простой человек, а что проработанный\nСлайд 2: Молчит три часа\nПростой: Все, я ему надоела.\n\nПроработанный: Ответит.\nСлайд 3: Пришло «понятно»\nПростой: Что я сделала?\n\nПроработанный: Понятно ему.\nСлайд 4: Обнимаю.')
for (const st of ['t_volna', 't_perepiska'] as const) {
  const L = fallbackLayout(parseCarouselText(ko).slides, st); assert.deepEqual(L.map(s => kolonkiOf(s)?.sit ?? null), [null, 'Молчит три часа', 'Пришло «понятно»', null]); assert.equal(L[0].big, 'Когда он долго не отвечает')
  assert.equal(slideTextOf(L[1]), parseCarouselText(ko).slides[1]); assert.deepEqual(paryPodStil(L, 't_ramka').map(s => kolonkiOf(s)?.tr ?? null), [null, 'Ответит.', 'Понятно ему.', null])
}
assert.equal(suggestStyles(ko)[0], 't_poloviny')
// 16.12: «это и это тоже» и одно начало
const tz = paryNaSlaydy('Слайд 1:\nЭто усталость: Нет сил. Все болит.\nИ это тоже усталость: Сидишь в машине у дома. Наорала из-за кружки.\nСлайд 2:\nэто обида: Молчишь. / и это тоже обида: Моешь посуду громче, чем надо.\nСлайд 3:\nЭто вина: Извиняешься.\n\nИ это тоже вина: Покупаешь всем подарки.\nПоследний слайд: Отдохни\nсегодня первой.', undefined, 'karusel_tozhe')
const tzS = parseCarouselText(tz).slides; assert.equal(tzS[1], 'Это обида: Молчишь.\n\nИ это тоже обида: Моешь посуду громче, чем надо.'); assert.equal(tzS[3], 'Отдохни сегодня первой.')
for (const st of ['t_volna', 't_perepiska', 't_foto'] as const) { const L = fallbackLayout(tzS, st); assert.deepEqual(L.map(s => tozheOf(s)?.l ?? null), ['Это усталость', 'Это обида', 'Это вина', null]); L.forEach((s, i) => assert.equal(slideTextOf(s), tzS[i])) }
assert.equal(tozheOf({ big: 'Это важно', small: 'И это тоже важно' }), null)
const od = paryNaSlaydy('Слайд 1: За что я больше не извиняюсь.\nСлайд 2: Больше не извиняюсь, что ушла\nв девять.\nСлайд 3: Больше не извиняюсь / за слезы.\nПоследний слайд: А ты?', undefined, 'karusel_nachalo')
assert.deepEqual(parseCarouselText(od).slides.slice(0, 2), ['За что я больше не извиняюсь', 'Больше не извиняюсь, что ушла в девять.'])
// разбор ответа модели (ревью 15.12): края, слэши в конце строки, лишние куски
const KM: [string, string] = ['Простой', 'Проработанный'], kr = (x: string) => parseCarouselText(paryNaSlaydy(`Слайд 1: Когда он молчит\nи ты уже все придумала\nСлайд 2: ${x}\nПоследний слайд: Ты нормальная.\nПросто тебе не все равно.`, KM)).slides
for (const x of ['Молчит три часа\nЯ ему надоела / Ответит.', 'Молчит три часа /\nЯ ему надоела /\nОтветит.', 'Молчит три часа / Простой: Я ему надоела / Проработанный: Ответит.', 'Молчит три часа\nПростой: Я ему надоела\nПроработанный: Ответит.', 'Молчит три часа / Я ему / надоела / Ответит.']) assert.deepEqual(kr(x), ['Когда он молчит и ты уже все придумала\nЧто думает простой человек, а что проработанный', 'Молчит три часа\nПростой: Я ему надоела\n\nПроработанный: Ответит.', 'Ты нормальная. Просто тебе не все равно.'], x)
assert.ok(kr('Он занят и/или обиделся / Все пропало / Ну и ладно')[1].startsWith('Он занят и/или обиделся\nПростой: Все пропало'))
// обложка после правки не склеивается в одну строку
assert.equal(slideTextOf(fallbackLayout(parseCarouselText(ko).slides, 't_volna')[0]), parseCarouselText(ko).slides[0])
// чужая картинка: обход через %2e%2e, табуляцию, ? и #
const ID = 'aaaa-1', OK = `${ID}/slide-1797353310123.jpg`
assert.ok(svoyaKartinka(ID, OK))
for (const x of [`${ID}/slide-/%2e%2e/%2e%2e/bbbb/avatar-1.jpg`, `${ID}/slide-1797353310123.jpg/../x`, `${ID}/slide-.%2E/x.jpg`, `${ID}/slide-.\t./x.jpg`, `${OK}?x=1`, `${OK}#x`, `${OK}\n`, 'bbbb/slide-1797353310123.jpg', `${ID}/avatar-1797353310123.jpg`, null, 5]) assert.equal(svoyaKartinka(ID, x), false, String(x))
assert.equal(svoyaKartinka('', '/slide-1797353310123.jpg'), false)
assert.deepEqual([tipKartinki(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), tipKartinki(Buffer.from([0x89, 0x50, 0x4e, 0x47])), tipKartinki(Buffer.from('<svg>')), tipKartinki(Buffer.alloc(0))], ['jpg', 'png', null, null])
// тяжелые мысли не для шуток
assert.ok(!TYAZHELO.test('Режу себе салат')); assert.ok(!TYAZHELO.test('Пакеты режут руки'))
assert.ok(paryNaSlaydy('Слайд 1: Когда он молчит\nСлайд 2: А / б / в\nСлайд 3: Г / д / е\nСлайд 4: Ж / з / и\nСлайд 5: К / л / м', KM).endsWith('Слайд 5: Узнаешь себя?'))
for (const m of ['Муж избивает, а я терплю', 'Клиентка режет себя', 'Дочка режет руки', 'Резала себя в юности', 'Порезала вены', 'РПП и вызывает рвоту', 'Сын в коме']) for (const k of ['karusel_sovet', 'karusel_prorab', 'karusel_chuvstvo']) assert.equal(dostupen(formatPo(k)!, { fakty: false, scena: false, tema: m, mysl: true, tyazhelo: tyazhelo19({ mysl: m }) }), false, `${k}: ${m}`)
assert.equal(dostupen(formatPo('karusel_prorab')!, { fakty: false, scena: false, tema: 'Панические атаки' }), false); assert.equal(dostupen(formatPo('karusel_sovet')!, { fakty: false, scena: false, tema: 'Он режет правду в глаза', mysl: true }), true)
for (const k of ['karusel_nachalo', 'karusel_tozhe', 'karusel_perevod', 'karusel_krug', 'karusel_tipy', 'karusel_mysl']) { const p = prompt19f(a, z(k, { primery: ['живая строка'] })).user; assert.ok(p.includes('живая строка') && !/undefined|—|ё/.test(p), k); assert.equal(dostupen(formatPo(k)!, { fakty: false, scena: false, tema: 'Утрата и горе' }), false) }
for (const k of ['karusel_prorab', 'karusel_chuvstvo']) { const p = prompt19f(a, z(k, { primery: ['живая строка'] })).user; assert.ok(p.includes('живая строка') && p.includes('без «я тоже»') && !/undefined|—/.test(p), k); assert.equal(dostupen(formatPo(k)!, { fakty: false, scena: false, tema: 'Утрата и горе' }), false) }

// на сайте пустой список почт не включает опыт никому
const env = process.env as Record<string, string | undefined>, bylo = env.NODE_ENV
env.NODE_ENV = 'production'; assert.equal(spisokOpytov(), ''); env.NODE_ENV = bylo; assert.ok(spisokOpytov())
// 16.12: схемы, карточка подборки, настройки «Где текст», обводка и языки
assert.deepEqual(krugOf({ big: 'Ты и отдыхаешь так же', small: 'Круг: Помогла → Сил нет → Злюсь' }), { sverhu: 'Ты и отдыхаешь так же', shagi: ['Помогла', 'Сил нет', 'Злюсь'] })
assert.deepEqual(krugOf({ big: 'Круг: А → Б → В → Г', small: '' })!.shagi.length, 4)
for (const x of ['Круг: А → Б', 'Замкнутый круг: я злюсь и молчу', 'Круг общения сузился', 'А → Б → В']) assert.equal(krugOf({ big: x, small: '' }), null, x)
assert.deepEqual(daNetOf({ big: 'Он не перезвонил?', small: 'Да: Обиделся\nНет: Занят' }), { vopros: 'Он не перезвонил?', da: 'Обиделся', net: 'Занят' })
for (const x of ['Ты устала? Да. Нет.', 'Да: поеду Нет: останусь', 'Устала? Нет: держусь Да: падаю']) assert.equal(daNetOf({ big: x, small: '' }), null, x)
for (const t of ['О чем: Почему стыдно. Бывает.\nЗачем читать: Там фразы.', 'О чем: Почему стыдно. Бывает. Зачем читать: Там фразы.']) assert.deepEqual(chastiKartochki(`Ирвин Ялом\n${t}`), { tiho: 'Ирвин Ялом', chasti: [{ metka: 'О чем', t: 'Почему стыдно. Бывает.' }, { metka: 'Зачем читать', t: 'Там фразы.' }] })
assert.deepEqual(chastiKartochki('Просто текст. Без меток.'), { tiho: '', chasti: [{ metka: '', t: 'Просто текст. Без меток.' }] })
const kg = parseCarouselText(paryNaSlaydy('Слайд 1: Почему ты устаешь.\nСлайд 2: Ты и отдыхаешь так же / Круг: Помогла всем -> Сил нет → Злюсь. → Стыдно\nСлайд 3: Сидишь\nв машине.\nСлайд 4: Он не перезвонил? / Да: Обиделся / Нет: Занят\nПоследний слайд: Можно иначе.', undefined, 'karusel_krug')).slides
assert.deepEqual([kg[0], kg[1], kg[2], kg[3]], ['Почему ты устаешь', 'Ты и отдыхаешь так же\nКруг: Помогла всем → Сил нет → Злюсь → Стыдно', 'Сидишь в машине.', 'Он не перезвонил?\nДа: Обиделся\nНет: Занят'])
const tp = parseCarouselText(paryNaSlaydy('Слайд 1: 5 типов людей в отпуске.\nСлайд 2: 1. Я на связи / Лежит на пляже. Отвечает.\nСлайд 3: «Мне только спросить». Спрашивает час.\nСлайд 4: Королева «я сама» с сумками / Несет пакеты. Молчит.\nПоследний слайд: Кто ты?', undefined, 'karusel_tipy')).slides
assert.deepEqual(tp, ['5 типов людей в отпуске', 'Я на связи.\nЛежит на пляже. Отвечает.', '«Мне только спросить».\nСпрашивает час.', 'Королева «я сама» с сумками.\nНесет пакеты. Молчит.', 'Кто ты?'])
for (const st of ['t_volna', 't_bumaga', 't_kadr'] as const) { const L = fallbackLayout(tp, st); assert.equal(L[1].big, 'Я на связи.', st) }
const obych = ['О чем это', 'Детство бывает один раз. Его не переиграть, зато можно дать себе то, чего не хватило тогда.', 'Выход там, где начинаете себя ругать. Остановитесь и скажите вслух, что устали сегодня.', 'Репетирует звонок в поликлинику за сутки и все равно сбрасывает, когда берут трубку. Потом стыдно.', 'Все']
assert.equal(fallbackLayout(obych, 't_volna')[1].big, 'Детство бывает один раз.')
// голос психолога доходит до коротких заданий (16.12)
{
  const pr = { voice_core: '1. Ритм: короткие фразы.', voice_summary: 'Ты начинаешь сразу с реакции и шутишь язвительно.', voice_samples: [{ text: 'Регистрация на вебинар по ссылке https://x.ru, успейте сегодня, мест осталось мало, ждем всех, кто хочет разобраться в себе и своих чувствах прямо сейчас.' }, { text: 'Не, ну такое я не могу пройти! Сижу, читаю советы и у меня глаз дергается 😳. Женщине изменили, а ей рассказывают, как стать мягче. Мягче она должна стать, понимаете? И вот сижу я и думаю: кто им вообще диплом выдал.', fit: true }] }
  const g = svoeIz(pr, 0)!
  assert.ok(g.kusok.startsWith('Не, ну такое') && !/😳|https/.test(g.kusok) && g.kratko.includes('язвительно') && !g.bezPriveta); assert.equal(svoeIz(pr, 1)!.bezPriveta, true)
  assert.equal(svoeIz({ full_name: 'Анна', tone_verbal: 'Смотри, давай честно.' }, 0), null, 'нет своих текстов: как раньше')
  assert.ok(svoeIz({ voice_samples: [{ text: 'Реакция на отказ у всех разная, и это нормально. Кто-то молчит сутки, кто-то пишет простыню, а кто-то делает вид, что ничего не было. Я тоже так умею.' }] }, 0), 'слово «реакция» не реклама')
  assert.equal(svoeIz({ voice_corrections: 'Не пишу «дорогие»' }, 0), null)
  assert.ok(svoeIz({ voice_samples: [{ text: 'слово '.repeat(300) }] }, 0)!.kusok.endsWith('слово'))
  assert.ok(prompt19f({ ...a, svoe: { kratko: '', kusok: 'Стоит 100$& и $` еще' } }, z('karusel_mysl')).user.includes('100$& и $` еще'))
  const a1 = { ...a, svoe: g }
  for (const k of ['karusel_mysl', 'karusel_tipy', 'karusel_krug', 'karusel_tozhe']) { const u = prompt19f(a1, z(k)).user; assert.ok(u.includes('Не, ну такое') && u.indexOf('Не, ну такое') < u.indexOf('Ответ в таком виде'), k) }
  for (const k of ['karusel_perevod', 'karusel_prorab']) { const u = prompt19f(a1, z(k)).user; assert.ok(!u.includes('Не, ну такое') && /В описании говоришь ты сама?,/.test(u), k) }
  for (const k of ['scenka', 'perevod', 'karusel_mysl']) assert.ok(!/Как говоришь именно ты|В описании говоришь ты сам/.test(prompt19f(k === 'karusel_mysl' ? a : a1, z(k)).user), k)
}
// рассказ без заголовков: одним блоком, цитата не рвется, на цвет сцену не выносим; у «Пяти типов» имя остается заголовком
const om = ['Ты опять весь вечер смотришь сериал', 'Ты приходишь с работы, разогреваешь ужин и падаешь на диван. Включаешь серию. Потом следующую.', 'Видишь книгу. Даже не открыла.', 'Тебе проще считать себя ленивой, чем признать: сил нет даже на то, что ты любишь.', 'Скажи себе: «Я люблю читать. Но сегодня я устала даже для этого».', 'Я бы тоже легла.']
for (const st of ['t_volna', 't_bumaga', 't_kadr'] as const) { const L = fallbackLayout(om, st); L.slice(1, 5).forEach((s, i) => { assert.equal(`${s.big}${s.small}`, om[i + 1], st); assert.notEqual(s.role, 'stop', st) }) }
const oo = otdelitOpisanie('Слайд 1: А\nПоследний слайд: Б\n\n**Описание:** Так делают не от вредности — так учили.\nА у тебя как было?')
assert.deepEqual([oo.slaydy, oo.opisanie.includes('\n'), oo.opisanie.endsWith('А у тебя как было?')], ['Слайд 1: А\nПоследний слайд: Б', false, true]); assert.equal(otdelitOpisanie('Слайд 1: А').opisanie, '')
for (const m of ['Описание:', '**Описание**:', '**Описание:**', '## Описание:', '### Описание\n', 'Описание\n', 'Описание к карусели:', 'Описание (под каруселью):', 'Описание -', 'Подпись под каруселью:']) assert.deepEqual(otdelitOpisanie(`Слайд 1: А\nПоследний слайд: Б\n\n${m} Так учили.\nА у тебя?`), { slaydy: 'Слайд 1: А\nПоследний слайд: Б', opisanie: 'Так учили. А у тебя?' }, m)
assert.equal(otdelitOpisanie('Слайд 1: А\nОписание: нет\nСлайд 2: Б').opisanie, '')
for (const [kr, dn] of [['Почему / Круг: А да → Б → В', 'Он ушел? / Да — Обиделся / Нет — Занят'], ['Почему\nА да → Б → В → Г', 'Он ушел? / Да. Обиделся / Нет. Занят'], ['Почему / Круг: А да - Б - В', 'Он ушел / ДА: Обиделся / НЕТ: Занят']]) {
  const q = fallbackLayout(parseCarouselText(paryNaSlaydy(`Слайд 1: О\nСлайд 2: ${kr}\nСлайд 3: Сидишь. Да. И молчишь. Нет. Встаешь\nСлайд 4: Почему\nСлайд 5: ${dn}\nПоследний слайд: Все`, undefined, 'karusel_krug')).slides, 't_volna')
  assert.ok(krugOf(q[1]), kr); assert.deepEqual(daNetOf(q[4]), { vopros: 'Он ушел?', da: 'Обиделся', net: 'Занят' }, dn); assert.equal(daNetOf(q[2]), null)
}
assert.ok(opisanieGoditsya('Часто за этим стоит желание похудеть так, чтобы наконец похвалили дома. А тебя за что хвалили?', 'Другое'))
assert.ok(opisanieGoditsya('Так говорят не от вредности. Обычно самим когда-то так отвечали, и другого способа человек не видел. А как отвечали тебе?', 'Делай как знаешь'))
for (const x of ['', 'Коротко.', 'Слайд 2 про то, как мама говорит и что она на самом деле имеет в виду сегодня.', 'Блядь, ну почему так всегда выходит, когда мама звонит вечером после работы.']) assert.equal(opisanieGoditsya(x, 'Делай как знаешь'), false, x)
const shS = parseCarouselText('Слайд 1: Почему ты устаешь\nСлайд 2: Ты и отдыхаешь так же\nКруг: Помогла → Сил нет → Злюсь\nСлайд 3: Он не перезвонил?\nДа: Обиделся\nНет: Занят\nСлайд 4: Лечение от любви\nИрвин Ялом\nО чем: Истории из кабинета.\nСлайд 5: А ты?').slides
for (const st of ['t_volna', 't_plashka', 't_podborka', 't_perevod', 't_perepiska'] as const) { const L = fallbackLayout(shS, st); assert.ok(krugOf(L[1]) && daNetOf(L[2]), st); L.forEach((s, i) => assert.equal(slideTextOf(s), shS[i], st)) }
assert.deepEqual(normOptions({ mesto: 'verh', yazL: '  Мамин ', yazR: 5, accentKind: 'circle', chuzhoe: 1 }), { accentKind: 'circle', mesto: 'verh', yazL: 'Мамин' })
assert.deepEqual(normOptions({ mesto: null, yazL: '', accentKind: 'x' }), {})
const pk = parseCarouselText(paryNaSlaydy('Слайд 1: Перевожу с маминого\nна человеческий.\nСлайд 2: «Делай как знаешь.» / Я против.\nСлайд 3: «Я же волнуюсь»\nМне страшно.\nСлайд 4: «Ничего страшного» / Запомню навсегда.\nПоследний слайд: А что говорит\nтвоя?', undefined, 'karusel_perevod')).slides
assert.deepEqual([pk[0], pk.length, pk[4]], ['Перевожу с маминого на человеческий', 5, 'А что говорит твоя?'])
for (const x of ['«Я не обижаюсь». Что мама хочет сказать / Перевожу с маминого на человеческий', '«Я не обижаюсь». Что мама хочет сказать\nПеревожу с маминого на человеческий.', '«Я не обижаюсь». Что мама хочет сказать. «Перевожу с маминого на человеческий»']) assert.equal(parseCarouselText(paryNaSlaydy(`Слайд 1: ${x}\nСлайд 2: «А» / Б.\nСлайд 3: «В» / Г.\nПоследний слайд: А у тебя?`, undefined, 'karusel_perevod')).slides[0], '«Я не обижаюсь». Что мама хочет сказать\nПеревожу с маминого на человеческий', x)
assert.deepEqual(fallbackLayout(pk, 't_perevod').map(s => !!paraOf(s)), [false, true, true, true, false])
assert.equal(suggestStyles('Слайд 1: Перевожу мамины фразы\nСлайд 2: «А»\n\nБ.\nСлайд 3: «В»\n\nГ.\nСлайд 4: Все.')[0], 't_perevod'); assert.equal(suggestStyles('Слайд 1: Советы от тоски\nСлайд 2: «А»\n\nБ.\nСлайд 3: «В»\n\nГ.\nСлайд 4: Все.')[0], 't_galochka')
console.log('ревью 15.12: все проверки прошли')
