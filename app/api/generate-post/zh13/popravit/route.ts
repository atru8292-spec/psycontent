// Быстрая правка готового zh13-текста (09.12, решение Арины): «Короче», «Проще», «Живее» и «Вернуть как было».
// Переписывает только основной текст (подпись и надпись не трогает) той же правкой, что «Поправить» у zh6
// (zh6Popravit: метки строк, роли, [смена] и мат сохраняются, иначе правка не берется). Материал не тратит,
// поэтому предел: не больше PRAVOK_NA_TEKST на текст и PRAVOK_V_CHAS на человека.
// Результат модели становится новым исходным текстом (zh13.glavnoe), а не правкой автора (zh13.pravka): иначе при
// копировании он ушел бы в память голоса как «как автор правит», а сгенерированное образцом не становится.
// Один шаг назад: zh13.dopravki (что было до последней быстрой правки), «Вернуть как было» ставит его обратно.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { zh13Dlya } from '@/lib/generation/zh13/flag'
import { buildContext } from '@/lib/generation/context'
import { zh6Popravit } from '@/lib/generation/zh6/write'
import { serverTrack } from '@/lib/track-server'
import { errTag } from '@/lib/safe-error'
import { recordEvent, changeRatio } from '@/lib/generation/learning'

const KAK: Record<string, string> = {
  korotche: 'Сократи примерно вдвое. Оставь заход, одну мысль и финал. Ничего нового не добавляй.',
  proshche: 'Сделай проще и понятнее с первого прочтения: короче фразы, обычные слова вместо терминов и книжных оборотов, смысл и порядок те же. Ничего нового не добавляй.',
  zhivee: 'Ближе к устной речи автора: короче фразы, реакция автора, одна бытовая деталь из уже сказанного. Без пафоса, без морали в конце, без «не X, а Y».',
}
const PRAVOK_NA_TEKST = 6
const PRAVOK_V_CHAS = 30
const chas = new Map<string, number[]>()
function mozhno(userId: string): boolean {
  const now = Date.now()
  const xs = (chas.get(userId) || []).filter(t => now - t < 3600000)
  if (xs.length >= PRAVOK_V_CHAS) { chas.set(userId, xs); return false }
  chas.set(userId, [...xs, now])
  return true
}
function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing Supabase env variables')
  return createClient(url, key)
}
// основной текст в content: последнее вхождение (после надписи), без разбора спецсимволов $
function zamenit(content: string, bylo: string, stalo: string): string {
  const k = content.lastIndexOf(bylo)
  return k >= 0 ? content.slice(0, k) + stalo + content.slice(k + bylo.length) : content
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!zh13Dlya(user.email)) return NextResponse.json({ error: 'not_available' }, { status: 403 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }) }
  const postId = typeof body?.postId === 'string' ? body.postId.slice(0, 64) : ''
  const kak = typeof body?.kak === 'string' ? body.kak : ''
  if (!postId || !(kak === 'vernut' || Object.hasOwn(KAK, kak))) return NextResponse.json({ error: 'bad_request' }, { status: 400 })

  try {
    const db = admin()
    const r = await db.from('generated_posts').select('content, check_result, pipeline_version').eq('id', postId).eq('user_id', user.id).maybeSingle()
    if (r.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    const z = r.data?.check_result?.zh13
    if (!r.data || r.data.pipeline_version !== 'zh13' || !z || typeof z.glavnoe !== 'string') return NextResponse.json({ error: 'not_found' }, { status: 404 })
    if (z.vid === 'carousel') return NextResponse.json({ error: 'not_available' }, { status: 400 })
    const seychas: string = typeof z.pravka === 'string' ? z.pravka : z.glavnoe
    const content = typeof r.data.content === 'string' ? r.data.content : ''
    const zapisat = async (novyy: string, dopravki: string | null, popravok: number) => {
      const zh13 = { ...z, glavnoe: novyy, popravok }
      delete zh13.pravka
      if (dopravki === null) delete zh13.dopravki; else zh13.dopravki = dopravki
      const u = await db.from('generated_posts').update({ check_result: { ...r.data!.check_result, zh13 }, content: zamenit(content, seychas, novyy) }).eq('id', postId).eq('user_id', user.id)
      return !u.error
    }

    if (kak === 'vernut') {
      if (typeof z.dopravki !== 'string') return NextResponse.json({ error: 'nechego' }, { status: 409 })
      if (!(await zapisat(z.dopravki, null, Number(z.popravok) || 0))) return NextResponse.json({ error: 'server_error' }, { status: 500 })
      serverTrack(user.id, 'material_adjust', { action: 'popravit_vernut', post: postId })
      return NextResponse.json({ glavnoe: z.dopravki, vernut: false })
    }

    const popravok = Number(z.popravok) || 0
    if (popravok >= PRAVOK_NA_TEKST) return NextResponse.json({ error: 'mnogo', message: 'У этого текста уже много быстрых правок. Дальше поправь руками или напиши заново' }, { status: 429 })
    if (!mozhno(user.id)) return NextResponse.json({ error: 'chas', message: 'Быстрых правок за этот час уже много. Попробуй чуть позже или поправь руками' }, { status: 429 })

    // ручная правка автора перед быстрой: сначала в память голоса (это ее слова), потом текст переписывается
    if (typeof z.pravka === 'string' && z.pravka !== z.glavnoe) {
      const prosh = await db.from('voice_events').select('after_text').eq('user_id', user.id).eq('post_id', postId).eq('kind', 'edit_pair').order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (prosh.data?.after_text !== z.pravka.slice(0, 8000)) await recordEvent(db, user.id, { kind: 'edit_pair', postId, before: z.glavnoe, after: z.pravka, data: { change_ratio: changeRatio(z.glavnoe, z.pravka) } })
    }
    const prof = await db.from('onboarding_profiles').select('*').eq('user_id', user.id).maybeSingle()
    const ctx = await buildContext(db, user.id, prof.data || {})
    const fixed = await zh6Popravit(ctx, seychas, KAK[kak], null)
    serverTrack(user.id, 'material_adjust', { action: `popravit_${kak}`, post: postId })
    if (!fixed.used || fixed.text.trim() === seychas.trim()) {
      return NextResponse.json({ error: 'ne_vyshlo', message: 'Поправить аккуратно не получилось, текст остался прежним. Попробуй другую кнопку' }, { status: 422 })
    }
    if (!(await zapisat(fixed.text, seychas, popravok + 1))) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    return NextResponse.json({ glavnoe: fixed.text, vernut: true })
  } catch (e) {
    console.error('zh13 popravit:', errTag(e))
    return NextResponse.json({ error: 'server_error', message: 'Поправить не получилось из-за сбоя. Попробуй еще раз через минуту' }, { status: 500 })
  }
}
