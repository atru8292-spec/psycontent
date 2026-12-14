// Кому писать с опытами (14.12). Только сервер. Список опытов живет на время одного запроса (AsyncLocalStorage):
// два человека пишут одновременно, и у каждого свой генератор.
import { AsyncLocalStorage } from 'node:async_hooks'
import type { SupabaseClient } from '@supabase/supabase-js'
import { errTag } from '@/lib/safe-error'
import { podklyuchitKontekst } from './opyt'
import { pochtaVSpiske } from './flag'

const kto = new AsyncLocalStorage<string>()
podklyuchitKontekst(() => kto.getStore())

export const sOpytami = <T>(spisok: string, f: () => Promise<T>): Promise<T> => kto.run(spisok, f)

// null: списка почт нет, действует общий ZH13_OPYT. Строка: опыты этого человека ('' значит без опытов).
// Почту берем из auth по user_id: недели плана и разбор блога пишут в фоне, сессии там нет. Не узнали почту: без опытов
export async function opytyCheloveka(db: SupabaseClient, userId: string): Promise<string | null> {
  const pochty = String(process.env.ZH13_OPYT_EMAILS || '').trim()
  if (!pochty) return null
  const opyty = String(process.env.ZH13_OPYT || '').trim()
  if (!opyty) return ''
  try {
    const { data, error } = await db.auth.admin.getUserById(userId)
    if (error) { console.warn('zh13 opyty:', errTag(error)); return '' }
    return pochtaVSpiske(pochty, data?.user?.email) ? opyty : ''
  } catch (e) {
    console.warn('zh13 opyty:', errTag(e))
    return ''
  }
}
