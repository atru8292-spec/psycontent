// Контент-план v2 (01.12): карточка «Сегодня» на «Написать» и «Весь план». План собирает код (lib/kontent-plan),
// без модели и без траты лимита. Хранятся только пропуски и ритм. Выключен, пока KONTENT_PLAN не v2.
import { skanDlya } from '@/lib/skan/flag'
import { NextRequest, NextResponse, after } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { errTag } from '@/lib/safe-error'
import { serverTrack } from '@/lib/track-server'
import { dannyePlana, izmenitPlan, planV2 } from '@/lib/kontent-plan/db'
import { drugayaStroka, sobrat, strokiTemy, dozvoleny, temyIzProfilya, nedelyaPishetsya, slotyVRabote, type Hranimoe } from '@/lib/kontent-plan/plan'
import { formatPo, formatVybor } from '@/lib/generation/zh13/formaty'
import { OSNOVA, PRAVILA_OSNOVY, chistit, estKudaZapis, predlozhitRubriku, osnovaIz, strokaPriglasheniya, type Osnova } from '@/lib/kontent-plan/osnova'
import { napisatPriglasheniya, podobratGrani, predlozhitBol } from '@/lib/kontent-plan/osnova-ai'
import { SHAGI } from '@/lib/upakovka/sborka'
import { naVy } from '@/lib/upakovka/upakovka-ai'

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url, key) : null
}
async function profil(db: ReturnType<typeof admin>, userId: string) {
  const r = await db!.from('onboarding_profiles').select('niches, one_niche, video_attitude, klienty, approaches, client_pain_phrases, full_name, author_gender, reader_address, appeal').eq('user_id', userId).maybeSingle()
  if (r.error) throw new Error(`plan_profile ${errTag(r.error)}`)
  return r.data
}

