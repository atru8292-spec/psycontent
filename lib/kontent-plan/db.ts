// Контент-план v2: данные для чистой сборки (plan.ts) из базы. Только сервер (service role), только свой user_id.
import type { SupabaseClient } from '@supabase/supabase-js'
import { VERSIYA } from '../generation/zh13/pishi'
import { lichnyeFormaty } from '../generation/zh13/smes'
import { errTag } from '../safe-error'
import { hranimoeIz, nachaloNedeli, nedelyaPishetsya, slotyVRabote, PRAVILA, semkaIz, slotId, strokiTemy, temyIzProfilya, type Hranimoe, type Napisan, type Vhod } from './plan'
import { formatPo } from '../generation/zh13/formaty'
import { zh13Dlya } from '../generation/zh13/flag'
import { estKudaZapis } from './osnova'

// Флаг: KONTENT_PLAN=v2; пока KONTENT_PLAN_EMAILS не пустой, только эти почты (сначала Арина на своем аккаунте)
export function planV2(email?: string | null): boolean {
  if (process.env.KONTENT_PLAN !== 'v2') return false
  const spisok = String(process.env.KONTENT_PLAN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean)
  // план пишет только генератор zh13 (ревью 01.12: при GENERATOR=zh6 «Написать» слот не понимает)
  return zh13Dlya(email) && (!spisok.length || (!!email && spisok.includes(email.toLowerCase())))
}

// vzyato: сколько текстов zh13 человек взял всего (карточка «Для кого твой блог» после первого взятого, критик 01.12)
// nedelyaSpisok: что взято на этой неделе (план по неделям, 02.12): строка темы и id текста, без самого текста
export type VzyatoNedeli = { stroka: string; postId: string; kod: string; kogda: number }
// napisanoNedeli: тексты по плану, написанные на этой неделе и еще не взятые (готовы, ждут выкладки)
export type NapisanoNedeli = { stroka: string; postId: string; kod: string; slot: string; kogda: number }
export type Dannye = { vhod: Vhod; hran: Hranimoe; nedelya: number; vzyato: number; nedelyaSpisok: VzyatoNedeli[]; nedelyaNachalo: number; napisanoNedeli: NapisanoNedeli[] }

