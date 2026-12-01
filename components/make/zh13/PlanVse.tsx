'use client'
// «Весь план» (контент-план v2, 01.12): очередь тем списком и ритм. План собирает код, тут только смотреть,
// выбрать тему для «Написать» и поменять, сколько текстов в неделю. Дат нет: очередь ждет.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import { imyaNaEkrane, sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { PLAN_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

export const PLAN_SLOT_KEY = 'psy_plan_slot'

export default function PlanVse({ plan, onReload }: { plan: PlanDannye; onReload: () => void }) {
  const router = useRouter()
  const [ritm, setRitm] = useState(plan.ritm)
  const [busy, setBusy] = useState(false)
  useEffect(() => setRitm(plan.ritm), [plan.ritm])

  const vybratRitm = async (v: 1 | 2 | 4) => {
    if (busy || v === ritm) return
    setBusy(true); setRitm(v)
    track('plan_ritm', { v })
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'ritm', v }) }).catch(() => null)
    setBusy(false)
    if (!r || !r.ok) setRitm(plan.ritm); else onReload()
  }
  const napisat = (s: PlanSlot) => {
    try { sessionStorage.setItem(PLAN_SLOT_KEY, s.id) } catch {}
    router.push('/dashboard/make')
  }

  return (
    <div className="px-4 pt-3 lg:px-12 lg:pt-11 pb-8 xl:max-w-[752px]">
      <h1 className="text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">План</h1>
      <Squiggle variant={0} width="90px" />

      <section className="mt-5" aria-labelledby="plan-ritm">
        <h2 id="plan-ritm" className="text-[17px] font-semibold text-brand-text">{PLAN_T.ritmZag}</h2>
        <div role="radiogroup" aria-labelledby="plan-ritm" className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {PLAN_T.ritm.map(r => (
            <button key={r.v} type="button" role="radio" aria-checked={ritm === r.v} onClick={() => vybratRitm(r.v)} disabled={busy}
              className={`min-h-[56px] rounded-2xl border-[1.5px] px-3 py-2 text-left cursor-pointer transition ${ritm === r.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border hover:border-brand-accent/40'}`}>
              <span className="block text-[16px] leading-5 font-semibold text-brand-text">{r.imya}</span>
              <span className="mt-0.5 block text-[14px] leading-[19px] text-brand-muted">{r.pod}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[13px] text-brand-muted">{busy ? <Loader2 className="inline w-3.5 h-3.5 animate-spin" /> : PLAN_T.ritmPod}</p>
      </section>

      {plan.nezabran && (
        <div className="mt-6 rounded-2xl bg-brand-card border border-brand-border p-4">
          <p className="text-[13px] text-brand-muted">{PLAN_T.nezabranMetka}</p>
          <p className="mt-1 text-[16px] leading-[22px] font-semibold text-brand-text">{sZaglavnoy(plan.nezabran.stroka)}</p>
          <Link href={`/dashboard/make?post=${encodeURIComponent(plan.nezabran.postId)}`} className="mt-2 inline-flex h-11 items-center font-semibold text-brand-accent">{PLAN_T.otkryt}</Link>
        </div>
      )}

      <ol className="mt-6 divide-y divide-brand-border">
        {plan.vse.map((s, i) => (
          <li key={s.id} className="py-3 flex items-start gap-3 min-w-0">
            <span className="w-6 shrink-0 text-[14px] leading-[22px] text-brand-muted tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-[22px] text-brand-text break-words">{sZaglavnoy(s.stroka)}</p>
              <p className="mt-0.5 text-[13px] text-brand-muted">{imyaNaEkrane(s.kod)}{s.metka ? ` · ${PLAN_T.metki[s.metka]}` : ''}</p>
            </div>
            <button type="button" onClick={() => napisat(s)} className="shrink-0 h-11 px-3 font-semibold text-brand-accent cursor-pointer">Написать</button>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[13px] text-brand-muted">{PLAN_T.podozhdet}</p>
    </div>
  )
}
