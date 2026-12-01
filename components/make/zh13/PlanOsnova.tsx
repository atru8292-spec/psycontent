'use client'
// Карточки «Основы блога» на «Написать» (контент-план v3, 01.12): «Для кого твой блог?» вместо «Сегодня» после первого
// взятого текста (с «Позже», не больше двух показов) и предложение рубрики под «Сегодня» после трех текстов на боль.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BTN_P } from './knopki'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'

const SHADOW = 'shadow-[0_1px_2px_rgba(59,42,34,.05)]'
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
const post = (body: Record<string, unknown>) =>
  fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)

export function BolKartochka({ onPozzhe }: { onPozzhe: () => void }) {
  const [zanyat, setZanyat] = useState(false)
  useEffect(() => { track('bol_card_shown') }, [])
  return (
    <section className={`mt-4 lg:mt-5 rounded-[20px] bg-brand-card ${SHADOW} p-4 lg:p-5`} aria-labelledby="bol-zag">
      <p className="text-[13px] leading-5 text-brand-muted">{OSNOVA_T.kartMetka}</p>
      <h2 id="bol-zag" className="mt-1.5 text-[20px] leading-[26px] font-semibold text-brand-text">{OSNOVA_T.kartZag}</h2>
      <p className="mt-2 text-[15px] leading-[22px] text-brand-text-secondary">{OSNOVA_T.kartTekst}</p>
      <Link href="/dashboard/osnova?iz=segodnya" className={`mt-4 w-full lg:w-auto ${BTN_P} lg:px-7`}>{OSNOVA_T.kartVybrat}</Link>
      <div className="mt-1">
        <button type="button" disabled={zanyat} onClick={async () => { setZanyat(true); await post({ action: 'bol_later' }); onPozzhe() /* «Позже» прячет карточку и при сбое записи: на этот заход ее намерение важнее */ }} className={TIHO}>{OSNOVA_T.kartPozzhe}</button>
      </div>
    </section>
  )
}

type Rub = { imya: string; kak: string; kod: string }
export function RubrikaPredlozhenie({ rubrika, onGotovo }: { rubrika: Rub; onGotovo: () => void }) {
  const [r, setR] = useState(rubrika)
  const [zanyat, setZanyat] = useState(false)
  const [osh, setOsh] = useState(false)
  useEffect(() => { track('rubrika_offer') }, [])
  const deystvie = async (v: 'take' | 'other' | 'net') => {
    setZanyat(true); setOsh(false)
    const res = await post({ action: 'rubrika', v })
    const j = res && res.ok ? await res.json().catch(() => null) : null
    setZanyat(false)
    if (!j) { setOsh(true); return }
    if (v === 'other') { if (j.rubrika) setR(j.rubrika); else onGotovo(); return }
    onGotovo()
  }
  return (
    <section className="mt-5 rounded-2xl border border-brand-border-soft bg-brand-soft-2 p-4" aria-labelledby="rub-zag">
      <p className="text-[13px] text-brand-muted">{OSNOVA_T.rubPredlMetka}</p>
      <h2 id="rub-zag" className="mt-1 text-[17px] leading-6 font-semibold text-brand-text">«{r.imya}»</h2>
      <p className="mt-0.5 text-[14px] leading-5 text-brand-text-secondary">{r.kak}</p>
      <p className="mt-2 text-[14px] leading-5 text-brand-muted">{OSNOVA_T.rubPredlTekst}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3">
        <button type="button" disabled={zanyat} onClick={() => deystvie('take')} className="h-11 px-1 font-semibold text-brand-accent cursor-pointer disabled:opacity-40">{OSNOVA_T.rubVzyat}</button>
        <button type="button" disabled={zanyat} onClick={() => deystvie('other')} className={TIHO}>{OSNOVA_T.rubDrugaya}</button>
        <button type="button" disabled={zanyat} onClick={() => deystvie('net')} className={TIHO}>{OSNOVA_T.rubNeNado}</button>
      </div>
      {osh && <p role="status" className="text-[14px] text-brand-text">{PLAN_T.neVyshlo}</p>}
    </section>
  )
}
