// Разбор блога: состояние для экрана (опрос во время разбора). Только свой, без образцов голоса и слепка.
import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { prochitatSkan, dlyaEkrana } from '@/lib/skan/hranenie'
import { skanDlya } from '@/lib/skan/flag'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ vklyuchen: false })
  try {
    const s = await prochitatSkan(getSupabaseAdmin(), user.id)
    return NextResponse.json({ vklyuchen: true, skan: dlyaEkrana(s) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
