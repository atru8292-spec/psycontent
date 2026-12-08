// Разбор блога: состояние для экрана (опрос во время разбора). Только свой, без образцов голоса и слепка.
import { NextResponse, after } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { prochitatSkan, dlyaEkrana } from '@/lib/skan/hranenie'
import { skanDlya } from '@/lib/skan/flag'
import { primenitGolos, golosZhdet } from '@/lib/skan/golos'

const povtory = new Map<string, number>()
function mozhnoPovtor(userId: string): boolean {
  const t = Date.now()
  if (t - (povtory.get(userId) || 0) < 60_000) return false
  if (povtory.size > 2000) for (const [k, v] of povtory) if (t - v > 60_000) povtory.delete(k)
  povtory.set(userId, t)
  return true
}

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ vklyuchen: false })
  try {
    const s = await prochitatSkan(getSupabaseAdmin(), user.id)
    // голос из разбора не записался в конце разбора (сбой): повторяем в фоне при заходе на разбор (ревью 08.12)
    // не чаще раза в минуту на человека: экран опрашивает часто, а до анкеты профиля нет
    if (s?.status === 'gotovo' && golosZhdet(s) && mozhnoPovtor(user.id)) after(() => primenitGolos(getSupabaseAdmin(), user.id).catch(() => null))
    return NextResponse.json({ vklyuchen: true, skan: dlyaEkrana(s) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
