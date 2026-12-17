// «Основа блога» (01.12, решения Арины; данные _знания/разборы/LENTY-PSIHOLOGOV-8-NEDEL-2026-12-01.md и шапки-профилей.md,
// критик и дизайнер 01.12): одна боль (для кого блог одной фразой) и ее грани из тем знакомства, куда записываться,
// рубрика и строки приглашения. Растущие психологи бьют в одну боль, сказанную поведением, а лента ходит по ее граням;
// план берет грани в 8 текстах из 10. Хранится в content_plans.plan.osnova (без миграции).
// Здесь только чистое: типы, проверка хранимого, рубрики, строка записи. Вызовы модели в osnova-ai.ts (только сервер).
import { situaciiTemy } from '../anketa'
import { estNeA } from '../generation/zh13/pometki'
import { formatPo, formatVybor } from '../generation/zh13/formaty'

// как strokiTemy в plan.ts (без цикла импортов: plan.ts берет отсюда osnovaIz)
const strokiTemy = (tema: string) => situaciiTemy(tema).filter(s => s.trim() && !estNeA(s))

// shirina: узко (ярлык из жизни), средне (поведение), широко (одна боль на большую часть тем); живые шапки 02.12
export type Shirina = 'uzko' | 'sredne' | 'shiroko'
export type Variant = { fraza: string; grani: string[]; shirina?: Shirina }
export type Zapis = { kak: 'direct' | 'tg' | 'link' | 'net'; adres?: string }
export type Rubrika = { imya: string; kak: string; kod: string }
export type Osnova = {
  varianty?: Variant[]          // предложенные фразы (лежат, чтобы при возврате не генерировать заново)
  bol?: string                  // выбранная фраза «для кого»
  grani?: string[]              // темы знакомства, которые к ней относятся (на экране не показываются, критик 01.12)
  zapis?: Zapis                 // куда записываться: без этого приглашений нет
  rubrika?: Rubrika | null      // null: от рубрики отказалась
  rubrikaKrome?: string[]       // коды рубрик, от которых отказалась («Другую»)
  priglashat?: boolean          // приглашение строкой в подписи (по умолчанию включено, когда есть куда записываться)
  priglasheniya?: string[]      // строки приглашения ее голосом, без канала (канал код добавляет сам)
  pozzhe?: { raz: number; tekstov: number } // «Позже» на карточке «Для кого твой блог»: сколько раз и при каком числе текстов
  profilPozzhe?: number         // «Позже» на полоске «Профиль в Instagram»: при каком числе текстов
  profilRaz?: number            // сколько раз нажали «Позже» на полоске профиля (не больше OSNOVA.pokazovMax)
}

export const OSNOVA = { granMin: 3, granMax: 12, frazaMax: 120, pokazovMax: 2, pozzhePauza: 2 }
// рубрику предлагаем после стольких текстов по плану на боль (критик 01.12)
export const PRAVILA_OSNOVY = { rubrikaPosle: 3 }

const STROKA = (x: unknown, max: number) => (typeof x === 'string' ? chistit(x).slice(0, max) : '')
// без ё и длинных тире во всем, что увидит психолог (правило бренда); пробелы схлопнуты
export function chistit(s: string): string {
  return s.replace(/[ёЁ]/g, m => (m === 'ё' ? 'е' : 'Е')).replace(/\s+[—–]\s+/g, ', ').replace(/[—–]/g, '-').replace(/\s+/g, ' ').trim()
}
const grani = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((t): t is string => typeof t === 'string' && strokiTemy(t).length > 0))].slice(0, OSNOVA.granMax) : [])

