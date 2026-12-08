// Голос из разбора в профиль (07.12): образцы (ее речь из роликов и живые подписи) в voice_events как ее тексты,
// слепок в профиль, только если своего нет. Профиля еще нет: ничего не делаем, применит сохранение анкеты
// (/api/skan/primenit) или следующий заход на разбор (GET /api/skan).
// Порядок (ревью 08.12): занимаем запись отметкой zanyato (CAS в izmenitSkan, vzyato сбрасывается на каждой попытке
// CAS, иначе второй одновременный вызов писал бы образцы повторно) → все образцы ОДНОЙ вставкой (либо все, либо ни
// одного) → отметка zapisany → слепок в профиль (только в пустой) → «применено». Сбой после вставки: отметка снимается,
// zapisany остается, повтор образцы не пишет. Отметка старше ZANYATO_MS считается брошенной (процесс упал).
import type { SupabaseClient } from '@supabase/supabase-js'
import { prochitatSkan, izmenitSkan, type SkanHran } from './hranenie'

const ZANYATO_MS = 2 * 60_000
type Golos = NonNullable<SkanHran['golos']>

// нужен ли повтор: образцы или слепок есть, не применено, никто не пишет прямо сейчас
export function golosZhdet(s: SkanHran | null, now = Date.now()): boolean {
  const g = s?.golos
  return !!g && !!s?.etoYa && !g.primeneno && (g.obrazcy.length > 0 || !!g.voiceCore) && !(g.zanyato && now - g.zanyato < ZANYATO_MS)
}

export async function primenitGolos(db: SupabaseClient, userId: string): Promise<'ok' | 'nechego' | 'net_profilya' | 'sboy'> {
  const s = await prochitatSkan(db, userId)
  if (!golosZhdet(s)) return 'nechego'
  const prof = await db.from('onboarding_profiles').select('voice_core').eq('user_id', userId).maybeSingle()
  if (prof.error) return 'sboy'
  if (!prof.data) return 'net_profilya'
  const t = Date.now()
  let vzyato: Golos | null = null
  const ok = await izmenitSkan(db, userId, x => {
    vzyato = null
    if (!golosZhdet(x, t)) return x
    vzyato = x!.golos!
    return { ...x!, golos: { ...x!.golos!, zanyato: t } }
  })
  const g = vzyato as Golos | null
  if (!ok || !g) return 'nechego'
  const moya = (x: SkanHran | null) => !!x?.golos && x.golos.zanyato === t && !x.golos.primeneno
  const otpustit = (zapisany: boolean) => izmenitSkan(db, userId, x =>
    moya(x) ? { ...x!, golos: { ...x!.golos!, zanyato: undefined, ...(zapisany ? { zapisany: true } : {}) } } : x).catch(() => false)

  let zapisany = !!g.zapisany
  if (!zapisany && g.obrazcy.length) {
    const ins = await db.from('voice_events').insert(g.obrazcy.map(o => ({
      user_id: userId, post_id: null, kind: o.kind, before_text: null, after_text: String(o.text).slice(0, 8000), data: null,
    })))
    if (ins.error) { await otpustit(false); return 'sboy' }
    zapisany = true
    // отметка сразу после вставки: если дальше что-то упадет, повтор образцы второй раз не запишет
    await izmenitSkan(db, userId, x => (moya(x) ? { ...x!, golos: { ...x!.golos!, zapisany: true } } : x)).catch(() => false)
  }
  if (g.voiceCore && !String(prof.data.voice_core || '').trim()) {
    // только в пустой слепок: свой мог появиться, пока шел разбор
    const u = await db.from('onboarding_profiles').update({ voice_core: g.voiceCore, voice_core_updated_at: new Date().toISOString() })
      .eq('user_id', userId).or('voice_core.is.null,voice_core.eq.""')
    if (u.error) { await otpustit(zapisany); return 'sboy' }
  }
  const gotovo = await izmenitSkan(db, userId, x => (moya(x) ? { ...x!, golos: { obrazcy: [], primeneno: Date.now() } } : x)).catch(() => false)
  if (!gotovo) { await otpustit(zapisany); return 'sboy' }
  return 'ok'
}
