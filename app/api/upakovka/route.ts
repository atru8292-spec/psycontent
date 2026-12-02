// Упаковка профиля (02.12): шапка и круги «Актуального» под ее одну боль. Только свой user_id (service role), только
// при включенном плане v2 (planV2). Лимит текстов не тратит (решение Арины 02.12); вызов модели не чаще 4 раз в час.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/generation/db'
import { errTag } from '@/lib/safe-error'
import { serverTrack } from '@/lib/track-server'
import { izmenitPlan, planV2 } from '@/lib/kontent-plan/db'
import { hranimoeIz, type Hranimoe } from '@/lib/kontent-plan/plan'
import { loadBranding } from '@/lib/carousel/server'
import { isTemplateStyle } from '@/lib/carousel/styles'
import { sobratObomne, sobratShapku, sobratTerapiyu, upakovkaIz, type Krug, type Upakovka } from '@/lib/upakovka/sborka'
import { napisatUpakovku } from '@/lib/upakovka/upakovka-ai'
import { stilDlya } from '@/lib/upakovka/server'

const KRUGI: Krug[] = ['terapiya', 'obomne']
const vyzovy = new Map<string, number[]>()
function mozhno(userId: string): boolean {
  const t = Date.now(), x = (vyzovy.get(userId) || []).filter(v => t - v < 3600000)
  if (x.length >= 4) return false
  if (vyzovy.size > 2000) for (const [k, v] of vyzovy) if (!v.some(z => t - z < 3600000)) vyzovy.delete(k)
  vyzovy.set(userId, [...x, t]); return true
}

async function sostoyanie(userId: string) {
  const db = getSupabaseAdmin()
  const [r, b] = await Promise.all([db.from('content_plans').select('plan').eq('user_id', userId).maybeSingle(), loadBranding(db, userId)])
  if (r.error) throw new Error(`upakovka_read ${errTag(r.error)}`)
  const h = hranimoeIz(r.data?.plan)
  const u = h.upakovka || {}
  const stil = stilDlya(b, u)
  return {
    h, u, b,
    view: {
      v2: true, bol: h.osnova?.bol || null, zapis: h.osnova?.zapis || null, imyaProfilya: b.fullName,
      fakty: u.fakty || null, shapka: u.shapka || null, krugi: u.krugi || {}, versiya: u.versiya || 0,
      stil: stil.style, foto: !!b.avatarPath, sobrano: !!u.krugi?.terapiya?.length,
    },
  }
}
// изменение упаковки поверх свежего плана с проверкой версии; h нужен для фразы «для кого» и записи
const izmenit = (userId: string, f: (u: Upakovka, h: Hranimoe) => Upakovka) =>
  izmenitPlan(getSupabaseAdmin(), userId, h => ({ ...h, upakovka: upakovkaIz(f({ ...(h.upakovka || {}) }, h)) }))

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ v2: false })
  try { return NextResponse.json((await sostoyanie(user.id)).view) } catch (e) {
    console.error('upakovka get:', errTag(e)); return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!planV2(user.email)) return NextResponse.json({ error: 'off' }, { status: 404 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }) }
  const uid = user.id
  try {
    if (body?.action === 'fakty' && body?.fakty && typeof body.fakty === 'object') {
      // факты проходят upakovkaIz (длины, допустимые значения); пропущенное просто не попадает в сторис
      const ok = await izmenit(uid, u => ({ ...u, fakty: upakovkaIz({ fakty: body.fakty }).fakty || {} }))
      if (ok) serverTrack(uid, 'pack_facts_done', { skipped: Object.keys(upakovkaIz({ fakty: body.fakty }).fakty || {}).length < 6 })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'sobrat') {
      const s = await sostoyanie(uid)
      const bol = s.h.osnova?.bol, grani = s.h.osnova?.grani || []
      if (!bol || !grani.length) return NextResponse.json({ error: 'net_boli' }, { status: 409 })
      if (!mozhno(uid)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
      const prof = await getSupabaseAdmin().from('onboarding_profiles').select('klienty, reader_address, author_gender, full_name').eq('user_id', uid).maybeSingle()
      if (prof.error) throw new Error(`upakovka_profile ${errTag(prof.error)}`)
      serverTrack(uid, 'pack_start', {})
      const f = s.u.fakty || {}
      const t = await napisatUpakovku({ bol, grani, metod: f.metod, profile: prof.data, userId: uid, knownNames: [f.imya, prof.data?.full_name].filter(Boolean).map(String) })
      if (!t) return NextResponse.json({ error: 'ne_vyshlo' }, { status: 502 })
      const zapis = s.h.osnova?.zapis
      const ok = await izmenit(uid, u => ({
        ...u, teksty: t, krugi: { terapiya: sobratTerapiyu(u.fakty || {}, t, bol, zapis), obomne: sobratObomne(u.fakty || {}, t) },
        shapka: sobratShapku(u.fakty || {}, t, zapis), versiya: (u.versiya || 0) + 1,
      }))
      if (!ok) return NextResponse.json({ error: 'server_error' }, { status: 500 })
      return NextResponse.json((await sostoyanie(uid)).view)
    }
    const krug: Krug | null = KRUGI.includes(body?.krug) ? body.krug : null
    if (body?.action === 'story' && krug && Number.isInteger(body?.n) && body?.story) {
      // правка одной сторис: поля проходят ту же проверку, что хранимое; роль менять нельзя
      let okN = false
      const ok = await izmenit(uid, u => {
        const st = [...(u.krugi?.[krug] || [])]
        const i = body.n - 1, byla = st[i]
        const nov = upakovkaIz({ krugi: { [krug]: [{ ...body.story, rol: byla?.rol }] } }).krugi?.[krug]?.[0]
        if (!byla || !nov) return u
        okN = true; st[i] = nov
        return { ...u, krugi: { ...u.krugi, [krug]: st }, versiya: (u.versiya || 0) + 1 }
      })
      if (ok && okN) serverTrack(uid, 'pack_story_edit', { krug })
      return NextResponse.json({ ok: ok && okN })
    }
    if (body?.action === 'ubrat' && krug && Number.isInteger(body?.n)) {
      const ok = await izmenit(uid, u => {
        const st = (u.krugi?.[krug] || []).filter((_, i) => i !== body.n - 1)
        return st.length >= 2 ? { ...u, krugi: { ...u.krugi, [krug]: st }, versiya: (u.versiya || 0) + 1 } : u
      })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'zanovo' && krug) {
      // вернуть круг как было: собрать заново из фактов и прошлых текстов модели (без вызова модели)
      const ok = await izmenit(uid, (u, h) => {
        const s = u.teksty
        if (!s) return u
        return { ...u, krugi: { ...u.krugi, [krug]: krug === 'terapiya' ? sobratTerapiyu(u.fakty || {}, s, h.osnova?.bol || '', h.osnova?.zapis) : sobratObomne(u.fakty || {}, s) }, versiya: (u.versiya || 0) + 1 }
      })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'shapka' && typeof body?.imya === 'string' && typeof body?.bio === 'string') {
      return NextResponse.json({ ok: await izmenit(uid, u => ({ ...u, shapka: upakovkaIz({ shapka: { imya: body.imya, bio: body.bio } }).shapka })) })
    }
    if (body?.action === 'stil' && isTemplateStyle(body?.style)) {
      const ok = await izmenit(uid, u => ({ ...u, stil: { style: body.style }, versiya: (u.versiya || 0) + 1 }))
      if (ok) serverTrack(uid, 'pack_style_change', {})
      return NextResponse.json({ ok })
    }
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  } catch (e) {
    console.error('upakovka post:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
