// zh13 (19.11): один текст генератором zh13 (lib/generation/zh13). По умолчанию у всех; GENERATOR=zh6 или
// ZH13_ONLY_EMAILS сужают (lib/generation/zh13/flag.ts), остальные пишут zh6 через /api/generate-post/group.
// Тело: { format?: код формата zh13 | 'auto', mysl?: своя мысль, topic?: тема, fromPostId?: тот же текст в другом
// формате или заново (тема, мысль, ситуация и группа берутся у него, только свой по user_id), zanovo?: true }.
// Ответ JSON: текст по частям (главное, подпись, надпись, «Как снять», «Подойдет еще»). Счет как у zh6: один текст
// это одна текстовая генерация (lib/energy.ts, generate_post), упавший не считаем. Проверка качества пишется после
// ответа (after), в ответ не входит.
import { VIDEO_KODY } from '@/lib/rils/sceny'
import { ffmpegPut } from '@/lib/rils/ffmpeg'
import { NextRequest, NextResponse, after } from 'next/server'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { getSessionUser } from '@/lib/auth'
import { canConsume, commitConsume, recordFailure, recordRefusal, releaseConsume } from '@/lib/energy'
import { serverTrack } from '@/lib/track-server'
import { errTag } from '@/lib/safe-error'
import { zh13Dlya } from '@/lib/generation/zh13/flag'
import { napisat, VERSIYA, KodOshibki, sleduyushchayaTema, triTemy } from '@/lib/generation/zh13/pishi'
import { formatPo, formatVybor } from '@/lib/generation/zh13/formaty'
import { bezBystroy } from '@/lib/generation/zh13/bystro'
import { dannyePlana, planV2, proveritSlot, zanyatSlot, osvoboditSlot } from '@/lib/kontent-plan/db'
import { sobrat, nedelyaPishetsya } from '@/lib/kontent-plan/plan'
import { strokaPriglasheniya, vstavitPriglashenie } from '@/lib/kontent-plan/osnova'
import { vstavitKachestvo, doschitatKachestvo, zapisatDeystvie } from '@/lib/generation/zh13/kachestvo-db'
import { savePost } from '../new-pipeline'
import { openAiMertv } from '@/lib/bot/balans'

export const maxDuration = 120
const OP = 'generate_post'

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing Supabase env variables')
  return createClient(url, key)
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const clean = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : '')

