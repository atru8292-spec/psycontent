// Тесты скана и фактов на выдуманных данных (без сети и модели): npx tsx scripts/test-skan.ts
import assert from 'node:assert/strict'
import { nikIz, proverkaProfilya, sobrat, type Post } from '../lib/skan/apify'
import { ochistit, hity, razStroka, shablonyPodpisey, bezShablonov, rubriki, istochnik, fakty, mediana } from '../lib/skan/fakty'
import { podskazkiAnkety } from '../lib/skan/podskazki'
import { imyaIzProfilya } from '../lib/skan/chernovik'
import { podpisat, podpisVerna, podZamkom } from '../lib/skan/zashchita'
import { dlyaEkrana } from '../lib/skan/hranenie'
import { estVTekstah, kusokIz, kandidatRechi, pohozheNaRech, svoyHost } from '../lib/skan/razbor'

let n = 0
const t = (name: string, f: () => void) => { f(); n++; void name }
const NOW = Date.parse('2026-12-07T12:00:00Z')
const den = (d: number) => new Date(NOW - d * 86_400_000).toISOString()
let k = 0
const P = (o: Partial<Post>): Post => ({ kod: `k${++k}`, tip: 'rils', data: den(3), avtor: 'psy', zakrep: false, prosmotry: 1000, layki: 50, komm: 2, podpis: '', dlit: 60, ...o })

t('ник', () => {
  assert.equal(nikIz('@Anna.Psy'), 'anna.psy')
  assert.equal(nikIz('https://www.instagram.com/anna_psy/?igsh=abc'), 'anna_psy')
  assert.equal(nikIz('instagram.com/anna_psy'), 'anna_psy')
  assert.equal(nikIz('анна'), null)
  assert.equal(nikIz('a..b'), null)
  assert.equal(nikIz('https://instagram.com/p/Cxyz/'), null)
  assert.equal(nikIz(''), null)
})

t('ошибки профиля', () => {
  assert.deepEqual(proverkaProfilya([]), { oshibka: 'ne_nayden' })
  assert.deepEqual(proverkaProfilya([{ username: 'x', error: 'not_found', errorDescription: 'Profile does not exist' }]), { oshibka: 'ne_nayden' })
  assert.deepEqual(proverkaProfilya([{ username: 'x', error: 'Restricted profile', isRestrictedProfile: true }]), { oshibka: 'ogranichen' })
  assert.deepEqual(proverkaProfilya([{ username: 'x', private: true }]), { oshibka: 'zakryt' })
  assert.deepEqual(proverkaProfilya([{ username: 'x', error: 'something' }]), { oshibka: 'sboy' })
  assert.ok('p' in proverkaProfilya([{ username: 'x', private: false }]))
})

t('сборка: просмотры из рилсов, закреп из профиля, лишнее не берем', () => {
  const s = sobrat(
    { username: 'psy', fullName: 'Анна', biography: 'психолог', followersCount: 10, latestPosts: [
      { shortCode: 'A', timestamp: den(1), type: 'Video', likesCount: 5, caption: 'подпись', isPinned: true, latestComments: [{ text: 'чужое' }] },
      { shortCode: 'B', timestamp: den(2), type: 'Sidecar', likesCount: 7, images: ['u1', 'u2'] },
    ] },
    [{ shortCode: 'A', timestamp: den(1), type: 'Video', ownerUsername: 'psy', videoPlayCount: 900, likesCount: 6, caption: '' }],
  )
  const a = s.posty.find(p => p.kod === 'A')!
  assert.equal(a.prosmotry, 900)
  assert.equal(a.zakrep, true)
  assert.equal(a.podpis, 'подпись')
  assert.equal(s.posty.find(p => p.kod === 'B')!.slaidy?.length, 2)
  assert.ok(!JSON.stringify(s).includes('чужое'))
  assert.equal(s.posty[0].kod, 'A')
})

t('чистка: чужие, закрепы, старые, пробные', () => {
  const r = ochistit([
    P({ kod: 'a' }), P({ kod: 'a' }), P({ avtor: 'drugoy' }), P({ zakrep: true }), P({ data: den(90) }), P({ prosmotry: 12 }), P({ tip: 'karusel', prosmotry: null }),
  ], 'psy', NOW)
  assert.equal(r.posty.length, 2)
  assert.deepEqual(r.vybrosheno, { chuzhie: 1, zakrep: 1, probnye: 1, starye: 1 })
})

