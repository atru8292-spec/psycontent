// Хранение разбора блога (07.12, без миграции): content_plans.plan.skan рядом с упаковкой и основой плана, запись
// через izmenitPlan (не затирает соседние поля). Сырые подписи не храним: только надписи с обложек (короткий
// публичный текст), разбор, похвала, шапка, маленькие обложки нужных постов data URL и черновик. Образцы голоса
// (ее подписи и речь) лежат до применения к профилю (/api/skan/primenit), после этого стираются.
import type { SupabaseClient } from '@supabase/supabase-js'
import { izmenitPlan } from '../kontent-plan/db'
import { hranimoeIz } from '../kontent-plan/plan'

import { SKAN_V_SUTKI, type SkanHran } from './hran-tip'
export * from './hran-tip'

export async function prochitatSkan(db: SupabaseClient, userId: string): Promise<SkanHran | null> {
  const r = await db.from('content_plans').select('plan').eq('user_id', userId).maybeSingle()
  if (r.error) throw new Error('skan_read')
  return hranimoeIz(r.data?.plan).skan || null
}
export async function izmenitSkan(db: SupabaseClient, userId: string, f: (s: SkanHran | null) => SkanHran | null): Promise<boolean> {
  return izmenitPlan(db, userId, h => {
    const nov = f(h.skan || null)
    const { skan: _, ...bez } = h
    void _
    return nov ? { ...bez, skan: nov } : bez
  })
}
// для экрана: без образцов голоса и слепка
export function dlyaEkrana(s: SkanHran | null) {
  if (!s) return null
  const { golos, popytki, ...rest } = s
  return { ...rest, golos: golos ? { obrazcov: golos.obrazcy.length, gotov: !!golos.voiceCore, primeneno: !!golos.primeneno } : null, ostalos: Math.max(0, SKAN_V_SUTKI - popytki.filter(t => Date.now() - t < 86_400_000).length) }
}