export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!zh13Dlya(user.email)) return NextResponse.json({ error: 'not_available' }, { status: 403 })
  const userId = user.id

  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad_request' }, { status: 400 }) }
  // день контент-плана v2: слот задает тему, строку и формат (сервер проверяет, что строка из банка темы)
  const slot = planV2(user.email) ? proveritSlot(body?.slot) : null
  // слот пришел, но не прошел проверку (вкладка открыта до выкатки, строка банка переписана): не пишем на случайную тему
  if (body?.slot && !slot) return NextResponse.json({ error: 'slot_stale' }, { status: 409 })
  const kod = slot ? slot.kod : typeof body?.format === 'string' && formatVybor(body.format) ? body.format : null
  // номер запуска от экрана (26.11): по нему экран найдет текст, если ответ оборвется (GET ?run=)
  const runId = typeof body?.runId === 'string' && UUID_RE.test(body.runId) ? body.runId : null
  const mysl = clean(body?.mysl, 1500) || null
  const topic = slot ? slot.tema : clean(body?.topic, 300) || null
  const fromPostId = clean(body?.fromPostId, 64) || null
  const zanovo = body?.zanovo === true

  const fail = (code: string, status: number, extra: Record<string, unknown> = {}) => {
    serverTrack(userId, 'make_error', { code, format: kod || 'auto' })
    return NextResponse.json({ error: code, ...extra }, { status })
  }

  const db = admin()
  const prof = await db.from('onboarding_profiles').select('*').eq('user_id', userId).single()
  if (prof.error) {
    if (prof.error.code === 'PGRST116') return NextResponse.json({ error: 'need_onboarding' }, { status: 404 })
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
  const profile = prof.data

  // v3: выпуск рубрики и приглашение берем из плана на сервере, экрану не верим (iz: слот очереди до «Другой темы»)
  let rubrika: string | null = null, prigl: string | null = null
  if (slot) {
    try {
      const d = await dannyePlana(db, userId, profile)
      // тема уже пишется кнопкой «Написать всю неделю»: второй текст на ту же строку не пишем (ревью 02.12)
      if (nedelyaPishetsya(d.hran.nedelyaPishu) && d.hran.nedelyaPishu!.slots.includes(slot.id)) {
        return NextResponse.json({ error: 'pishetsya', message: 'Эта тема уже пишется. Текст появится в «Блоге» и в «Текстах»' }, { status: 409 })
      }
      const o = sobrat(d.vhod)
      // iz (слот очереди до «Другой темы») берем, только если присланного слота в очереди нет: иначе экран мог бы
      // присвоить себе приглашение чужого слота (ревью 01.12)
      const vOcheredi = o.vse.find(s => s.id === slot.id)
      const iz = !vOcheredi && typeof body?.slot?.iz === 'string' && /^s[a-z0-9]{1,14}$/.test(body.slot.iz) ? body.slot.iz : null
      const orig = vOcheredi || (iz ? o.vse.find(s => s.id === iz) : undefined)
      if (orig?.rubrika && orig.kod === slot.kod) rubrika = orig.rubrika
      if (orig?.prigl) {
        if (body?.bezPrigl === true) serverTrack(userId, 'invite_removed', {})
        else prigl = strokaPriglasheniya(d.hran.osnova || {}, d.vhod.napisany.filter(x => x.prigl).length)
      }
    } catch (e) {
      // план не прочитался: пишем текст без рубрики и приглашения, а не падаем
      console.error('zh13 plan v3:', errTag(e))
    }
  }

  // слот в работе: второй текст на ту же строку не пишем (окно темы, вторая вкладка, «Написать всю неделю»)
  let zanyal = false
  if (slot) {
    const z = await zanyatSlot(db, userId, slot.id)
    if (z === 'busy') return NextResponse.json({ error: 'pishetsya', message: 'Эта тема уже пишется. Текст появится в «Блоге» и в «Текстах»' }, { status: 409 })
    zanyal = z === 'ok'
  }
  const osvobodit = () => (zanyal && slot ? osvoboditSlot(db, userId, slot.id) : Promise.resolve())

  const decision = await canConsume(userId, OP, 1)
  if (!decision.ok) {
    await osvobodit()
    await recordRefusal(userId, OP)
    return fail(decision.reason || 'limit', 429, { message: decision.message })
  }

  if (fromPostId) {
    serverTrack(userId, 'material_adjust', { action: zanovo ? 'zanovo' : 'more_format', format: kod || 'auto', post: fromPostId })
    // действие с прошлым текстом: заново или другой формат (строка проверки своя, по user_id)
    after(() => zapisatDeystvie(db, userId, fromPostId, zanovo ? 'zanovo' : 'format').then(() => {}, () => {}))
  }
  serverTrack(userId, 'make_start', { formats: kod ? (formatPo(kod)!.vid) : 'auto', n: 1, voice: body?.voice === true, format_kod: kod || 'auto', mode: mysl ? 'thought' : 'topic' })

  const t0 = Date.now()
  // бронь материала (canConsume) отпускается в finally на любом исходе; после списания ее уже нет
  try {
    const knownNames = profile.full_name ? [String(profile.full_name)] : []
    const it = await napisat(db, userId, profile, { formatKod: kod, mysl: slot ? null : mysl, tema: topic, fromPostId: slot ? null : fromPostId, slot: slot?.id || null, stroka: slot?.stroka || null, rubrika, priglashenie: !!prigl }, knownNames, { t0 })
    // пустой текст (модель прислала только «Как снять» или «Речь: нет»): не сохраняем и не списываем
    if (!it.rez.glavnoe.trim()) throw new Error('zh13_empty')
    // строка приглашения кодом в конец подписи (у поста абзацем), после всех проверок: ее не переписывают и не режут
    if (prigl) {
      Object.assign(it.rez, vstavitPriglashenie(it.rez, it.f.vid, prigl))
      it.meta.priglashenie = prigl
      it.meta.podpis = it.rez.podpis; it.meta.glavnoe = it.rez.glavnoe
    }
    const groupId = it.groupId || randomUUID()
    const postId = await savePost(db, {
      user_id: userId, topic: (it.meta.tema || it.meta.mysl || '').slice(0, 300), format: it.f.bazaFormat, category: 'Своя тема',
      content: it.rez.tekst, pipeline_version: VERSIYA, pipeline_status: 'ready', draft_content: it.rez.tekst,
      group_id: groupId,
      // карусель zh6: выбор zh6 (zh4) рядом, как у текстов zh6, по нему память zh6 и кнопки
      check_result: { mode: 'zh13', ms_total: Date.now() - t0, ...(runId ? { run_id: runId } : {}), zh13: it.meta, ...(it.meta.zh4 ? { zh4: it.meta.zh4 } : {}) },
    }, { basicId: true })
    if (!postId) {
      await recordFailure(userId, OP)
      return fail('save_failed', 500)
    }
    await commitConsume(userId, OP, decision)
    // строка проверки до ответа (чтобы «Скопировать» в первые секунды нашло ее), доли за неделю и тревога после
    const q = { postId, userId, kod: it.f.kod, vid: it.f.vid, rezhim: it.meta.rezhim, opora: it.meta.opora, proverka: it.proverka, cel: it.meta.cel || null, huk: it.meta.hukVid || null }
    const vstavleno = await vstavitKachestvo(db, q)
    if (vstavleno) after(() => doschitatKachestvo(db, q))
    serverTrack(userId, 'make_done', { formats: it.f.vid, ms: Date.now() - t0, n_ok: 1 })
    if (slot) serverTrack(userId, 'plan_slot_write', { kod: it.f.kod })
    if (prigl) serverTrack(userId, 'invite_inserted', { kod: it.f.kod })
    return NextResponse.json({
      postId, groupId, kod: it.f.kod, vid: it.f.vid, imya: it.f.imya,
      glavnoe: it.rez.glavnoe, podpis: it.rez.podpis, nadpis: it.rez.nadpis, kakSnyat: it.rez.kakSnyat,
      podoydet: it.rez.podoydet.map(p => ({ ...p, imya: formatPo(p.kod)?.imya || p.kod })),
      tema: it.meta.tema, mysl: it.meta.mysl, text: it.rez.tekst, zamenaS: it.meta.zamenaS || null,
      ...(it.meta.predstavlenie ? { oTebe: true } : {}),
      ...(bezBystroy({ ...it.meta, vid: it.f.vid, glavnoe: it.rez.glavnoe, podpis: it.rez.podpis }) ? { bezBystroy: true } : {}),
      ...(VIDEO_KODY.has(it.f.kod) && ffmpegPut() ? { video: true } : {}),
    })
  } catch (e: any) {
    // формат требует фактов о себе или сцены из фильма: не сбой, человеку понятное объяснение, ничего не списано
    if (e instanceof KodOshibki) {
      await recordFailure(userId, OP).catch(() => {})
      return fail(e.kod, 422, { message: e.kod === 'net_faktov' ? 'Тут нужна твоя история. Впиши в «Свою мысль», что с тобой было' : e.kod === 'net_povoda' ? 'Тут нужен повод. Впиши в «Свою мысль», что тебя задело' : 'Под эту тему пока не нашлось подходящего фильма. Выбери другой формат' })
    }
    console.error('zh13 generation failed:', errTag(e))
    await recordFailure(userId, OP).catch(() => {})
    const money = openAiMertv(e)
    return fail(money ? 'ai_unavailable' : 'format_failed', money ? 503 : 500, { message: money ? 'Сейчас PsyCont не может писать тексты: сбой на нашей стороне, мы уже чиним. Ничего не списано, попробуй позже' : 'Этот текст не получился. Попробуй еще раз' })
  } finally {
    await releaseConsume(decision)
    await osvobodit()
  }
}

