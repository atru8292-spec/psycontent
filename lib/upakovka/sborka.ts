// Упаковка профиля (02.12, решения Арины; спецификация designer-psycont; данные _знания/разборы/AKTUALNOE-ZAKREPY-2026-12-01.md
// и shapki/00-SHAPKI-RAZBOR.md). Хранится в content_plans.plan.upakovka (без миграции).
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
export type TekstyModeli = { tema: string; bolKoroche: string; sChem: string[]; kakRabotayu: string; vstrecha: string[]; sKem: string[]; pervye?: string[] }
export type Krug = 'terapiya' | 'obomne'
export type Upakovka = {
  fakty?: Fakty
  teksty?: TekstyModeli
  krugi?: Partial<Record<Krug, Story[]>>   // собранные и поправленные сторис
  shapka?: { imya: string; bio: string }
  pervaya?: string                          // выбранная первая строка шапки (17.12), пусто: первая из pervyeStroki
  sprosheno?: Partial<Record<Krug, boolean>> // вопросы круга уже показывали (заполнила или пропустила)
  stil?: { style: TemplateStyle; fontPair?: number }
  versiya?: number                          // растет с каждой правкой: адрес картинок меняется, кеш браузера не мешает
  pravki?: boolean                          // сторис правили руками: пересборка спрашивает подтверждение
  pravleny?: Partial<Record<Krug, boolean>> // какие круги правили; нет поля при pravki: считаем, что оба (старые данные)
  shapkaRuchnaya?: boolean                  // шапку правили руками: пересборка ее не трогает
  gotovo?: Partial<Record<Shag, boolean>>   // чек-лист «Готово N из 4» (дизайнер 02.12)
}
export type Shag = 'shapka' | 'terapiya' | 'obomne' | 'zakrep'
export const SHAGI: Shag[] = ['shapka', 'terapiya', 'obomne', 'zakrep']

