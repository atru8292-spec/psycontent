// Разбор блога в кабинете /admin (08.12): сводка по людям и карточка человека. Только числа и коды: подписей,
// расшифровок, тем и текстов разбора тут нет. Миграции не нужно: события из events, разбор из content_plans.plan.skan
// (читаем только короткие поля через пути JSON, без обложек), траты из usage_log по операциям skan_*.
import { getSupabaseAdmin } from '@/lib/generation/db'
import { errTag } from '@/lib/safe-error'
import { adminOrNull, internalEmails } from '@/lib/admin'
import type { AdminOpts } from './admin-types'
import type { Loaded } from './admin-data'

export const SKAN_EVENTS = ['skan_open', 'skan_profil', 'skan_eto_ya', 'skan_ne_ya', 'skan_done', 'skan_error', 'razbor_napisat', 'razbor_bez', 'skan_schet'] as const
type Ev = { user_id: string | null; event: string; props: Record<string, unknown> | null; created_at: string }

export type SkanSvodka = {
  lyudi: { open: number; profil: number; etoYa: number; done: number; napisat: number; vzyali: number }
  profilOshibki: Record<string, number>   // скан профиля не прошел: код → раз
  oshibki: Record<string, number>         // разбор не собрался: код → раз
  situacii: Record<string, number>        // у скольких людей какая ситуация (по последнему разбору)
  shapka: Record<string, number>          // вывод по шапке: ok, mozhno, pravit → людей
  medianaMs: number | null
  traty: { rub: number; vyzovov: number; apifyProfil: number; apifyRazbor: number }  // за 30 дней
}

export type SkanChelovek = {
  nik: string | null
  status: string | null
  oshibka: string | null
  nachat: string | null
  situaciya: string | null
  vNedelyu: number | null
  postov: number | null
  shapka: string | null
  glavnoe: string | null
  estChernovik: boolean
  golos: 'primenen' | 'zhdet' | 'net'
  cel: string[]
  sobytiya: { open: number; profil: number; etoYa: number; done: number; oshibok: number; napisat: number; bez: number; neYa: number }
  napisalaAt: string | null
  vzyalaPosle: boolean
}

const median = (xs: number[]) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}
const kod = (v: unknown) => (typeof v === 'string' && /^[a-z0-9_]{1,40}$/.test(v) ? v : 'drugoe')

// чистая функция для тестов: события, взятия, траты и выводы по шапке → сводка
export function svodkaSkana(
  ev: Ev[], takes: { user_id: string; created_at: string }[], usage: { real_cost_rub: number | null }[],
  apify: { chto: string }[], shapki: { user_id: string; vyvod: string | null }[],
): SkanSvodka {
  const lyudi = (e: string, f: (x: Ev) => boolean = () => true) => new Set(ev.filter(x => x.event === e && x.user_id && f(x)).map(x => x.user_id!))
  const done = lyudi('skan_done')
  // первый готовый разбор человека: взяла ли материал после него
  const pervyy = new Map<string, number>()
  for (const x of ev) if (x.event === 'skan_done' && x.user_id) {
    const t = Date.parse(x.created_at)
    if (!pervyy.has(x.user_id) || t < pervyy.get(x.user_id)!) pervyy.set(x.user_id, t)
  }
  const vzyali = new Set(takes.filter(t => pervyy.has(t.user_id) && Date.parse(t.created_at) >= pervyy.get(t.user_id)!).map(t => t.user_id))
  const schet = (xs: string[]) => xs.reduce<Record<string, number>>((m, k) => ((m[k] = (m[k] || 0) + 1), m), {})
  // ситуация по последнему разбору человека
  const posl = new Map<string, Ev>()
  for (const x of ev) if (x.event === 'skan_done' && x.user_id && (!posl.has(x.user_id) || x.created_at > posl.get(x.user_id)!.created_at)) posl.set(x.user_id, x)
  return {
    lyudi: {
      open: lyudi('skan_open').size,
      profil: lyudi('skan_profil', x => x.props?.kod === 'ok').size,
      etoYa: lyudi('skan_eto_ya').size,
      done: done.size,
      napisat: lyudi('razbor_napisat').size,
      vzyali: vzyali.size,
    },
    profilOshibki: schet(ev.filter(x => x.event === 'skan_profil' && x.props?.kod !== 'ok').map(x => kod(x.props?.kod))),
    oshibki: schet(ev.filter(x => x.event === 'skan_error').map(x => kod(x.props?.kod))),
    situacii: schet([...posl.values()].map(x => kod(x.props?.situaciya))),
    shapka: schet(shapki.filter(s => done.has(s.user_id) && s.vyvod).map(s => kod(s.vyvod))),
    medianaMs: median(ev.filter(x => x.event === 'skan_done').map(x => Number(x.props?.ms)).filter(n => Number.isFinite(n) && n > 0)),
    traty: {
      rub: Math.round(usage.reduce((s, u) => s + (Number(u.real_cost_rub) || 0), 0) * 100) / 100,
      vyzovov: usage.length,
      apifyProfil: apify.filter(a => a.chto === 'profil').length,
      apifyRazbor: apify.filter(a => a.chto === 'razbor').length,
    },
  }
}

