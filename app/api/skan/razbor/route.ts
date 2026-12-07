// Разбор блога, шаг 2: «Это я» → запуск разбора в фоне (after: ответ сразу, разбор идет 1-3 минуты, экран
// опрашивает GET /api/skan). Только для ника, который она сама подтвердила на шаге профиля и дала согласие.
import { NextRequest, NextResponse, after } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { prochitatSkan, izmenitSkan, SKAN_IDET_MAX_MS } from '@/lib/skan/hranenie'
import { vypolnitRazbor } from '@/lib/skan/rabota'
import { skanDlya } from '@/lib/skan/flag'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 30

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  const body = await req.json().catch(() => null)
  const db = getSupabaseAdmin()
  let s
  try { s = await prochitatSkan(db, user.id) } catch { return NextResponse.json({ oshibka: 'sboy' }, { status: 500 }) }
  if (!s || !s.profil || !s.soglasie || s.nik !== String(body?.nik || '').toLowerCase()) return NextResponse.json({ oshibka: 'net_profilya' }, { status: 400 })
  if ((s.status === 'idet' || s.status === 'razbor') && s.nachat && Date.now() - s.nachat < SKAN_IDET_MAX_MS) return NextResponse.json({ ok: true, uzhe: true })
  if (s.status === 'gotovo' && s.etoYa) return NextResponse.json({ ok: true, uzhe: true })
  const now = Date.now()
  const ok = await izmenitSkan(db, user.id, x => (x ? { ...x, status: 'idet', shag: 'rilsy', nachat: now, etoYa: now, oshibka: undefined, rezultat: undefined, chernovik: undefined, golos: undefined } : x))
  if (!ok) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
  serverTrack(user.id, 'skan_eto_ya', {})
  const zapusk = { ...s, status: 'idet' as const, nachat: now, etoYa: now }
  after(() => vypolnitRazbor(getSupabaseAdmin(), user.id, zapusk))
  return NextResponse.json({ ok: true })
}
