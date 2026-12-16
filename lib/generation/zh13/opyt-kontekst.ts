// Кому писать с опытами (14.12). Только сервер. Список опытов живет на время одного запроса (AsyncLocalStorage):
// два человека пишут одновременно, и у каждого свой генератор.
import { AsyncLocalStorage } from 'node:async_hooks'
import type { SupabaseClient } from '@supabase/supabase-js'
import { errTag } from '@/lib/safe-error'
import { podklyuchitKontekst } from './opyt'
import { pochtaVSpiske } from './flag'

// код «tri» в списке (15.12, Арина: «включай у всех»): новое только у трех доведенных форматов, остальные пишутся прежним
// генератором. Пока формат не выбран, действует один g19 (правила подбора «Перевожу»), потом suzitOpyty решает по формату
const GOTOVYE = new Set(['mysl', 'scenka', 'perevod', 'karusel_sovet', 'karusel_prorab', 'karusel_chuvstvo', 'karusel_nachalo', 'karusel_tozhe', 'karusel_perevod', 'karusel_krug', 'karusel_tipy', 'karusel_mysl'])
type Kto = { spisok: string; polnyy?: string }
const kto = new AsyncLocalStorage<Kto>()
podklyuchitKontekst(() => kto.getStore()?.spisok)

export const sOpytami = <T>(spisok: string, f: () => Promise<T>): Promise<T> => {
  const kody = spisok.split(',').map(x => x.trim()).filter(Boolean)
  return kto.run(kody.includes('tri') ? { spisok: 'g19', polnyy: kody.filter(x => x !== 'tri').join(',') } : { spisok }, f)
}
export const suzitOpyty = (kod: string): void => {
  const s = kto.getStore()
  if (s?.polnyy !== undefined) s.spisok = GOTOVYE.has(kod) ? s.polnyy : ''
}

// null: списка почт нет, действует общий ZH13_OPYT. Строка: опыты этого человека ('' значит без опытов).
// Почту берем из auth по user_id: недели плана и разбор блога пишут в фоне, сессии там нет. Не узнали почту: без опытов
export async function opytyCheloveka(db: SupabaseClient, userId: string): Promise<string | null> {
  const pochty = String(process.env.ZH13_OPYT_EMAILS || '').trim()
  if (!pochty) return null
  const opyty = String(process.env.ZH13_OPYT || '').trim()
  if (!opyty) return ''
  if (pochty === '*@*') return opyty // всем: за почтой не ходим
  try {
    // зависший ответ auth не держит генерацию дольше трех секунд (ревью 15.12)
    let chasy: ReturnType<typeof setTimeout> | undefined
    const dolgo = new Promise<never>((_, net) => { chasy = setTimeout(() => net(Object.assign(new Error('auth_timeout'), { code: 'auth_timeout' })), 3000) })
    const { data, error } = await Promise.race([db.auth.admin.getUserById(userId), dolgo]).finally(() => clearTimeout(chasy))
    if (error) { console.warn('zh13 opyty:', errTag(error)); return '' }
    return pochtaVSpiske(pochty, data?.user?.email) ? opyty : ''
  } catch (e) {
    console.warn('zh13 opyty:', errTag(e))
    return ''
  }
}
