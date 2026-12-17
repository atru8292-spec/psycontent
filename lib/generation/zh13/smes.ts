// zh13: смесь целей в блоге психолога (задача 19.11, часть 4). На каждые 5 текстов: 2 узнавание, 1 польза, 1 спор,
// 1 доверие; код считает по истории текстов психолога (окно = тексты с начала текущей пятерки). Спорный тезис не два
// раза подряд и не на тяжелых темах. Формат и вид хука не два раза подряд. При «Подбери сам» модель ранжирует форматы
// под тему (podbor.ts), код берет первый из ранжирования, который держит смесь; если такого нет, по кругу KRUG_AUTO.
import { FORMATY, KARUSELI_PAR, KRUG_AUTO, formatPo, vAvto, type Cel, type Huk, type Format13 } from './formaty'
import { NE_DLYA_SMERTI } from '@/lib/mysli-o-smerti'
import { opyt } from './opyt'

export const KVOTA: Record<Cel, number> = { uznavanie: 2, polza: 1, spor: 1, doverie: 1 }
export type Proshlyy = { kod?: string; cel?: Cel; huk?: Huk }

// тяжелые темы, где спорный тезис не берем (утрата и горе, насилие и абьюз, самоповреждение)
const TYAZHELO = /(утрат|горе(?!\p{L})|смерт|умер|похорон|насили|абьюз|избиен|бьет|самоповрежд|суицид|режет себя|нарцисс|притянула|как уйти и не вернуться)/iu
export const tyazhelayaTema = (t: string) => TYAZHELO.test(t)

// smert: в мысли или теме мысли о смерти, юмор, вредный совет и спорные форматы недоступны (ревью 28.11)
// mysl: психолог дал свою мысль (повод для «Реакции на повод» берется только из нее);
// video: false, если психолог не снимает видео (анкета «Пока без видео»): тогда «Подбери сам» не дает рилсов с лицом
// povod: в мысли есть конкретный повод (увидела, прочитала, услышала, написали): «Подбери сам» дает «Реакцию на повод»
// только тогда (ревью 30.11: иначе модель сочиняла бы повод), явный выбор работает с любой мыслью
export type Uslovie = { fakty: boolean; scena: boolean; tema: string; svoya?: string; // svoya: текст мысли, когда рядом выбрана и тема
  smert?: boolean; tyazhelo?: boolean; mysl?: boolean; video?: boolean; povod?: boolean }
// ревью 30.11: глаголы с границей в конце; «сказала мне», «пишут», «попала на» убраны (детская фраза мамы и клиенты
// поводом не считаются); добавлены сериал, фильм, инста, сторис
export const POVOD = /(?<![а-яё])(?:(?:у)?видел[аи]?(?![а-яё])|прочитал[аи]?(?![а-яё])|прочла(?![а-яё])|услышал[аи]?(?![а-яё])|наткнул[аи]?сь(?![а-яё])|листал[аи]?(?![а-яё])|посмотрел[аи]?\s+(?:видео|сериал|фильм|пост|рилс|ролик|интервью)|в\s+(?:ленте|сериале|фильме|инсте|инстаграме|сторис|рилсе|новостях|чате|комментариях)(?![а-яё])|новост\p{L}*|картинк\p{L}*\s+(?:про|с\s+надписью)|пост\s+про|видео\s+про|написал[аи]?\s+в\s+(?:комментари|директ|личк))/iu
// «Совет и как на деле» (15.12): утрата, насилие, депрессия и диагнозы не для шуток
// у своей мысли проверяем только прямые слова: «как психолог часто слышу» и «в разгоре ссоры» не тяжелые (ревью 15.12)
const NE_SOVET_TEMA = /утрат|горе(?![а-яё])|насили|абьюз|нарцисс|притянула|уйти и не вернуться|депресси|апати|детство|трудной семье|переедани|терапи|психолог/iu
const NE_SOVET_MYSL = /(?<![а-яё])горе(?![а-яё])|абьюз|депресси|булими|анорекси|(?<![а-яё])рпп(?![а-яё])|рвот/iu
// «Простой и проработанный»: человек с паникой или диагнозом не может быть «простым» или «типом», над которым улыбаются (ревью 15.12, 16.12)
const NE_PRORAB = /панич|расстройств|(?<![а-яё])окр(?![а-яё])|биполяр|шизофр|зависимост[ьи]\s+от\s+(?:алкогол|наркот)/iu
export const neProrab = (kod: string, tekst: string): boolean => (kod === 'karusel_prorab' || kod === 'karusel_tipy') && NE_PRORAB.test(tekst)
export const neSovet = (tema: string, mysl = false, tyazhelo = false): boolean => tyazhelo || (mysl ? NE_SOVET_MYSL : NE_SOVET_TEMA).test(tema)
export const dostupen = (f: Format13, u: Uslovie) => (f.trebuet !== 'fakty' || u.fakty) && (f.trebuet !== 'scena' || u.scena)
  && (f.trebuet !== 'mysl' || !!u.mysl)
  && !(u.smert && (NE_DLYA_SMERTI.has(f.kod) || f.cel === 'spor' || (f.kod === 'perevod' && opyt('g19'))))
  && !neProrab(f.kod, `${u.tema} ${u.svoya || ''}`)
  && !((KARUSELI_PAR.has(f.kod) || f.kod === 'reakciya') && (u.smert || neSovet(u.tema, u.mysl, u.tyazhelo))) // шутка на тяжелой теме ранит; «Перевожу»: новый «Перевожу» смешной и злой (ревью 15.12)