const S = (x: unknown, n: number) => (typeof x === 'string' ? chistit(x.slice(0, n * 2)).slice(0, n) : '')
const ROLI = ['oblozhka', 'spisok', 'shagi', 'fakt', 'pravila', 'cena', 'deystvie', 'foto', 'tekst']
// какие поля у какой роли (экран правки показывает те же) и сколько знаков в них влезает в безопасную зону
export const POLYA_ROLI: Record<string, (keyof Story)[]> = {
  oblozhka: ['zag', 'podpis'], spisok: ['zag', 'punkty'], shagi: ['zag', 'punkty', 'plashka'], fakt: ['zag', 'cifra', 'podpis'],
  pravila: ['zag', 'punkty'], cena: ['zag', 'cifra', 'podpis'], deystvie: ['zag', 'tekst'], foto: ['zag', 'podpis'], tekst: ['zag', 'tekst'],
}
export const PERVAYA_MAX = 70 // первая строка шапки: дальше Instagram переносит, и она перестает читаться разом
export const DLINA: Record<string, number> = { zag: 60, punkt: 70, tekst: 240, plashka: 100, cifra: 12, podpis: 140 }
function storyIz(x: any): Story | null {
  if (!x || typeof x !== 'object' || !ROLI.includes(x.rol)) return null
  const s: Story = { rol: x.rol }
  const mozhno = new Set(POLYA_ROLI[x.rol])
  if (mozhno.has('zag') && S(x.zag, DLINA.zag)) s.zag = S(x.zag, DLINA.zag)
  if (mozhno.has('punkty') && Array.isArray(x.punkty)) { const p = x.punkty.slice(0, 10).map((v: unknown) => S(v, DLINA.punkt)).filter(Boolean).slice(0, 5); if (p.length) s.punkty = p }
  if (mozhno.has('tekst') && S(x.tekst, DLINA.tekst)) s.tekst = S(x.tekst, DLINA.tekst)
  if (mozhno.has('plashka') && S(x.plashka, DLINA.plashka)) s.plashka = S(x.plashka, DLINA.plashka)
  if (mozhno.has('cifra') && S(x.cifra, DLINA.cifra)) s.cifra = S(x.cifra, DLINA.cifra)
  if (mozhno.has('podpis') && S(x.podpis, DLINA.podpis)) s.podpis = S(x.podpis, DLINA.podpis)
  return s
}
// круг правили руками: пересобирать только с ее согласия
export const pravlen = (u: Upakovka, k: Krug): boolean => !!u.pravki && (u.pravleny ? !!u.pravleny[k] : true)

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
    const arr = (x: unknown, n: number, m: number) => (Array.isArray(x) ? x.slice(0, m * 2).map(v => S(v, n)).filter(Boolean).slice(0, m) : [])
    out.teksty = { tema: S(t.tema, 40), bolKoroche: S(t.bolKoroche, 70), sChem: arr(t.sChem, 70, 5), kakRabotayu: S(t.kakRabotayu, 240), vstrecha: arr(t.vstrecha, 70, 4), sKem: arr(t.sKem, 70, 4), ...(arr(t.pervye, PERVAYA_MAX, 2).length ? { pervye: arr(t.pervye, PERVAYA_MAX, 2) } : {}) }
  }
  if (o.krugi && typeof o.krugi === 'object') {
    const k: Upakovka['krugi'] = {}
    for (const kod of ['terapiya', 'obomne'] as Krug[]) if (Array.isArray(o.krugi[kod])) k[kod] = o.krugi[kod].map(storyIz).filter((s: Story | null): s is Story => !!s).slice(0, 8)
    out.krugi = k
  }
  if (o.shapka && typeof o.shapka === 'object') out.shapka = { imya: S(o.shapka.imya, 64), bio: String(o.shapka.bio || '').split('\n').map(l => S(l, 150)).filter(Boolean).slice(0, 12).join('\n').slice(0, 150) }
  if (o.stil && isTemplateStyle(o.stil.style)) out.stil = { style: o.stil.style, ...(Number.isInteger(o.stil.fontPair) ? { fontPair: o.stil.fontPair } : {}) }
  if (Number.isInteger(o.versiya)) out.versiya = o.versiya
  if (S(o.pervaya, PERVAYA_MAX)) out.pervaya = S(o.pervaya, PERVAYA_MAX)
  if (o.sprosheno && typeof o.sprosheno === 'object') { const g: Partial<Record<Krug, boolean>> = {}; for (const k of ['terapiya', 'obomne'] as Krug[]) if (o.sprosheno[k] === true) g[k] = true; if (Object.keys(g).length) out.sprosheno = g }
  if (o.pravki === true) out.pravki = true
  if (o.pravleny && typeof o.pravleny === 'object') out.pravleny = { ...(o.pravleny.terapiya === true ? { terapiya: true } : {}), ...(o.pravleny.obomne === true ? { obomne: true } : {}) }
  if (o.shapkaRuchnaya === true) out.shapkaRuchnaya = true
  if (o.gotovo && typeof o.gotovo === 'object') { const g: Partial<Record<Shag, boolean>> = {}; for (const k of SHAGI) if (o.gotovo[k] === true) g[k] = true; if (Object.keys(g).length) out.gotovo = g }
  return out
}

