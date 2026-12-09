// zh13: действие психолога с текстом для проверки качества (zh13_kachestvo.deystviya): скопировал текст или подпись,
// отредактировал. «Другой формат» и «заново» пишет сам роут генерации. Только свой текст (по user_id).
// edit с tekst (08.12, Арина: правка пропадала после ухода с экрана): правленый текст сохраняется в
// check_result.zh13.pravka (исходный glavnoe не трогаем, он нужен для пары «было → стало» в голосе), в content
// основной текст заменяется на правленый, чтобы «Тексты» показывали то же, что экран результата.
import { NextRequest, NextResponse, after } from 'next/server'
import { recordEvent, changeRatio, classifyCopy, maybeRebuildVoice } from '@/lib/generation/learning'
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
    const ver = Number(z.ver) || 0
    zh13.ver = ver + 1
    // заменяем последнее вхождение (основной текст идет после надписи) и без разбора спецсимволов $ (ревью 08.12)
    const c = typeof r.data.content === 'string' ? r.data.content : ''
    const k = c.lastIndexOf(bylo)
    const content = k >= 0 ? c.slice(0, k) + tekst + c.slice(k + bylo.length) : r.data.content
    if (k < 0) console.warn('zh13 pravka: content_bez_teksta', postId)
    // условием на версию: идущая параллельно быстрая правка не перетрет и не будет перетерта молча (ревью 09.12)
    let q = db.from('generated_posts').update({ check_result: { ...r.data.check_result, zh13 }, content }).eq('id', postId).eq('user_id', user.id)
    q = ver ? q.eq('check_result->zh13->>ver', String(ver)) : q.is('check_result->zh13->>ver', null)
    const u = await q.select('id')
    if (u.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    if (!u.data?.length) return NextResponse.json({ error: 'pomenyalsya' }, { status: 409 })
    await zapisatDeystvie(db, user.id, postId, action).catch(() => false)
    // правка автора сразу в память голоса (не только при копировании); та же правка второй раз не пишется
    if (tekst !== z.glavnoe && classifyCopy(z.glavnoe, tekst) === 'edit') {
      // одна пара на текст (ревью 09.12): повторное «Готово» обновляет ее, а не плодит промежуточные версии;
      // пересборка голоса только на новой паре
      const prosh = await db.from('voice_events').select('id, before_text, after_text').eq('user_id', user.id).eq('post_id', postId).eq('kind', 'edit_pair').order('created_at', { ascending: false }).limit(1).maybeSingle()
      // исходный текст сменился (была быстрая правка): это новая пара, ранняя правка автора остается в памяти
      if (!prosh.error && (!prosh.data || prosh.data.before_text !== z.glavnoe.slice(0, 8000))) {
        await recordEvent(db, user.id, { kind: 'edit_pair', postId, before: z.glavnoe, after: tekst, data: { change_ratio: changeRatio(z.glavnoe, tekst) } })
        after(() => maybeRebuildVoice(db, user.id).then(() => {}, () => {}))
      } else if (!prosh.error && prosh.data && prosh.data.after_text !== tekst.slice(0, 8000)) {
        await db.from('voice_events').update({ before_text: z.glavnoe.slice(0, 8000), after_text: tekst.slice(0, 8000), data: { change_ratio: changeRatio(z.glavnoe, tekst) } }).eq('id', prosh.data.id).eq('user_id', user.id)
      }
    }
    return NextResponse.json({ ok: true, saved: true })
  }
  const ok = await zapisatDeystvie(db, user.id, postId, action).catch(() => false)
  return NextResponse.json({ ok })
}
