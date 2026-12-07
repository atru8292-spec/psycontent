// Разбор блога, шаг 1: ник и согласие → только профиль (Apify, около 5 с) для экрана «Это ты?». Предел 3 скана
// в сутки на человека (Apify платный). Рилсы и модель здесь не запускаются. Профиль и время согласия пишутся в
// content_plans.plan.skan. Чужой профиль разбирать нельзя: дальше только после «Это я» (/api/skan/razbor).
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { skanProfil, nikIz } from '@/lib/skan/apify'
import { prochitatSkan, izmenitSkan, SKAN_V_SUTKI, SKAN_IDET_MAX_MS } from '@/lib/skan/hranenie'
import { malenkaya } from '@/lib/skan/rabota'
import { skanDlya } from '@/lib/skan/flag'
import { serverTrack } from '@/lib/track-server'

export const maxDuration = 60

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  const body = await req.json().catch(() => null)
  if (body?.soglasie !== true) return NextResponse.json({ oshibka: 'soglasie' }, { status: 400 })
  const nik = nikIz(String(body?.nik || ''))
  if (!nik) return NextResponse.json({ oshibka: 'plohoy_nik' }, { status: 400 })
  const db = getSupabaseAdmin()
  let byl
  try { byl = await prochitatSkan(db, user.id) } catch { return NextResponse.json({ oshibka: 'sboy' }, { status: 500 }) }
  if (byl && (byl.status === 'idet' || byl.status === 'razbor') && byl.nachat && Date.now() - byl.nachat < SKAN_IDET_MAX_MS) return NextResponse.json({ oshibka: 'idet' }, { status: 409 })
  const sutki = (byl?.popytki || []).filter(t => Date.now() - t < 86_400_000)
  if (sutki.length >= SKAN_V_SUTKI) { serverTrack(user.id, 'skan_profil', { kod: 'limit' }); return NextResponse.json({ oshibka: 'limit' }, { status: 429 }) }
  const now = Date.now()
  // попытка считается до вызова: обрыв на середине тоже тратит Apify
  await izmenitSkan(db, user.id, s => ({ ...(s || { v: 1 as const, nik, status: 'profil' as const, popytki: [] }), popytki: [...sutki, now] }))
  const r = await skanProfil(nik)
  if (!r.ok) {
    serverTrack(user.id, 'skan_profil', { kod: r.oshibka })
    return NextResponse.json({ oshibka: r.oshibka })
  }
  const avatar = await malenkaya(r.profil.avatar || undefined, 160)
  const profil = { nik: r.profil.nik, imya: r.profil.imya, shapka: r.profil.shapka, podpischiki: r.profil.podpischiki, ssylki: r.profil.ssylki, biznesKategoriya: r.profil.biznesKategoriya, ...(avatar ? { avatar } : {}) }
  await izmenitSkan(db, user.id, s => ({ v: 1, nik: r.profil.nik, status: 'profil', popytki: s?.popytki || [now], soglasie: now, profil }))
  serverTrack(user.id, 'skan_profil', { kod: 'ok' })
  return NextResponse.json({ profil: { ...profil, postov: r.profil.vsegoPostov } })
}
