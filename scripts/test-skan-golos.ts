// Голос из разбора и сводка разбора в /admin (08.12), без базы и сети: npx tsx scripts/test-skan-golos.ts
import assert from 'node:assert/strict'
import { primenitGolos } from '../lib/skan/golos'
import { prochitatSkan } from '../lib/skan/hranenie'
import { svodkaSkana } from '../lib/analytics/admin-skan'

// поддельная база: content_plans (одна строка), onboarding_profiles, voice_events (запись может падать по счетчику)
function baza(o: { padatNa?: number } = {}) {
  const st: any = {
    plan: { versiya: 'v2', propuski: [], ritm: 1, skan: { v: 1, nik: 'anna', status: 'gotovo', popytki: [], etoYa: 1, golos: { obrazcy: [{ text: 'один', kind: 'speech' }, { text: 'два', kind: 'pasted_post' }, { text: 'три', kind: 'speech' }], voiceCore: 'слепок' } } },
    gen: '1', profil: { voice_core: null }, events: [] as string[], vstavok: 0,
  }
  const q = (t: string) => {
    const f: any = { op: 'select', eqs: {} as Record<string, unknown> }
    const run = () => {
      if (t === 'content_plans') {
        if (f.op === 'select') return { data: { plan: JSON.parse(JSON.stringify(st.plan)), generated_at: st.gen }, error: null }
        if (f.op === 'update') {
          if (f.eqs.generated_at !== st.gen) return { data: [], error: null }
          st.plan = f.val.plan; st.gen = String(Number(st.gen) + 1); return { data: [{ user_id: 'u' }], error: null }
        }
      }
      if (t === 'onboarding_profiles') {
        if (f.op === 'select') return { data: st.profil, error: null }
        st.profil = { ...st.profil, ...f.val }; return { data: null, error: null }
      }
      if (t === 'voice_events') {
        st.vstavok++
        if (o.padatNa && st.vstavok === o.padatNa) return { error: { code: 'x' } }
        for (const r of [].concat(f.val)) st.events.push((r as any).after_text)
        return { error: null }
      }
      return { data: null, error: null }
    }
    Object.assign(f, {
      select: () => f, eq: (k: string, v: unknown) => ((f.eqs[k] = v), f), is: () => f, or: () => f,
      maybeSingle: () => Promise.resolve(run()),
      update: (v: unknown) => ((f.op = 'update'), (f.val = v), f),
      insert: (v: unknown) => ((f.op = 'insert'), (f.val = v), Promise.resolve(run())),
      then: (a: any, b: any) => Promise.resolve(run()).then(a, b),
    })
    return f
  }
  return { st, db: { from: q } as any }
}

