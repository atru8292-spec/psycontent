// Голос из разбора в профиль (07.12): образцы (ее речь из роликов и живые подписи) в voice_events как ее тексты,
// слепок в профиль, только если своего нет. Сначала занимаем отметку «применено» (CAS в izmenitSkan): два вызова
// подряд (конец разбора и сохранение анкеты) не дублируют события. Профиля еще нет: ничего не делаем, применит
// сохранение анкеты (/api/skan/primenit).
import type { SupabaseClient } from '@supabase/supabase-js'
import { prochitatSkan, izmenitSkan, type SkanHran } from './hranenie'
import { recordEvent } from '../generation/learning'

export async function primenitGolos(db: SupabaseClient, userId: string): Promise<'ok' | 'nechego' | 'net_profilya' | 'sboy'> {
  const s = await prochitatSkan(db, userId)
  if (!s?.golos || s.golos.primeneno || !s.etoYa || !s.golos.obrazcy.length && !s.golos.voiceCore) return 'nechego'
  const prof = await db.from('onboarding_profiles').select('voice_core').eq('user_id', userId).maybeSingle()
  if (prof.error) return 'sboy'
  if (!prof.data) return 'net_profilya'
  let vzyato: NonNullable<SkanHran['golos']> | null = null
  const ok = await izmenitSkan(db, userId, x => {
    if (!x?.golos || x.golos.primeneno) return x
    vzyato = x.golos
    return { ...x, golos: { obrazcy: [], primeneno: Date.now() } }
  })
  const g = vzyato as NonNullable<SkanHran['golos']> | null
  if (!ok || !g) return 'nechego'
  for (const o of g.obrazcy) await recordEvent(db, userId, { kind: o.kind, after: o.text })
  if (g.voiceCore && !String(prof.data.voice_core || '').trim()) {
    const u = await db.from('onboarding_profiles').update({ voice_core: g.voiceCore, voice_core_updated_at: new Date().toISOString() }).eq('user_id', userId)
    if (u.error) return 'sboy'
  }
  return 'ok'
}
