// Контент-план v2 (01.12): карточка «Сегодня» на «Написать» и «Весь план». План собирает код (lib/kontent-plan),
// без модели и без траты лимита. Хранятся только пропуски и ритм. Выключен, пока KONTENT_PLAN не v2.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { errTag } from '@/lib/safe-error'
import { serverTrack } from '@/lib/track-server'
import { dannyePlana, planV2, sohranit } from '@/lib/kontent-plan/db'
import { drugayaStroka, sobrat } from '@/lib/kontent-plan/plan'

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url, key) : null
}
async function profil(db: ReturnType<typeof admin>, userId: string) {
  const r = await db!.from('onboarding_profiles').select('niches, video_attitude').eq('user_id', userId).maybeSingle()
  if (r.error) throw new Error(`plan_profile ${errTag(r.error)}`)
  return r.data
}

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ v2: false })
  const db = admin()
  if (!db) return NextResponse.json({ error: 'server_error' }, { status: 500 })
  try {
    const p = await profil(db, user.id)
    if (!p) return NextResponse.json({ v2: true, segodnya: null, nezabran: null, dalshe: [], vse: [], nedelya: 0, ritm: 2, semka: 'bez_lica' })
    const d = await dannyePlana(db, user.id, p)
    const o = sobrat(d.vhod)
    return NextResponse.json({ v2: true, segodnya: o.segodnya, nezabran: o.nezabran, dalshe: o.dalshe, vse: o.vse, nedelya: d.nedelya, ritm: d.hran.ritm, semka: d.vhod.semka })
  } catch (e) {
    console.error('plan v2 get:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}

// skip / unskip (Вернуть) / ritm / drugaya («Другая тема»: следующая строка, без записи)
export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }) }
  const db = admin()
  if (!db) return NextResponse.json({ error: 'server_error' }, { status: 500 })
  const id = typeof body?.id === 'string' && /^s[a-z0-9]{1,14}$/.test(body.id) ? body.id : null
  try {
    const p = await profil(db, user.id)
    if (!p) return NextResponse.json({ error: 'need_onboarding' }, { status: 409 })
    const d = await dannyePlana(db, user.id, p)
    if (body?.action === 'skip' && id) {
      const ok = await sohranit(db, user.id, { ...d.hran, propuski: [...d.hran.propuski.filter(x => x !== id), id] })
      if (ok) serverTrack(user.id, 'plan_slot_skip', {})
      return NextResponse.json({ ok })
    }
    if (body?.action === 'unskip' && id) return NextResponse.json({ ok: await sohranit(db, user.id, { ...d.hran, propuski: d.hran.propuski.filter(x => x !== id) }) })
    if (body?.action === 'ritm' && [1, 2, 4].includes(body?.v)) return NextResponse.json({ ok: await sohranit(db, user.id, { ...d.hran, ritm: body.v }) })
    if (body?.action === 'drugaya' && id) {
      const o = sobrat(d.vhod)
      const slot = [o.segodnya, ...o.vse].find(s => s?.id === id) || (body?.slot && typeof body.slot.tema === 'string' ? body.slot : null)
      if (!slot) return NextResponse.json({ error: 'not_found' }, { status: 404 })
      const pokazany = Array.isArray(body?.pokazany) ? body.pokazany.filter((x: unknown) => typeof x === 'string').slice(0, 30) : []
      const nov = drugayaStroka(d.vhod, { ...slot, kod: typeof body?.kod === 'string' ? body.kod : slot.kod }, pokazany)
      serverTrack(user.id, 'plan_slot_swap', { what: 'tema' })
      return NextResponse.json({ slot: nov })
    }
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  } catch (e) {
    console.error('plan v2 post:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
