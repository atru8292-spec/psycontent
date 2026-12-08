'use client'
// «Пишется» на любом экране кабинета (08.12, план «Кабинет заново», неделя 1). Раньше текст жил только на экране
// «Написать»: ушла на другой экран, и ответ генерации уходил в размонтированный компонент, текст «пропадал».
// Теперь экран «Написать» отмечает запуск здесь, оболочка кабинета (PishetsyaMetka) показывает «Пишется сценарий
// рилса…», потом «готов · Открыть». Хранится в sessionStorage вкладки (переживает переходы и перезагрузку).
// Запуск, чей запрос умер вместе со страницей, дожидаемся по номеру (GET ?run=, zhdatTekst): ОДИН опрос на вкладку
// (карта opros на уровне модуля), и никогда не опрашиваем то, что ждет сама страница (zhivye).
import { useSyncExternalStore } from 'react'
import { RUN_WAIT_MS, GOING, zhdatTekst } from './zh13-zapusk'
import { FORMATY } from './generation/zh13/formaty'

// oshibka: sboy (сервер ответил ошибкой, текст не списан), otkaz (лимит, план обновился, нужен факт: показываем
// только строку сервера), nevedomo (не дождались ответа: сервер мог дописать, обещать «не списан» нельзя)
export type Pishu = { id: string; t: number; kod: string | null; status: 'idet' | 'gotovo' | 'oshibka'; postId?: string; tekst?: string; vid?: 'sboy' | 'otkaz' | 'nevedomo' }
const KEY = 'psy_pishu'
export const EVT = 'psy-pishu'
const GOTOVO_MS = 30 * 60_000
const srok = (p: Pishu) => p.t + (p.status === 'idet' ? RUN_WAIT_MS + 60_000 : GOTOVO_MS)
// запуски, чей ответ ждет сама страница (Zh13Flow): их не опрашиваем
export const zhivye = new Set<string>()
const opros = new Map<string, AbortController>()

let cache: Pishu[] = []
let cacheRaw: string | null = null
let cacheDo = Infinity
function chitat(): Pishu[] {
  let raw = ''
  try { raw = sessionStorage.getItem(KEY) || '' } catch { return cache }
  // перечитываем и при истекшем сроке записи, иначе «готово» висело бы, пока данные не поменяются (ревью 08.12)
  if (raw === cacheRaw && Date.now() < cacheDo) return cache
  cacheRaw = raw
  try {
    const now = Date.now()
    const x = JSON.parse(raw || '[]')
    cache = (Array.isArray(x) ? x : []).filter((p: any) => p && typeof p.id === 'string' && typeof p.t === 'number' && now < srok(p)).slice(-5)
  } catch { cache = [] }
  cacheDo = cache.reduce((m, p) => Math.min(m, srok(p)), Infinity)
  return cache
}
function zapisat(f: (l: Pishu[]) => Pishu[]) {
  const nov = f(chitat())
  try { sessionStorage.setItem(KEY, JSON.stringify(nov)) } catch {}
  cacheRaw = null; chitat()
  try { window.dispatchEvent(new Event(EVT)) } catch {}
}
const izmenit = (id: string, patch: Partial<Pishu>) => zapisat(l => l.map(p => (p.id === id ? { ...p, ...patch, t: Date.now() } : p)))
const otpustit = (id: string) => { zhivye.delete(id); opros.get(id)?.abort(); opros.delete(id) }

export const nachat = (id: string, kod: string | null) => { zhivye.add(id); zapisat(l => [...l.filter(p => p.id !== id), { id, t: Date.now(), kod, status: 'idet' }]) }
export const gotovo = (id: string, postId: string) => { otpustit(id); izmenit(id, { status: 'gotovo', postId }) }
export const oshibka = (id: string, vid: 'sboy' | 'otkaz' | 'nevedomo', tekst = '') => { otpustit(id); izmenit(id, { status: 'oshibka', vid, tekst }) }
// человек уже видит итог на экране «Написать» или закрыл плашку
export const ubrat = (id: string) => { otpustit(id); zapisat(l => l.filter(p => p.id !== id)) }
// страница ждет ответ сама (восстановление после перезагрузки в Zh13Flow): метка не опрашивает
export const zhdetStranica = (id: string) => { opros.get(id)?.abort(); opros.delete(id); zhivye.add(id) }
// запрос этой страницы больше не ждет ответа (экран ушел): дальше ждет оболочка по номеру запуска
export const peredat = (id: string) => { zhivye.delete(id); try { window.dispatchEvent(new Event(EVT)) } catch {} }