const STAZH: Record<Stazh, string> = { do2: 'Практикую до 2 лет', '2-5': 'Практикую 2-5 лет', '5-10': 'Практикую больше 5 лет', '10+': 'Практикую больше 10 лет' }
const STAZH_KOROTKO: Record<Stazh, string> = { do2: '', '2-5': '2-5 лет практики', '5-10': '5+ лет практики', '10+': '10+ лет практики' }
// только то, что она выбрала, без новых фактов (ревью 02.12: «раз в неделю» и «3-5» были выдумкой)
const SKOLKO: Record<Skolko, { cifra: string; podpis: string } | null> = {
  neskolko: { cifra: 'Несколько', podpis: 'Обычно хватает нескольких встреч. Обсудим на первой' },
  '10-20': { cifra: '10-20', podpis: 'Обычно столько. Обсудим на первой встрече' },
  polgoda: { cifra: 'От полугода', podpis: 'Обычно столько. Обсудим на первой встрече' },
  raznoe: null,
}
export const gdeStroka = (f: Fakty) => f.gde === 'gorod' ? (f.gorod ? `очно, ${f.gorod}` : 'очно') : f.gde === 'oba' ? (f.gorod ? `онлайн и очно, ${f.gorod}` : 'онлайн и очно') : 'онлайн'

// без «ты» и «вы»: у кого обращение на «вы», остальной круг на «вы» (17.12)
// последняя сторис: одно действие по тому, куда записываться (стикер-ссылку Instagram она ставит сама)
function deystvie(z?: Zapis): Story | null {
  // «Пока без записи»: в директ не зовем (ревью 02.12)
  if (!z || z.kak === 'net') return null
  if (z.kak === 'direct') return { rol: 'deystvie', zag: 'Записаться можно в директ', tekst: 'Достаточно слова «встреча». Отвечу и предложу время' }
  if (z.kak === 'tg') return { rol: 'deystvie', zag: 'Записаться можно в Telegram', tekst: z.adres ? z.adres : 'Ссылка в шапке профиля' }
  return { rol: 'deystvie', zag: 'Записаться можно по ссылке', tekst: 'Ссылка ниже' }
}

// круг «Терапия со мной»: 6-7 сторис по порядку из разбора 16 психологов; пропущенный факт = нет сторис
export function sobratTerapiyu(f: Fakty, t: TekstyModeli, bol: string, zapis?: Zapis): Story[] {
  const out: Story[] = [{ rol: 'oblozhka', zag: 'Терапия со мной', podpis: bol }]
  if (t.sChem.length) out.push({ rol: 'spisok', zag: 'С чем приходят', punkty: t.sChem.slice(0, 4) })
  // плашки «запрос формулировать не нужно» нет: это утверждение о ее работе, которого она не делала (ревью 02.12)
  if (t.vstrecha.length) out.push({ rol: 'shagi', zag: 'Первая встреча', punkty: t.vstrecha.slice(0, 3) })
  const sk = f.skolko ? SKOLKO[f.skolko] : null
  if (sk) out.push({ rol: 'fakt', zag: 'Сколько встреч', cifra: sk.cifra, podpis: sk.podpis })
  const pravila = [
    f.otmena ? `Отмена или перенос за ${f.otmena} часа` : '',
    f.znakomstvo ? 'Первая встреча-знакомство бесплатно' : '',
    f.dlit ? `Встреча длится ${f.dlit} минут` : '',
  ].filter(Boolean)
  if (pravila.length) out.push({ rol: 'pravila', zag: 'Правила', punkty: pravila })
  if (typeof f.cena === 'number') out.push({ rol: 'cena', zag: 'Стоимость', cifra: `${f.cena.toLocaleString('ru-RU').replace(/ /g, ' ')} ₽`, podpis: [f.dlit ? `${f.dlit} минут` : '', gdeStroka(f)].filter(Boolean).join(', ') })
  const d = deystvie(zapis)
  if (d) out.push(d)
  return out
}

