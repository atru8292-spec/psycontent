'use client'

// Блок В экрана «Голос»: ручки «Как писать». Каждая сохраняется сразу в onboarding_profiles (те же колонки, что
// раньше): manera, profanity + mat_zvezdy, intensity, reader_address, author_gender, tone_formal/serious/cautious.
// «Кто тебя читает» (audience) по решению Арины 09.12 не выводим: род читателя генератор берет из знакомства. «Сохранено» у своей ручки на 2 секунды; не сохранилось: выбор откатывается.

import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { track } from '@/lib/track'
import { MANERY, MANERA_MAX } from '@/lib/manera'
import { TONE_POSITIONS, tonePosition, toneAxisState, type ToneAxis } from '@/lib/generation/tone'
import { GOLOS_T } from '@/lib/golos-teksty'
import { CARD, Chip, Choice, FOCUS, H2, HINT, HeadMark, MarkLine, useMark } from './ui'

const T = GOLOS_T.v
type Prof = 'no' | 'light' | 'free'
type Intens = 'calm' | 'live' | 'hot'
type Address = 'ty' | 'vy' | 'vy_devochki'
type Gender = 'female' | 'male'
export type KakPisatStart = {
  manera: string[]
  profanity: Prof | null
  matZvezdy: boolean | null
  intensity: Intens | null
  address: Address | null
  gender: Gender | null
  tone: Record<ToneAxis, number>
}

