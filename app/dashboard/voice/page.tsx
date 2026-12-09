'use client'

// Экран «Голос» (/dashboard/voice), переверстан по спецификации designer-psycont 09.12 (утверждена Ариной).
// Задача экрана: дать сервису еще немного живой речи и увидеть, что это изменило; для пришедших из «Настроек»
// быстро найти ручку (мат, эмоции, ты/вы). Откуда пришли: ?from=tekst|glavnaya|nastroyki.
// Блоки (components/golos/*): А «Как сейчас звучат твои тексты», Б «Следующий шаг» (единственная зеленая кнопка),
// В «Как писать» (сохраняется сразу), Г «Еще способы показать голос», Д «Факты для текстов» (сохранение кнопкой).
// API не менялся: те же колонки onboarding_profiles и роуты /api/voice-core, /api/voice-events, /api/voice-import,
// /api/voice-core/feedback, /api/voice-transcribe. Строки экрана только в lib/golos-teksty.ts (GOLOS_T).

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useFeatureOpen } from '@/lib/analytics/hooks'
import { maneraIz } from '@/lib/manera'
import { GOLOS_T } from '@/lib/golos-teksty'
import KakZvuchat from '@/components/golos/KakZvuchat'
import KakPisat, { type KakPisatStart } from '@/components/golos/KakPisat'
import EshcheSposoby from '@/components/golos/EshcheSposoby'
import Fakty, { readExtra, type FaktyStart } from '@/components/golos/Fakty'
import { SleduyushchiyShag, ShagiSheet, useShagi } from '@/components/golos/Shagi'
import { CARD, FOCUS, reduceMotion } from '@/components/golos/ui'
import type { From, Heard, Insta, Sostoyanie } from '@/components/golos/tipy'

const POLL_MS = 20000
const POLL_RAZ = 9 // 3 минуты

async function fetchHeard(): Promise<Heard | null> {
  try {
    const r = await fetch('/api/voice-core', { cache: 'no-store' })
    if (!r.ok) return null
    return await r.json()
  } catch { return null }
}