// одна проверка на вкладку: запуски «пишется», которых не ждет страница и не опрашиваем уже мы
export function dozhdatSirot() {
  for (const p of chitat()) {
    if (p.status !== 'idet' || zhivye.has(p.id) || opros.has(p.id)) continue
    const ac = new AbortController()
    opros.set(p.id, ac)
    void zhdatTekst({ id: p.id, t: p.t }, ac.signal).then(d => {
      if (ac.signal.aborted || opros.get(p.id) !== ac) return
      opros.delete(p.id)
      if (d && typeof d.postId === 'string') gotovo(p.id, d.postId)
      else oshibka(p.id, 'nevedomo')
    })
  }
}

// подписка на сирот со счетчиком: метки монтируются и снимаются независимо, обработчик живет, пока есть хоть одна
// (addEventListener не вешает одну функцию дважды, и снятие у одной метки снимало у всех, ревью 08.12)
let slushateley = 0
export function slushatSirot(): () => void {
  if (slushateley++ === 0) window.addEventListener(EVT, dozhdatSirot)
  dozhdatSirot()
  return () => { if (--slushateley === 0) window.removeEventListener(EVT, dozhdatSirot) }
}

function podpisatsya(cb: () => void) {
  window.addEventListener(EVT, cb)
  window.addEventListener('storage', cb)
  // раз в минуту: истекшие записи уходят и без новых событий
  const t = window.setInterval(cb, 60_000)
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener('storage', cb); window.clearInterval(t) }
}
const PUSTO: Pishu[] = []
export function usePishu(): Pishu[] {
  return useSyncExternalStore(podpisatsya, chitat, () => PUSTO)
}

// подписи по виду формата (formaty.ts), слова «что пишется» те же, что на экране «Написать» (GOING, Арина 02.12:
// «Рилс пишется» неточно, пишется сценарий); сервис говорит о себе безлично
export function slova(kod: string | null) {
  const vid = (kod && FORMATY.find(f => f.kod === kod)?.vid) || null
  if (vid === 'reels') return { idet: GOING.reels, gotov: 'Сценарий рилса готов', ne: 'Сценарий рилса не получился' }
  if (vid === 'carousel') return { idet: GOING.carousel, gotov: 'Текст для карусели готов', ne: 'Текст для карусели не получился' }
  if (vid === 'post') return { idet: GOING.post, gotov: 'Пост готов', ne: 'Пост не получился' }
  return { idet: 'Пишется текст', gotov: 'Текст готов', ne: 'Текст не получился' }
}

// какую запись показать: сначала итог (готово, сбой), потом «пишется». На «Написать» плавающую плашку не ставим
// (она закрывала бы кнопку «Написать»): там итог показывает сам экран карточкой в потоке (place inline, ревью 08.12)
export function vidnaZapis(list: Pishu[], pathname: string | null): Pishu | null {
  if (pathname && pathname.startsWith('/dashboard/make')) return null
  // в «Блоге» запуск из окна темы и так виден в списке («Пишется»): плашку «пишется» не дублируем (ревью 08.12)
  const vBloge = !!pathname && pathname.startsWith('/dashboard/content-plan')
  const r = [...list].reverse().filter(x => !(vBloge && x.status === 'idet' && zhivye.has(x.id)))
  return r.find(x => x.status !== 'idet') || r.find(x => x.status === 'idet') || null
}
export const itogZapis = (list: Pishu[]): Pishu | null => [...list].reverse().find(x => x.status !== 'idet') || null