// круг «Обо мне»: визитка до 5 сторис (длинные круги на 14-25 сторис не досматривают); без личной истории
export function sobratObomne(f: Fakty, t: TekstyModeli, zapis?: Zapis): Story[] {
  const out: Story[] = [{ rol: 'foto', zag: f.imya || 'Обо мне', podpis: ['психолог', f.stazh ? STAZH_KOROTKO[f.stazh] : ''].filter(Boolean).join(', ') }]
  // ее словами дословно (17.12); модель эту сторис больше не пишет, но у собранных раньше профилей она остается
  const kak = f.metod ? f.metod.slice(0, DLINA.tekst) : t.kakRabotayu
  if (kak) out.push({ rol: 'tekst', zag: 'Как я работаю', tekst: kak })
  const opyt = [f.obrazovanie || '', f.stazh ? STAZH[f.stazh] : '', f.gde ? `Работаю ${gdeStroka(f)}` : ''].filter(Boolean)
  if (opyt.length) out.push({ rol: 'pravila', zag: 'Образование и опыт', punkty: opyt })
  if (t.sKem.length) out.push({ rol: 'spisok', zag: 'С кем я работаю', punkty: t.sKem.slice(0, 4) })
  if (zapis && zapis.kak !== 'net') out.push({ rol: 'deystvie', zag: 'Как попасть ко мне', tekst: 'Все про запись в круге «Терапия»' })
  return out
}

// первые строки на выбор: ее фраза «для кого» и две от модели (вопрос-узнавание и сцена); без повторов
export function pervyeStroki(bol: string, t: TekstyModeli): string[] {
  const chist = (x: string) => { const v = x.trim().replace(/[.]+$/, ''); return v ? v[0].toUpperCase() + v.slice(1) : '' }
  const svoya = chist(bol).length <= PERVAYA_MAX ? chist(bol) : chist(t.bolKoroche)
  return [...new Set([svoya, ...(t.pervye || []).map(chist)])].filter(Boolean).slice(0, 3)
}
// строка записи в самой шапке: «ссылка в шапке» внутри шапки звучала нелепо (17.12)
const zapisVShapke = (z?: Zapis) => !z || z.kak === 'net' ? '' : z.kak === 'direct' ? 'Запись в директ' : z.kak === 'tg' ? (z.adres ? `Запись в Telegram: ${z.adres}` : 'Запись в Telegram, ссылка ниже') : 'Запись по ссылке ниже'
// шапка: поле «Имя» под поиск (имя | психолог | тема) и био до 150 знаков: для кого, факт доверия, куда записаться.
// neVoshlo: стаж и место не поместились, экран говорит об этом
export function sobratShapku(f: Fakty, t: TekstyModeli, zapis?: Zapis, pervaya?: string): { imya: string; bio: string; neVoshlo?: boolean } {
  const imya = poSlovu([f.imya, 'психолог', t.tema].filter(Boolean).join(' | '), 64)
  const fakt = [f.stazh ? STAZH_KOROTKO[f.stazh] : '', f.gde ? gdeStroka(f) : ''].filter(Boolean).join(', ')
  const zap = zapisVShapke(zapis), perv = pervaya || t.bolKoroche
  let bio = [perv, fakt ? fakt[0].toUpperCase() + fakt.slice(1) : '', zap].filter(Boolean).join('\n')
  const neVoshlo = bio.length > 150
  if (neVoshlo) bio = [perv, zap].filter(Boolean).join('\n')
  return { imya, bio: poSlovu(bio, 150), ...(neVoshlo && fakt ? { neVoshlo } : {}) }
}
// обрезка по последнему пробелу, а не посреди слова (ревью 02.12)
function poSlovu(t: string, n: number): string {
  if (t.length <= n) return t
  const k = t.slice(0, n + 1).lastIndexOf(' ')
  return t.slice(0, k > n / 2 ? k : n).replace(/[\s,|]+$/, '')
}
// одна сторис заново из фактов и текстов модели («Вернуть как было» под одной сторис, ревью 02.12)
export function storisKakBylo(u: { fakty?: Fakty; teksty?: TekstyModeli }, krug: Krug, rol: string, bol: string, zapis?: Zapis): Story | null {
  if (!u.teksty) return null
  const st = krug === 'terapiya' ? sobratTerapiyu(u.fakty || {}, u.teksty, bol, zapis) : sobratObomne(u.fakty || {}, u.teksty, zapis)
  return st.find(s => s.rol === rol) || null
}
