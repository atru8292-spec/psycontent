'use client'
// Полоска-предложение под «Сегодня» (дизайнер 02.12): не больше одной за заход и никогда вместо главной кнопки.
// Приоритет считает сервер (/api/plan polosa): «Для кого твой блог?» после первого взятого текста, потом «Профиль в
// Instagram» после трех взятых, потом рубрика. Крестик работает как «Позже».
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import BottomSheet from '../BottomSheet'
import { BTN_P } from './knopki'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'

const post = (body: Record<string, unknown>) =>
  fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40'
type Rub = { imya: string; kak: string; kod: string }

export function Polosa({ vid, rubrika, onGone }: { vid: 'bol' | 'profil' | 'rubrika'; rubrika?: Rub | null; onGone: () => void }) {
  const [rubOpen, setRubOpen] = useState(false)
  useEffect(() => { track(vid === 'bol' ? 'bol_card_shown' : vid === 'rubrika' ? 'rubrika_offer' : 'pack_offer') }, [vid])
  // у рубрики крестик только прячет на этот заход: отказ навсегда это «Не надо» в листе
  const zakryt = () => { if (vid !== 'rubrika') post({ action: vid === 'bol' ? 'bol_later' : 'profil_later' }); onGone() }
  const tekst = vid === 'bol' ? OSNOVA_T.polosaBol : vid === 'profil' ? OSNOVA_T.polosaProfil : OSNOVA_T.polosaRub(rubrika?.imya || '')
  const knopka = vid === 'bol' ? OSNOVA_T.polosaBolK : vid === 'profil' ? OSNOVA_T.polosaProfilK : OSNOVA_T.polosaRubK
  const href = vid === 'bol' ? '/dashboard/osnova?iz=segodnya' : '/dashboard/osnova/profil?iz=segodnya'
  return (
    <>
      <div className="mt-4 rounded-2xl bg-brand-soft-2 border border-brand-border-soft pl-4 pr-1 py-2 flex flex-wrap items-center gap-x-2">
        <p className="min-w-[180px] flex-1 py-1.5 text-[14px] leading-5 text-brand-text">{tekst}</p>
        {vid === 'rubrika'
          ? <button type="button" onClick={() => setRubOpen(true)} className="shrink-0 h-11 px-2 text-[14px] font-semibold text-brand-accent cursor-pointer">{knopka}</button>
          : <Link href={href} className="shrink-0 h-11 px-2 inline-flex items-center text-[14px] font-semibold text-brand-accent">{knopka}</Link>}
        <button type="button" onClick={zakryt} aria-label={OSNOVA_T.kartPozzhe} className="shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-xl text-brand-muted hover:bg-brand-soft cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
      {vid === 'rubrika' && rubrika && <RubrikaList open={rubOpen} rubrika={rubrika} onClose={() => setRubOpen(false)} onGotovo={() => { setRubOpen(false); onGone() }} />}
    </>
  )
}

// лист рубрики: взять эту, показать другую, не надо (и из «Блога», и из полоски)
export function RubrikaList({ open, rubrika, onClose, onGotovo }: { open: boolean; rubrika: Rub; onClose: () => void; onGotovo: () => void }) {
  const [r, setR] = useState(rubrika)
  const [zanyat, setZanyat] = useState(false)
  const [osh, setOsh] = useState(false)
  useEffect(() => setR(rubrika), [rubrika])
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
    <BottomSheet open={open} onClose={onClose} title={OSNOVA_T.rubPredlMetka}
      footer={<button type="button" disabled={zanyat} onClick={() => deystvie('take')} className={`w-full ${BTN_P}`}>{OSNOVA_T.rubVzyat}</button>}>
      <div className="pb-2">
        <p className="text-[17px] font-semibold text-brand-text">«{r.imya}»</p>
        <p className="mt-0.5 text-[15px] leading-[22px] text-brand-text-secondary">{r.kak}</p>
        <p className="mt-3 text-[14px] leading-5 text-brand-muted">{OSNOVA_T.rubPredlTekst}</p>
        <div className="mt-2 flex flex-wrap gap-x-3">
          <button type="button" disabled={zanyat} onClick={() => deystvie('other')} className={TIHO}>{OSNOVA_T.rubDrugaya}</button>
          <button type="button" disabled={zanyat} onClick={() => deystvie('net')} className={TIHO}>{OSNOVA_T.rubNeNado}</button>
        </div>
        {osh && <p role="status" className="text-[14px] text-brand-text">{PLAN_T.neVyshlo}</p>}
      </div>
    </BottomSheet>
  )
}
