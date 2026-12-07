'use client'

// Знакомство через блог (07.12, решения Арины; тексты copywriter-psycont, экран designer-psycont). Ник и согласие →
// «Это твой блог?» (только профиль) → разбор в фоне (опрос GET /api/skan) → короткий разбор с черновиком →
// «Чего ты ждешь от блога?» (выбирает сама, скан только подсвечивает) → анкета знакомства, где часть ответов уже
// отмечена по блогу (кладем их в sessionStorage анкеты), → первый текст на тему из разбора. Включается флагом
// SKAN_EMAILS (/api/me skan). Профиль уже есть: в кабинет, как у анкеты.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronLeft, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { track } from '@/lib/track'
import { EMPTY_KLIENTY, vybratGruppu } from '@/lib/anketa'
import { makeHref } from '@/lib/make-handoff'
import RazborBloga, { type RazborEkran, type Chernovik } from '@/components/skan/RazborBloga'

type Profil = { nik: string; imya: string; shapka: string; podpischiki: number; avatar?: string; postov?: number | null }
type Skan = {
  nik: string; status: 'profil' | 'idet' | 'razbor' | 'gotovo' | 'oshibka'; shag?: string; oshibka?: string
  profil?: Profil; etoYa?: number; rezultat?: RazborEkran & { imya?: string; podskazki?: { cel: { cel: string; gde: string }[] } }
  chernovik?: Chernovik; cel?: string[]; ostalos?: number
}
type Vid = 'nik' | 'ishchu' | 'eto' | 'oshibka' | 'zhdu' | 'razbor' | 'cel'

const ANKETA = 'psycont_onb_express'
const SKAN_TEMA = 'psycont_skan_pervyy'
const SHAGI: [string, string][] = [['rilsy', 'Смотрит твои ролики'], ['nadpisi', 'Читает надписи на обложках'], ['rech', 'Слушает, как ты говоришь'], ['razbor', 'Собирает разбор'], ['chernovik', 'Пишет первый текст твоим голосом']]
const CELI: [string, string][] = [['konsultacii', 'Клиенты на личные консультации'], ['gruppy', 'Набор в группы'], ['produkt', 'Свой продукт: курс, программа, книга, клуб'], ['besplatnoe', 'Подписчики на бесплатное: гайд, канал, бот'], ['delitsya', 'Делиться и быть на виду, без продаж']]
const OSHIBKI: Record<string, { tekst: string; snova?: string; anketa?: boolean }> = {
  ne_nayden: { tekst: 'Такой ник не находится. Проверь, нет ли лишней буквы или точки.', snova: 'Ввести ник еще раз' },
  plohoy_nik: { tekst: 'Такой ник не находится. Проверь, нет ли лишней буквы или точки.', snova: 'Ввести ник еще раз' },
  zakryt: { tekst: 'Профиль закрыт, а разобрать получится только открытый. Открой его на время разбора или пройди знакомство вопросами.', snova: 'Ввести ник еще раз', anketa: true },
  ogranichen: { tekst: 'У профиля стоит ограничение по возрасту, поэтому посты не видно. Его можно снять в настройках Instagram.', snova: 'Ввести ник еще раз', anketa: true },
  sboy: { tekst: 'Instagram сейчас не отвечает. Попробуй еще раз через пару минут.', snova: 'Попробовать еще раз', anketa: true },
  skan_sboy: { tekst: 'Instagram сейчас не отвечает. Попробуй еще раз через пару минут.', snova: 'Попробовать еще раз', anketa: true },
  net_klyucha: { tekst: 'Instagram сейчас не отвечает. Попробуй еще раз через пару минут.', anketa: true },
  limit: { tekst: 'На сегодня три попытки уже были. Завтра можно снова, а пока пройди знакомство вопросами.', anketa: true },
  skan_malo: { tekst: 'Публикаций пока мало, по ним не понять, как ты пишешь и говоришь. Давай познакомимся через вопросы.', anketa: true },
}

