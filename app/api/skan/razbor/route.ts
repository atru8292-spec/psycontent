// Разбор блога, шаг 2: «Это я» → запуск разбора в фоне (after: ответ сразу, разбор идет 1-3 минуты, экран
// опрашивает GET /api/skan). Только для ника с подписью сервера (шаг профиля и согласие, lib/skan/zashchita.ts),
// только из состояния «профиль показан», не больше 3 запусков в сутки по журналу сервера.
import { NextRequest, NextResponse, after } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { prochitatSkan, izmenitSkan } from '@/lib/skan/hranenie'
import { vypolnitRazbor } from '@/lib/skan/rabota'
import { skanDlya } from '@/lib/skan/flag'
import { mozhno, zapisatSchet, podpisVerna, podZamkom } from '@/lib/skan/zashchita'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 30

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  const body = await req.json().catch(() => null)
  const db = getSupabaseAdmin()
  const otvet = await podZamkom(`razbor:${user.id}`, async () => {
    let s
    try { s = await prochitatSkan(db, user.id) } catch { return NextResponse.json({ oshibka: 'sboy' }, { status: 500 }) }
    if (!s || !s.profil || s.nik !== String(body?.nik || '').toLowerCase() || !podpisVerna(user.id, s.nik, s.soglasie, s.podpis)) return NextResponse.json({ oshibka: 'net_profilya' }, { status: 400 })
    if (s.status !== 'profil') return NextResponse.json({ ok: true, uzhe: true })
    const ok = await mozhno(db, user.id, 'razbor')
    if (ok === null) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    if (!ok) return NextResponse.json({ oshibka: 'limit' }, { status: 429 })
    if (!(await zapisatSchet(db, user.id, 'razbor'))) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    const now = Date.now()
    let zanyato = false
    const zapisano = await izmenitSkan(db, user.id, x => {
      if (!x || x.status !== 'profil') { zanyato = true; return x }
      return { ...x, status: 'idet', shag: 'rilsy', nachat: now, etoYa: now, oshibka: undefined, rezultat: undefined, chernovik: undefined, golos: undefined }
    })
    if (zanyato) return NextResponse.json({ ok: true, uzhe: true })
    if (!zapisano) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    serverTrack(user.id, 'skan_eto_ya', {})
    const zapusk = { ...s, status: 'idet' as const, nachat: now, etoYa: now }
    after(() => vypolnitRazbor(getSupabaseAdmin(), user.id, zapusk))
    return NextResponse.json({ ok: true })
  })
  return otvet === 'zanyat' ? NextResponse.json({ ok: true, uzhe: true }) : otvet
}
