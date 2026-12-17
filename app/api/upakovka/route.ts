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
import { SHAGI, sobratObomne, sobratShapku, pervyeStroki, pravlen, sobratTerapiyu, storisKakBylo, upakovkaIz, type Krug, type Upakovka } from '@/lib/upakovka/sborka'
import { neVlezaet } from '@/lib/stories/render'
import { napisatUpakovku } from '@/lib/upakovka/upakovka-ai'
import { stilDlya, versiyaOformleniya } from '@/lib/upakovka/server'

const KRUGI: Krug[] = ['terapiya', 'obomne']
const vyzovy = new Map<string, number[]>()
function mozhno(userId: string): boolean {
  const t = Date.now(), x = (vyzovy.get(userId) || []).filter(v => t - v < 3600000)
  if (x.length >= 4) return false
  if (vyzovy.size > 2000) for (const [k, v] of vyzovy) if (!v.some(z => t - z < 3600000)) vyzovy.delete(k)
  vyzovy.set(userId, [...x, t]); return true
}

// стаж и место встреч из «Профиля практики»: не спрашиваем второй раз, только просим проверить. «1-3 года» не берем: неоднозначно
function izPraktiki(p: any): { stazh?: string; gde?: string } {
  const e = String(p?.experience || ''), fm = (Array.isArray(p?.formats) ? p.formats : []).join(' ')
  const stazh = /меньше|до\s*(?:1|год)/iu.test(e) ? 'do2' : /^3\s*[-–]\s*5/u.test(e) ? '2-5' : /^5\s*[-–]\s*10/u.test(e) ? '5-10' : /^(?:10|больше 10|более 10)/iu.test(e) ? '10+' : undefined
  const on = /онлайн/iu.test(fm), ochno = /очно|кабинет/iu.test(fm)
  const gde = on && ochno ? 'oba' : on ? 'online' : ochno ? 'gorod' : undefined
  return { ...(stazh ? { stazh } : {}), ...(gde ? { gde } : {}) }
}
// первая строка: выбранная, если она еще есть среди вариантов, иначе первый вариант
const pervayaDlya = (u: Upakovka, h: Hranimoe): string => {
  if (!u.teksty) return ''
  const v = pervyeStroki(h.osnova?.bol || '', u.teksty)
  return u.pervaya && v.includes(u.pervaya) ? u.pervaya : v[0] || ''
}
const shapkaZanovo = (u: Upakovka, h: Hranimoe): Upakovka['shapka'] => {
  const { imya, bio } = sobratShapku(u.fakty || {}, u.teksty!, h.osnova?.zapis, pervayaDlya(u, h))
  return { imya, bio }
}

// говорим «не поместились» только про шапку, которую собрали сами и которая сейчас на экране
const neVoshlo = (u: Upakovka, h: Hranimoe): boolean => {
  if (!u.teksty || u.shapkaRuchnaya) return false
  const s = sobratShapku(u.fakty || {}, u.teksty, h.osnova?.zapis, pervayaDlya(u, h))
  return !!s.neVoshlo && s.bio === u.shapka?.bio
}

