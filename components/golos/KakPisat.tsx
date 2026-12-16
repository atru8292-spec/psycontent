'use client'

// Блок «Как писать» экрана «Голос» (16.12, по выбору Арины): род, обращение, три ползунка, мат. Каждая ручка сохраняется сразу.
// Пример не висит на экране, а всплывает под нажатой ручкой: что это значит и фраза; сам пропадает или по нажатию мимо.
// Ползунки пишут tone_* и манеру вместе (lib/polzunki.ts). Если голос уже описан, блок свернут в одну строку.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { track } from '@/lib/track'
import { polozhenieIz, sdvinut, type Os, type Ton } from '@/lib/polzunki'
import { GOLOS_T } from '@/lib/golos-teksty'
import { CARD, Chip, FOCUS, H2, HeadMark, useMark } from './ui'

const T = GOLOS_T.v
type Prof = 'no' | 'light' | 'free'
type Address = 'ty' | 'vy' | 'vy_devochki'
type Gender = 'female' | 'male'
export type KakPisatStart = { ton: Ton; profanity: Prof | null; address: Address | null; gender: Gender | null }
type Primer = { gde: string; znachit: string; fraza: string; x: number }
const PRIMER_MS = 6000

export default function KakPisat({ userId, start, svernut: svernutProp }: { userId: string; start: KakPisatStart; svernut: boolean }) {
  const [ton, setTon] = useState(start.ton)
  const x = polozhenieIz(ton)
  const [profanity, setProfanity] = useState(start.profanity)
  const [address, setAddress] = useState(start.address)
  const [gender, setGender] = useState(start.gender)
  const [otkryt, setOtkryt] = useState<boolean | null>(null) // null: не трогали, решает svernut
  const [svernut] = useState(svernutProp) // как открылся экран: описание может прийти позже, блок под рукой не сворачиваем
  const open = otkryt ?? !svernut

  const [mMat, setMMat] = useMark()
  const [mAddr, setMAddr] = useMark()
  const [mRod, setMRod] = useMark()
  const [mTon, setMTon] = useMark()

  // всплывающий пример: один на блок
  const [primer, setPrimer] = useState<Primer | null>(null)
  const t = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pokazat = (p: Primer) => {
    setPrimer(p)
    if (t.current) clearTimeout(t.current)
    t.current = setTimeout(() => setPrimer(null), PRIMER_MS)
  }
  useEffect(() => () => { if (t.current) clearTimeout(t.current) }, [])
  useEffect(() => {
    if (!primer) return
    const mimo = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('[data-ruchka]')) setPrimer(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPrimer(null) }
    document.addEventListener('pointerdown', mimo); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', mimo); document.removeEventListener('keydown', esc) }
  }, [primer])

  // одно событие на ручку за заход: ползунок двигают много раз подряд
  const tracked = useRef(new Set<string>())
  const nastroyka = (pole: string) => { if (!tracked.current.has(pole)) { tracked.current.add(pole); track('golos_nastroyka', { pole }) } }

  // Записи одной ручки идут по очереди, итог показывает только последнее нажатие. Не сохранилось: возвращаем то, что точно
  // лежит в базе (vBaze обновляется после каждой удачной записи, даже если за ней уже нажали еще раз)
  const vBaze = useRef({ ton: start.ton, profanity: start.profanity, address: start.address, gender: start.gender })
  const ochered = useRef<Record<string, Promise<unknown>>>({})
  const nomer = useRef<Record<string, number>>({})
  const sohranit = (pole: string, patch: Record<string, unknown>, legla: Partial<typeof vBaze.current>, mark: (m: { kind: 'ok' | 'err'; text: string } | null) => void) => {
    const n = (nomer.current[pole] || 0) + 1
    nomer.current[pole] = n
    mark(null)
    ochered.current[pole] = (ochered.current[pole] || Promise.resolve()).then(async () => {
      const { error } = await supabase.from('onboarding_profiles').update(patch).eq('user_id', userId)
      if (!error) vBaze.current = { ...vBaze.current, ...legla }
      if (nomer.current[pole] !== n) return
      if (error) {
        const b = vBaze.current
        if ('ton' in legla) setTon(b.ton)
        if ('profanity' in legla) setProfanity(b.profanity)
        if ('address' in legla) setAddress(b.address)
        if ('gender' in legla) setGender(b.gender)
        mark({ kind: 'err', text: T.neSohranilos }); return
      }
      mark({ kind: 'ok', text: T.sohraneno })
      nastroyka(pole)
    }).catch(() => {})
  }
  // фраза говорит с читателем так, как выбрано выше: на ты или на вы
  const frazaDlya = (p: { fraza: string; vy?: string }) => (p.vy && address && address !== 'ty' ? p.vy : p.fraza)
  const dvinut = (os: Os, v: 0 | 1 | 2, p: { znachit: string; fraza: string; vy?: string }) => {
    const next = sdvinut(ton, os, v)
    setTon(next)
    pokazat({ gde: os, znachit: p.znachit, fraza: frazaDlya(p), x: v })
    // «Эмоции» с экрана убраны: старый выбор сбрасываем, иначе невидимая настройка спорит с ползунком
    sohranit('ton', { ...next, intensity: null }, { ton: next }, setMTon)
  }

  const vybor = <V extends string>(id: string, sejchas: V | null, opts: readonly { v: V; label: string; znachit: string; fraza: string; vy?: string }[], label: string, onPick: (v: V) => void, vsegda = false) => (
    <div className="mt-2.5 relative" data-ruchka>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {opts.map((o, i) => <Chip key={o.v} on={sejchas === o.v} onClick={() => { pokazat({ gde: id, znachit: o.znachit, fraza: frazaDlya(o), x: i }); if (vsegda || sejchas !== o.v) onPick(o.v) }}>{o.label}</Chip>)}
      </div>
      {primer?.gde === id && <Podskazka p={primer} zakryt={() => setPrimer(null)} />}
    </div>
  )

  const levo = (o: (typeof T.osi)[number]) => ('leftM' in o && gender === 'male' ? o.leftM : o.left)
  const slova = T.osi.map(o => (o.os === 'spec' && x.spec === 0 && gender === 'male' ? T.slovoM : T.slova[o.os][x[o.os]])).filter(Boolean)
  const kratko = [...(slova.length ? slova : [T.rovno]), address === 'ty' ? T.naTy : address ? T.naVy : '', T.matKratko[profanity || 'no']].filter(Boolean).join(', ')

  return (
    <section aria-labelledby="golos-v-h" className={`${CARD} p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="golos-v-h" className={`${H2} min-w-0`}>{T.zag}</h2>
        {svernut && (
          <button type="button" aria-expanded={open} aria-controls={open ? 'golos-v-b' : undefined} onClick={() => { setPrimer(null); setOtkryt(!open) }}
            className={`shrink-0 -my-2 -mr-2 px-2 min-h-11 rounded-xl text-[15px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>{open ? T.svernut : T.izmenit}</button>
        )}
      </div>
      {!open && <p className="mt-1 text-[16px] leading-6 text-brand-text first-letter:uppercase">{kratko}</p>}

      {open && (
        <div id="golos-v-b" className="mt-4 space-y-5">
          <div>
            <HeadMark mark={mRod}>{T.rod}</HeadMark>
            {vybor('rod', gender, T.rodVarianty, T.rod, v => { setGender(v); sohranit('rod', { author_gender: v }, { gender: v }, setMRod) })}
          </div>
          <div>
            <HeadMark mark={mAddr}>{T.obrashchenie}</HeadMark>
            {/* «На вы, иногда «девочки»» больше не предлагаем, у кого выбрано, остается как есть */}
            {vybor('obrashchenie', address === 'vy_devochki' ? 'vy' : address, T.obrashchenieVarianty, T.obrashchenie, v => { setAddress(v); sohranit('obrashchenie', { reader_address: v }, { address: v }, setMAddr) })}
          </div>
          <div>
            <HeadMark mark={mTon}>{T.ton}</HeadMark>
            <div className="mt-2 space-y-3">
              {T.osi.map(o => (
                <div key={o.os} className="relative" data-ruchka>
                  <div className="flex justify-between gap-3 text-[15px]">
                    <span className={x[o.os] === 0 ? 'font-semibold text-brand-text' : 'text-brand-text-secondary'}>{levo(o)}</span>
                    <span className={x[o.os] === 2 ? 'font-semibold text-brand-text' : 'text-brand-text-secondary'}>{o.right}</span>
                  </div>
                  <input type="range" min={0} max={2} step={1} value={x[o.os]} aria-label={`${levo(o)} или ${o.right}`} aria-valuetext={o.primery[x[o.os]].znachit}
                    onChange={e => { const v = Number(e.target.value) as 0 | 1 | 2; dvinut(o.os, v, o.primery[v]) }}
                    onClick={() => pokazat({ gde: o.os, znachit: o.primery[x[o.os]].znachit, fraza: frazaDlya(o.primery[x[o.os]]), x: x[o.os] })}
                    className="block w-full h-11 cursor-pointer" style={{ accentColor: 'var(--color-brand-accent)' }} />
                  {primer?.gde === o.os && <Podskazka p={primer} polzunok zakryt={() => setPrimer(null)} />}
                </div>
              ))}
            </div>
          </div>
          <div>
            <HeadMark mark={mMat}>{T.mat}</HeadMark>
            {/* звездочки задает сам выбор; пишем и по нажатию на выбранное: у старых профилей звездочки могли стоять иначе */}
            {vybor('mat', profanity, T.matVarianty, T.mat, v => { setProfanity(v); sohranit('mat', { profanity: v, mat_zvezdy: v === 'light' ? true : v === 'free' ? false : null }, { profanity: v }, setMMat) }, true)}
          </div>
        </div>
      )}
      <p role="status" aria-live="polite" className="sr-only">{primer ? `${primer.znachit}. ${primer.fraza}` : ''}</p>
    </section>
  )
}