export async function dannyePlana(db: SupabaseClient, userId: string, profile: any): Promise<Dannye> {
  const [cnt, last, plan] = await Promise.all([
    db.from('generated_posts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('pipeline_version', VERSIYA),
    // только нужные поля check_result (ревью 01.12: целиком это килобайты на строку на каждый заход)
    db.from('generated_posts').select('id, created_at, published_at, is_favorite, feedback, slot:check_result->zh13->>slot, tema:check_result->zh13->>tema, slotStroka:check_result->zh13->>slotStroka, kod:check_result->zh13->>kod, primery:check_result->zh13->primery, prigl:check_result->zh13->>priglashenie, rubrika:check_result->zh13->>rubrika').eq('user_id', userId).eq('pipeline_version', VERSIYA)
      .order('created_at', { ascending: false }).limit(80),
    db.from('content_plans').select('plan').eq('user_id', userId).maybeSingle(),
  ])
  // сбой чтения истории: бросаем, роут ответит мягкой ошибкой (план без истории повторил бы написанное)
  if (last.error) throw new Error(`plan_istoriya ${errTag(last.error)}`)
  // сбой чтения плана: дальше не идем, иначе запись затерла бы пропуски и ритм (ревью 01.12). Нет строки ошибкой не считается
  if (plan.error) throw new Error(`plan_hran ${errTag(plan.error)}`)
  const rows = last.data || []
  // «взят» = отмечен «Уже в блоге?» или скопирован (zh13_kachestvo.deystviya.copy)
  const kopii = new Set<string>()
  if (rows.length) {
    const k = await db.from('zh13_kachestvo').select('post_id, deystviya').eq('user_id', userId).in('post_id', rows.map((r: any) => r.id))
    for (const x of k.data || []) if (Number((x as any).deystviya?.copy) > 0 || Number((x as any).deystviya?.copy_podpis) > 0) kopii.add((x as any).post_id)
  }
  const vzyat = (r: any) => !!r.published_at || kopii.has(r.id)
  const z = (r: any) => r
  const napisany: Napisan[] = rows.filter((r: any) => typeof z(r).slot === 'string').map((r: any) => ({
    slot: z(r).slot, tema: z(r).tema || '', stroka: z(r).slotStroka || (Array.isArray(z(r).primery) ? z(r).primery[0] : '') || '', kod: z(r).kod || '',
    postId: r.id, created: r.created_at, vzyat: vzyat(r), ...(r.prigl ? { prigl: true } : {}), ...(r.rubrika ? { rubrika: true } : {}),
  }))
  // строки за 8 недель, по плану и мимо: не повторяем
  const ot = Date.now() - PRAVILA.stroka_nedel * 7 * 86400000
  const zanyatye = rows.filter((r: any) => Date.parse(r.created_at) > ot).flatMap((r: any) => (Array.isArray(z(r).primery) ? z(r).primery : [])).filter((x: unknown) => typeof x === 'string')
  const lichno = lichnyeFormaty(rows.map((r: any) => ({ kod: z(r).kod, opublikovan: !!r.published_at, izbrannoe: !!r.is_favorite, verdict: r.feedback?.verdict, reasons: r.feedback?.reasons })))
  // неделя считает любой взятый текст, и по плану, и из своей мысли (критик 01.12)
  const nn = nachaloNedeli()
  const etaNedelya = rows.filter((r: any) => (r.published_at && Date.parse(r.published_at) >= nn) || (kopii.has(r.id) && Date.parse(r.created_at) >= nn))
  const nedelya = etaNedelya.length
  // в «Этой неделе» взятое идет в том порядке, в каком выкладывали (опубликованное по published_at, скопированное по created_at)
  const kogda = (r: any) => Date.parse(r.published_at || r.created_at)
  const nedelyaSpisok: VzyatoNedeli[] = etaNedelya.slice().sort((a: any, b: any) => kogda(a) - kogda(b)).map((r: any) => ({
    stroka: String(z(r).slotStroka || (Array.isArray(z(r).primery) ? z(r).primery[0] : '') || z(r).tema || ''), postId: r.id, kod: z(r).kod || '', kogda: kogda(r),
  }))
  const hran = hranimoeIz(plan.data?.plan)
  const niches = temyIzProfilya(profile)
  const os = hran.osnova || {}
  return {
    vhod: {
      userId, niches, semka: semkaIz(profile?.video_attitude), lichno, nTekstov: cnt.count ?? rows.length, napisany, zanyatye, propuski: hran.propuski,
      // v3: «Основа блога». Приглашения включены по умолчанию, но только когда есть куда записываться (критик 01.12)
      ...(os.bol && os.grani?.length ? { grani: os.grani } : {}), rubrika: os.rubrika || null,
      priglashat: os.priglashat !== false && estKudaZapis(os.zapis), ritm: hran.ritm,
    },
    hran, nedelya, vzyato: rows.filter(vzyat).length, nedelyaSpisok, nedelyaNachalo: nn,
    napisanoNedeli: napisany.filter(x => !x.vzyat && Date.parse(x.created) >= nn).sort((a, b) => Date.parse(a.created) - Date.parse(b.created))
      .map(x => ({ stroka: x.stroka || x.tema, postId: x.postId, kod: x.kod, slot: x.slot, kogda: Date.parse(x.created) })),
  }
}

// Изменение хранимого без потери соседних записей (ревью 01.12: фоновая запись строк приглашения затирала пропуск или
// ритм с соседнего запроса). Читаем строку, применяем f, пишем только если generated_at не поменялся; иначе заново
// (до 4 раз). Нет строки: вставка, на гонке вставок тоже заново
export async function izmenitPlan(db: SupabaseClient, userId: string, f: (h: Hranimoe) => Hranimoe): Promise<boolean> {
  for (let i = 0; i < 4; i++) {
    const r = await db.from('content_plans').select('plan, generated_at').eq('user_id', userId).maybeSingle()
    if (r.error) { console.error('plan v2 read:', errTag(r.error)); return false }
    const nov = f(hranimoeIz(r.data?.plan))
    const now = new Date().toISOString()
    if (!r.data) {
      const ins = await db.from('content_plans').insert({ user_id: userId, plan: nov, generated_at: now })
      if (!ins.error) return true
      if (ins.error.code === '23505') continue
      console.error('plan v2 insert:', errTag(ins.error)); return false
    }
    let q = db.from('content_plans').update({ plan: nov, generated_at: now }).eq('user_id', userId)
    q = r.data.generated_at ? q.eq('generated_at', r.data.generated_at) : q.is('generated_at', null)
    const u = await q.select('user_id')
    if (u.error) { console.error('plan v2 update:', errTag(u.error)); return false }
    if (u.data?.length) return true
  }
  console.error('plan v2 save: гонка не разрешилась')
  return false
}

// занять слот на время генерации: 'busy', если он уже пишется (окно, другая вкладка, «Написать всю неделю»);
// 'fail', если план не записался (тогда пишем без отметки, генерацию из-за отметки не останавливаем)
export async function zanyatSlot(db: SupabaseClient, userId: string, slotId: string): Promise<'ok' | 'busy' | 'fail'> {
  let busy = false
  const ok = await izmenitPlan(db, userId, h => {
    const vNedele = nedelyaPishetsya(h.nedelyaPishu) && h.nedelyaPishu!.slots.includes(slotId)
    busy = vNedele || slotyVRabote(h).includes(slotId)
    return busy ? h : { ...h, vRabote: [...(h.vRabote || []), { id: slotId, t: Date.now() }] }
  })
  return busy ? 'busy' : ok ? 'ok' : 'fail'
}
export async function osvoboditSlot(db: SupabaseClient, userId: string, slotId: string): Promise<void> {
  await izmenitPlan(db, userId, h => (h.vRabote?.some(x => x.id === slotId) ? { ...h, vRabote: h.vRabote.filter(x => x.id !== slotId) } : h)).catch(() => false)
}

export async function sohranit(db: SupabaseClient, userId: string, hran: Hranimoe): Promise<boolean> {
  const r = await db.from('content_plans').upsert({ user_id: userId, plan: hran, generated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  if (r.error) console.error('plan v2 save:', errTag(r.error))
  return !r.error
}

// слот, присланный экраном («Написать» по плану): строка должна быть из банка темы, формат существующий и без требований
export function proveritSlot(x: any): { id: string; tema: string; stroka: string; kod: string } | null {
  if (!x || typeof x !== 'object') return null
  const id = typeof x.id === 'string' && /^s[a-z0-9]{1,14}$/.test(x.id) ? x.id : null
  const tema = typeof x.tema === 'string' ? x.tema.slice(0, 200) : ''
  const stroka = typeof x.stroka === 'string' ? x.stroka.slice(0, 400) : ''
  const kod = typeof x.kod === 'string' ? x.kod.slice(0, 40) : ''
  if (!id || !tema || !stroka || !kod || !strokiTemy(tema).includes(stroka) || id !== slotId(tema, stroka)) return null
  // формат существующий; с требованием (факты, сцена, повод) по плану не пишем: в карточке нет поля под них
  const f = formatPo(kod)
  if (!f || f.trebuet) return null
  return { id, tema, stroka, kod }
}
