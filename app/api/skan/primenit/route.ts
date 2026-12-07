// Разбор блога: после сохранения профиля в знакомстве голос из разбора становится ее голосом (lib/skan/golos.ts).
import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { primenitGolos } from '@/lib/skan/golos'
import { skanDlya } from '@/lib/skan/flag'
import { errTag } from '@/lib/safe-error'

export async function POST() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ ok: false })
  try {
    const r = await primenitGolos(getSupabaseAdmin(), user.id)
    return NextResponse.json({ ok: r !== 'sboy', r }, { status: r === 'sboy' ? 500 : 200 })
  } catch (e) {
    console.error('skan primenit:', errTag(e))
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