;(async () => {
  // обычный путь: все три образца, слепок в профиль, отметка «применено», образцы стерты
  {
    const { st, db } = baza()
    assert.equal(await primenitGolos(db, 'u'), 'ok')
    assert.deepEqual(st.events, ['один', 'два', 'три'])
    assert.equal(st.profil.voice_core, 'слепок')
    const s = await prochitatSkan(db, 'u')
    assert.ok(s!.golos!.primeneno && !s!.golos!.obrazcy.length && !s!.golos!.zanyato)
    assert.equal(await primenitGolos(db, 'u'), 'nechego', 'второй раз ничего не пишет')
    assert.equal(st.events.length, 3)
  }
  // сбой вставки: ничего не записано, «применено» не ставится, образцы на месте, повтор пишет все один раз
  {
    const { st, db } = baza({ padatNa: 1 })
    assert.equal(await primenitGolos(db, 'u'), 'sboy')
    let s = await prochitatSkan(db, 'u')
    assert.ok(!s!.golos!.primeneno && !s!.golos!.zanyato && s!.golos!.obrazcy.length === 3 && !s!.golos!.zapisany)
    assert.equal(st.profil.voice_core, null)
    assert.equal(st.events.length, 0)
    assert.equal(await primenitGolos(db, 'u'), 'ok')
    assert.deepEqual(st.events, ['один', 'два', 'три'], 'без дублей')
    s = await prochitatSkan(db, 'u')
    assert.ok(s!.golos!.primeneno)
  }
  // образцы уже записаны (zapisany), упало дальше: повтор образцы не пишет, только слепок и «применено»
  {
    const { st, db } = baza()
    st.plan.skan.golos.zapisany = true
    assert.equal(await primenitGolos(db, 'u'), 'ok')
    assert.equal(st.events.length, 0)
    assert.equal(st.profil.voice_core, 'слепок')
  }
  // гонка: два вызова одновременно (конец разбора и анкета) пишут образцы один раз
  {
    const { st, db } = baza()
    const r = await Promise.all([primenitGolos(db, 'u'), primenitGolos(db, 'u')])
    assert.deepEqual(r.sort(), ['nechego', 'ok'])
    assert.deepEqual(st.events, ['один', 'два', 'три'])
  }
  // занято другим вызовом: второй ничего не пишет
  {
    const { st, db } = baza()
    st.plan.skan.golos.zanyato = Date.now()
    assert.equal(await primenitGolos(db, 'u'), 'nechego')
    assert.equal(st.events.length, 0)
    st.plan.skan.golos.zanyato = Date.now() - 10 * 60_000
    assert.equal(await primenitGolos(db, 'u'), 'ok', 'брошенная отметка не держит вечно')
  }
  console.log('голос из разбора: ok')

  // сводка разбора для /admin
  const e = (user_id: string, event: string, props: any, created_at: string) => ({ user_id, event, props, created_at })
  const s = svodkaSkana([
    e('a', 'skan_open', {}, '2026-12-01T10:00:00Z'), e('b', 'skan_open', {}, '2026-12-01T10:00:00Z'), e('c', 'skan_open', {}, '2026-12-01T10:00:00Z'),
    e('a', 'skan_profil', { kod: 'ok' }, '2026-12-01T10:01:00Z'), e('b', 'skan_profil', { kod: 'zakryt' }, '2026-12-01T10:01:00Z'),
    e('b', 'skan_profil', { kod: 'ok' }, '2026-12-01T10:02:00Z'), e('c', 'skan_profil', { kod: '<script>' }, '2026-12-01T10:02:00Z'),
    e('a', 'skan_eto_ya', {}, '2026-12-01T10:02:00Z'), e('b', 'skan_eto_ya', {}, '2026-12-01T10:03:00Z'),
    e('a', 'skan_done', { situaciya: 'rovno', ms: 100000 }, '2026-12-01T10:05:00Z'), e('a', 'skan_done', { situaciya: 'hit', ms: 200000 }, '2026-12-02T10:05:00Z'),
    e('b', 'skan_error', { kod: 'skan_sboy' }, '2026-12-01T10:06:00Z'),
    e('a', 'razbor_napisat', { gde: 'onb' }, '2026-12-01T10:07:00Z'),
  ], [{ user_id: 'a', created_at: '2026-12-01T11:00:00Z' }, { user_id: 'b', created_at: '2026-12-01T11:00:00Z' }],
  [{ real_cost_rub: 10.5 }, { real_cost_rub: 4.25 }], [{ chto: 'profil' }, { chto: 'profil' }, { chto: 'razbor' }],
  [{ user_id: 'a', vyvod: 'mozhno' }, { user_id: 'b', vyvod: 'ok' }])
  assert.deepEqual(s.lyudi, { open: 3, profil: 2, etoYa: 2, done: 1, napisat: 1, vzyali: 1 })
  assert.deepEqual(s.profilOshibki, { zakryt: 1, drugoe: 1 }, 'чужой код не проходит в кабинет')
  assert.deepEqual(s.oshibki, { skan_sboy: 1 })
  assert.deepEqual(s.situacii, { hit: 1 }, 'ситуация по последнему разбору')
  assert.deepEqual(s.shapka, { mozhno: 1 }, 'шапка только у тех, чей разбор готов')
  assert.equal(s.medianaMs, 150000)
  assert.deepEqual(s.traty, { rub: 14.75, vyzovov: 2, apifyProfil: 2, apifyRazbor: 1 })
  console.log('сводка разбора: ok')
})().catch(err => { console.error(err); process.exit(1) })
