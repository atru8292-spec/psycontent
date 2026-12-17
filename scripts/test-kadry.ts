// разбор рилса без голоса на кадры: npx tsx scripts/test-kadry.ts
import assert from 'node:assert/strict'
import { razobratKadry, vseNadpisi, podKadrami } from '../lib/kadry'
import { montazh, razobratNadpisi } from '../lib/montazh'
import { popravitGuard } from '../lib/generation/zh6/write'
const r = razobratKadry('Кадр 1: Психолог: А что случится, если получится средненько?\nКадр 2: Человек, который годами собирается рисовать: *поднимает чистый блокнот и прячет за ним лицо*', ['Экран 1, 4 секунды: Психолог', 'Экран 2, 3-4 секунды: Человек', 'Сними за домашним столом'])!
assert.deepEqual(r, [{ nadpis: 'Психолог: А что случится, если получится средненько?', deystvie: '', sekundy: 4 }, { nadpis: 'Человек, который годами собирается рисовать', deystvie: 'поднимает чистый блокнот и прячет за ним лицо', sekundy: 4 }])
assert.equal(vseNadpisi(r), 'Психолог: А что случится, если получится средненько?\n\nЧеловек, который годами собирается рисовать')
assert.equal(podKadrami(r), '2 кадра по 4 секунды. Значок справа копирует одну надпись')
assert.equal(podKadrami([...r, { nadpis: 'а', deystvie: '' }]), '3 кадра. Значок справа копирует одну надпись')
assert.equal(razobratKadry('Кадр 1: POV: нет пары\nКадр 2: УЖИН / Включаю чужие разговоры')![1].nadpis, 'УЖИН\nВключаю чужие разговоры')
assert.equal(razobratKadry('Кадр 1: POV: гулять. *открываешь ноутбук*\nвторая строка\nКадр 2: 24/7 на связи')![1].nadpis, '24/7 на связи')
assert.equal(razobratKadry('Кадр 1: *молча смотрит в окно*\nКадр 2: Спустя год:')![1].nadpis, 'Спустя год:')
for (const t of ['', 'Просто речь в камеру', '«Назови мне сумму»\n«Я тебя люблю»', 'Кадр 1: один', 'Вступление\nКадр 1: а\nКадр 2: б']) assert.equal(razobratKadry(t), null, t)
// ревью 17.12: мат со звездочкой, точка после действия, чужая метка, «он / она», номера секунд, быстрая правка
const dva = (t: string, kod = '') => razobratKadry(`Кадр 1: а\nКадр 2: ${t}`, [], kod)![1]
assert.deepEqual(dva('Ну п*здец: *смотрит в стену*'), { nadpis: 'Ну п*здец', deystvie: 'смотрит в стену' })
assert.deepEqual(dva('Какого х*я ты оп*ть молчишь'), { nadpis: 'Какого х*я ты оп*ть молчишь', deystvie: '' })
assert.deepEqual(dva('Вот так: *смотрит в стену*.'), { nadpis: 'Вот так', deystvie: 'смотрит в стену' })
assert.equal(dva('он / она и телефон').nadpis, 'он / она и телефон'); assert.equal(dva('одна *звездочка').nadpis, 'одна *звездочка')
assert.deepEqual(dva('Человек, который молчит: (закрывает лицо подушкой)', 'reakciya'), { nadpis: 'Человек, который молчит', deystvie: 'закрывает лицо подушкой' })
assert.equal(dva('Опять понедельник (и снова)', 'ekran').nadpis, 'Опять понедельник (и снова)')
assert.equal(razobratKadry('Кадр 1: а\nКадр 2 (3 секунды): б\nКадр 3: в'), null)
assert.deepEqual(razobratKadry('Кадр 2: б\nКадр 3: в', ['Экран 2, 3 секунды: б', 'Экран 3, 5 секунд: в'])!.map(k => k.sekundy), [3, 5])
const bylo = 'Кадр 1: Психолог: Что случится?\nКадр 2: Человек, который молчит: *закрывает лицо подушкой*'
assert.equal(popravitGuard(bylo, bylo.replace('случится', 'будет'), false), '')
for (const [x, y] of [['*закрывает лицо подушкой*', '(закрывает лицо подушкой)'], [' *закрывает лицо подушкой*', ''], ['Кадр 2: ', '']]) assert.equal(popravitGuard(bylo, bylo.replace(x, y), false), 'сломаны кадры')
// монтаж по видам рилса (17.12): точная надпись в шаге, без слов, на которых новичок бросает
assert.deepEqual(razobratNadpisi('«Почему я боюсь?»; плашки: «В детстве», «Школа».'), { glavnaya: 'Почему я боюсь?', poHodu: ['В детстве', 'Школа'] })
assert.deepEqual(razobratNadpisi('«Покажи телефон». «Тогда расстаемся».'), { glavnaya: '«Покажи телефон». «Тогда расстаемся».', poHodu: [] })
assert.deepEqual(razobratNadpisi('Как остаться / 1. Любовь / 2. Здоровье'), { glavnaya: 'Как остаться', poHodu: ['Любовь', 'Здоровье'] })
const mz = (kod: string, nadpis: string, kakSnyat: string[] = [], kadry: any = null) => montazh({ kod, nadpis, kadry, opisanie: true, kakSnyat })!
assert.equal(mz('mysl', 'Опять не сплю?').gde, 'Instagram'); assert.ok(mz('mysl', 'Опять не сплю?').shagi[1].includes('«Опять не сплю?»'))
assert.equal(mz('spor', '«а»; «б»').vid, 'po_hodu'); assert.equal(montazh({ kod: 'ekran', nadpis: '', kadry: null, opisanie: true, kakSnyat: ['Экран 1, 3 секунды: а'] }), null, 'не разобрался: шаги модели')
assert.equal(mz('sessiya', 'а').vid, 'roli'); assert.ok(mz('sessiya', 'а').okna && !mz('scenka', 'а').okna); assert.equal(mz('golos', 'а').vid, 'roli')
assert.equal(mz('reakciya', '', [], r).vid, 'kadry_otdelno'); assert.equal(mz('ekran', '', [], r).vid, 'kadry_fon'); assert.equal(montazh({ kod: 'film_bez', nadpis: 'а', kadry: null, opisanie: true, kakSnyat: [] }), null)
assert.deepEqual(mz('mysl', 'а', ['Сядь у окна', 'Помолчи после вопроса; в CapCut добавь хук', 'Добавь плашки в CapCut']).snyat, ['Сядь у окна', 'Помолчи после вопроса', 'Снимай обычной камерой, телефон вертикально. Текст положи рядом: подглядывать и менять слова можно'])
assert.ok(mz('istoriya', 'Я сказала: «Ничего».').shagi[1].includes('«Я сказала: «Ничего»»'))
assert.ok(mz('ekran', '', [], [{ nadpis: 'а', deystvie: '', sekundy: 11 }, { nadpis: 'б', deystvie: '', sekundy: 10 }]).snyat[0].includes('21 секунда'))
assert.ok(!mz('scenka', 'а', ['Сними все мамины реплики, повернувшись вправо', 'Вздохни перед ответом']).snyat.some(x => /все мамины/.test(x)))
for (const kod of ['mysl', 'spor', 'voprosy', 'scenka', 'sessiya', 'reakciya', 'ekran']) for (const x of [...mz(kod, '«а»; «б»', [], ['reakciya', 'ekran'].includes(kod) ? r : null).shagi, ...mz(kod, 'а', [], ['reakciya', 'ekran'].includes(kod) ? r : null).snyat]) assert.ok(!/(?<![а-яё])хук|плашк|маск|[ёЁ—–]/iu.test(x), x)
console.log('кадры: все проверки прошли')