// хранимое из базы: только известные поля, строки обрезаны, грани только из тем с живыми строками
export function osnovaIz(raw: unknown): Osnova {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as any) : {}
  const out: Osnova = {}
  if (Array.isArray(o.varianty)) {
    const v = o.varianty.map((x: any) => ({ fraza: STROKA(x?.fraza, OSNOVA.frazaMax), grani: grani(x?.grani), ...(['uzko', 'sredne', 'shiroko'].includes(x?.shirina) ? { shirina: x.shirina } : {}) })).filter((x: Variant) => x.fraza).slice(0, 4)
    if (v.length) out.varianty = v
  }
  const bol = STROKA(o.bol, OSNOVA.frazaMax); if (bol) out.bol = bol
  const g = grani(o.grani); if (g.length) out.grani = g
  if (o.zapis && ['direct', 'tg', 'link', 'net'].includes(o.zapis.kak)) {
    // адрес только у Telegram и только ник (проверку делает роут; тут страховка для старых записей)
    const adres = o.zapis.kak === 'tg' && typeof o.zapis.adres === 'string' && /^@[A-Za-z0-9_]{5,32}$/.test(o.zapis.adres) ? o.zapis.adres : ''
    out.zapis = { kak: o.zapis.kak, ...(adres ? { adres } : {}) }
  }
  if (o.rubrika === null) out.rubrika = null
  else { const r = rubrikaIz(o.rubrika); if (r) out.rubrika = r }
  if (Array.isArray(o.rubrikaKrome)) out.rubrikaKrome = o.rubrikaKrome.filter((k: unknown) => typeof k === 'string' && !!formatVybor(k)).slice(0, 20)
  if (typeof o.priglashat === 'boolean') out.priglashat = o.priglashat
  if (Array.isArray(o.priglasheniya)) {
    const p = o.priglasheniya.map((x: unknown) => STROKA(x, 160)).filter((x: string) => x && !zhestkayaReklama(x)).slice(0, 6)
    if (p.length) out.priglasheniya = p
  }
  if (Number.isInteger(o.profilPozzhe) && o.profilPozzhe >= 0) out.profilPozzhe = o.profilPozzhe
  if (Number.isInteger(o.profilRaz) && o.profilRaz >= 0) out.profilRaz = Math.min(9, o.profilRaz)
  if (o.pozzhe && Number.isFinite(o.pozzhe.raz) && Number.isFinite(o.pozzhe.tekstov)) out.pozzhe = { raz: Math.max(0, Math.min(9, Math.floor(o.pozzhe.raz))), tekstov: Math.max(0, Math.floor(o.pozzhe.tekstov)) }
  return out
}
function rubrikaIz(r: any): Rubrika | null {
  if (!r || typeof r !== 'object') return null
  const imya = STROKA(r.imya, 60), kod = STROKA(r.kod, 40)
  return imya && formatVybor(kod) ? { imya, kak: STROKA(r.kak, 160), kod } : null
}

// в строке приглашения нельзя: цена, скидка, срочность, гарантии, отзывы, «лучший» (кодекс РПО: без гарантий и превосходства)
const ZHESTKO = /(?<!\p{L})(руб\p{L}*|₽|\d+\s*р\.|скидк\p{L}*|успе(й|йте)|последн\p{L}* мест\p{L}*|осталось\s+\d|только сегодня|гарант\p{L}*|100\s*%|навсегда|избав\p{L}*|вылеч\p{L}*|лучш\p{L}*|отзыв\p{L}*|бесплатн\p{L}*|акци\p{L}*)(?!\p{L})/iu
export const zhestkayaReklama = (s: string) => ZHESTKO.test(s)

// куда записываться, одной фразой (код, без модели): хвост строки приглашения
export function kudaZapis(z?: Zapis): string {
  if (!z || z.kak === 'net') return ''
  if (z.kak === 'direct') return 'Записаться можно в директ'
  if (z.kak === 'tg') return z.adres ? `Записаться можно в Telegram: ${z.adres}` : 'Записаться можно в Telegram, ссылка в шапке'
  return 'Записаться можно по ссылке в шапке'
}
export const estKudaZapis = (z?: Zapis) => !!z && z.kak !== 'net'

// строка приглашения для текста: ее строка по кругу и канал; номер выбирает код (по числу прошлых приглашений)
export function strokaPriglasheniya(o: Osnova, nomer: number): string | null {
  if (!estKudaZapis(o.zapis)) return null
  const spisok = o.priglasheniya?.length ? o.priglasheniya : ZAPASNYE
  const s = spisok[Math.abs(nomer) % spisok.length].replace(/[.!\s]+$/, '')
  return `${s}. ${kudaZapis(o.zapis)}.`
}
// пока модель не написала строки ее голосом (сбой или еще не спросили): спокойные строки без давления
// без «ты/вы» и без рода читателя: обращение у психологов разное
const ZAPASNYE = [
  'С этим я работаю на консультациях',
  'Об этом можно подробнее поговорить на консультации',
  'Такие истории мы разбираем на консультациях',
]

