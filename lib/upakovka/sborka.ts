// Упаковка профиля (02.12, решения Арины; спецификация designer-psycont; данные _знания/разборы/AKTUALNOE-ZAKREPY-2026-12-01.md
// и shapki/00-SHAPKI-RAZBOR.md). Хранится в content_plans.plan.osnova.upakovka (без миграции).
// Факты психолога (цена, правила, образование, стаж, куда записываться) код ставит в сторис дословно; модель пишет только
// живые куски (с чем приходят, как я работаю, шаги первой встречи, короткая фраза для шапки) и не видит имени.
// Чистые функции: проверка хранимого и сборка кругов из фактов и текстов модели.
import { chistit, kudaZapis, type Zapis } from '../kontent-plan/osnova'
import type { Story } from '../stories/render'
import { isTemplateStyle, type TemplateStyle } from '../carousel/styles'

export type Stazh = 'do2' | '2-5' | '5-10' | '10+'
export type Skolko = 'neskolko' | '10-20' | 'polgoda' | 'raznoe'
export type Fakty = {
  imya?: string
  metod?: string          // как работаю, ее словами
  stazh?: Stazh
  obrazovanie?: string
  gde?: 'online' | 'gorod' | 'oba'
  gorod?: string
  dlit?: number           // минут
  cena?: number | null    // рублей; null: не пишет цену в профиле
  otmena?: '24' | '48'
  znakomstvo?: boolean    // бесплатная встреча-знакомство
  skolko?: Skolko
}
// тексты модели (проверены кодом в upakovka-ai.ts)
export type TekstyModeli = { tema: string; bolKoroche: string; sChem: string[]; kakRabotayu: string; vstrecha: string[]; sKem: string[] }
export type Krug = 'terapiya' | 'obomne'
export type Upakovka = {
  fakty?: Fakty
  teksty?: TekstyModeli
  krugi?: Partial<Record<Krug, Story[]>>   // собранные и поправленные сторис
  shapka?: { imya: string; bio: string }
  stil?: { style: TemplateStyle; fontPair?: number }
  versiya?: number                          // растет с каждой правкой: адрес картинок меняется, кеш браузера не мешает
}