const since = (o: AdminOpts) => (o.period === 'all' ? null : new Date(Date.now() - Number(o.period) * 86400000).toISOString())
const days30 = () => new Date(Date.now() - 30 * 86400000).toISOString()

async function allowedUsers(o: AdminOpts): Promise<Set<string> | null> {
  const { data, error } = await getSupabaseAdmin().rpc('_analytics_users', { p_exclude_emails: o.includeInternal ? [] : internalEmails(), p_exclude_test: !o.includeInternal })
  if (error) return null
  return new Set((data || []).map((u: any) => u.user_id))
}

// постранично: PostgREST отдает не больше 1000 строк
async function vse<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const out: T[] = []
  for (let page = 0; page < 20; page++) {
    const { data, error } = await q(page * 1000, page * 1000 + 999)
    if (error) throw error
    out.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return out
}

// .in() уходит в строку адреса: по 100 id за раз, иначе от ~200 человек nginx и шлюз отвечают 414
async function pachkami<T>(ids: string[], f: (chast: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = []
  for (let i = 0; i < ids.length; i += 100) out.push(...(await f(ids.slice(i, i + 100))))
  return out
}

export function demoSkanSvodka(): SkanSvodka {
  return {
    lyudi: { open: 23, profil: 17, etoYa: 15, done: 13, napisat: 9, vzyali: 6 },
    profilOshibki: { ne_nayden: 3, zakryt: 2, limit: 1 },
    oshibki: { skan_sboy: 1, skan_malo: 1 },
    situacii: { hit: 9, rovno: 2, malo: 1, molchit: 1 },
    shapka: { ok: 6, mozhno: 4, pravit: 3 },
    medianaMs: 162_000,
    traty: { rub: 341.2, vyzovov: 96, apifyProfil: 19, apifyRazbor: 15 },
  }
}

export async function loadSkanSvodka(o: AdminOpts): Promise<Loaded<SkanSvodka>> {
  if (!(await adminOrNull())) return { data: null, error: 'failed' }
  if (o.demo) return { data: demoSkanSvodka(), error: null }
  try {
    const db = getSupabaseAdmin()
    const ok = await allowedUsers(o)
    if (!ok) return { data: null, error: 'failed' }
    const from = since(o)
    const svoi = <T extends { user_id: string | null }>(xs: T[]) => xs.filter(x => x.user_id && ok.has(x.user_id))
    const ev = svoi(await vse<Ev>((a, b) => {
      let q = db.from('events').select('user_id, event, props, created_at').in('event', SKAN_EVENTS.filter(e => e !== 'skan_schet') as unknown as string[])
      if (from) q = q.gte('created_at', from)
      return q.order('id', { ascending: true }).range(a, b)
    }))
    const doneUsers = [...new Set(ev.filter(x => x.event === 'skan_done').map(x => x.user_id!))]
    const takes = await pachkami(doneUsers, chast => vse<{ user_id: string; created_at: string }>((a, b) => {
      let q = db.from('events').select('user_id, created_at').eq('event', 'material_take').in('user_id', chast)
      if (from) q = q.gte('created_at', from)
      return q.order('id', { ascending: true }).range(a, b)
    }))
    // траты за 30 дней: модель (skan_*), Apify по журналу предела (каждая запись = один вызов Apify)
    const usage = svoi(await vse<{ user_id: string; real_cost_rub: number | null }>((a, b) =>
      db.from('usage_log').select('user_id, real_cost_rub').like('operation', 'skan\\_%').not('model', 'is', null).gte('created_at', days30()).order('id', { ascending: true }).range(a, b)))
    const apify = svoi(await vse<{ user_id: string; props: { chto?: string } | null }>((a, b) =>
      db.from('events').select('user_id, props').eq('event', 'skan_schet').gte('created_at', days30()).order('id', { ascending: true }).range(a, b)))
      .map(x => ({ chto: String(x.props?.chto || '') }))
    // вывод по шапке: только короткое поле, без обложек
    const shapki = await pachkami(doneUsers, async chast => {
      const r = await db.from('content_plans').select('user_id, vyvod:plan->skan->rezultat->shapka->>vyvod').in('user_id', chast)
      if (r.error) throw r.error
      return (r.data || []) as unknown as { user_id: string; vyvod: string | null }[]
    })
    return { data: svodkaSkana(ev, takes, usage, apify, shapki), error: null }
  } catch (e: any) {
    const missing = e?.code === '42P01' || e?.code === 'PGRST205'
    if (!missing) console.error('admin skan svodka:', errTag(e))
    return { data: null, error: missing ? 'no_migration' : 'failed' }
  }
}

export async function loadSkanChelovek(o: AdminOpts, userId: string): Promise<Loaded<SkanChelovek>> {
  if (!(await adminOrNull())) return { data: null, error: 'failed' }
  if (o.demo) return { data: null, error: null }
  try {
    const db = getSupabaseAdmin()
    const [plan, evR] = await Promise.all([
      db.from('content_plans').select([
        'nik:plan->skan->>nik', 'status:plan->skan->>status', 'oshibka:plan->skan->>oshibka', 'nachat:plan->skan->>nachat',
        'situaciya:plan->skan->rezultat->fakty->>situaciya', 'vNedelyu:plan->skan->rezultat->fakty->>vNedelyu', 'postov:plan->skan->rezultat->fakty->>postov',
        'shapka:plan->skan->rezultat->shapka->>vyvod', 'glavnoe:plan->skan->rezultat->razbor->>glavnoe',
        'chernovik:plan->skan->chernovik->>format', 'primeneno:plan->skan->golos->>primeneno', 'obrazec0:plan->skan->golos->obrazcy->0->>kind', 'cel:plan->skan->cel',
      ].join(', ')).eq('user_id', userId).maybeSingle(),
      db.from('events').select('user_id, event, props, created_at').eq('user_id', userId).in('event', SKAN_EVENTS as unknown as string[]).order('created_at', { ascending: false }).limit(500),
    ])
    if (plan.error) throw plan.error
    if (evR.error) throw evR.error
    const p = (plan.data || {}) as Record<string, any>
    const ev = ((evR.data || []) as Ev[]).reverse()  // свежие 500, дальше по порядку
    if (!p.nik && !ev.length) return { data: null, error: null }
    const n = (e: string, f: (x: Ev) => boolean = () => true) => ev.filter(x => x.event === e && f(x)).length
    const napisala = ev.filter(x => x.event === 'razbor_napisat').pop()?.created_at || null
    const pervyyDone = ev.find(x => x.event === 'skan_done')?.created_at || null
    let vzyalaPosle = false
    if (pervyyDone) {
      const t = await db.from('events').select('id').eq('user_id', userId).eq('event', 'material_take').gte('created_at', pervyyDone).limit(1)
      if (t.error) throw t.error
      vzyalaPosle = !!t.data?.length
    }
    const chislo = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
    const nachat = chislo(p.nachat)
    return {
      data: {
        nik: typeof p.nik === 'string' ? p.nik : null,
        status: p.status || null,
        oshibka: p.oshibka || null,
        nachat: nachat ? new Date(nachat).toISOString() : null,
        situaciya: p.situaciya || null,
        vNedelyu: chislo(p.vNedelyu),
        postov: chislo(p.postov),
        shapka: p.shapka || null,
        glavnoe: p.glavnoe || null,
        estChernovik: !!p.chernovik,
        golos: p.primeneno ? 'primenen' : p.obrazec0 ? 'zhdet' : 'net',
        cel: Array.isArray(p.cel) ? p.cel.filter((x: unknown) => typeof x === 'string').slice(0, 6) : [],
        sobytiya: {
          open: n('skan_open'), profil: n('skan_profil', x => x.props?.kod === 'ok'), etoYa: n('skan_eto_ya'), done: n('skan_done'),
          oshibok: n('skan_error') + n('skan_profil', x => x.props?.kod !== 'ok'), napisat: n('razbor_napisat'), bez: n('razbor_bez'), neYa: n('skan_ne_ya'),
        },
        napisalaAt: napisala,
        vzyalaPosle,
      },
      error: null,
    }
  } catch (e: any) {
    console.error('admin skan chelovek:', errTag(e))
    return { data: null, error: 'failed' }
  }
}

// русские подписи кодов (общие для сводки и карточки)
export const SITUACIYA_RU: Record<string, string> = { hit: 'есть ролик, который выстрелил', rovno: 'ровный блог', malo: 'мало публикаций', molchit: 'блог молчит' }
export const SHAPKA_RU: Record<string, string> = { ok: 'работает, не трогаем', mozhno: 'можно добавить строчку', pravit: 'стоит переписать строчку' }
export const GLAVNOE_RU: Record<string, string> = { geroy: 'ее прием на новую тему', nachalo: 'новое начало', rubrika: 'рубрика', net: 'без главного блока' }
export const SKAN_OSHIBKA_RU: Record<string, string> = {
  ne_nayden: 'ник не найден', zakryt: 'закрытый профиль', ogranichen: 'профиль 14+ или ограничен', plohoy_nik: 'ник с ошибкой',
  sboy: 'Instagram не ответил', net_klyucha: 'нет ключа Apify', limit: 'предел 3 в сутки', skan_sboy: 'разбор не собрался', skan_malo: 'мало публикаций',
}
export const CEL_RU: Record<string, string> = { konsultacii: 'консультации', gruppy: 'группы', produkt: 'свой продукт', besplatnoe: 'бесплатное для подписчиков', delitsya: 'просто делиться' }
export const STATUS_SKANA_RU: Record<string, string> = { profil: 'нашли профиль, разбор не запускала', idet: 'разбор идет', razbor: 'разбор готов, дописывается черновик', gotovo: 'разбор готов', oshibka: 'ошибка' }
