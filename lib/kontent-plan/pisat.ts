// «Написать всю неделю» (02.12, просьба Арины): один текст по слоту плана на сервере, в фоне. Повторяет путь слота
// в app/api/generate-post/zh13/route.ts (рубрика и приглашение из плана, бронь материала, генерация, сохранение,
// списание после записи, бронь отпускается на любом исходе). Правишь там, поправь и тут.
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { canConsume, commitConsume, recordFailure, recordRefusal, releaseConsume } from '@/lib/energy'
import { serverTrack } from '@/lib/track-server'
import { errTag } from '@/lib/safe-error'
import { napisat, VERSIYA, KodOshibki } from '@/lib/generation/zh13/pishi'
import { formatPo } from '@/lib/generation/zh13/formaty'
import { vstavitKachestvo, doschitatKachestvo } from '@/lib/generation/zh13/kachestvo-db'
import { savePost } from '@/app/api/generate-post/new-pipeline'
import { dannyePlana, izmenitPlan } from './db'
import { sobrat, slotyVRabote, NEDELYA_PISHU_MAX_MS, type Slot } from './plan'
import { strokaPriglasheniya, vstavitPriglashenie } from './osnova'

const OP = 'generate_post'
export type Itog = { ok: true; postId: string } | { ok: false; kod: string }

export async function pisatSlot(db: SupabaseClient, userId: string, profile: any, slotId: string): Promise<Itog> {
  // слот берем из свежего плана: после прошлого текста приглашения и рубрики могли сдвинуться
  const d = await dannyePlana(db, userId, profile)
  const s: Slot | undefined = sobrat(d.vhod).vse.find(x => x.id === slotId)
  // нет в плане или уже пишется в другом месте (окно темы, «Написать»): пропускаем, второй текст не пишем
  if (!s || slotyVRabote(d.hran).includes(slotId)) return { ok: false, kod: 'slot_stale' }
  const rubrika = s.rubrika || null
  const prigl = s.prigl ? strokaPriglasheniya(d.hran.osnova || {}, d.vhod.napisany.filter(x => x.prigl).length) : null

  const decision = await canConsume(userId, OP, 1)
  if (!decision.ok) {
    await recordRefusal(userId, OP)
    return { ok: false, kod: decision.reason || 'limit' }
  }
  serverTrack(userId, 'make_start', { formats: formatPo(s.kod)?.vid || 'auto', n: 1, voice: false, format_kod: s.kod, mode: 'week' })
  const t0 = Date.now()
  try {
    const knownNames = profile.full_name ? [String(profile.full_name)] : []
    const it = await napisat(db, userId, profile, { formatKod: s.kod, mysl: null, tema: s.tema, fromPostId: null, slot: s.id, stroka: s.stroka, rubrika }, knownNames, { t0 })
    if (!it.rez.glavnoe.trim()) throw new Error('zh13_empty')
    if (prigl) {
      Object.assign(it.rez, vstavitPriglashenie(it.rez, it.f.vid, prigl))
      it.meta.priglashenie = prigl
      it.meta.podpis = it.rez.podpis; it.meta.glavnoe = it.rez.glavnoe
    }
    const postId = await savePost(db, {
      user_id: userId, topic: (it.meta.tema || '').slice(0, 300), format: it.f.bazaFormat, category: 'Своя тема',
      content: it.rez.tekst, pipeline_version: VERSIYA, pipeline_status: 'ready', draft_content: it.rez.tekst,
      group_id: it.groupId || randomUUID(),
      check_result: { mode: 'zh13', ms_total: Date.now() - t0, nedelya: true, zh13: it.meta, ...(it.meta.zh4 ? { zh4: it.meta.zh4 } : {}) },
    }, { basicId: true })
    if (!postId) { await recordFailure(userId, OP); serverTrack(userId, 'make_error', { code: 'save_failed', format: s.kod }); return { ok: false, kod: 'save_failed' } }
    await commitConsume(userId, OP, decision)
    const q = { postId, userId, kod: it.f.kod, vid: it.f.vid, rezhim: it.meta.rezhim, opora: it.meta.opora, proverka: it.proverka, cel: it.meta.cel || null, huk: it.meta.hukVid || null }
    if (await vstavitKachestvo(db, q)) await doschitatKachestvo(db, q).catch(() => {})
    serverTrack(userId, 'make_done', { formats: it.f.vid, ms: Date.now() - t0, n_ok: 1 })
    serverTrack(userId, 'plan_slot_write', { kod: it.f.kod })
    if (prigl) serverTrack(userId, 'invite_inserted', { kod: it.f.kod })
    return { ok: true, postId }
  } catch (e: any) {
    await recordFailure(userId, OP).catch(() => {})
    if (e instanceof KodOshibki) { serverTrack(userId, 'make_error', { code: e.kod, format: s.kod }); return { ok: false, kod: e.kod } }
    console.error('plan nedelya generation failed:', errTag(e))
    // кончились деньги у OpenAI: дальше по неделе не идем (pisatNedelyu обрывает цикл на ai_unavailable)
    const money = /credit_balance|insufficient_quota|openai_401/i.test(String(e?.message || e?.code || ''))
    serverTrack(userId, 'make_error', { code: money ? 'ai_unavailable' : 'format_failed', format: s.kod })
    return { ok: false, kod: money ? 'ai_unavailable' : 'format_failed' }
  } finally {
    await releaseConsume(decision)
  }
}

// Фон: слоты по очереди, в конце отметка konec и какие не получились. Метку пишем через izmenitPlan (не затирает соседнее)
export async function pisatNedelyu(db: SupabaseClient, userId: string, profile: any, slots: string[], nachalo: number): Promise<void> {
  const oshibki: string[] = []
  try {
    for (const id of slots) {
      if (Date.now() - nachalo > NEDELYA_PISHU_MAX_MS - 3 * 60000) { oshibki.push(id); continue }
      const r = await pisatSlot(db, userId, profile, id).catch(() => ({ ok: false, kod: 'format_failed' }) as Itog)
      if (!r.ok && r.kod !== 'slot_stale') oshibki.push(id)
      // лимит кончился посреди недели: дальше не пишем, остальные темы остаются в плане
      if (!r.ok && /limit|server_error|ai_unavailable/.test(r.kod)) { oshibki.push(...slots.slice(slots.indexOf(id) + 1)); break }
    }
  } finally {
    serverTrack(userId, 'plan_week_done', { n: slots.length, n_ok: slots.length - oshibki.length })
    await izmenitPlan(db, userId, h => (h.nedelyaPishu && h.nedelyaPishu.nachalo === nachalo
      ? { ...h, nedelyaPishu: { ...h.nedelyaPishu, konec: Date.now(), oshibki } } : h)).catch(() => false)
  }
}