const S = (x: unknown, n: number) => (typeof x === 'string' ? chistit(x).slice(0, n) : '')
const ROLI = ['oblozhka', 'spisok', 'shagi', 'fakt', 'pravila', 'cena', 'deystvie', 'foto', 'tekst']
function storyIz(x: any): Story | null {
  if (!x || typeof x !== 'object' || !ROLI.includes(x.rol)) return null
  const s: Story = { rol: x.rol }
  if (S(x.zag, 80)) s.zag = S(x.zag, 80)
  if (Array.isArray(x.punkty)) { const p = x.punkty.map((v: unknown) => S(v, 90)).filter(Boolean).slice(0, 6); if (p.length) s.punkty = p }
  if (S(x.tekst, 260)) s.tekst = S(x.tekst, 260)
  if (S(x.plashka, 120)) s.plashka = S(x.plashka, 120)
  if (S(x.cifra, 16)) s.cifra = S(x.cifra, 16)
  if (S(x.podpis, 160)) s.podpis = S(x.podpis, 160)
  return s
}
export function upakovkaIz(raw: unknown): Upakovka {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as any) : {}
  const out: Upakovka = {}
  if (o.fakty && typeof o.fakty === 'object') {
    const f = o.fakty, fk: Fakty = {}
    if (S(f.imya, 40)) fk.imya = S(f.imya, 40)
    if (S(f.metod, 300)) fk.metod = S(f.metod, 300)
    if (['do2', '2-5', '5-10', '10+'].includes(f.stazh)) fk.stazh = f.stazh
    if (S(f.obrazovanie, 160)) fk.obrazovanie = S(f.obrazovanie, 160)
    if (['online', 'gorod', 'oba'].includes(f.gde)) fk.gde = f.gde
    if (S(f.gorod, 40)) fk.gorod = S(f.gorod, 40)
    if (Number.isInteger(f.dlit) && f.dlit >= 30 && f.dlit <= 180) fk.dlit = f.dlit
    if (f.cena === null) fk.cena = null; else if (Number.isInteger(f.cena) && f.cena >= 100 && f.cena <= 100000) fk.cena = f.cena
    if (['24', '48'].includes(f.otmena)) fk.otmena = f.otmena
    if (typeof f.znakomstvo === 'boolean') fk.znakomstvo = f.znakomstvo
    if (['neskolko', '10-20', 'polgoda', 'raznoe'].includes(f.skolko)) fk.skolko = f.skolko
    out.fakty = fk
  }
  if (o.teksty && typeof o.teksty === 'object') {
    const t = o.teksty
    const arr = (x: unknown, n: number, m: number) => (Array.isArray(x) ? x.map(v => S(v, n)).filter(Boolean).slice(0, m) : [])
    out.teksty = { tema: S(t.tema, 40), bolKoroche: S(t.bolKoroche, 70), sChem: arr(t.sChem, 70, 5), kakRabotayu: S(t.kakRabotayu, 240), vstrecha: arr(t.vstrecha, 70, 4), sKem: arr(t.sKem, 70, 4) }
  }
  if (o.krugi && typeof o.krugi === 'object') {
    const k: Upakovka['krugi'] = {}
    for (const kod of ['terapiya', 'obomne'] as Krug[]) if (Array.isArray(o.krugi[kod])) k[kod] = o.krugi[kod].map(storyIz).filter((s: Story | null): s is Story => !!s).slice(0, 8)
    out.krugi = k
  }
  if (o.shapka && typeof o.shapka === 'object') out.shapka = { imya: S(o.shapka.imya, 64), bio: String(o.shapka.bio || '').split('\n').map(l => S(l, 150)).filter(Boolean).slice(0, 4).join('\n').slice(0, 150) }
  if (o.stil && isTemplateStyle(o.stil.style)) out.stil = { style: o.stil.style, ...(Number.isInteger(o.stil.fontPair) ? { fontPair: o.stil.fontPair } : {}) }
  if (Number.isInteger(o.versiya)) out.versiya = o.versiya
  return out
}

const STAZH: Record<Stazh, string> = { do2: 'Практикую до 2 лет', '2-5': 'Практикую 2-5 лет', '5-10': 'Практикую больше 5 лет', '10+': 'Практикую больше 10 лет' }
const STAZH_KOROTKO: Record<Stazh, string> = { do2: '', '2-5': '2-5 лет практики', '5-10': '5+ лет практики', '10+': '10+ лет практики' }
const SKOLKO: Record<Skolko, { cifra: string; podpis: string } | null> = {
  neskolko: { cifra: '3-5', podpis: 'Иногда хватает нескольких встреч. Обсудим на первой' },
  '10-20': { cifra: '10-20', podpis: 'Обычно столько, но у всех по-разному. Обсудим на первой встрече' },
  polgoda: { cifra: 'от 6 мес', podpis: 'Это длительная работа, раз в неделю. Быстро не будет, зато надежно' },
  raznoe: null,
}
export const gdeStroka = (f: Fakty) => f.gde === 'gorod' ? (f.gorod ? `очно, ${f.gorod}` : 'очно') : f.gde === 'oba' ? (f.gorod ? `онлайн и очно, ${f.gorod}` : 'онлайн и очно') : 'онлайн'

// последняя сторис: одно действие по тому, куда записываться (стикер-ссылку Instagram она ставит сама)
function deystvie(z?: Zapis): Story {
  if (z?.kak === 'direct') return { rol: 'deystvie', zag: 'Напиши в директ слово «встреча»', tekst: 'Отвечу и предложу время' }
  if (z?.kak === 'tg') return { rol: 'deystvie', zag: 'Записаться можно в Telegram', tekst: z.adres ? z.adres : 'Ссылка в шапке профиля' }
  if (z?.kak === 'link') return { rol: 'deystvie', zag: 'Записаться можно по ссылке', tekst: 'Нажми на ссылку ниже' }
  return { rol: 'deystvie', zag: 'Напиши мне в директ', tekst: 'Отвечу и расскажу, как проходят встречи' }
}