async function sostoyanie(userId: string) {
  const db = getSupabaseAdmin()
  const [r, b, p] = await Promise.all([db.from('content_plans').select('plan').eq('user_id', userId).maybeSingle(), loadBranding(db, userId),
    db.from('onboarding_profiles').select('experience, formats').eq('user_id', userId).maybeSingle()])
  if (r.error) throw new Error(`upakovka_read ${errTag(r.error)}`)
  const h = hranimoeIz(r.data?.plan)
  const u = h.upakovka || {}
  const stil = stilDlya(b, u)
  return {
    h, u, b,
    view: {
      v2: true, bol: h.osnova?.bol || null, zapis: h.osnova?.zapis || null, imyaProfilya: b.fullName, izPraktiki: izPraktiki(p.data),
      // первые строки на выбор; выбрана та, что сейчас стоит в шапке
      pervye: u.teksty && u.shapka ? pervyeStroki(h.osnova?.bol || '', u.teksty) : [],
      // стаж и место не поместились рядом с выбранной строкой (считаем по тем же правилам, что сборка)
      neVoshlo: neVoshlo(u, h), pravleny: { terapiya: pravlen(u, 'terapiya'), obomne: pravlen(u, 'obomne') },
      shapkaRuchnaya: !!u.shapkaRuchnaya, sprosheno: u.sprosheno || {},
      fakty: u.fakty || null, shapka: u.shapka || null, gotovo: u.gotovo || {}, krugi: u.krugi || {}, versiya: versiyaOformleniya(b, u), pravki: !!u.pravki,
      stil: stil.style, foto: !!b.avatarPath, sobrano: !!u.krugi?.terapiya?.length,
      // какие сторис не влезают в безопасную зону даже на минимальном кегле
      dlinno: Object.fromEntries((['terapiya', 'obomne'] as Krug[]).map(k => [k, (u.krugi?.[k] || []).map(s => neVlezaet(s, stil.style, stil.fontPair))])),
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
      // versiya растет: от имени зависит буква на обложке «Обо мне» (ревью 02.12)
      const ok = await izmenit(uid, u => ({ ...u, fakty: upakovkaIz({ fakty: body.fakty }).fakty || {}, versiya: (u.versiya || 0) + 1 }))
      if (ok) serverTrack(uid, 'pack_facts_done', { skipped: Object.keys(upakovkaIz({ fakty: body.fakty }).fakty || {}).length < 3 })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'sobrat') {
      const s = await sostoyanie(uid)
      const bol = s.h.osnova?.bol, grani = s.h.osnova?.grani || []
      if (!bol || !grani.length) return NextResponse.json({ error: 'net_boli' }, { status: 409 })
      // сторис правили руками: старая вкладка не должна стереть их без согласия
      if (body.tochno !== true && s.u.teksty && (pravlen(s.u, 'terapiya') || pravlen(s.u, 'obomne'))) return NextResponse.json({ error: 'pravki' }, { status: 409 })
      if (!mozhno(uid)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
      const prof = await getSupabaseAdmin().from('onboarding_profiles').select('klienty, reader_address, appeal, author_gender, full_name').eq('user_id', uid).maybeSingle()
      if (prof.error) throw new Error(`upakovka_profile ${errTag(prof.error)}`)
      serverTrack(uid, 'pack_start', {})
      const f = s.u.fakty || {}
      const t = await napisatUpakovku({ bol, grani, metod: f.metod, profile: prof.data, userId: uid, knownNames: [f.imya, prof.data?.full_name].filter(Boolean).map(String) })
      if (!t) return NextResponse.json({ error: 'ne_vyshlo' }, { status: 502 })
      // фраза и запись свежие, из плана в момент записи (ревью 02.12: модель думает до 30 с); шапку, поправленную руками, не трогаем
      const ok = await izmenit(uid, (u, h) => {
        const b2 = h.osnova?.bol || bol, z2 = h.osnova?.zapis
        return {
          ...u, teksty: t, krugi: { terapiya: sobratTerapiyu(u.fakty || {}, t, b2, z2), obomne: sobratObomne(u.fakty || {}, t, z2) },
          shapka: u.shapkaRuchnaya && u.shapka ? u.shapka : shapkaZanovo({ ...u, teksty: t }, h), versiya: (u.versiya || 0) + 1, pravki: false, pravleny: {},
        }
      })
      if (!ok) return NextResponse.json({ error: 'server_error' }, { status: 500 })
      return NextResponse.json((await sostoyanie(uid)).view)
    }
    // новые ответы без модели (17.12): факты в шапку и сторис ставит код. krug: только этот круг; иначе шапка и круги, которые
    // не правили руками: имя и место встреч стоят и там
    if (body?.action === 'peresobrat') {
      const k: Krug | null = KRUGI.includes(body?.krug) ? body.krug : null
      let est = false, sprosit = false
      const ok = await izmenit(uid, (u, h) => {
        est = !!u.teksty; sprosit = false
        if (!u.teksty) return u
        // круг правили руками: без явного согласия не стираем (другая вкладка, старый экран)
        if (k && pravlen(u, k) && body.tochno !== true) { sprosit = true; return u }
        const z2 = h.osnova?.zapis, v = (u.versiya || 0) + 1
        if (!k) return {
          ...u, versiya: v, // правила шапку сама: меняем только по кнопке «Обновить» (решает сервер, а не открытая давно вкладка)
          ...(u.shapkaRuchnaya && body.obnovitShapku !== true ? {} : { shapka: shapkaZanovo(u, h), shapkaRuchnaya: false }),
          krugi: {
            terapiya: pravlen(u, 'terapiya') ? u.krugi?.terapiya : sobratTerapiyu(u.fakty || {}, u.teksty, h.osnova?.bol || '', z2),
            obomne: pravlen(u, 'obomne') ? u.krugi?.obomne : sobratObomne(u.fakty || {}, u.teksty, z2),
          },
        }
        const st = k === 'terapiya' ? sobratTerapiyu(u.fakty || {}, u.teksty, h.osnova?.bol || '', z2) : sobratObomne(u.fakty || {}, u.teksty, z2)
        return { ...u, krugi: { ...u.krugi, [k]: st }, sprosheno: { ...(u.sprosheno || {}), [k]: true }, versiya: v, ...(u.pravki ? { pravleny: { terapiya: pravlen(u, 'terapiya'), obomne: pravlen(u, 'obomne'), [k]: false } } : {}) }
      })
      if (sprosit) return NextResponse.json({ error: 'pravki' }, { status: 409 })
      if (!ok || !est) return NextResponse.json({ error: est ? 'server_error' : 'net_tekstov' }, { status: est ? 500 : 409 })
      return NextResponse.json((await sostoyanie(uid)).view)
    }
    // «Пропустить» у вопросов круга: больше не спрашиваем
    if (body?.action === 'sprosheno' && KRUGI.includes(body?.krug)) {
      return NextResponse.json({ ok: await izmenit(uid, u => ({ ...u, sprosheno: { ...(u.sprosheno || {}), [body.krug as Krug]: true } })) })
    }
    // выбор первой строки: номер варианта с сервера, чужой текст не принимаем. Шапку, поправленную руками, экран меняет через shapka
    if (body?.action === 'pervaya' && Number.isInteger(body?.n)) {
      let est = false
      const ok = await izmenit(uid, (u, h) => {
        const v = u.teksty && u.shapka && !u.shapkaRuchnaya ? pervyeStroki(h.osnova?.bol || '', u.teksty)[body.n] : undefined
        est = !!v
        return v ? { ...u, pervaya: v, shapka: shapkaZanovo({ ...u, pervaya: v }, h) } : u
      })
      if (!ok || !est) return NextResponse.json({ error: 'server_error' }, { status: 500 })
      serverTrack(uid, 'pack_line_pick', { n: body.n })
      return NextResponse.json((await sostoyanie(uid)).view)
    }
    const krug: Krug | null = KRUGI.includes(body?.krug) ? body.krug : null
    if (body?.action === 'story' && krug && Number.isInteger(body?.n) && body?.story) {
      // правка одной сторис: поля проходят ту же проверку, что хранимое; роль менять нельзя
      let okN = false
      const ok = await izmenit(uid, u => {
        okN = false // повтор izmenitPlan после гонки: считаем заново
        const st = [...(u.krugi?.[krug] || [])]
        const i = body.n - 1, byla = st[i]
        const nov = upakovkaIz({ krugi: { [krug]: [{ ...body.story, rol: byla?.rol }] } }).krugi?.[krug]?.[0]
        if (!byla || !nov) return u
        okN = true; st[i] = nov
        return { ...u, krugi: { ...u.krugi, [krug]: st }, versiya: (u.versiya || 0) + 1, pravki: true, pravleny: { terapiya: pravlen(u, 'terapiya'), obomne: pravlen(u, 'obomne'), [krug]: true } }
      })
      if (ok && okN) serverTrack(uid, 'pack_story_edit', { krug })
      return NextResponse.json({ ok: ok && okN })
    }
    // обложку (первую) убрать нельзя и на сервере (ревью 02.12)
    if (body?.action === 'ubrat' && krug && Number.isInteger(body?.n) && body.n >= 2) {
      const ok = await izmenit(uid, u => {
        const st = (u.krugi?.[krug] || []).filter((_, i) => i !== body.n - 1)
        return st.length >= 2 ? { ...u, krugi: { ...u.krugi, [krug]: st }, versiya: (u.versiya || 0) + 1, pravki: true, pravleny: { terapiya: pravlen(u, 'terapiya'), obomne: pravlen(u, 'obomne'), [krug]: true } } : u
      })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'zanovo' && krug && Number.isInteger(body?.n)) {
      // «Вернуть как было» под одной сторис: только она, той же роли, из фактов и прошлых текстов модели (ревью 02.12)
      const ok = await izmenit(uid, (u, h) => {
        const st = [...(u.krugi?.[krug] || [])], byla = st[body.n - 1]
        const nov = byla ? storisKakBylo(u, krug, byla.rol, h.osnova?.bol || '', h.osnova?.zapis) : null
        if (!nov) return u
        st[body.n - 1] = nov
        return { ...u, krugi: { ...u.krugi, [krug]: st }, versiya: (u.versiya || 0) + 1 }
      })
      return NextResponse.json({ ok })
    }
    // чек-лист «Готово N из 4»: отметка шага (дизайнер 02.12)
    if (body?.action === 'otmetka' && SHAGI.includes(body?.shag) && typeof body?.v === 'boolean') {
      const ok = await izmenit(uid, u => ({ ...u, gotovo: { ...(u.gotovo || {}), [body.shag]: body.v } }))
      if (ok && body.v) serverTrack(uid, 'pack_step_done', { shag: body.shag })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'shapka' && typeof body?.imya === 'string' && typeof body?.bio === 'string') {
      // ответ отдает шапку как сохранилась (тире и лишние знаки чистятся): экран показывает и копирует ее же
      const shapka = upakovkaIz({ shapka: { imya: body.imya, bio: body.bio } }).shapka
      return NextResponse.json({ shapka, ok: await izmenit(uid, (u, h) => {
        const sh = shapka, perv = sh?.bio.split('\n')[0] || ''
        // первой стоит один из вариантов: помним его, чтобы «Обновить по ответам» не вернула прошлый выбор
        const v = u.teksty ? pervyeStroki(h.osnova?.bol || '', u.teksty) : []
        return { ...u, shapka: sh, shapkaRuchnaya: true, ...(v.includes(perv) ? { pervaya: perv } : {}) }
      }) })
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