// рилсы без лица (надписи, слова на экране, сцена из фильма): их можно снять, не показываясь в кадре
// ozhidanie, pov_scenka и pov_assoc сняты (ревью 30.11): там человек в кадре играет реакцию или сидит с чаем
export const BEZ_LICA = new Set(['ekran', 'slyshit', 'film_bez'])
// что «Подбери сам» может дать сам: доступен, не «редко» (кроме форматов на сцене и фактах), без лица у тех, кто не снимает
// опыт g16: немая POV-сцена в «Подбери сам» (у живых самый большой охват в подборке 12.12)
const povG16 = (f: Format13) => f.kod === 'pov_scenka' && opyt('g16')
// «Перевожу» сами не предлагаем на узких темах и там, где нет чужих фраз, знакомых почти всем (Арина 15.12: про сестру и
// больную маму «тема странная»); руками формат можно выбрать на любую тему
export const NE_PEREVOD = new Set(['Стареющие родители и уход за ними', 'Панические атаки', 'Мысли перед сном и бессонница', 'Утрата и горе', 'Психосоматика', 'Достигла цели, и пусто',
  'Как идет терапия', 'Что не заменит терапию', 'Первая встреча с психологом', 'Знакомство с психологом', 'Юмор про терапию'])
export const dlyaAvto = (f: Format13, u: Uslovie) => dostupen(f, u) && (vAvto(f) || povG16(f)) && (u.video !== false || f.vid !== 'reels' || BEZ_LICA.has(f.kod))
  && (f.trebuet !== 'mysl' || !!u.povod) && !((f.kod === 'perevod' || f.kod === 'karusel_perevod') && opyt('g19') && NE_PEREVOD.has(u.tema))

// что психологу заходит (30.11, Арина: «если ему понравился, то чаще»): по его прошлым текстам. Опубликовал,
// отметил избранным или «Да, это я» плюс; «Не совсем» минус. Только сам формат, тексты и свои слова не нужны
export type Signal = { kod?: string; opublikovan?: boolean; izbrannoe?: boolean; verdict?: unknown; reasons?: unknown }
export function lichnyeFormaty(rows: Signal[]): Record<string, number> {
  const o: Record<string, number> = {}
  for (const r of rows) {
    if (!r.kod) continue
    // «не та тема» про тему, а не про формат: минусом формату не считается
    const neTema = Array.isArray(r.reasons) && r.reasons.includes('не та тема')
    const b = (r.opublikovan ? 2 : 0) + (r.izbrannoe ? 2 : 0) + (r.verdict === 'mine' ? 2 : 0) + (r.verdict === 'not_like' && !neTema ? -2 : 0)
    if (b) o[r.kod] = (o[r.kod] || 0) + b
  }
  return o
}

// сколько каждой цели еще нужно в текущей пятерке
export function nuzhno(istoriya: Proshlyy[], n: number): Record<Cel, number> {
  const blok = istoriya.slice(0, n % 5)
  const out = { ...KVOTA }
  for (const x of blok) if (x.cel && out[x.cel] > 0) out[x.cel]--
  return out
}

// вид хука: первый из подходящих формату, не тот, что в прошлом тексте, по кругу с номера n
export function vybratHuk(f: Format13, poslednij: Huk | undefined, n: number): Huk | null {
  const h = f.huki
  for (let i = 0; i < h.length; i++) { const x = h[(n + i) % h.length]; if (x !== poslednij || x === 'net') return x }
  return null
}

export type Vybor = { kod: string; huk: Huk; cel: Cel; pochemu: string }

export function vybratFormat(rang: string[], istoriya: Proshlyy[], n: number, u: Uslovie, lichno: Record<string, number> = {}): Vybor {
  const last = istoriya[0] || {}
  const need = nuzhno(istoriya, n)
  // порядок: ранжирование модели, потом то, что психологу заходит, потом круг; то, что не заходит, в самом конце
  const nravitsya = Object.keys(lichno).filter(k => lichno[k] > 0).sort((a, b) => lichno[b] - lichno[a])
  const vse = [...new Set([...rang, ...nravitsya, ...KRUG_AUTO.slice(n % KRUG_AUTO.length), ...KRUG_AUTO, ...FORMATY.map(f => f.kod)])]
  // «Не совсем» чаще про сам текст (длинно, умно), чем про формат: в конец только после двух без единого плюса
  const ne = (k: string) => (lichno[k] || 0) <= -4
  const kandidaty = [...vse.filter(k => !ne(k)), ...vse.filter(ne)]
    .map(k => formatPo(k)).filter((f): f is Format13 => !!f && dlyaAvto(f, u))
  const ok = (f: Format13, strogo: { kvota: boolean; huk: boolean }) => {
    if (f.kod === last.kod) return null
    if (f.cel === 'spor' && (last.cel === 'spor' || tyazhelayaTema(u.tema))) return null
    if (strogo.kvota && need[f.cel] <= 0) return null
    const huk = vybratHuk(f, strogo.huk ? last.huk : undefined, n)
    return huk ? { kod: f.kod, huk, cel: f.cel } : null
  }
  // строго (смесь и хук), потом без смеси, потом без хука; первый в ранжировании модели выигрывает
  for (const [strogo, pochemu] of [[{ kvota: true, huk: true }, 'смесь'], [{ kvota: false, huk: true }, 'вне смеси'], [{ kvota: false, huk: false }, 'вне смеси, хук повтор']] as const) {
    for (const f of kandidaty) {
      const v = ok(f, strogo)
      if (v) return { ...v, pochemu: rang.includes(f.kod) ? `${pochemu}, ранг ${rang.indexOf(f.kod) + 1}` : nravitsya.includes(f.kod) ? `${pochemu}, психологу заходит` : `${pochemu}, по кругу` }
    }
  }
  const f = formatPo('mysl')!
  return { kod: f.kod, huk: 'esli', cel: f.cel, pochemu: 'запас' }
}