export default function OnboardingBlog() {
  const router = useRouter()
  const [vid, setVid] = useState<Vid | null>(null)
  const [nik, setNik] = useState('')
  const [soglasie, setSoglasie] = useState(false)
  const [profil, setProfil] = useState<Profil | null>(null)
  const [oshibka, setOshibka] = useState('')
  const [skan, setSkan] = useState<Skan | null>(null)
  const [cel, setCel] = useState<string[]>([])
  const [zanyat, setZanyat] = useState(false)
  const uid = useRef<string | null>(null)
  // профиль уже есть (разбор из кабинета): после разбора анкеты нет, голос сразу в профиль и первый текст
  const estProfil = useRef(false)
  const opros = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pokazat = useCallback((s: Skan | null) => {
    setSkan(s)
    if (!s) return
    if (s.status === 'oshibka') { setOshibka(s.oshibka || 'skan_sboy'); setVid('oshibka'); return }
    if (s.etoYa && (s.status === 'razbor' || s.status === 'gotovo') && s.rezultat) { setVid(v => (v === 'cel' ? 'cel' : 'razbor')); if (s.cel) setCel(s.cel); return }
    if (s.etoYa && s.status === 'idet') { setVid('zhdu'); return }
  }, [])

  const oprosit = useCallback(async () => {
    if (opros.current) clearTimeout(opros.current)
    try {
      const d = await fetch('/api/skan', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))
      const s: Skan | null = d?.skan || null
      pokazat(s)
      if (s && s.etoYa && (s.status === 'idet' || s.status === 'razbor')) opros.current = setTimeout(oprosit, 3000)
    } catch { opros.current = setTimeout(oprosit, 6000) }
  }, [pokazat])
  useEffect(() => () => { if (opros.current) clearTimeout(opros.current) }, [])

  // вход: сессия, флаг, профиль (есть: в кабинет), прошлый разбор (продолжить)
  useEffect(() => {
    let active = true
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active) return
      if (!user) { router.replace('/'); return }
      uid.current = user.id
      const me = await fetch('/api/me').then(r => (r.ok ? r.json() : null)).catch(() => null)
      if (!active) return
      if (me?.skan !== true) { router.replace('/onboarding/express'); return }
      const { data } = await supabase.from('onboarding_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
      estProfil.current = !!data
      track('skan_open')
      const d = await fetch('/api/skan', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      if (!active) return
      const s: Skan | null = d?.skan || null
      setVid('nik')
      if (s?.etoYa) { pokazat(s); if (s.status === 'idet' || s.status === 'razbor') oprosit() }
    })
    return () => { active = false }
  }, [router, pokazat, oprosit])

  const nayti = async () => {
    if (!nik.trim() || !soglasie || zanyat) return
    setZanyat(true); setVid('ishchu'); setOshibka('')
    try {
      const r = await fetch('/api/skan/profil', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nik, soglasie: true }) })
      const d = await r.json().catch(() => null)
      if (d?.profil) { setProfil(d.profil); setVid('eto') }
      else { setOshibka(d?.oshibka === 'idet' ? 'sboy' : d?.oshibka || 'sboy'); setVid('oshibka') }
    } catch { setOshibka('sboy'); setVid('oshibka') }
    setZanyat(false)
  }
  const etoYa = async () => {
    if (!profil || zanyat) return
    setZanyat(true)
    try {
      const r = await fetch('/api/skan/razbor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nik: profil.nik }) })
      if (r.ok) { setVid('zhdu'); oprosit() } else { setOshibka('sboy'); setVid('oshibka') }
    } catch { setOshibka('sboy'); setVid('oshibka') }
    setZanyat(false)
  }
  const bezRazbora = () => { track('razbor_bez'); router.push(estProfil.current ? '/dashboard' : '/onboarding/express') }

  // в анкету: имя, группы с темами, «ты/вы» и мат из разбора уже отмечены; первая тема и формат из разбора
  const vAnketu = async () => {
    if (zanyat) return
    setZanyat(true)
    await fetch('/api/skan/cel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cel }) }).catch(() => null)
    const r = skan?.rezultat
    if (estProfil.current) {
      await fetch('/api/skan/primenit', { method: 'POST' }).catch(() => null)
      const geroy = r?.razbor.geroy
      track('razbor_napisat', { gde: 'polnyy' })
      router.push(geroy ? makeHref({ topic: geroy.novayaTema.replace(/\.$/, ''), go: '1', ...(skan?.chernovik?.format ? { fkod: skan.chernovik.format } : {}) }) : '/dashboard/make')
      return
    }
    let g = { groups: [] as string[], topics: [] as string[] }
    for (const k of r?.razbor.gruppy || []) g = vybratGruppu(g.groups, g.topics, k)
    const a = {
      name: r?.imya || '', gender: null, approaches: [], klienty: { ...EMPTY_KLIENTY, groups: g.groups }, topics: g.topics, ownTopic: '', phrases: [], ownPhrase: '',
      tone: '', situation: 0, manera: [], address: r?.razbor.obrashchenie || null, mat: r?.razbor.mat ? 'light' : null, oSebe: null, semka: null,
    }
    try {
      sessionStorage.setItem(ANKETA, JSON.stringify({ uid: uid.current, a, step: 1, izBloga: true }))
      const geroy = r?.razbor.geroy
      if (geroy) sessionStorage.setItem(SKAN_TEMA, JSON.stringify({ uid: uid.current, tema: geroy.novayaTema.replace(/\.$/, ''), fkod: skan?.chernovik?.format || '' }))
    } catch {}
    track('razbor_napisat', { gde: 'onb' })
    router.push('/onboarding/express')
  }

  if (!vid) return <div className="min-h-dvh bg-brand-bg flex items-center justify-center"><Loader2 className="w-8 h-8 text-brand-accent animate-spin" aria-label="Загрузка" /></div>

  const knopka = 'w-full rounded-xl bg-brand-accent px-4 py-3.5 font-semibold text-white hover:bg-brand-accent-hover disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent'
  const vtorichnaya = 'w-full py-3 text-center font-semibold text-brand-accent underline underline-offset-2'

  return (
    <main className="min-h-dvh bg-brand-bg text-brand-text overflow-x-clip">
      <div className="mx-auto max-w-[720px] px-4 pt-4 pb-10">
        {(vid === 'nik' || vid === 'eto' || vid === 'oshibka') && (
          <button type="button" onClick={() => (vid === 'nik' ? router.push('/onboarding/express') : setVid('nik'))} className="mb-3 flex items-center gap-1 text-brand-muted" aria-label="Назад">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />Назад
          </button>
        )}

        {(vid === 'nik' || vid === 'ishchu') && (
          <section className="pt-6">
            <h1 className="text-[26px] leading-tight font-bold text-brand-accent">Как найти твой Instagram?</h1>
            <label htmlFor="skan-nik" className="sr-only">Ник в Instagram</label>
            <input id="skan-nik" value={nik} onChange={e => setNik(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') nayti() }}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="url" placeholder="@твой_ник" disabled={vid === 'ishchu'}
              className="mt-5 w-full rounded-xl border border-brand-border bg-brand-card px-4 py-3.5 text-[17px] focus:outline-none focus:ring-2 focus:ring-brand-accent" />
            <p className="mt-1.5 text-sm text-brand-muted">Подойдет ник с @ или ссылка на профиль</p>
            <label className="mt-5 flex items-start gap-3 text-[15px]">
              <input type="checkbox" checked={soglasie} onChange={e => setSoglasie(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-brand-accent" />
              <span>Разрешаю PsyCont посмотреть мои открытые посты и ролики, чтобы разобрать блог. <a href="/soglasie#blog" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Согласие на обработку</a></span>
            </label>
            <div className="mt-6">
              <button type="button" onClick={nayti} disabled={!nik.trim() || !soglasie || vid === 'ishchu'} className={knopka}>
                {vid === 'ishchu' ? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Ищу твой блог</span> : 'Найти мой блог'}
              </button>
              <button type="button" onClick={bezRazbora} className={vtorichnaya}>Блога в Instagram пока нет</button>
            </div>
          </section>
        )}

        {vid === 'eto' && profil && (
          <section className="pt-4">
            <h1 className="text-[26px] leading-tight font-bold text-brand-accent">Это твой блог?</h1>
            <div className="mt-5 rounded-[18px] border border-brand-border bg-brand-card p-[18px]">
              <div className="flex items-center gap-3">
                {profil.avatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={profil.avatar} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
                  : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-bold">{(profil.imya || profil.nik).slice(0, 1)}</div>}
                <div className="min-w-0"><div className="font-bold [overflow-wrap:anywhere]">{profil.imya || profil.nik}</div><div className="text-sm text-brand-muted">@{profil.nik} · {profil.podpischiki.toLocaleString('ru-RU')} подписчиков</div></div>
              </div>
              {profil.shapka && <p className="mt-3 whitespace-pre-line text-[15px] line-clamp-4">{profil.shapka}</p>}
            </div>
            <p className="mt-3 text-sm text-brand-muted">Разбор займет пару минут</p>
            <div className="mt-5">
              <button type="button" onClick={etoYa} disabled={zanyat} className={knopka}>Да, это я</button>
              <button type="button" onClick={() => { track('skan_ne_ya'); setProfil(null); setVid('nik') }} className={vtorichnaya}>Нет, другой ник</button>
            </div>
          </section>
        )}

        {vid === 'oshibka' && (
          <section className="pt-6">
            <p className="text-lg">{(OSHIBKI[oshibka] || OSHIBKI.sboy).tekst}</p>
            <div className="mt-6">
              {(OSHIBKI[oshibka] || OSHIBKI.sboy).snova && <button type="button" onClick={() => { setVid('nik'); setSkan(null) }} className={knopka}>{(OSHIBKI[oshibka] || OSHIBKI.sboy).snova}</button>}
              {(OSHIBKI[oshibka] || OSHIBKI.sboy).anketa && <button type="button" onClick={bezRazbora} className={(OSHIBKI[oshibka] || OSHIBKI.sboy).snova ? vtorichnaya : knopka}>Пройти знакомство вопросами</button>}
            </div>
          </section>
        )}

        {vid === 'zhdu' && (
          <section className="pt-8" aria-live="polite">
            <h1 className="text-[26px] leading-tight font-bold text-brand-accent">PsyCont разбирает твой блог</h1>
            <ol className="mt-6 space-y-3">
              {SHAGI.map(([k, t], i) => {
                const tek = SHAGI.findIndex(([x]) => x === (skan?.shag || 'rilsy'))
                const gotov = i < tek, idet = i === tek
                return (
                  <li key={k} className={`flex items-center gap-3 ${gotov || idet ? 'text-brand-text' : 'text-brand-muted'}`}>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${gotov ? 'bg-brand-accent border-brand-accent text-white' : 'border-brand-border bg-brand-card'}`}>
                      {gotov ? <Check className="h-4 w-4" aria-hidden="true" /> : idet ? <Loader2 className="h-4 w-4 animate-spin text-brand-accent" aria-hidden="true" /> : null}
                    </span>{t}
                  </li>
                )
              })}
            </ol>
            <p className="mt-8 text-sm text-brand-muted">Сидеть на этом экране не нужно. Разбор доделается сам и будет ждать тебя здесь.</p>
          </section>
        )}

        {vid === 'razbor' && skan?.rezultat && skan.profil && (
          <RazborBloga profil={skan.profil} r={skan.rezultat} chernovik={skan.chernovik} chernovikPishetsya={skan.status !== 'gotovo'}
            onNapisat={() => setVid('cel')} knopka="Дальше" />
        )}

        {vid === 'cel' && (
          <section className="pt-6">
            <h1 className="text-[26px] leading-tight font-bold text-brand-accent">Чего ты ждешь от блога?</h1>
            <p className="mt-1 text-brand-muted">Можно выбрать несколько</p>
            <div className="mt-5 flex flex-col gap-2.5">
              {CELI.map(([k, t]) => {
                const pod = skan?.rezultat?.podskazki?.cel.find(x => x.cel === k)
                const on = cel.includes(k)
                return (
                  <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 ${on ? 'border-brand-accent bg-brand-card' : 'border-brand-border bg-brand-card'}`}>
                    <input type="checkbox" checked={on} onChange={() => setCel(c => (on ? c.filter(x => x !== k) : [...c, k]))} className="mt-1 h-5 w-5 shrink-0 accent-brand-accent" />
                    <span>{t}{pod && <span className="block text-sm text-brand-muted">{k === 'konsultacii' && pod.gde === 'в шапке' ? 'В шапке у тебя запись на консультацию' : pod.gde === 'в шапке' ? 'Судя по шапке, это про тебя' : 'Судя по твоим постам, это про тебя'}</span>}</span>
                  </label>
                )
              })}
            </div>
            {!estProfil.current && <p className="mt-5 text-sm text-brand-muted">Осталась пара коротких вопросов. Что видно по блогу, уже отмечено, просто проверь.</p>}
            <div className="mt-3"><button type="button" onClick={vAnketu} disabled={zanyat} className={knopka}>{estProfil.current ? 'Написать первый текст' : 'Ответить на пару вопросов'}</button></div>
          </section>
        )}
      </div>
    </main>
  )
}
