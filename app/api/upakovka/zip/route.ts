// Архив круга «Актуального»: сторис по порядку (01.png...) и обложка круга (oblozhka.png). Для компьютера; на телефоне
// экран сохраняет в Фото через share.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { errTag } from '@/lib/safe-error'
import { serverTrack } from '@/lib/track-server'
import { planV2 } from '@/lib/kontent-plan/db'
import { mozhnoRisovat } from '@/lib/upakovka/server'
import { hranimoeIz } from '@/lib/kontent-plan/plan'
import { loadBranding } from '@/lib/carousel/server'
import { makeZip } from '@/lib/carousel/zip'
import { KRUG_IKONA, pngCover, pngStory } from '@/lib/upakovka/server'

export async function GET(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  if (!mozhnoRisovat(user.id, 9)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
  const krug = req.nextUrl.searchParams.get('krug')
  if (krug !== 'terapiya' && krug !== 'obomne') return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  try {
    const db = getSupabaseAdmin()
    const r = await db.from('content_plans').select('plan').eq('user_id', user.id).maybeSingle()
    if (r.error) throw new Error(`upakovka_zip ${errTag(r.error)}`)
    const u = hranimoeIz(r.data?.plan).upakovka || {}
    const st = u.krugi?.[krug] || []
    if (!st.length) return NextResponse.json({ error: 'not_found' }, { status: 404 })
    const b = await loadBranding(db, user.id)
    const files: { name: string; data: Uint8Array }[] = []
    for (let n = 1; n <= st.length; n++) {
      const png = await pngStory(db, user.id, u, krug, n, b)
      if (png) files.push({ name: `${String(n).padStart(2, '0')}.png`, data: new Uint8Array(png) })
    }
    files.push({ name: 'oblozhka.png', data: new Uint8Array(await pngCover(db, user.id, u, KRUG_IKONA[krug], b)) })
    serverTrack(user.id, 'pack_save', { krug, n: st.length, via: 'zip' })
    return new NextResponse(Buffer.from(makeZip(files)), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="aktualnoe-${krug}.zip"`, 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('upakovka zip:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