t('хит: 300 при обычных 200 не хит, втрое и заметно хит', () => {
  const rovno = [...Array(8)].map(() => P({ prosmotry: 200 }))
  assert.equal(hity([...rovno, P({ prosmotry: 300 })]).length, 0)
  assert.equal(hity([...rovno, P({ prosmotry: 650 })]).length, 0)       // втрое, но разница меньше 500
  const h = hity([...rovno.map(p => ({ ...p, prosmotry: 1000 })), P({ kod: 'H', prosmotry: 15000 })])
  assert.equal(h.length, 1)
  assert.equal(h[0].kod, 'H')
  assert.equal(razStroka(h[0]), 'В 15 раз больше просмотров, чем обычно собирают твои ролики')
  assert.equal(hity([...Array(4)].map(() => P({ prosmotry: 100 })).concat(P({ prosmotry: 9000 }))).length, 0, "мало роликов")
  // ролик без просмотров медиану не тянет
  assert.equal(hity([...Array(8)].map(() => P({ prosmotry: 1000 })).concat([...Array(6)].map(() => P({ prosmotry: null })))).length, 0)
})

t('хит поста при скрытых лайках меряется комментариями', () => {
  const posty = [...Array(7)].map(() => P({ tip: 'foto', prosmotry: null, layki: 0, komm: 2 })).concat(P({ kod: 'F', tip: 'foto', prosmotry: null, layki: 0, komm: 20 }))
  const h = hity(posty)
  assert.equal(h[0]?.mera, 'komm')
  assert.equal(razStroka(h[0]), 'В десять раз больше комментариев, чем обычно собирают твои посты')
})

t('раз словами, целыми', () => {
  const s = (raz: number) => razStroka({ kod: 'x', tip: 'rils', mera: 'prosmotry', znachenie: 0, obychno: 0, raz })
  assert.match(s(3.8), /^Втрое больше/)
  assert.match(s(7.2), /^В семь раз больше/)
  assert.match(s(22), /^В 22 раза больше/)
  assert.match(s(12), /^В 12 раз больше/)
  assert.match(s(173.4), /^В 173 раза больше/)
  assert.ok(!/обычного|,\d/.test(s(7.2)))
})

t('шаблоны подписей и рубрики', () => {
  const podpisi = [
    'Это блог психолога ✨ Оставайтесь со мной',
    'Эмпатия это дар.\nЭто блог психолога ✨Оставайтесь со мной',
    'Это блог психолога ✨ Оставайтесь со мной #психолог',
    'Что думаете? Пишите в комментариях, обсудим 😉',
    'Что думаете? Пишите в комментариях, поболтаем)',
    'Что думаете? Пишите в комментариях',
    'Когда мама звонит в десятый раз, ты уже не берешь трубку.',
  ]
  const sh = shablonyPodpisey(podpisi)
  assert.equal(bezShablonov(podpisi[1], sh), 'Эмпатия это дар.')
  assert.equal(bezShablonov(podpisi[3], sh), '')
  assert.equal(bezShablonov(podpisi[6], sh), podpisi[6])
  assert.equal(bezShablonov('Текст про стыд #психолог #стыд', new Set()), 'Текст про стыд')
  const posty = ['Упрощаю жизнь тревожников, день 1\nпро сон', 'Упрощаю жизнь тревожников, день 2\nпро еду', 'Упрощаю жизнь тревожников, день 3\nпро звонки', 'Другое']
    .map(podpis => P({ podpis }))
  const r = rubriki(posty)
  assert.equal(r.length, 1)
  assert.equal(r[0].kody.length, 3)
  // одинаковая строка с «блогом» это шаблон, не рубрика
  assert.equal(rubriki(['Блог врача-психотерапевта', 'Блог врача-психотерапевта', 'Блог врача-психотерапевта'].map(podpis => P({ podpis }))).length, 0)
})

