// Картинка сторис упаковки (?krug=terapiya&n=2) или обложки круга (?cover=terapiya). Адрес несет v=версия упаковки:
// после правки адрес новый, браузер не показывает старую картинку. Только своя упаковка.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { errTag } from '@/lib/safe-error'
import { planV2 } from '@/lib/kontent-plan/db'
import { mozhnoRisovat } from '@/lib/upakovka/server'
import { hranimoeIz } from '@/lib/kontent-plan/plan'
import { IKONY, type Ikona } from '@/lib/stories/render'
import { avatarFoto, pngCover, pngStory } from '@/lib/upakovka/server'

export async function GET(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  if (!mozhnoRisovat(user.id, 1)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
  const q = req.nextUrl.searchParams
  try {
    const db = getSupabaseAdmin()
    if (q.get('avatar') === '1') {
      const a = await avatarFoto(db, user.id)
      return a ? new NextResponse(new Uint8Array(a.data), { headers: { 'Content-Type': a.type, 'Cache-Control': 'private, max-age=86400' } }) : NextResponse.json({ error: 'not_found' }, { status: 404 })
    }
    const r = await db.from('content_plans').select('plan').eq('user_id', user.id).maybeSingle()
    if (r.error) throw new Error(`upakovka_png ${errTag(r.error)}`)
    const u = hranimoeIz(r.data?.plan).upakovka || {}
    const cover = q.get('cover') as Ikona | null
    let png: ArrayBuffer | null = null
    if (cover && IKONY.some(i => i.kod === cover)) png = await pngCover(db, user.id, u, cover)
    else {
      const krug = q.get('krug'), n = Number(q.get('n'))
      if ((krug === 'terapiya' || krug === 'obomne') && Number.isInteger(n) && n >= 1) png = await pngStory(db, user.id, u, krug, n)
    }
    if (!png) return NextResponse.json({ error: 'not_found' }, { status: 404 })
    return new NextResponse(Buffer.from(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' } })
  } catch (e) {
    console.error('upakovka png:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