export default function KakPisat({ userId, start }: { userId: string; start: KakPisatStart }) {
  const [manera, setManera] = useState(start.manera)
  const [maneraLimit, setManeraLimit] = useState(false)
  const [profanity, setProfanity] = useState(start.profanity)
  const [matZvezdy, setMatZvezdy] = useState(start.matZvezdy)
  const [intensity, setIntensity] = useState(start.intensity)
  const [address, setAddress] = useState(start.address)
  const [gender, setGender] = useState(start.gender)
  const [tone, setTone] = useState(start.tone)
  const [tonOpen, setTonOpen] = useState(false)

  const [mManera, setMManera] = useMark()
  const [mMat, setMMat] = useMark()
  const [mEmo, setMEmo] = useMark()
  const [mAddr, setMAddr] = useMark()
  const [mRod, setMRod] = useMark()
  const [mTon, setMTon] = useMark()

  // одно событие на ручку за заход: ползунок дергают много раз подряд
  const tracked = useRef(new Set<string>())
  const nastroyka = (pole: string) => { if (!tracked.current.has(pole)) { tracked.current.add(pole); track('golos_nastroyka', { pole }) } }

  // запись одной ручки: при ошибке откат и строка у этой ручки
  // записи одной ручки идут по очереди (ревью 09.12: ползунок и быстрые нажатия ложились в базу не по порядку);
  // итог показывает только последнее нажатие
  const ochered = useRef<Record<string, Promise<unknown>>>({})
  const nomer = useRef<Record<string, number>>({})
  const sohranit = (patch: Record<string, unknown>, mark: (m: { kind: 'ok' | 'err'; text: string } | null) => void, otkat: () => void, pole: string) => {
    const n = (nomer.current[pole] || 0) + 1
    nomer.current[pole] = n
    mark(null)
    const p = (ochered.current[pole] || Promise.resolve()).then(async () => {
      const { error } = await supabase.from('onboarding_profiles').update(patch).eq('user_id', userId)
      if (nomer.current[pole] !== n) return
      if (error) { otkat(); mark({ kind: 'err', text: T.neSohranilos }); return }
      mark({ kind: 'ok', text: T.sohraneno })
      nastroyka(pole)
    }).catch(() => {})
    ochered.current[pole] = p
    return p
  }

  const toneProfile = { ...tone, profanity, intensity }
  const tonZnachenie = T.tonOsi.map(a => toneAxisState(a.key, toneProfile).word).filter(Boolean).join(', ') || T.tonSeredina

  return (
    <section aria-labelledby="golos-v-h" className={`${CARD} p-5 sm:p-6`}>
      <h2 id="golos-v-h" className={H2}>{T.zag}</h2>
      <p className={`mt-1 ${HINT}`}>{T.podzag}</p>

      <div className="mt-5 space-y-5">
        {/* манера, до двух */}
        <div>
          <HeadMark id="v-manera" mark={mManera}>{T.manera}</HeadMark>
          <p className={`mt-0.5 ${HINT}`}>{T.maneraHint}</p>
          <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-labelledby="v-manera">
            {MANERY.map(m => {
              const on = manera.includes(m.kod)
              const off = !on && manera.length >= MANERA_MAX
              return (
                <Chip key={m.kod} on={on} off={off} onClick={() => {
                  if (off) { setManeraLimit(true); return }
                  setManeraLimit(false)
                  const prev = manera
                  const next = on ? manera.filter(k => k !== m.kod) : [...manera, m.kod]
                  setManera(next)
                  void sohranit({ manera: next }, setMManera, () => setManera(prev), 'manera')
                }}>{m.imya}</Chip>
              )
            })}
          </div>
          <p className="mt-2 text-[14px] leading-5 text-brand-text-secondary" role="status">
            {maneraLimit ? T.maneraLimit : manera.length ? MANERY.filter(m => manera.includes(m.kod)).map(m => <span key={m.kod} className="block">{m.imya}: «{m.primer}»</span>) : ''}
          </p>
        </div>

        {/* мат: звездочки задает сам выбор (Иногда со звездочками, Да без), как в знакомстве */}
        <div>
          <HeadMark mark={mMat}>{T.mat}</HeadMark>
          <p className={`mt-0.5 ${HINT}`}>{T.matHint}</p>
          <div className="mt-2.5">
            <Choice value={profanity} options={T.matVarianty} label={T.mat} onChange={v => {
              const prev = { p: profanity, z: matZvezdy }
              const z = v === 'light' ? true : v === 'free' ? false : null
              setProfanity(v); setMatZvezdy(z)
              void sohranit({ profanity: v, mat_zvezdy: z }, setMMat, () => { setProfanity(prev.p); setMatZvezdy(prev.z) }, 'mat')
            }} />
          </div>
          <p className="mt-2 text-[14px] leading-5 text-brand-text-secondary">
            {profanity === 'no' ? T.matNo : profanity === 'light' || profanity === 'free' ? ((matZvezdy ?? profanity === 'light') ? T.matZvezdy : T.matBezZvezd) : T.matPusto}
          </p>
        </div>

        <div>
          <HeadMark mark={mEmo}>{T.emocii}</HeadMark>
          <div className="mt-2.5">
            <Choice value={intensity} options={T.emociiVarianty} label={T.emocii} onChange={v => {
              const prev = intensity
              setIntensity(v)
              void sohranit({ intensity: v }, setMEmo, () => setIntensity(prev), 'emocii')
            }} />
          </div>
          <p className="mt-2 text-[14px] leading-5 text-brand-text-secondary">{intensity ? T.emociiPro[intensity] : T.emociiPro.pusto}</p>
        </div>

        <div>
          <HeadMark mark={mAddr}>{T.obrashchenie}</HeadMark>
          <div className="mt-2.5">
            <Choice value={address} options={T.obrashchenieVarianty} label={T.obrashchenie} onChange={v => {
              const prev = address
              setAddress(v)
              void sohranit({ reader_address: v }, setMAddr, () => setAddress(prev), 'obrashchenie')
            }} />
          </div>
        </div>

        <div>
          <HeadMark mark={mRod}>{T.rod}</HeadMark>
          <div className="mt-2.5">
            <Choice value={gender} options={T.rodVarianty} label={T.rod} onChange={v => {
              const prev = gender
              setGender(v)
              void sohranit({ author_gender: v }, setMRod, () => setGender(prev), 'rod')
            }} />
          </div>
          {!gender && <p className="mt-2 text-[14px] leading-5 text-brand-text-secondary">{T.rodPusto}</p>}
        </div>

        {/* тон свернут: это тонкая настройка, значение видно справа */}
        <div className="border-t border-brand-border pt-2">
          <button type="button" onClick={() => setTonOpen(o => !o)} aria-expanded={tonOpen} aria-controls="v-ton"
            className={`w-full min-h-11 flex items-center gap-3 text-left cursor-pointer rounded-xl ${FOCUS}`}>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-brand-text">{T.ton}</span>
              <span className="block text-[14px] leading-5 text-brand-muted">{tonZnachenie}</span>
            </span>
            <ChevronDown aria-hidden="true" className={`shrink-0 w-5 h-5 text-brand-muted transition-transform motion-reduce:transition-none ${tonOpen ? 'rotate-180' : ''}`} />
          </button>
          {tonOpen && (
            <div id="v-ton" className="mt-2">
              <ToneSteps tone={tone} profanity={profanity} intensity={intensity} onChange={(axis, v) => {
                const prev = tone[axis]
                setTone(t => ({ ...t, [axis]: v }))
                void sohranit({ [axis]: v }, setMTon, () => setTone(t => ({ ...t, [axis]: prev })), 'ton')
              }} />
              <MarkLine mark={mTon} className="block mt-2" />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

// Ползунки тона: 7 позиций (три ступени в каждую сторону и середина), как их видит модель (lib/generation/tone.ts).
// Строка «посередине» одна над тремя; под ползунком подпись, только если он сдвинут или его перебивают мат и эмоции.
function ToneSteps({ tone, profanity, intensity, onChange }: {
  tone: Record<ToneAxis, number>
  profanity: string | null
  intensity: string | null
  onChange: (axis: ToneAxis, v: number) => void
}) {
  const profile = { ...tone, profanity, intensity }
  return (
    <div className="space-y-4">
      <p className={HINT}>{T.tonPodskazka}</p>
      {T.tonOsi.map(ax => {
        const pos = tonePosition(tone[ax.key])
        const st = toneAxisState(ax.key, profile)
        const podpis = st.overriddenBy === 'intensity' && st.word ? T.tonSpokoyno(st.word)
          : st.overriddenBy === 'intensity' ? T.tonEmocii(ax.key === 'tone_cautious' ? 'прямее' : 'разговорнее')
            : st.overriddenBy === 'profanity' ? T.tonMat
              : st.word ? T.tonV(st.word) : ''
        return (
          <div key={ax.key}>
            <div className="flex justify-between text-[13px] font-medium mb-1">
              <span className={pos < 3 ? 'text-brand-text font-semibold' : 'text-brand-muted'}>{ax.left}</span>
              <span className={pos > 3 ? 'text-brand-text font-semibold' : 'text-brand-muted'}>{ax.right}</span>
            </div>
            <input type="range" min={0} max={6} step={1} value={pos}
              onChange={e => onChange(ax.key, TONE_POSITIONS[Number(e.target.value)])}
              aria-label={`${ax.left} или ${ax.right}`} aria-valuetext={st.word || T.tonSeredina}
              className="w-full h-11 cursor-pointer" style={{ accentColor: 'var(--color-brand-accent)' }} />
            <div className="-mt-3 mb-1 flex justify-between px-[7px]" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6].map(i => <span key={i} className={`rounded-full ${i === 3 ? 'w-2 h-2' : 'w-1 h-1'} ${i === pos ? 'bg-brand-accent' : 'bg-brand-border'}`} />)}
            </div>
            {podpis && <p className="text-[13px] leading-5 text-brand-muted">{podpis}</p>}
          </div>
        )
      })}
    </div>
  )
}
