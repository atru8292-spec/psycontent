// «Написать всю неделю» (02.12, просьба Арины): одна кнопка в карточке «Эта неделя» пишет тексты всех оставшихся тем
// недели по плану, по очереди, в фоне (after). Ответ сразу; экран опрашивает /api/plan (pishu, napisanoNedeli).
// Счет как у обычного текста: каждый текст один материал, бронь и списание внутри pisatSlot. До запуска проверяем,
// что материалов хватает на все темы недели, иначе отказ с понятным текстом. Второй запуск, пока идет первый, нельзя.
import { NextResponse, after } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { errTag } from '@/lib/safe-error'
import { serverTrack } from '@/lib/track-server'
import { canConsume, releaseConsume } from '@/lib/energy'
import { zh13Dlya } from '@/lib/generation/zh13/flag'
import { dannyePlana, izmenitPlan, planV2 } from '@/lib/kontent-plan/db'
import { sobrat, ostalosNaNedelyu, nedelyaPishetsya, slotyVRabote } from '@/lib/kontent-plan/plan'
import { pisatNedelyu } from '@/lib/kontent-plan/pisat'

export const maxDuration = 120

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url, key) : null
}

export async function POST() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email) || !zh13Dlya(user.email)) return NextResponse.json({ error: 'not_available' }, { status: 403 })
  const db = admin()
  if (!db) return NextResponse.json({ error: 'server_error' }, { status: 500 })
  try {
    const prof = await db.from('onboarding_profiles').select('*').eq('user_id', user.id).single()
    if (prof.error) return NextResponse.json({ error: prof.error.code === 'PGRST116' ? 'need_onboarding' : 'server_error' }, { status: prof.error.code === 'PGRST116' ? 404 : 500 })
    const profile = prof.data
    const d = await dannyePlana(db, user.id, profile)
    if (nedelyaPishetsya(d.hran.nedelyaPishu)) return NextResponse.json({ error: 'uzhe' }, { status: 409 })
    const o = sobrat(d.vhod)
    // темы в работе (пишутся из окна или «Написать») не берем и считаем как уже занятые места недели
    const vRabote = slotyVRabote(d.hran)
    const slots = o.vse.filter(s => !vRabote.includes(s.id)).slice(0, ostalosNaNedelyu(d.hran.ritm, d.nedelya, d.napisanoNedeli.length + vRabote.length)).map(s => s.id)
    if (!slots.length) return NextResponse.json({ error: 'nechego' }, { status: 400 })

    // хватит ли материалов на всю неделю: бронь на все сразу и тут же отпускаем (сами тексты бронируют по одному)
    const dec = await canConsume(user.id, 'generate_post', slots.length)
    await releaseConsume(dec)
    // отказ по лимиту 429, сбой чтения счетчика 500: экран говорит разное (не «текстов не хватает» при сбое базы)
    if (!dec.ok) return NextResponse.json({ error: dec.reason || 'limit', n: slots.length, message: dec.message }, { status: dec.reason === 'server_error' ? 500 : 429 })

    const nachalo = Date.now()
    // метка ставится только если другой запуск не успел раньше: izmenitPlan перечитывает план при гонке записи
    let uzhe = false
    const ok = await izmenitPlan(db, user.id, h => {
      if (nedelyaPishetsya(h.nedelyaPishu)) { uzhe = true; return h }
      uzhe = false
      return { ...h, nedelyaPishu: { slots, nachalo, oshibki: [] } }
    })
    if (uzhe) return NextResponse.json({ error: 'uzhe' }, { status: 409 })
    if (!ok) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    serverTrack(user.id, 'plan_week_start', { n: slots.length })
    after(() => pisatNedelyu(db, user.id, profile, slots, nachalo))
    return NextResponse.json({ ok: true, slots })
  } catch (e) {
    console.error('plan nedelya:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