t('источник слов и ситуация', () => {
  assert.equal(istochnik([...Array(6)].map(() => P({ podpis: 'х'.repeat(300) }))), 'podpisi')
  assert.equal(istochnik([...Array(6)].map(() => P({ podpis: 'коротко' }))), 'rech')
  assert.equal(istochnik([...Array(3)].map(() => P({ tip: 'karusel', podpis: '' })).concat([...Array(3)].map(() => P({ podpis: '' })))), 'slaidy')
  assert.equal(fakty([...Array(4)].map(() => P({})), 'psy', NOW).fakty.situaciya, 'malo')
  assert.equal(fakty([...Array(8)].map(() => P({ data: den(80) })), 'psy', NOW).fakty.situaciya, 'molchit')
  assert.equal(fakty([...Array(8)].map(() => P({ prosmotry: 1000 })), 'psy', NOW).fakty.situaciya, 'rovno')
  assert.equal(fakty([...Array(8)].map(() => P({ prosmotry: 1000 })).concat(P({ prosmotry: 9000 })), 'psy', NOW).fakty.situaciya, 'hit')
  assert.equal(mediana([1, 2, 3, 100]), 2.5)
  // молчит: разбираем последние 10 без окна, а не пустоту
  const m = fakty([...Array(14)].map((_, i) => P({ data: den(80 + i) })), 'psy', NOW)
  assert.equal(m.fakty.situaciya, 'molchit')
  assert.equal(m.posty.length, 10)
  // маленький блог
  assert.equal(fakty([...Array(8)].map(() => P({ prosmotry: 150 })), 'psy', NOW).fakty.malenkiy, true)
  assert.equal(fakty([...Array(8)].map(() => P({ prosmotry: 1500 })), 'psy', NOW).fakty.malenkiy, false)
  // реклама не хит и не в счете
  assert.equal(fakty([...Array(8)].map(() => P({ prosmotry: 1000 })).concat(P({ prosmotry: 90000, reklama: true })), 'psy', NOW).fakty.situaciya, 'rovno')
})

t('речь или песня', () => {
  const rech = 'Когда мама звонит в десятый раз, ты уже не берешь трубку и сидишь с телефоном в руке. Потом пишешь ей, что была занята, и весь вечер ходишь с этим комом. Хочется просто, чтобы тебя услышали один раз и не проверяли.'
  assert.ok(pohozheNaRech(rech, 20))
  assert.ok(!pohozheNaRech(rech, 120), 'слов мало на длину ролика')
  const pesnya = Array(6).fill('я буду ждать тебя всегда я буду ждать тебя').join(' ')
  assert.ok(!pohozheNaRech(pesnya, 30))
  assert.ok(!pohozheNaRech('музыка', 10))
})

t('кого расшифровывать', () => {
  const posty = [...Array(8)].map(() => P({ prosmotry: 1000, audio: 'a' })).concat(P({ kod: 'H', prosmotry: 9000, audio: 'a' }))
  const f = fakty(posty, 'psy', NOW).fakty
  assert.equal(kandidatRechi(posty, f)?.kod, 'H')
  assert.equal(kandidatRechi(posty, { ...f, istochnik: 'podpisi' }), null)
})

t('проверка цитат и кусков', () => {
  assert.ok(estVTekstah('Ты опять «не такая»', ['Ты опять не такая, говорит мама.']))
  assert.ok(!estVTekstah('Ты снова виновата', ['Ты опять не такая']))
  assert.equal(kusokIz('совсем другие слова про тревогу и звонки маме', 'тревога и звонки'), null)
  assert.ok(kusokIz('я молчу, когда мне больно, и думаю, что так правильно', 'Я молчу, когда мне больно, и думаю, что так правильно. А потом'))
})

