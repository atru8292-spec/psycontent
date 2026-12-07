// Разбор блога: после сохранения профиля в знакомстве голос из скана становится ее голосом. Образцы (ее речь из
// роликов и живые подписи) пишутся в voice_events как ее тексты (дальше обычная пересборка слепка их учитывает),
// слепок ставится в профиль, только если своего еще нет. После этого образцы из plan.skan стираются.
import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { prochitatSkan, izmenitSkan } from '@/lib/skan/hranenie'
import { recordEvent } from '@/lib/generation/learning'
import { skanDlya } from '@/lib/skan/flag'
import { errTag } from '@/lib/safe-error'

export async function POST() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ ok: false })
  const db = getSupabaseAdmin()
  try {
    const s = await prochitatSkan(db, user.id)
    if (!s?.golos || s.golos.primeneno || !s.etoYa) return NextResponse.json({ ok: true, nechego: true })
    const prof = await db.from('onboarding_profiles').select('voice_core').eq('user_id', user.id).maybeSingle()
    if (prof.error || !prof.data) return NextResponse.json({ ok: false, nado: 'profil' })
    for (const o of s.golos.obrazcy) await recordEvent(db, user.id, { kind: o.kind, after: o.text })
    if (s.golos.voiceCore && !String(prof.data.voice_core || '').trim()) {
      await db.from('onboarding_profiles').update({ voice_core: s.golos.voiceCore, voice_core_updated_at: new Date().toISOString() }).eq('user_id', user.id)
    }
    await izmenitSkan(db, user.id, x => (x ? { ...x, golos: { obrazcy: [], primeneno: Date.now() } } : x))
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('skan primenit:', errTag(e))
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