// Свой текст zh13 по id (из «Моих текстов»: /dashboard/make?post=<id>): части для экрана из check_result.zh13
export async function GET(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  if (!zh13Dlya(user.email)) return NextResponse.json({ error: 'not_available' }, { status: 403 })
  const id = clean(req.nextUrl.searchParams.get('post'), 64)
  // ?tema=1: какую тему возьмет генератор при пустом поле (26.11, активация: подсказка поля называет ее, а не
  // «тему из того, с чем ты работаешь»). Сбой или анкеты без тем: tema null, экран оставляет общую подсказку
  if (req.nextUrl.searchParams.get('tema') === '1') {
    try {
      const prof = await admin().from('onboarding_profiles').select('niches, one_niche').eq('user_id', user.id).maybeSingle()
      if (!prof.data) return NextResponse.json({ tema: null, temy: [] })
      const [tema, temy] = await Promise.all([sleduyushchayaTema(admin(), user.id, prof.data), triTemy(admin(), user.id, prof.data)])
      return NextResponse.json({ tema, temy })
    } catch { return NextResponse.json({ tema: null, temy: [] }) }
  }
  // ?run=<uuid>: свой zh13-текст этого запуска (26.11, активация). Экран зовет это, когда ответ генерации оборвался
  // (связь, свернутый браузер, предел nginx, обновление страницы), а сервер текст уже дописал и списал: иначе
  // человек видел «сбой» и тратил второй пробный. Ищем ровно запуск (не по времени: вторая вкладка и часы
  // телефона подсовывали чужой текст). Нет текста: 404 not_yet
  const run = req.nextUrl.searchParams.get('run') || ''
  if (!id && UUID_RE.test(run)) {
    const q = await admin().from('generated_posts').select('id, group_id, content, check_result, pipeline_version, published_at').eq('user_id', user.id)
      .eq('pipeline_version', VERSIYA).eq('check_result->>run_id', run).gte('created_at', new Date(Date.now() - 15 * 60000).toISOString()).limit(1).maybeSingle()
    if (q.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
    if (!q.data || typeof q.data.check_result?.zh13?.glavnoe !== 'string') return NextResponse.json({ error: 'not_yet' }, { status: 404 })
    return NextResponse.json(otvet(q.data))
  }
  if (!id) return NextResponse.json({ error: 'bad_request' }, { status: 400 })
  const r = await admin().from('generated_posts').select('id, group_id, content, check_result, pipeline_version, published_at').eq('id', id).eq('user_id', user.id).maybeSingle()
  // сбой чтения не выдаем за «нет такого текста»: 404 значит «текст не от zh13», экран тогда открывает прежний
  if (r.error) return NextResponse.json({ error: 'server_error' }, { status: 500 })
  const m = r.data?.check_result?.zh13
  if (!r.data || r.data.pipeline_version !== VERSIYA || !m || typeof m.glavnoe !== 'string') return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json(otvet(r.data))
}

function otvet(row: any) {
  const m = row.check_result.zh13
  const f = formatPo(m.kod)
  return {
    postId: row.id, groupId: row.group_id, kod: m.kod, vid: m.vid, imya: f?.imya || m.kod, opublikovan: !!row.published_at,
    glavnoe: m.glavnoe, podpis: m.podpis || '', nadpis: m.nadpis || '', kakSnyat: m.kakSnyat || [],
    podoydet: (m.podoydet || []).filter((p: any) => formatVybor(String(p?.kod))).map((p: any) => ({ ...p, imya: formatPo(p.kod)?.imya || p.kod })),
    tema: m.tema || null, mysl: m.mysl || null, text: row.content, zamenaS: m.zamenaS || null,
    // сохраненная правка (08.12): экран показывает ее, исходный glavnoe остается для пары «было → стало»
    ...(typeof m.pravka === 'string' && m.pravka !== m.glavnoe ? { edited: m.pravka } : {}),
    // быстрая правка (09.12): можно вернуть, как было до нее
    ...(typeof m.dopravki === 'string' ? { vernut: true } : {}),
    ...(m.predstavlenie && m.podpis ? { oTebe: true } : {}),
    ...(bezBystroy(m) ? { bezBystroy: true } : {}),
    ...(VIDEO_KODY.has(m.kod) && ffmpegPut() ? { video: true } : {}),
  }
}
