// Разбор блога, шаг 1: ник и согласие → только профиль (Apify, около 5 с) для экрана «Это ты?». Предел 3 скана
// в сутки на человека по журналу сервера (lib/skan/zashchita.ts), запись до вызова Apify. Рилсы и модель здесь не
// запускаются. Профиль, согласие и подпись сервера пишутся в content_plans.plan.skan.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { skanProfil, nikIz } from '@/lib/skan/apify'
import { izmenitSkan } from '@/lib/skan/hranenie'
import { malenkaya } from '@/lib/skan/rabota'
import { skanDlya } from '@/lib/skan/flag'
import { mozhno, zapisatSchet, podpisat, podZamkom } from '@/lib/skan/zashchita'
import { CONSENT_VERSION } from '@/lib/rekvizity'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 60

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  const body = await req.json().catch(() => null)
  if (body?.soglasie !== true) return NextResponse.json({ oshibka: 'soglasie' }, { status: 400 })
  const nik = nikIz(String(body?.nik || ''))
  if (!nik) return NextResponse.json({ oshibka: 'plohoy_nik' })
  const db = getSupabaseAdmin()
  const otvet = await podZamkom(`profil:${user.id}`, async () => {
    const ok = await mozhno(db, user.id, 'profil')
    if (ok === null) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    if (!ok) { serverTrack(user.id, 'skan_profil', { kod: 'limit' }); return NextResponse.json({ oshibka: 'limit' }, { status: 429 }) }
    // попытка считается до вызова: обрыв на середине тоже тратит Apify; не записалась, не зовем
    if (!(await zapisatSchet(db, user.id, 'profil'))) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    const r = await skanProfil(nik)
    if (!r.ok) { serverTrack(user.id, 'skan_profil', { kod: r.oshibka }); return NextResponse.json({ oshibka: r.oshibka }) }
    const avatar = await malenkaya(r.profil.avatar || undefined, 160)
    const profil = { nik: r.profil.nik, imya: r.profil.imya, shapka: r.profil.shapka, podpischiki: r.profil.podpischiki, ssylki: r.profil.ssylki, biznesKategoriya: r.profil.biznesKategoriya, ...(avatar ? { avatar } : {}) }
    const now = Date.now()
    const zapisano = await izmenitSkan(db, user.id, () => ({ v: 1, nik: r.profil.nik, status: 'profil', popytki: [], soglasie: now, soglasieVer: CONSENT_VERSION, podpis: podpisat(user.id, r.profil.nik, now), profil }))
    if (!zapisano) return NextResponse.json({ oshibka: 'sboy' }, { status: 500 })
    serverTrack(user.id, 'skan_profil', { kod: 'ok' })
    return NextResponse.json({ profil: { ...profil, postov: r.profil.vsegoPostov } })
  })
  return otvet === 'zanyat' ? NextResponse.json({ oshibka: 'idet' }, { status: 409 }) : otvet
}
