// zh13: действие психолога с текстом для проверки качества (zh13_kachestvo.deystviya): скопировал текст или подпись,
// отредактировал. «Другой формат» и «заново» пишет сам роут генерации. Только свой текст (по user_id).
// edit с tekst (08.12, Арина: правка пропадала после ухода с экрана): правленый текст сохраняется в
// check_result.zh13.pravka (исходный glavnoe не трогаем, он нужен для пары «было → стало» в голосе), в content
// основной текст заменяется на правленый, чтобы «Тексты» показывали то же, что экран результата.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { zapisatDeystvie } from '@/lib/generation/zh13/kachestvo-db'

const MOZHNO = ['copy', 'copy_podpis', 'edit'] as const

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }) }
  const postId = typeof body?.postId === 'string' ? body.postId.slice(0, 64) : ''
  const action = (MOZHNO as readonly string[]).includes(body?.action) ? body.action as (typeof MOZHNO)[number] : null
  if (!postId || !action) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return NextResponse.json({ error: 'server_error' }, { status: 500 })
  const db = createClient(url, key)
  if (action === 'edit' && typeof body?.tekst === 'string') {
    const tekst: string = body.tekst
    if (!tekst.trim()) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
    if (tekst.length > 20000) return NextResponse.json({ error: 'too_long' }, { status: 413 })
    const r = await db.from('generated_posts').select('content, check_result, pipeline_version').eq('id', postId).eq('user_id', user.id).maybeSingle()
    const z = r.data?.check_result?.zh13
    if (r.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    if (!r.data || r.data.pipeline_version !== 'zh13' || !z || typeof z.glavnoe !== 'string') return NextResponse.json({ error: 'not_found' }, { status: 404 })
    const bylo = typeof z.pravka === 'string' ? z.pravka : z.glavnoe
    const zh13 = { ...z }
    if (tekst === z.glavnoe) delete zh13.pravka; else zh13.pravka = tekst
    // ручная правка поверх быстрой: «Вернуть как было» больше не предлагаем, он стер бы слова автора
    delete zh13.dopravki
    // заменяем последнее вхождение (основной текст идет после надписи) и без разбора спецсимволов $ (ревью 08.12)
    const c = typeof r.data.content === 'string' ? r.data.content : ''
    const k = c.lastIndexOf(bylo)
    const content = k >= 0 ? c.slice(0, k) + tekst + c.slice(k + bylo.length) : r.data.content
    if (k < 0) console.warn('zh13 pravka: content_bez_teksta', postId)
    const u = await db.from('generated_posts').update({ check_result: { ...r.data.check_result, zh13 }, content }).eq('id', postId).eq('user_id', user.id)
    if (u.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    await zapisatDeystvie(db, user.id, postId, action).catch(() => false)
    return NextResponse.json({ ok: true, saved: true })
  }
  const ok = await zapisatDeystvie(db, user.id, postId, action).catch(() => false)
  return NextResponse.json({ ok })
}
