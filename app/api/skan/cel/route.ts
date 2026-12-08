// Разбор блога: чего она ждет от блога (выбирает сама, скан только подсвечивает). Хранится в plan.skan.cel.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { izmenitSkan } from '@/lib/skan/hranenie'
import { CEL, type Cel } from '@/lib/skan/podskazki'
import { skanDlya } from '@/lib/skan/flag'

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!skanDlya(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  const body = await req.json().catch(() => null)
  const cel = (Array.isArray(body?.cel) ? body.cel : []).map(String).filter((k: string): k is Cel => Object.hasOwn(CEL, k)).slice(0, 5)
  const ok = await izmenitSkan(getSupabaseAdmin(), user.id, s => (s ? { ...s, cel } : s))
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'server_error' }, { status: 500 })
}