t('подсказки анкеты', () => {
  const prof = (shapka: string, ssylki: { url: string; podpis: string }[] = []) => ({ nik: 'psy', imya: 'Анна', shapka, podpischiki: 1, vsegoPostov: 1, biznesKategoriya: null, ssylki, avatar: null })
  const a = podskazkiAnkety(prof('Психолог для тех, кто устал\nЗапись на консультацию ↓', [{ url: 'https://t.me/anna', podpis: '' }]), [])
  assert.deepEqual(a.cel.map(x => x.cel), ['konsultacii'])
  assert.equal(a.zapis, 'tg')
  assert.deepEqual(a.format, ['Индивидуально'])
  const b = podskazkiAnkety(prof('Набор в группу открыт\nПрограмма на 2027'), [P({ podpis: 'Пишите слово ГАЙД' }), P({ podpis: 'Забирай бесплатный гайд' })])
  assert.deepEqual(b.cel.map(x => x.cel).sort(), ['besplatnoe', 'gruppy', 'produkt'])
  assert.equal(b.cel.find(x => x.cel === 'besplatnoe')?.gde, 'в подписях')
  assert.equal(b.zapis, null)
  assert.equal(podskazkiAnkety(prof('Запись в директ'), []).zapis, 'direct')
  assert.deepEqual(podskazkiAnkety(prof('Про жизнь и материнство'), [P({ podpis: 'Пишите свое мнение' }), P({ podpis: 'Пишите свое мнение' })]).cel, [])
})

t('имя из профиля', () => {
  assert.equal(imyaIzProfilya('Клинический психолог | гештальт-терапевт | Екатеринбург'), '')
  assert.equal(imyaIzProfilya('Маша | Психолог путешественник'), 'Маша')
  assert.equal(imyaIzProfilya('Психотерапевт | Татьяна | ВРАЧ'), 'Татьяна')
  assert.equal(imyaIzProfilya('ПСИХОАНАЛИТИЧЕСКИЙ ПСИХОЛОГ АНГЕЛИНА'), '')
})

t('скачивание только из хранилища Instagram', () => {
  assert.ok(svoyHost('https://scontent-waw2-2.cdninstagram.com/o1/v/x.mp4'))
  assert.ok(svoyHost('https://instagram.fxyz1-1.fbcdn.net/v/t51/x.jpg'))
  assert.ok(!svoyHost('http://scontent.cdninstagram.com/x.jpg'))
  assert.ok(!svoyHost('https://127.0.0.1:8090/transcribe'))
  assert.ok(!svoyHost('https://evilcdninstagram.com/x'))
  assert.ok(!svoyHost('https://cdninstagram.com.evil.ru/x'))
  assert.ok(!svoyHost('не адрес'))
})

t('подпись разрешения на разбор', () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key'
  const p = podpisat('u1', 'anna_psy', 1000)
  assert.ok(podpisVerna('u1', 'anna_psy', 1000, p))
  assert.ok(!podpisVerna('u1', 'chuzhoy', 1000, p), 'другой ник')
  assert.ok(!podpisVerna('u2', 'anna_psy', 1000, p), 'другой человек')
  assert.ok(!podpisVerna('u1', 'anna_psy', 1001, p), 'другое согласие')
  assert.ok(!podpisVerna('u1', 'anna_psy', 1000, undefined))
})

t('протухший разбор и что уходит на экран', () => {
  const star = Date.now() - 60 * 60_000
  const a = dlyaEkrana({ v: 1, nik: 'x', status: 'idet', popytki: [], nachat: star, podpis: 'sekret', golos: { obrazcy: [{ text: 'речь', kind: 'speech' }], voiceCore: 'слепок' } })!
  assert.equal(a.status, 'oshibka')
  assert.ok(!JSON.stringify(a).includes('sekret') && !JSON.stringify(a).includes('слепок') && !JSON.stringify(a).includes('речь'))
  const b = dlyaEkrana({ v: 1, nik: 'x', status: 'razbor', popytki: [], nachat: star, rezultat: { a: 1 } })!
  assert.equal(b.status, 'gotovo')
  assert.equal(dlyaEkrana({ v: 1, nik: 'x', status: 'idet', popytki: [], nachat: Date.now() })!.status, 'idet')
})

console.log(`скан: ${n} групп тестов прошли`)
// замок: второй вызов при занятом замке не ждет, а получает «занят»
;(async () => {
  let pusti!: () => void
  const pervyy = podZamkom('k', () => new Promise<string>(r => { pusti = () => r('ok') }))
  assert.equal(await podZamkom('k', async () => 'vtoroy'), 'zanyat')
  pusti(); assert.equal(await pervyy, 'ok')
  assert.equal(await podZamkom('k', async () => 'snova'), 'snova')
  console.log('скан: замок ok')
})().catch(e => { console.error(e); process.exit(1) })
