// Защита разбора блога (ревью 07.12): строку content_plans человек может писать сам (политика for all на свой
// user_id), поэтому ни предел сканов, ни «какой ник разрешен» там держать нельзя (ГРАБЛИ ОТМЕТОК ОПЛАТЫ).
//  - Предел: журнал skan_schet в public.events (пишет и читает только сервер, у клиента нет прав). Запись до вызова
//    Apify и с ожиданием; не записалось, значит не запускаем (закрыто на сбой). Админы тоже считаются: запись
//    идет мимо serverTrack, который админов пропускает.
//  - Разрешение на разбор: подпись сервера HMAC(user, nik, время согласия) ключом из SUPABASE_SERVICE_ROLE_KEY.
//    Подделать ник или согласие в строке плана нельзя: подпись не сойдется.
//  - Параллельные запросы одного человека в одном процессе: замок в памяти (pm2 один процесс psycont).
import { createHmac, createHash, timingSafeEqual } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

export const PREDEL = { profil: 3, razbor: 3 } as const
export type Chto = keyof typeof PREDEL

export async function schet(db: SupabaseClient, userId: string, chto: Chto): Promise<number | null> {
  const r = await db.from('events').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('event', 'skan_schet').eq('props->>chto', chto)
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
  return r.error ? null : r.count ?? 0
}
export async function zapisatSchet(db: SupabaseClient, userId: string, chto: Chto): Promise<boolean> {
  const r = await db.from('events').insert({ user_id: userId, event: 'skan_schet', props: { chto } })
  return !r.error
}
// свободно ли: null при сбое чтения (тогда не пускаем)
export async function mozhno(db: SupabaseClient, userId: string, chto: Chto): Promise<boolean | null> {
  const n = await schet(db, userId, chto)
  return n === null ? null : n < PREDEL[chto]
}

const klyuch = () => createHash('sha256').update('psycont-skan:' + String(process.env.SUPABASE_SERVICE_ROLE_KEY || '')).digest()
export function podpisat(userId: string, nik: string, soglasie: number): string {
  return createHmac('sha256', klyuch()).update(`${userId}|${nik}|${soglasie}`).digest('base64url')
}
export function podpisVerna(userId: string, nik: string, soglasie: number | undefined, podpis: string | undefined): boolean {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !soglasie || !podpis) return false
  const a = Buffer.from(podpisat(userId, nik, soglasie)), b = Buffer.from(podpis)
  return a.length === b.length && timingSafeEqual(a, b)
}

const zamki = new Set<string>()
export async function podZamkom<T>(klyuchZamka: string, f: () => Promise<T>): Promise<T | 'zanyat'> {
  if (zamki.has(klyuchZamka)) return 'zanyat'
  zamki.add(klyuchZamka)
  try { return await f() } finally { zamki.delete(klyuchZamka) }
}
