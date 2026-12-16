// «О тебе» без модели и базы: npx tsx scripts/test-o-tebe.ts
import assert from 'node:assert/strict'
import { strokaOSebe, zovet, neBeruStroka, pohozheNaKlienta, vybratIstoriyu, kodIstorii } from '../lib/o-tebe'
import { bezImenBlizkih as b, imenaOstalis } from '../lib/generation/zh13/blizkie'

const d = '2026-12-02T09:00:00Z', sey = Date.parse('2026-12-17T09:00:00Z')
const p = { o_sebe_stroka: 'Я Ольга, психолог. Места есть, пиши в директ' }
const tri = (x: object) => Array.from({ length: 3 }, () => ({ created_at: d, ...x }))
assert.equal(strokaOSebe(p, [], sey), p.o_sebe_stroka)
assert.equal(strokaOSebe(p, tri({ podpis: 'Пиши в директ' }), sey), 'Я Ольга, психолог.')
assert.equal(strokaOSebe(p, tri({ priglashenie: 'x' }), sey), 'Я Ольга, психолог.')
assert.equal(strokaOSebe(p, tri({ podpis: 'просто' }), sey), p.o_sebe_stroka)
assert.equal(strokaOSebe({ ...p, o_sebe_net: true }, [], sey), ''); assert.equal(strokaOSebe({}, [], sey), '')
for (const x of ['Места в терапию есть', 'Запись в директ', 'Пишите в личку', 'записаться по ссылке', 'Есть свободные места', 'Приходи на встречу, ссылка в профиле', 'Есть окно на среду', 'Пиши мне']) assert.ok(zovet(x), x)
for (const x of ['Пишу для тех, кто устал', 'Мои записки о тревоге', 'Аня, психолог', 'Говорю о местах, где тесно', 'Место, где можно не быть сильной', 'Не находишь себе места', 'Злой директор', 'Пиши в комментариях, как у тебя']) assert.ok(!zovet(x), x)

assert.equal(neBeruStroka({}), ''); assert.match(neBeruStroka({ ne_beru: ' с детьми до 12,\n«с зависимостями». ' }), /запросами: с детьми до 12, с зависимостями\. Не/)
for (const x of ['Ко мне пришла женщина', 'Клиентка сказала', 'На сессии он молчал', 'обратилась ко мне мама']) assert.ok(pohozheNaKlienta(x), x)
for (const x of ['Я сама была клиенткой пять лет', 'Мой психолог на сессии сказал: «поплачь»', 'Провалила экзамен и ревела']) assert.ok(!pohozheNaKlienta(x), x)

const [A, B, C] = ['первая', 'вторая', 'третья'], k = kodIstorii
assert.deepEqual(vybratIstoriyu([A, B, C], []), { tekst: A, kod: k(A), novaya: true })
assert.equal(vybratIstoriyu([A, B, C], [k(A)])!.tekst, B)
assert.deepEqual(vybratIstoriyu([A, B, C], [k(B), null, k(C), k(A)]), { tekst: A, kod: k(A), novaya: false })
assert.equal(vybratIstoriyu([A, B], [k(A), k(B), k(A)])!.tekst, B); assert.equal(vybratIstoriyu([' ', ''], []), null)

for (const [x, y] of [
  ['Мой муж Саша забыл про годовщину. Саша потом извинился, и я простила Сашу.', 'Мой муж забыл про годовщину. Муж потом извинился, и я простила мужа.'],
  ['Поругалась с мужем Антоном. Антон ушел, я позвонила Антону.', 'Поругалась с мужем. Муж ушел, я позвонила мужу.'],
  ['Сестра Оля приехала. Я сказала Оле правду и думала об Оле.', 'Сестра приехала. Я сказала сестре правду и думала о сестре.'],
  ['С подругой Леной не говорили год. Лена написала первой.', 'С подругой не говорили год. Подруга написала первой.'],
  ['Сестра моя Оля приехала. Оля плакала.', 'Сестра моя приехала. Сестра плакала.'],
  ['Саша, мой муж, молчал. Я ждала Сашу.', 'Мой муж, молчал. Я ждала мужа.'],
  ['Мужа зовут Саша. Саша забыл про меня.', 'Муж забыл про меня.'],
  ['Муж Саша Иванов ушел.', 'Муж ушел.'],
  ['Свекор Иван позвонил.', 'Свекор позвонил.'],
  ['Сын Андрей пошел в школу. У Андрея болел живот.', 'Сын пошел в школу. У сына болел живот.'],
]) assert.equal(b(x), y)
// без роли, не имя, город: не трогаем
for (const x of ['Оля сказала правду.', 'Муж Сказал и ушел.', 'Мама. Вера в себя пришла позже.', 'Уехала к маме в Самару.', 'Мама купила «Роман с камнем».']) assert.equal(b(x), x)
assert.deepEqual(imenaOstalis('Мой муж Саша ушел. Дети Маша и Петя молчали.'), ['Маша', 'Петя']); assert.deepEqual(imenaOstalis('Вера в себя пришла позже. Мама купила хлеб.'), [])
console.log('о тебе: ок')