export default function VoicePage() {
  const router = useRouter()
  useFeatureOpen('voice')
  const [from, setFrom] = useState<From>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [userId, setUserId] = useState<string | null>(null)
  const [pisat, setPisat] = useState<KakPisatStart | null>(null)
  const [fakty, setFakty] = useState<FaktyStart | null>(null)

  const [heard, setHeard] = useState<Heard | null>(null)
  const [heardErr, setHeardErr] = useState(false)
  const [sostoyanie, setSostoyanie] = useState<Sostoyanie>('idle')
  const [flash, setFlash] = useState(false)
  // разбор Instagram по нику (08.12): включен ли и сделан ли; манера из него уже идет в голос (lib/skan/golos.ts)
  const [insta, setInsta] = useState<Insta | null>(null)

  // ?from= читаем из адреса после загрузки: useSearchParams без Suspense ломает сборку страницы
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get('from')
    setFrom(f === 'tekst' || f === 'glavnaya' || f === 'nastroyki' ? f : null)
  }, [])

  useEffect(() => {
    let on = true
    fetch('/api/skan', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))
      .then(d => { if (on && d) setInsta({ vklyuchen: d.vklyuchen === true, gotov: !!d.skan?.rezultat, uchten: d.skan?.golos?.primeneno === true, idet: ['idet', 'razbor'].includes(d.skan?.status) }) })
      .catch(() => {})
    return () => { on = false }
  }, [])

  const loadHeard = useCallback(async () => {
    const d = await fetchHeard()
    if (d) { setHeard(d); setHeardErr(false) } else setHeardErr(true)
    return d
  }, [])

  const load = useCallback(async () => {
    setStatus('loading')
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.replace('/'); return }
    setUserId(user.id)
    const [{ data: p, error }] = await Promise.all([
      supabase.from('onboarding_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      loadHeard(),
    ])
    // ошибка чтения не равна «нет профиля»: не делаем вид, что ничего не настроено (баг 6)
    if (error) { console.warn('voice profile:', error.code || 'read'); setStatus('error'); return }
    if (!p) { router.replace('/onboarding/express'); return }
    const ex = readExtra(p)
    setPisat({
      manera: maneraIz(p.manera),
      profanity: p.profanity ?? null,
      matZvezdy: ex.zvezdy,
      intensity: p.intensity ?? null,
      address: p.reader_address ?? null,
      gender: p.author_gender === 'male' || p.author_gender === 'female' ? p.author_gender : null,
      // ?? 50, не || 50: ноль это валидный край «очень разговорно»
      tone: { tone_formal: p.tone_formal ?? 50, tone_serious: p.tone_serious ?? 50, tone_cautious: p.tone_cautious ?? 50 },
    })
    setFakty({
      disclosure: p.disclosure ?? null,
      stories: Array.isArray(p.story_bank) ? p.story_bank : [],
      position: p.position_text || '',
      character: p.character_text || '',
    })
    setStatus('ready')
  }, [router, loadHeard])
  useEffect(() => { load() }, [load])

  // подсветка «Что поменялось» на 2 секунды после обновления описания в этом заходе
  const flashT = useRef<ReturnType<typeof setTimeout> | null>(null)
  const podsvetit = () => {
    setFlash(true)
    if (flashT.current) clearTimeout(flashT.current)
    flashT.current = setTimeout(() => setFlash(false), 2000)
  }

  // После шага голос пересобирается на сервере в фоне (баг 4): опрашиваем описание раз в 20 с до 3 минут,
  // пока не сменится updatedAt. loud: описания не было и пересборка точно пойдет, блок А пишет «собирается».
  const heardRef = useRef(heard); heardRef.current = heard
  const poll = useRef<{ t: ReturnType<typeof setInterval> | null; loud: boolean }>({ t: null, loud: false })
  const stopPoll = () => { if (poll.current.t) clearInterval(poll.current.t); poll.current = { t: null, loud: false } }
  useEffect(() => () => { stopPoll(); if (flashT.current) clearTimeout(flashT.current) }, [])
  const zhdat = useCallback((loud: boolean) => {
    const was = poll.current.loud
    if (poll.current.t) clearInterval(poll.current.t)
    const prev = heardRef.current?.updatedAt ?? null
    const l = was || loud
    if (l) setSostoyanie('sobiraetsya')
    let n = 0
    poll.current = {
      loud: l,
      t: setInterval(async () => {
        n++
        const d = await fetchHeard()
        if (d && d.updatedAt !== prev) {
          stopPoll(); setHeard(d); setHeardErr(false); setSostoyanie('idle'); podsvetit()
          return
        }
        if (n >= POLL_RAZ) { const ll = poll.current.loud; stopPoll(); setSostoyanie(ll ? 'neObnovilos' : 'idle') }
      }, POLL_MS),
    }
  }, [])

  // Telegram и свои посты пересобирают голос сразу: обновить А и плавно к нему прокрутить
  const pereSobrano = useCallback(async () => {
    stopPoll()
    setSostoyanie('idle')
    const d = await loadHeard()
    if (d) podsvetit()
    document.getElementById('golos-a')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
  }, [loadHeard])

  // Разбор Instagram учтен, а описания нет (primenitGolos пишет слепок, но не описание, баг 2): один раз за сессию
  // пересобираем голос из накопленного, на это время А пишет «собирается по разбору Instagram»
  useEffect(() => {
    if (status !== 'ready' || !userId || !insta?.uchten || !heard || heard.summary) return
    const k = `psycont_golos_insta_${userId}`
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1') } catch { return }
    setSostoyanie('sobiraetsyaInsta')
    fetch('/api/voice-core', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(async r => { if (r.ok) { const d = await loadHeard(); if (d?.summary) podsvetit() } })
      .catch(() => {})
      .finally(() => setSostoyanie(s => (s === 'sobiraetsyaInsta' ? 'idle' : s)))
  }, [status, userId, insta, heard, loadHeard])

  // липкий блок «Как писать»: top 24 px, а если блок выше окна, отрицательный top, чтобы он доезжал до низа
  const pravo = useRef<HTMLDivElement>(null)
  const [stickyTop, setStickyTop] = useState(24)
  useEffect(() => {
    const el = pravo.current
    if (!el) return
    const calc = () => setStickyTop(Math.min(24, window.innerHeight - el.offsetHeight - 24))
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    window.addEventListener('resize', calc)
    return () => { ro.disconnect(); window.removeEventListener('resize', calc) }
  }, [status])

  const s = useShagi({ uid: userId, from, hasSummary: !!heard?.summary, hasCore: !!heard?.updatedAt, onZapisano: zhdat })

  const nazad = from === 'tekst'
    ? <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push('/dashboard/make'))} className={BACK}><ArrowLeft className="w-4 h-4" aria-hidden="true" />{GOLOS_T.nazadTekst}</button>
    : from === 'glavnaya'
      ? <button type="button" onClick={() => router.push('/dashboard/make')} className={BACK}><ArrowLeft className="w-4 h-4" aria-hidden="true" />{GOLOS_T.nazadGlavnaya}</button>
      : <button type="button" onClick={() => router.push('/dashboard/settings')} className={BACK}><ArrowLeft className="w-4 h-4" aria-hidden="true" />{GOLOS_T.nazadNastroyki}</button>

  return (
    <div className="max-w-[1104px] mx-auto px-4 sm:px-6 lg:px-12 pt-4 lg:pt-10 pb-6">
      {nazad}
      <h1 className="mt-2 text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold text-brand-text">{GOLOS_T.h1}</h1>
      <p className="mt-1 max-w-[680px] text-[15px] leading-[22px] text-brand-text-secondary">{GOLOS_T.podzag}</p>

      {status === 'loading' && (
        <div className="mt-5 lg:mt-7 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-6 lg:gap-x-10" aria-busy="true">
          <div className="space-y-6 min-w-0">
            <div className="h-48 rounded-[20px] bg-brand-soft-2 animate-pulse motion-reduce:animate-none" />
            <div className="h-56 rounded-[20px] bg-brand-soft-2 animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="hidden lg:block h-96 rounded-[20px] bg-brand-soft-2 animate-pulse motion-reduce:animate-none" />
        </div>
      )}

      {status === 'error' && (
        <div className={`mt-6 ${CARD} p-6 text-center`}>
          <p className="text-[16px] font-semibold text-brand-text">{GOLOS_T.oshibkaZag}</p>
          <button type="button" onClick={() => load()} className={`mt-4 min-h-11 px-5 rounded-xl border border-brand-border bg-brand-card text-[15px] font-semibold text-brand-text hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>{GOLOS_T.obnovit}</button>
        </div>
      )}

      {status === 'ready' && userId && pisat && fakty && (
        <>
          <div className="mt-5 lg:mt-7 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_auto_auto_1fr] gap-y-6 lg:gap-x-10 items-start">
            <div className="min-w-0 lg:max-w-[680px] lg:col-start-1 lg:row-start-1">
              <KakZvuchat heard={heard} heardErr={heardErr} onReload={() => { void loadHeard() }} sostoyanie={sostoyanie} flash={flash} insta={insta} />
            </div>
            <div className="min-w-0 lg:max-w-[680px] lg:col-start-1 lg:row-start-2">
              <SleduyushchiyShag s={s} from={from} />
            </div>
            {/* на компьютере ручки справа и не уезжают; если выше окна, липнут низом (stickyTop), без прокрутки внутри */}
            <div ref={pravo} style={{ top: stickyTop }} className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-5 lg:self-start lg:sticky">
              <KakPisat userId={userId} start={pisat} />
            </div>
            <div className="min-w-0 lg:max-w-[680px] lg:col-start-1 lg:row-start-3">
              <EshcheSposoby s={s} insta={insta} heard={heard} onPereSobrano={pereSobrano} />
            </div>
            <div className="min-w-0 lg:max-w-[680px] lg:col-start-1 lg:row-start-4">
              <Fakty userId={userId} start={fakty} />
            </div>
          </div>
          <p className="mt-8 text-[13px] leading-5 text-brand-muted text-center lg:text-left">{GOLOS_T.privatnost}</p>
          <ShagiSheet s={s} />
        </>
      )}
    </div>
  )
}

const BACK = `-ml-2 px-2 min-h-11 inline-flex items-center gap-2 rounded-xl text-[15px] text-brand-muted hover:text-brand-text cursor-pointer ${FOCUS}`
