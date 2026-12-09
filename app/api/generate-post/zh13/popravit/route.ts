// Быстрая правка готового zh13-текста (09.12, решение Арины): «Короче», «Проще», «Живее» и «Вернуть как было».
// Переписывает только основной текст (подпись и надпись не трогает) той же правкой, что «Поправить» у zh6
// (zh6Popravit: метки строк, роли, [смена] и мат сохраняются, иначе правка не берется). Материал не тратит,
// поэтому предел: не больше PRAVOK_NA_TEKST на текст (бронь до вызова модели) и PRAVOK_V_CHAS на человека по usage_log.
// Результат модели становится новым исходным текстом (zh13.glavnoe), а не правкой автора (zh13.pravka): иначе при
// копировании он ушел бы в память голоса как «как автор правит», а сгенерированное образцом не становится.
// Один шаг назад: zh13.dopravki (что было до последней быстрой правки), «Вернуть как было» ставит его обратно.
// Версия zh13.ver (ревью 09.12): каждая запись идет условием на прежнюю версию. Ручная правка (deystvie edit) ее
// поднимает, поэтому быстрая правка, которая шла 20-60 секунд, не перетрет слова автора: 0 строк значит 409.
// Тексты о мыслях о смерти быстрой правкой не правятся: в них фраза о специалисте и запрет способов, которые
// проверяет генерация (pishi.ts), а «Короче» легко выронит нужное (ревью 09.12).
import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { zh13Dlya } from '@/lib/generation/zh13/flag'
import { buildContext } from '@/lib/generation/context'
import { zh6Popravit, allowMatOf } from '@/lib/generation/zh6/write'
import { hasMat } from '@/lib/generation/zh6/primery'
import { estNeA } from '@/lib/generation/zh13/pometki'
import { oSmerti, estSposob } from '@/lib/mysli-o-smerti'
import { bezBystroy } from '@/lib/generation/zh13/bystro'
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
const OPERACIYA = 'popravit_zh13'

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
// запись строки при той же версии, что была прочитана; false значит текст поменяли за это время
async function zapisatPriVersii(db: SupabaseClient, userId: string, postId: string, ver: number, patch: Record<string, unknown>): Promise<'ok' | 'pomenyalsya' | 'sboy'> {
  let q = db.from('generated_posts').update(patch).eq('id', postId).eq('user_id', userId)
  q = ver ? q.eq('check_result->zh13->>ver', String(ver)) : q.is('check_result->zh13->>ver', null)
  const u = await q.select('id')
  if (u.error) return 'sboy'
  return u.data && u.data.length ? 'ok' : 'pomenyalsya'
}
const POMENYALSYA = 'Текст поменялся, пока шла правка. Твоя последняя версия сохранена, обнови экран'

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
    if (bezBystroy(z)) return NextResponse.json({ error: 'not_available', message: 'Этот текст лучше править руками: в нем важна каждая фраза' }, { status: 400 })
    const seychas: string = typeof z.pravka === 'string' ? z.pravka : z.glavnoe
    const content = typeof r.data.content === 'string' ? r.data.content : ''
    const ver = Number(z.ver) || 0
    const cr = r.data.check_result
    const sobrat = (novyy: string, dopravki: string | null, popravok: number, v: number) => {
      const zh13 = { ...z, glavnoe: novyy, popravok, ver: v }
      delete zh13.pravka
      if (dopravki === null) delete zh13.dopravki; else zh13.dopravki = dopravki
      if (!content.includes(seychas)) console.warn('zh13 popravit: content_bez_teksta', postId)
      return { check_result: { ...cr, zh13 }, content: zamenit(content, seychas, novyy) }
    }

    if (kak === 'vernut') {
      if (typeof z.dopravki !== 'string') return NextResponse.json({ error: 'nechego' }, { status: 409 })
      const w = await zapisatPriVersii(db, user.id, postId, ver, sobrat(z.dopravki, null, Number(z.popravok) || 0, ver + 1))
      if (w === 'pomenyalsya') return NextResponse.json({ error: 'pomenyalsya', message: POMENYALSYA }, { status: 409 })
      if (w === 'sboy') return NextResponse.json({ error: 'server_error' }, { status: 500 })
      serverTrack(user.id, 'material_adjust', { action: 'popravit_vernut', post: postId })
      return NextResponse.json({ glavnoe: z.dopravki, vernut: false })
    }

    const popravok = Number(z.popravok) || 0
    if (popravok >= PRAVOK_NA_TEKST) return NextResponse.json({ error: 'mnogo', message: 'У этого текста уже много быстрых правок. Дальше поправь руками или напиши заново' }, { status: 429 })
    const chas = await db.from('usage_log').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('operation', OPERACIYA).gte('created_at', new Date(Date.now() - 3600000).toISOString())
    if (chas.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    if ((chas.count || 0) >= PRAVOK_V_CHAS) return NextResponse.json({ error: 'chas', message: 'Быстрых правок за этот час уже много. Попробуй чуть позже или поправь руками' }, { status: 429 })

    // профиль нужен для маски имени (152-ФЗ): без него модель не зовем
    const prof = await db.from('onboarding_profiles').select('*').eq('user_id', user.id).maybeSingle()
    if (prof.error || !prof.data) return NextResponse.json({ error: 'server_error' }, { status: 500 })

    // бронь до вызова модели: счетчик правок и версия растут условием на прочитанную версию (параллельные не пройдут)
    const bron = await zapisatPriVersii(db, user.id, postId, ver, { check_result: { ...cr, zh13: { ...z, popravok: popravok + 1, ver: ver + 1 } } })
    if (bron === 'pomenyalsya') return NextResponse.json({ error: 'pomenyalsya', message: POMENYALSYA }, { status: 409 })
    if (bron === 'sboy') return NextResponse.json({ error: 'server_error' }, { status: 500 })

    // ручная правка автора перед быстрой: сначала в память голоса (это ее слова), потом текст переписывается
    if (typeof z.pravka === 'string' && z.pravka !== z.glavnoe) {
      const prosh = await db.from('voice_events').select('after_text').eq('user_id', user.id).eq('post_id', postId).eq('kind', 'edit_pair').order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (!prosh.error && prosh.data?.after_text !== z.pravka.slice(0, 8000)) await recordEvent(db, user.id, { kind: 'edit_pair', postId, before: z.glavnoe, after: z.pravka, data: { change_ratio: changeRatio(z.glavnoe, z.pravka) } })
    }

    const ctx = await buildContext(db, user.id, prof.data)
    const fixed = await zh6Popravit(ctx, seychas, KAK[kak], null, OPERACIYA)
    serverTrack(user.id, 'material_adjust', { action: `popravit_${kak}`, post: postId })
    const novyy = fixed.text
    const ploho = !fixed.used || novyy.trim() === seychas.trim()
      || (estSposob(novyy) && !estSposob(seychas))
      || oSmerti(novyy)
      || (!allowMatOf(ctx.settings) && hasMat(novyy) && !hasMat(seychas))
      || (estNeA(novyy) && !estNeA(seychas))
    if (ploho) return NextResponse.json({ error: 'ne_vyshlo', message: 'Поправить аккуратно не получилось, текст остался прежним. Попробуй другую кнопку' }, { status: 422 })
    const w = await zapisatPriVersii(db, user.id, postId, ver + 1, sobrat(novyy, seychas, popravok + 1, ver + 2))
    if (w === 'pomenyalsya') return NextResponse.json({ error: 'pomenyalsya', message: POMENYALSYA }, { status: 409 })
    if (w === 'sboy') return NextResponse.json({ error: 'server_error' }, { status: 500 })
    return NextResponse.json({ glavnoe: novyy, vernut: true })
  } catch (e) {
    console.error('zh13 popravit:', errTag(e))
    return NextResponse.json({ error: 'server_error', message: 'Поправить не получилось из-за сбоя. Попробуй еще раз через минуту' }, { status: 500 })
  }
}