// круг «Терапия со мной»: 6-7 сторис по порядку из разбора 16 психологов; пропущенный факт = нет сторис
export function sobratTerapiyu(f: Fakty, t: TekstyModeli, bol: string, zapis?: Zapis): Story[] {
  const out: Story[] = [{ rol: 'oblozhka', zag: 'Терапия со мной', podpis: bol }]
  if (t.sChem.length) out.push({ rol: 'spisok', zag: 'С чем приходят', punkty: t.sChem.slice(0, 4) })
  if (t.vstrecha.length) out.push({ rol: 'shagi', zag: 'Первая встреча', punkty: t.vstrecha.slice(0, 3), plashka: 'Запрос формулировать не нужно, разберемся вместе' })
  const sk = f.skolko ? SKOLKO[f.skolko] : null
  if (sk) out.push({ rol: 'fakt', zag: 'Сколько встреч', cifra: sk.cifra, podpis: sk.podpis })
  const pravila = [
    f.otmena ? `Отмена или перенос за ${f.otmena} часа` : '',
    f.znakomstvo ? 'Первая встреча-знакомство бесплатно' : '',
    f.dlit ? `Встреча длится ${f.dlit} минут` : '',
  ].filter(Boolean)
  if (pravila.length) out.push({ rol: 'pravila', zag: 'Правила', punkty: pravila })
  if (typeof f.cena === 'number') out.push({ rol: 'cena', zag: 'Стоимость', cifra: `${f.cena.toLocaleString('ru-RU').replace(/ /g, ' ')} ₽`, podpis: [f.dlit ? `${f.dlit} минут` : '', gdeStroka(f)].filter(Boolean).join(', ') })
  out.push(deystvie(zapis))
  return out
}

// круг «Обо мне»: визитка до 5 сторис (длинные круги на 14-25 сторис не досматривают); без личной истории
export function sobratObomne(f: Fakty, t: TekstyModeli): Story[] {
  const out: Story[] = [{ rol: 'foto', zag: f.imya || 'Обо мне', podpis: ['психолог', f.stazh ? STAZH_KOROTKO[f.stazh] : ''].filter(Boolean).join(', ') }]
  if (t.kakRabotayu) out.push({ rol: 'tekst', zag: 'Как я работаю', tekst: t.kakRabotayu })
  const opyt = [f.obrazovanie || '', f.stazh ? STAZH[f.stazh] : '', f.gde ? `Работаю ${gdeStroka(f)}` : ''].filter(Boolean)
  if (opyt.length) out.push({ rol: 'pravila', zag: 'Образование и опыт', punkty: opyt })
  if (t.sKem.length) out.push({ rol: 'spisok', zag: 'С кем я работаю', punkty: t.sKem.slice(0, 4) })
  out.push({ rol: 'deystvie', zag: 'Как попасть ко мне', tekst: 'Все про запись в круге «Терапия»' })
  return out
}

// шапка: поле «Имя» под поиск (имя | психолог | тема) и био до 150 знаков: для кого, факт доверия, куда записаться
export function sobratShapku(f: Fakty, t: TekstyModeli, zapis?: Zapis): { imya: string; bio: string } {
  const imya = [f.imya, 'психолог', t.tema].filter(Boolean).join(' | ').slice(0, 64)
  const fakt = [f.stazh ? STAZH_KOROTKO[f.stazh] : '', f.gde ? gdeStroka(f) : ''].filter(Boolean).join(', ')
  const zap = zapis && zapis.kak !== 'net' ? kudaZapis(zapis).replace('Записаться можно ', 'Запись ') : ''
  const stroki = [t.bolKoroche, fakt ? fakt[0].toUpperCase() + fakt.slice(1) : '', zap].filter(Boolean)
  // 150 знаков: если не влезло, сначала убираем факт, потом режем фразу
  let bio = stroki.join('\n')
  if (bio.length > 150) bio = [t.bolKoroche, zap].filter(Boolean).join('\n')
  return { imya, bio: bio.slice(0, 150) }
}