// приглашение в текст: у рилса и карусели в конец подписи (перед «История собирательная», она остается последней),
// у поста отдельным абзацем в конце. Меняет тексты на месте и возвращает новые
export function vstavitPriglashenie(r: { tekst: string; glavnoe: string; podpis: string }, vid: string, stroka: string): { tekst: string; glavnoe: string; podpis: string } {
  const SOBIR = /\n?История собирательн[^\n]*$/u
  if (vid === 'post') {
    const g = `${r.glavnoe.trimEnd()}\n\n${stroka}`
    return { ...r, glavnoe: g, tekst: r.tekst.includes(r.glavnoe) && r.glavnoe ? r.tekst.replace(r.glavnoe, () => g) : `${r.tekst.trimEnd()}\n\n${stroka}` }
  }
  const bylo = r.podpis || ''
  const sobir = bylo.match(SOBIR)?.[0] || ''
  const osn = sobir ? bylo.slice(0, bylo.length - sobir.length).trimEnd() : bylo.trimEnd()
  const nova = [osn, stroka].filter(Boolean).join('\n\n') + (sobir ? `\n${sobir.trim()}` : '')
  let tekst = r.tekst
  if (bylo.trim() && tekst.includes(bylo)) tekst = tekst.replace(bylo, () => nova)
  else tekst = `${tekst.replace(/\n*\s*Подпись\s*:\s*$/u, '').trimEnd()}\n\nПодпись: ${nova}`
  return { ...r, podpis: nova, tekst }
}

// Рубрика (критик 01.12): одна, кодом, повторяющийся формат из разрешенных по съемке, название по шаблону. Без номера
// выпуска: «День 7» после паузы выставляет пропуск напоказ
type Shablon = { kod: string; imya: (kogo: string) => string; kak: string }
export const RUBRIKI: Shablon[] = [
  { kod: 'slyshit', imya: () => 'Что слышит психолог', kak: 'Фраза, которую говорят вслух, и что за ней на самом деле' },
  { kod: 'perevod', imya: () => 'Перевожу на человеческий', kak: 'Одна фраза из жизни и что она на самом деле значит' },
  { kod: 'p_perevod', imya: () => 'Говорит и на самом деле', kak: 'Что человек говорит и что за этим стоит' },
  { kod: 'kabinet', imya: () => 'Из кабинета', kak: 'Сессия надписями, история собирательная' },
  { kod: 'yarlyk', imya: () => 'Ярлык наизнанку', kak: 'Слово, которым себя ругают, и что за ним на самом деле' },
  { kod: 'vrednye', imya: k => (k ? `Вредные советы ${k}` : 'Вредные советы'), kak: 'Советы наоборот, в которых узнаешь себя' },
  { kod: 'p_fraza', imya: () => 'Готовая фраза', kak: 'Что сказать в трудный момент, словами, которые можно взять' },
  { kod: 'ugadayka', imya: () => 'Угадай себя', kak: 'Несколько вариантов, зритель выбирает свой' },
  { kod: 'ekran', imya: () => 'Если это про тебя', kak: 'Одна узнаваемая мысль крупно на экране' },
]
// «для хороших девочек, которые устали» -> «хорошим девочкам» нельзя собрать надежно; берем «для X» только когда X
// короткий и без придаточного: «для взрослых из деструктивных семей» -> «для взрослых из деструктивных семей»
export function kogoIz(bol?: string): string {
  const m = String(bol || '').match(/^для\s+([^,]+?)(?:,|\s+которы|\s+кто|$)/iu)
  const x = m?.[1]?.trim() || ''
  return x && x.split(' ').length <= 5 && !/^тех$/iu.test(x) ? `для ${x}` : ''
}
// предложение рубрики: первая из разрешенных по съемке, которой нет в «Другую»; выше то, что психологу заходит
export function predlozhitRubriku(o: { mozhno: string[]; lichno: Record<string, number>; bol?: string; krome?: string[] }): Rubrika | null {
  const krome = new Set(o.krome || [])
  const spisok = RUBRIKI.filter(r => o.mozhno.includes(r.kod) && !krome.has(r.kod) && (o.lichno[r.kod] || 0) > -4)
    .map((r, i) => ({ r, ves: (o.lichno[r.kod] || 0) * 10 - i })).sort((a, b) => b.ves - a.ves)
  const r = spisok[0]?.r
  return r ? { kod: r.kod, imya: r.imya(kogoIz(o.bol)), kak: r.kak } : null
}
