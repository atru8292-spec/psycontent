'use client'

// Блок «Как писать» экрана «Голос» (16.12, по выбору Арины): род, обращение, три ползунка, мат. Каждая ручка сохраняется сразу.
// Пример не висит на экране, а всплывает под нажатой ручкой: что это значит и фраза; сам пропадает или по нажатию мимо.
// Ползунки пишут tone_* и манеру вместе (lib/polzunki.ts). Если голос уже описан, блок свернут в одну строку.

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { track } from '@/lib/track'
import { izPolozheniya, type Os, type Polozhenie } from '@/lib/polzunki'
import { GOLOS_T } from '@/lib/golos-teksty'
import { CARD, Chip, FOCUS, H2, HeadMark, MarkLine, useMark } from './ui'

const T = GOLOS_T.v
type Prof = 'no' | 'light' | 'free'
type Address = 'ty' | 'vy' | 'vy_devochki'
type Gender = 'female' | 'male'
export type KakPisatStart = { polozhenie: Polozhenie; profanity: Prof | null; address: Address | null; gender: Gender | null }
type Primer = { gde: string; znachit: string; fraza: string; x: number }
const PRIMER_MS = 5000

export default function KakPisat({ userId, start, svernut: svernutProp }: { userId: string; start: KakPisatStart; svernut: boolean }) {
  const [x, setX] = useState(start.polozhenie)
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

  // записи одной ручки идут по очереди, итог показывает только последнее нажатие; не сохранилось: выбор откатывается
  const ochered = useRef<Record<string, Promise<unknown>>>({})
  const nomer = useRef<Record<string, number>>({})
  const sohranit = (patch: Record<string, unknown>, mark: (m: { kind: 'ok' | 'err'; text: string } | null) => void, otkat: () => void, pole: string) => {
    const n = (nomer.current[pole] || 0) + 1
    nomer.current[pole] = n
    mark(null)
    ochered.current[pole] = (ochered.current[pole] || Promise.resolve()).then(async () => {
      const { error } = await supabase.from('onboarding_profiles').update(patch).eq('user_id', userId)
      if (nomer.current[pole] !== n) return
      if (error) { otkat(); mark({ kind: 'err', text: T.neSohranilos }); return }
      mark({ kind: 'ok', text: T.sohraneno })
      nastroyka(pole)
    }).catch(() => {})
  }
  // к чему откатывать: последнее, что точно легло в базу (а не промежуточное положение ползунка)
  const vBaze = useRef(start.polozhenie)
  const dvinut = (os: Os, v: 0 | 1 | 2, p: { znachit: string; fraza: string }) => {
    const next = { ...x, [os]: v }
    setX(next)
    pokazat({ gde: os, ...p, x: v })
    const bylo = vBaze.current
    sohranit(izPolozheniya(next), m => { if (m?.kind === 'ok') vBaze.current = next; setMTon(m) }, () => setX(bylo), 'ton')
  }

  const vybor = <V extends string>(id: string, sejchas: V | null, opts: readonly { v: V; label: string; znachit: string; fraza: string }[], label: string, onPick: (v: V) => void) => (
    <div className="mt-2.5 relative" data-ruchka>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {opts.map((o, i) => <Chip key={o.v} on={sejchas === o.v} onClick={() => { pokazat({ gde: id, znachit: o.znachit, fraza: o.fraza, x: i }); if (sejchas !== o.v) onPick(o.v) }}>{o.label}</Chip>)}
      </div>
      {primer?.gde === id && <Podskazka p={primer} />}
    </div>
  )

  const slova = T.osi.map(o => T.slova[o.os][x[o.os]]).filter(Boolean)
  const kratko = [...(slova.length ? slova : [T.rovno]), address === 'ty' ? T.naTy : address ? T.naVy : '', T.matKratko[profanity || 'no']].filter(Boolean).join(', ')

  return (
    <section aria-labelledby="golos-v-h" className={`${CARD} p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="golos-v-h" className={`${H2} min-w-0`}>{T.zag}</h2>
        {svernut && (
          <button type="button" aria-expanded={open} aria-controls="golos-v-b" onClick={() => { setPrimer(null); setOtkryt(!open) }}
            className={`shrink-0 -my-2 -mr-2 px-2 min-h-11 rounded-xl text-[15px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer ${FOCUS}`}>{open ? T.svernut : T.izmenit}</button>
        )}
      </div>
      {!open && <p className="mt-1 text-[16px] leading-6 text-brand-text first-letter:uppercase">{kratko}</p>}

      {open && (
        <div id="golos-v-b" className="mt-4 space-y-5">
          <div>
            <HeadMark mark={mRod}>{T.rod}</HeadMark>
            {vybor('rod', gender, T.rodVarianty, T.rod, v => { const b = gender; setGender(v); sohranit({ author_gender: v }, setMRod, () => setGender(b), 'rod') })}
          </div>
          <div>
            <HeadMark mark={mAddr}>{T.obrashchenie}</HeadMark>
            {/* «На вы, иногда «девочки»» больше не предлагаем, у кого выбрано, остается как есть */}
            {vybor('obrashchenie', address === 'vy_devochki' ? 'vy' : address, T.obrashchenieVarianty, T.obrashchenie, v => { const b = address; setAddress(v); sohranit({ reader_address: v }, setMAddr, () => setAddress(b), 'obrashchenie') })}
          </div>
          <div>
            <HeadMark mark={mTon}>{T.ton}</HeadMark>
            <div className="mt-2 space-y-3">
              {T.osi.map(o => (
                <div key={o.os} className="relative" data-ruchka>
                  <div className="flex justify-between gap-3 text-[15px]">
                    <span className={x[o.os] === 0 ? 'font-semibold text-brand-text' : 'text-brand-text-secondary'}>{o.left}</span>
                    <span className={x[o.os] === 2 ? 'font-semibold text-brand-text' : 'text-brand-text-secondary'}>{o.right}</span>
                  </div>
                  <input type="range" min={0} max={2} step={1} value={x[o.os]} aria-label={`${o.left} или ${o.right}`} aria-valuetext={o.primery[x[o.os]].znachit}
                    onChange={e => { const v = Number(e.target.value) as 0 | 1 | 2; dvinut(o.os, v, o.primery[v]) }}
                    onClick={() => pokazat({ gde: o.os, ...o.primery[x[o.os]], x: x[o.os] })}
                    className="block w-full h-11 cursor-pointer" style={{ accentColor: 'var(--color-brand-accent)' }} />
                  {primer?.gde === o.os && <Podskazka p={primer} polzunok />}
                </div>
              ))}
            </div>
          </div>
          <div>
            <HeadMark mark={mMat}>{T.mat}</HeadMark>
            {vybor('mat', profanity, T.matVarianty, T.mat, v => { const b = profanity; setProfanity(v); sohranit({ profanity: v, mat_zvezdy: v === 'light' ? true : v === 'free' ? false : null }, setMMat, () => setProfanity(b), 'mat') })}
          </div>
        </div>
      )}
      {!open && <MarkLine mark={mTon} />}
    </section>
  )
}

// Подсказка под ручкой: темная, чтобы отличалась от карточек. У ползунка встает к тому краю, где бегунок
function Podskazka({ p, polzunok }: { p: Primer; polzunok?: boolean }) {
  const mesto = polzunok ? (p.x === 0 ? 'left-0' : p.x === 2 ? 'right-0' : 'left-1/2 -translate-x-1/2') : 'left-0'
  return (
    <div role="status" aria-live="polite" className={`absolute z-30 top-full ${polzunok ? '-mt-1' : 'mt-2'} ${mesto} w-max max-w-[min(300px,100%)] rounded-2xl bg-brand-text px-4 py-3 text-white shadow-lg pointer-events-none`}>
      <p className="text-[15px] leading-5 font-semibold">{p.znachit}</p>
      <p className="mt-1 text-[15px] leading-[21px] text-brand-on-dark">«{p.fraza}»</p>
    </div>
  )
}