// «Основа блога» для экранов: фраза, куда записываться, приглашения, рубрика; когда показать карточку «Для кого твой
// блог» (после первого взятого текста, «Позже» повторяет через 2 текста, не больше 2 показов, критик 01.12) и когда
// предложить рубрику (после 3 текстов по плану на боль). Грани на экран не идут
const shapkaVyvod = (r: Record<string, unknown>): 'ok' | 'mozhno' | 'pravit' | null => {
  const v = (r.shapka as { vyvod?: unknown } | undefined)?.vyvod
  return v === 'ok' || v === 'mozhno' || v === 'pravit' ? v : null
}
function osnovaDlyaEkrana(d: Awaited<ReturnType<typeof dannyePlana>>, razborVidno = false) {
  const os: Osnova = d.hran.osnova || {}
  const n = d.vhod.nTekstov
  const pz = os.pozzhe
  const bolKartochka = !os.bol && d.vzyato >= 1 && (!pz || (pz.raz < OSNOVA.pokazovMax && n - pz.tekstov >= OSNOVA.pozzhePauza))
  const naBol = d.vhod.napisany.filter(x => (os.grani || []).includes(x.tema)).length
  const rubrikaPredlozhenie = os.bol && os.rubrika === undefined && naBol >= PRAVILA_OSNOVY.rubrikaPosle
    ? predlozhitRubriku({ mozhno: dozvoleny(d.vhod.semka), lichno: d.vhod.lichno, bol: os.bol, krome: os.rubrikaKrome }) : null
  // профиль в Instagram: собран ли и сколько шагов из 4 отмечено
  const up = d.hran.upakovka || {}
  const profil = { sobrano: !!up.krugi?.terapiya?.length, gotovo: SHAGI.filter(k => up.gotovo?.[k]).length }
  // одна полоска за заход под «Сегодня» (дизайнер 02.12): для кого, потом профиль (после 3 взятых, «Позже» на 3 текста),
  // потом рубрика; ни одной в самый первый заход
  const profilPolosa = !!os.bol && !profil.sobrano && d.vzyato >= 3 && (os.profilRaz || 0) < OSNOVA.pokazovMax && (os.profilPozzhe === undefined || n - os.profilPozzhe >= 3)
  const polosa = bolKartochka ? 'bol' : profilPolosa ? 'profil' : rubrikaPredlozhenie ? 'rubrika' : null
  return {
    osnova: {
      bol: os.bol || null, zapis: os.zapis || null, priglashat: os.priglashat !== false, rubrika: os.rubrika || null,
      // строки приглашения, как они встанут в текст (с каналом); без канала пусто
      priglasheniya: estKudaZapis(os.zapis) ? (os.priglasheniya?.length ? os.priglasheniya : [0, 1, 2]).map((_, i) => strokaPriglasheniya(os, i)).filter(Boolean) : [],
    },
    bolKartochka, rubrikaPredlozhenie, profil, polosa,
    // разбор блога по нику (07.12): строка в «Блоге» ведет на полный разбор, только когда он собран
    // shapka: итог проверки шапки профиля (ok / mozhno / pravit) для «Главной»; skanMozhno: разбор включен, можно запустить
    razbor: razborVidno && d.hran.skan?.rezultat ? { nik: d.hran.skan.nik, shapka: shapkaVyvod(d.hran.skan.rezultat) } : null,
    skanMozhno: razborVidno,
    // форматы, которые психологу заходят (опубликованы, в избранном, «мое»)
    tvoi: Object.entries(d.vhod.lichno).filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 3),
  }
}
// изменение «Основы» поверх свежего плана с проверкой версии (izmenitPlan): фон и соседние запросы не затирают друг друга
function obnovitOsnovu(db: NonNullable<ReturnType<typeof admin>>, userId: string, f: (os: Osnova, h: Hranimoe) => Osnova): Promise<boolean> {
  return izmenitPlan(db, userId, h => ({ ...h, osnova: osnovaIz(f({ ...(h.osnova || {}) }, h)) }))
}
// подбор фраз моделью не чаще 6 раз в час на человека (память процесса; план и темы лимит текстов не тратят)
const podbory = new Map<string, number[]>()
function mozhnoPodbirat(userId: string): boolean {
  const t = Date.now(), x = (podbory.get(userId) || []).filter(v => t - v < 3600000)
  if (x.length >= 6) return false
  // старые записи чистим, чтобы карта не росла вечно (ревью 01.12)
  if (podbory.size > 2000) for (const [k, v] of podbory) if (!v.some(z => t - z < 3600000)) podbory.delete(k)
  podbory.set(userId, [...x, t]); return true
}
// вариант для экрана: фраза, ширина и сколько тем под нее (сами грани на экран не идут, критик 01.12)
const dlyaEkrana = (v: { fraza: string; grani: string[]; shirina?: string }) => ({ fraza: v.fraza, shirina: v.shirina || null, n: v.grani.length })
const temyIz = (p: any) => temyIzProfilya(p)
// «Написать всю неделю»: какие слоты сейчас пишутся и сколько не получилось в последнем запуске (показываем час)
function nedelyaPishuDlyaEkrana(h: Hranimoe): { pishu?: string[]; pishuOshibki?: number } {
  // pishu: и неделя, и отдельные темы в работе (окно темы, «Написать» в другой вкладке), чтобы экран показал «Пишется»
  const n = h.nedelyaPishu
  const vRabote = slotyVRabote(h)
  const pishu = [...new Set([...(n && nedelyaPishetsya(n) ? n.slots : []), ...vRabote])]
  const oshibki = n && !nedelyaPishetsya(n) && n.konec && Date.now() - n.konec < 3600000 && n.oshibki.length ? { pishuOshibki: n.oshibki.length } : {}
  return { ...(pishu.length ? { pishu } : {}), ...oshibki }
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
    return NextResponse.json({ v2: true, segodnya: o.segodnya, nezabran: o.nezabran, dalshe: o.dalshe, vse: o.vse, nedelya: d.nedelya, nedelyaSpisok: d.nedelyaSpisok, nedelyaNachalo: d.nedelyaNachalo, napisanoNedeli: d.napisanoNedeli, ...nedelyaPishuDlyaEkrana(d.hran), ritm: d.hran.ritm, semka: d.vhod.semka, ...osnovaDlyaEkrana(d, skanDlya(user.email)) })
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
      const ok = await izmenitPlan(db, user.id, h => ({ ...h, propuski: [...h.propuski.filter(x => x !== id), id] }))
      if (ok) serverTrack(user.id, 'plan_slot_skip', {})
      return NextResponse.json({ ok })
    }
    if (body?.action === 'unskip' && id) return NextResponse.json({ ok: await izmenitPlan(db, user.id, h => ({ ...h, propuski: h.propuski.filter(x => x !== id) })) })
    if (body?.action === 'ritm' && [1, 2, 4].includes(body?.v)) return NextResponse.json({ ok: await izmenitPlan(db, user.id, h => ({ ...h, ritm: body.v })) })
    if (body?.action === 'drugaya' && id) {
      // слот собираем только из проверенных полей (ревью 01.12): тема из банка, формат существующий и без требований
      const o = sobrat(d.vhod)
      const izOcheredi = [o.segodnya, ...o.vse].find(s => s?.id === id) || null
      const tema = izOcheredi?.tema || (typeof body?.slot?.tema === 'string' && strokiTemy(body.slot.tema).length ? body.slot.tema : null)
      const kodF = formatVybor(typeof body?.kod === 'string' ? body.kod : izOcheredi?.kod || '')
      if (!tema || !kodF || kodF.trebuet) return NextResponse.json({ error: 'not_found' }, { status: 404 })
      const pokazany = Array.isArray(body?.pokazany) ? body.pokazany.filter((x: unknown) => typeof x === 'string').slice(0, 30) : []
      const strokaSejchas = typeof body?.slot?.stroka === 'string' && strokiTemy(tema).includes(body.slot.stroka) ? body.slot.stroka : izOcheredi?.stroka || ''
      const nov = drugayaStroka(d.vhod, { id, tema, stroka: strokaSejchas, kod: kodF.kod, metka: izOcheredi?.metka ?? null }, pokazany)
      serverTrack(user.id, 'plan_slot_swap', { what: 'tema' })
      return NextResponse.json({ slot: nov })
    }
    // «Основа блога» (v3)
    const knownNames = p.full_name ? [String(p.full_name)] : []
    if (body?.action === 'bol_varianty') {
      const os = d.hran.osnova || {}
      if (os.varianty?.length && body?.zanovo !== true) return NextResponse.json({ varianty: os.varianty.map(dlyaEkrana) })
      if (!mozhnoPodbirat(user.id)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
      const varianty = await predlozhitBol({ profile: p, temy: temyIz(p), userId: user.id, knownNames })
      if (!varianty.length) return NextResponse.json({ error: 'ne_vyshlo' }, { status: 502 })
      await obnovitOsnovu(db, user.id, o => ({ ...o, varianty }))
      return NextResponse.json({ varianty: varianty.map(dlyaEkrana) })
    }
    if (body?.action === 'bol_save') {
      const fraza = chistit(typeof body?.fraza === 'string' ? body.fraza : '').slice(0, OSNOVA.frazaMax)
      if (fraza.length < 8) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
      const variant = (d.hran.osnova?.varianty || []).find(v => v.fraza === fraza)
      if (!variant && !mozhnoPodbirat(user.id)) return NextResponse.json({ error: 'slishkom_chasto' }, { status: 429 })
      const grani = variant?.grani?.length ? variant.grani : await podobratGrani({ fraza, temy: temyIz(p), userId: user.id, knownNames })
      if (!grani.length) return NextResponse.json({ error: 'need_onboarding' }, { status: 409 })
      // новая фраза: старые строки приглашения про прошлую боль убираем сразу, до новых работают запасные (ревью 01.12)
      const novaya = d.hran.osnova?.bol !== fraza
      const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, bol: fraza, grani, ...(o.bol !== fraza ? { priglasheniya: undefined } : {}) }))
      if (!ok) return NextResponse.json({ error: 'server_error' }, { status: 500 })
      serverTrack(user.id, 'bol_pick', { svoya: !variant })
      // строки приглашения ее голосом в фоне, только для новой фразы и в пределе вызовов модели (ревью 01.12: повтор
      // той же фразы иначе звал модель без конца)
      if ((novaya || !d.hran.osnova?.priglasheniya?.length) && mozhnoPodbirat(user.id)) after(async () => {
        try {
          const stroki = await napisatPriglasheniya({ bol: fraza, vy: naVy(p.reader_address, p.appeal), muzhskoy: p.author_gender === 'male', userId: user.id, knownNames, auditoriya: (p.klienty as any)?.gender || null })
          if (stroki.length) await obnovitOsnovu(db, user.id, o => (o.bol === fraza ? { ...o, priglasheniya: stroki } : o))
        } catch (e) { console.error('osnova prigl:', errTag(e)) }
      })
      const d2 = await dannyePlana(db, user.id, p)
      const o2 = sobrat(d2.vhod)
      return NextResponse.json({ ok: true, segodnya: o2.segodnya, dalshe: o2.dalshe })
    }
    if (body?.action === 'zapis') {
      const kak = ['direct', 'tg', 'link', 'net'].includes(body?.kak) ? body.kak : null
      if (!kak) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
      // адрес только у Telegram и только ник (ревью 01.12: любой текст отсюда попадал в каждое приглашение)
      let adres = ''
      if (kak === 'tg' && typeof body?.adres === 'string' && body.adres.trim()) {
        const m = body.adres.trim().match(/^(?:https?:\/\/)?(?:t\.me\/|telegram\.me\/)?@?([A-Za-z0-9_]{5,32})\/?$/)
        if (!m) return NextResponse.json({ error: 'bad_nik' }, { status: 400 })
        adres = `@${m[1]}`
      }
      const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, zapis: { kak, ...(adres ? { adres } : {}) } }))
      if (ok) serverTrack(user.id, 'zapis_set', { kak })
      return NextResponse.json({ ok, ...(adres ? { adres } : {}) })
    }
    if (body?.action === 'prigl' && typeof body?.on === 'boolean') {
      const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, priglashat: body.on }))
      if (ok) serverTrack(user.id, 'invite_toggle', { on: body.on })
      return NextResponse.json({ ok })
    }
    if (body?.action === 'bol_later') {
      const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, pozzhe: { raz: (o.pozzhe?.raz || 0) + 1, tekstov: d.vhod.nTekstov } }))
      if (ok) serverTrack(user.id, 'bol_later', {})
      return NextResponse.json({ ok })
    }
    if (body?.action === 'rubrika' && ['take', 'other', 'net'].includes(body?.v)) {
      const os = d.hran.osnova || {}
      const predl = predlozhitRubriku({ mozhno: dozvoleny(d.vhod.semka), lichno: d.vhod.lichno, bol: os.bol, krome: os.rubrikaKrome })
      if (body.v === 'net') {
        const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, rubrika: null }))
        if (ok) serverTrack(user.id, 'rubrika_pick', { kod: 'net' })
        return NextResponse.json({ ok })
      }
      if (!predl) return NextResponse.json({ error: 'not_found' }, { status: 404 })
      if (body.v === 'other') {
        let krome: string[] = []
        const ok = await obnovitOsnovu(db, user.id, o => { krome = [...new Set([...(o.rubrikaKrome || []), predl.kod])]; return { ...o, rubrikaKrome: krome } })
        if (!ok) return NextResponse.json({ error: 'server_error' }, { status: 500 })
        return NextResponse.json({ rubrika: predlozhitRubriku({ mozhno: dozvoleny(d.vhod.semka), lichno: d.vhod.lichno, bol: os.bol, krome }) })
      }
      const ok = await obnovitOsnovu(db, user.id, o => ({ ...o, rubrika: predl }))
      if (ok) serverTrack(user.id, 'rubrika_pick', { kod: predl.kod })
      return NextResponse.json({ ok, rubrika: predl })
    }
    if (body?.action === 'profil_later') return NextResponse.json({ ok: await obnovitOsnovu(db, user.id, o => ({ ...o, profilPozzhe: d.vhod.nTekstov, profilRaz: (o.profilRaz || 0) + 1 })) })
    if (body?.action === 'rubrika_ubrat') return NextResponse.json({ ok: await obnovitOsnovu(db, user.id, o => ({ ...o, rubrika: null })) })
    return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  } catch (e) {
    console.error('plan v2 post:', errTag(e))
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
