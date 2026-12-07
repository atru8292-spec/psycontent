// Факты о блоге кодом (07.12, скан 14 аккаунтов из LENTY): что считать, что выбросить, какая ситуация.
// Числа считает только код, модель цифр не пишет. Цифры только ее собственные («в 15 раз больше твоего обычного»),
// с чужими блогами не сравниваем, за частоту не ругаем.
// Почему так (данные скана 07.12):
//  - закрепы это старые хиты, с ними хитом выходит пост полугодовой давности;
//  - пробные ролики Instagram (меньше 60 просмотров) роняют медиану (у одного аккаунта 6 из 30);
//  - в ленте бывают чужие ролики в соавторстве;
//  - рилсы с длинным хвостом: «вдвое выше медианы» есть почти у всех, поэтому хит рилса от трех медиан;
//  - лайки бывают скрыты (0 при тысячах просмотров), поэтому рилсы меряем просмотрами, посты лайками, а при скрытых
//    лайках комментариями.
import type { Post, TipPosta } from './apify'

export const OKNO_DNEY = 70
export const PROBNYY_DO = 60
export const MALO_POSTOV = 6
export const MOLCHIT_DNEY = 60

const DEN = 86_400_000
export const mediana = (a: number[]) => {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export type Vybrosheno = { chuzhie: number; zakrep: number; probnye: number; starye: number }
export function ochistit(posty: Post[], nik: string, now = Date.now(), bezOkna = false): { posty: Post[]; vybrosheno: Vybrosheno } {
  const v: Vybrosheno = { chuzhie: 0, zakrep: 0, probnye: 0, starye: 0 }
  const out: Post[] = []
  const bylo = new Set<string>()
  for (const p of posty) {
    if (bylo.has(p.kod)) continue
    bylo.add(p.kod)
    if (p.avtor && p.avtor !== nik) { v.chuzhie++; continue }
    if (p.zakrep) { v.zakrep++; continue }
    if (!bezOkna && now - Date.parse(p.data) > OKNO_DNEY * DEN) { v.starye++; continue }
    if (p.reklama) continue
    if (p.tip === 'rils' && p.prosmotry !== null && p.prosmotry < PROBNYY_DO) { v.probnye++; continue }
    out.push(p)
  }
  const sort = out.sort((a, b) => b.data.localeCompare(a.data))
  return { posty: bezOkna ? sort.slice(0, 10) : sort, vybrosheno: v }
}

// чем мерить пост: рилс просмотрами; пост лайками; лайки скрыты у большинства, значит комментариями
export type Mera = 'prosmotry' | 'layki' | 'komm'
export function meraDlya(posty: Post[], tip: TipPosta): Mera {
  const svoi = posty.filter(p => p.tip === tip)
  if (tip === 'rils' && svoi.filter(p => p.prosmotry !== null).length >= svoi.length / 2) return 'prosmotry'
  const skryty = svoi.filter(p => !p.layki).length
  return skryty > svoi.length / 2 ? 'komm' : 'layki'
}
export const znachenie = (p: Post, m: Mera) => (m === 'prosmotry' ? p.prosmotry ?? 0 : m === 'layki' ? p.layki ?? 0 : p.komm)

// хит: от трех медиан своего вида и заметно в живых числах; нужно хотя бы 6 постов этого вида
const RAZNICA: Record<Mera, number> = { prosmotry: 500, layki: 30, komm: 5 }
export const RAZ_HIT = 3
export type Hit = { kod: string; tip: TipPosta; mera: Mera; znachenie: number; obychno: number; raz: number }
export function hity(posty: Post[]): Hit[] {
  const out: Hit[] = []
  for (const tip of ['rils', 'karusel', 'foto'] as TipPosta[]) {
    const m = meraDlya(posty, tip)
    // ролик без просмотров (пришел только из профиля) медиану не тянет
    const svoi = posty.filter(p => p.tip === tip && (m !== 'prosmotry' || p.prosmotry !== null))
    if (svoi.length < MALO_POSTOV) continue
    const ob = mediana(svoi.map(p => znachenie(p, m)))
    if (ob <= 0) continue
    for (const p of svoi) {
      const z = znachenie(p, m)
      if (z >= RAZ_HIT * ob && z - ob >= RAZNICA[m]) out.push({ kod: p.kod, tip, mera: m, znachenie: z, obychno: ob, raz: Math.round((z / ob) * 10) / 10 })
    }
  }
  return out.sort((a, b) => b.raz - a.raz)
}

// «Втрое больше просмотров, чем обычно собирают твои ролики»: только для показа, модель чисел не пишет. Целые числа,
// без «обычного» (критик 07.12: слово бьет, десятые звучат как отчет)
const RAZ_SLOVOM: Record<number, string> = { 3: 'Втрое', 4: 'Вчетверо', 5: 'В пять раз', 6: 'В шесть раз', 7: 'В семь раз', 8: 'В восемь раз', 9: 'В девять раз', 10: 'В десять раз' }
export function razStroka(h: Hit): string {
  const kogo = h.tip === 'rils' ? 'твои ролики' : h.tip === 'karusel' ? 'твои карусели' : 'твои посты'
  const chto = h.mera === 'prosmotry' ? 'просмотров' : h.mera === 'layki' ? 'лайков' : 'комментариев'
  const r = Math.max(RAZ_HIT, Math.floor(h.raz))
  const raz = RAZ_SLOVOM[r] || `В ${r} ${[2, 3, 4].includes(r % 10) && ![12, 13, 14].includes(r % 100) ? 'раза' : 'раз'}`
  return `${raz} больше ${chto}, чем обычно собирают ${kogo}`
}

// Шаблонные строки подписи («Это блог психолога ✨ Оставайтесь со мной», «Что думаете? Пишите в комментариях»,
// «Запись на консультации в личные сообщения», «Получите бесплатно мою книгу»): у многих подпись целиком из них.
// Это не голос и не рубрика, перед разбором вырезаем. Строка шаблонная, если ее начало (4 слова, обрезанные до 5 букв,
// без хэштегов и упоминаний) стоит в 3+ подписях (или в четверти) и строка либо повторяется дословно, либо про
// запись, подписку, комментарии, бесплатное. Одинаковое начало с разным продолжением без таких слов это рубрика.
const norm = (s: string) => s.toLowerCase().replace(/[#@][\p{L}\p{N}._]+/gu, ' ').replace(/[^a-zа-яё0-9]+/giu, ' ').trim()
const klyuchStroki = (s: string) => norm(s.replace(/\d+/g, ' ')).split(' ').filter(Boolean).slice(0, 4).map(w => w.slice(0, 5)).join(' ')
const SLUZHEBNOE = /коммент|подпис|директ|личн(?:ые|ых)\s+сообщ|запис|консультац|бесплатн|книг|гайд|блог|оставайтесь|ссылк|шапк|telegram|телеграм|тг[- ]?канал|канал/iu
const stroki = (p: string) => p.split('\n').map(x => x.trim()).filter(x => norm(x).length >= 6)
const porogDlya = (n: number) => Math.max(3, Math.ceil(n / 4))
export function shablonyPodpisey(podpisi: string[]): Set<string> {
  const gr = new Map<string, string[]>()
  for (const p of podpisi) {
    for (const k of new Set(stroki(p).map(klyuchStroki))) if (k.split(' ').length >= 2) gr.set(k, [...(gr.get(k) || []), p])
  }
  const out = new Set<string>()
  for (const [k, ps] of gr) {
    if (ps.length < porogDlya(podpisi.length)) continue
    const vse = ps.flatMap(p => stroki(p).filter(x => klyuchStroki(x) === k))
    const odinakovye = new Set(vse.map(norm)).size <= Math.ceil(vse.length / 3)
    if (odinakovye || vse.some(x => SLUZHEBNOE.test(norm(x)))) out.add(k)
  }
  return out
}
export function bezShablonov(podpis: string, shablony: Set<string>): string {
  const bez = podpis.split('\n').filter(x => !shablony.has(klyuchStroki(x)))
  // хэштеги в конце тоже не голос
  return bez.join('\n').replace(/(?:\s*#[\p{L}\p{N}_]+)+\s*$/u, '').replace(/\n{3,}/g, '\n\n').trim()
}

// рубрика или серия: одинаковое начало первой строки (без цифр) у 3+ постов с разным продолжением
// («Упрощаю жизнь тревожников, день 4»); шаблонные строки не в счет. Часто рубрика живет только в надписи на ролике,
// ее найдет разбор по обложкам
export function rubriki(posty: Post[], shablony: Set<string> = new Set()): { nachalo: string; kody: string[] }[] {
  const gr = new Map<string, { kody: string[]; stroki: string[] }>()
  for (const p of posty) {
    const perv = stroki(p.podpis)[0] || ''
    const k = klyuchStroki(perv)
    if (!perv || shablony.has(k) || SLUZHEBNOE.test(norm(perv))) continue
    const nachalo = norm(perv.replace(/\d+/g, ' ')).split(' ').filter(Boolean).slice(0, 3).join(' ')
    if (nachalo.split(' ').length < 2 || nachalo.length < 8) continue
    const g = gr.get(nachalo) || { kody: [], stroki: [] }
    g.kody.push(p.kod); g.stroki.push(norm(perv))
    gr.set(nachalo, g)
  }
  return [...gr].filter(([, g]) => g.kody.length >= 3 && new Set(g.stroki).size > g.kody.length / 2).map(([nachalo, g]) => ({ nachalo, kody: g.kody }))
}

// откуда брать ее слова: подписи, речь роликов (подписи короткие) или слайды каруселей
export type Istochnik = 'podpisi' | 'rech' | 'slaidy'
export function istochnik(posty: Post[], shablony: Set<string> = new Set()): Istochnik {
  if (!posty.length) return 'podpisi'
  const kar = posty.filter(p => p.tip === 'karusel').length
  const dlina = mediana(posty.map(p => bezShablonov(p.podpis, shablony).length))
  if (dlina >= 200) return 'podpisi'
  if (kar >= posty.length * 0.4) return 'slaidy'
  return 'rech'
}

export type Situaciya = 'malo' | 'molchit' | 'hit' | 'rovno'
export type Fakty = {
  situaciya: Situaciya
  malenkiy: boolean         // обычный ролик меньше 300 просмотров (пост меньше 15 лайков): ее просто мало видят
  postov: number
  vNedelyu: number          // для разбора, не для упреков
  dneyTishiny: number
  tipy: Record<TipPosta, number>
  hity: Hit[]
  rubriki: { nachalo: string; kody: string[] }[]
  istochnik: Istochnik
  vybrosheno: Vybrosheno
  shablony: string[]
}
export function fakty(vse: Post[], nik: string, now = Date.now()): { fakty: Fakty; posty: Post[] } {
  const svoi = vse.filter(p => !p.avtor || p.avtor === nik)
  const poslednij = svoi.filter(p => !p.zakrep).reduce((m, p) => Math.max(m, Date.parse(p.data)), 0)
  const dneyTishiny = poslednij ? Math.floor((now - poslednij) / DEN) : 9999
  // молчит: в окне пусто, разбираем последние 10 своих постов без окна (критик 07.12)
  const { posty, vybrosheno } = ochistit(vse, nik, now, dneyTishiny > MOLCHIT_DNEY)
  const tipy = { rils: 0, karusel: 0, foto: 0 } as Record<TipPosta, number>
  for (const p of posty) tipy[p.tip]++
  const d = posty.map(p => Date.parse(p.data))
  const span = d.length > 1 ? Math.max(7, (Math.max(...d) - Math.min(...d)) / DEN) : 7
  const h = hity(posty)
  const shablony = shablonyPodpisey(posty.map(p => p.podpis))
  const rils = posty.filter(p => p.tip === 'rils' && p.prosmotry !== null)
  const malenkiy = rils.length >= MALO_POSTOV ? mediana(rils.map(p => p.prosmotry!)) < 300 : mediana(posty.map(p => p.layki ?? 0)) < 15
  const situaciya: Situaciya = dneyTishiny > MOLCHIT_DNEY ? 'molchit' : posty.length < MALO_POSTOV ? 'malo' : h.length ? 'hit' : 'rovno'
  return {
    posty,
    fakty: {
      situaciya, malenkiy, postov: posty.length, vNedelyu: Math.round((posty.length / span) * 7 * 10) / 10, dneyTishiny, tipy,
      hity: h, rubriki: rubriki(posty, shablony), istochnik: istochnik(posty, shablony), vybrosheno, shablony: [...shablony],
    },
  }
}