// Подсказка под ручкой: фраза про одно и то же, «ты устала», ниже коротко, что это значит. Небольшая, бледно-сиреневая, без выделений (Арина 16.12).
// Хвостик смотрит на бегунок или нажатую кнопку. Нажатие закрывает ее, а не уходит насквозь на соседний ползунок.
// Вслух ее читает постоянная строка в блоке
const SHIRINA = 270, BEGUNOK = 8 // половина бегунка: у краев он не доходит до конца полосы
function Podskazka({ p, polzunok, zakryt }: { p: Primer; polzunok?: boolean; zakryt: () => void }) {
  const ref = useRef<HTMLDivElement>(null), hvost = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current, r = el?.parentElement
    if (!el || !r) return
    el.style.left = '0px'; el.style.maxWidth = `${Math.min(SHIRINA, r.clientWidth)}px`
    const W = r.clientWidth, w = el.offsetWidth, kn = r.querySelectorAll('button')[p.x] as HTMLElement | undefined
    const gde = polzunok ? BEGUNOK + (W - 2 * BEGUNOK) * p.x / 2 : kn ? kn.offsetLeft + kn.offsetWidth / 2 : w / 2
    const left = Math.max(0, Math.min(W - w, gde - w / 2))
    el.style.left = `${left}px`
    if (hvost.current) hvost.current.style.left = `${Math.max(20, Math.min(w - 20, gde - left))}px`
  }, [p, polzunok])
  return (
    <div ref={ref} aria-hidden="true" onClick={zakryt} className={`absolute z-30 top-full ${polzunok ? '-mt-1' : 'mt-3'} w-max rounded-xl border border-brand-border-soft bg-brand-soft px-3 py-2 shadow-md cursor-pointer`}>
      <span ref={hvost} className="absolute -top-[6px] -ml-[5px] h-2.5 w-2.5 rotate-45 border-l border-t border-brand-border-soft bg-brand-soft" />
      <p className="text-[15px] leading-5 text-brand-text">{p.fraza}</p>
      <p className="mt-0.5 text-[13px] leading-[18px] text-brand-text-secondary">{p.znachit}</p>
    </div>
  )
}
