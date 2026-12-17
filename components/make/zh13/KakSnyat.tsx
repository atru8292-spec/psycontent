'use client'
// «Как снять и смонтировать» (17.12): съемка от модели, надписи с копированием, монтаж по нажатиям из lib/montazh.ts.
// У роликов с фильмом монтаж свой у каждого отрывка, там остаются шаги модели.
import { useState } from 'react'
import { Check, ChevronDown, Copy } from 'lucide-react'
import { SUT } from '@/lib/generation/zh13/formaty'
import { montazh, nadpisiRilsa, prostymiSlovami } from '@/lib/montazh'
import type { Kadr } from '@/lib/kadry'

type V = { vid: string; kod: string; nadpis: string; podpis: string; kakSnyat: string[] }
const T = { zag: 'Как снять и смонтировать', snimi: 'Сними', nadpis: 'Надпись на видео', nadpisi: 'Надписи на видео', smontiruy: (gde: string) => `Смонтируй в ${gde}`, knopki: 'Кнопки CapCut внизу экрана. Если нужной не видно, нажми на пустое место рядом с полосками', okna: 'Хочу два окна на экране' }
const H = 'text-[15px] font-semibold text-brand-text'

function Shagi({ shagi }: { shagi: string[] }) {
  return (
    <ol className="mt-2 space-y-2.5">
      {shagi.map((s, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-[22px] text-brand-text">
          <span className="w-6 h-6 shrink-0 rounded-full bg-brand-soft-2 text-[13px] font-semibold flex items-center justify-center tabular-nums">{i + 1}</span>
          <span className="min-w-0 break-words">{s}</span>
        </li>
      ))}
    </ol>
  )
}

function SpisokNadpisey({ xs }: { xs: string[] }) {
  const [last, setLast] = useState<number | null>(null)
  const kop = (i: number) => navigator.clipboard.writeText(xs[i]).then(() => setLast(i)).catch(() => setLast(null))
  return (
    <div className="mt-4 rounded-xl bg-brand-soft-2 border border-brand-border-soft pl-3 pr-1 py-2">
      <p className="text-[13px] leading-5 font-semibold text-brand-text">{xs.length > 1 ? T.nadpisi : T.nadpis}</p>
      <ul>
        {xs.map((x, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 py-1.5 text-[15px] leading-[22px] text-brand-text break-words whitespace-pre-line">{x}</span>
            <button type="button" onClick={() => kop(i)} aria-label={last === i ? 'Надпись скопирована' : `Скопировать надпись «${x.slice(0, 60)}»`}
              className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-brand-accent hover:bg-brand-soft cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
              {last === i ? <Check className="w-5 h-5" aria-hidden="true" /> : <Copy className="w-5 h-5" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function KakSnyat({ v, kadry, open, onToggle, aside, zag = T.zag }: { v: V; zag?: string; kadry: Kadr[] | null; open: boolean; onToggle: () => void; aside?: boolean }) {
  const [okna, setOkna] = useState(false)
  // «Что это» (27.11): суть ролика видна и в свернутом блоке
  const sut = SUT[v.kod]
  if (v.vid !== 'reels' || (!v.kakSnyat.length && !sut)) return null
  const m = montazh({ kod: v.kod, nadpis: v.nadpis, kadry, opisanie: !!v.podpis, kakSnyat: v.kakSnyat })
  const n = kadry ? { glavnaya: '', poHodu: [] } : nadpisiRilsa(v.kod, v.nadpis)
  const nadpisi = [n.glavnaya, ...n.poHodu].filter(Boolean)
  const sutP = sut ? <p className={aside ? 'mt-1.5 text-[15px] leading-[22px] text-brand-text-secondary' : 'px-4 pb-3 -mt-1 text-[15px] leading-[22px] text-brand-text-secondary'}>{sut}</p> : null
  const body = (
    <div className={aside ? 'mt-4' : 'px-4 pb-4'}>
      {m ? (
        <>
          {m.snyat.length > 0 && <><h3 className={H}>{T.snimi}</h3><Shagi shagi={m.snyat} /></>}
          {nadpisi.length > 0 && <SpisokNadpisey xs={nadpisi} />}
          <h3 className={`mt-5 ${H}`}>{T.smontiruy(m.gde)}</h3>
          {/* простой путь стоит до шагов: в конце его не находили (проход 17.12) */}
          {m.proshche && <p className="mt-1.5 text-[14px] leading-5 text-brand-text-secondary">{m.proshche}</p>}
          {m.gde === 'CapCut' && <p className="mt-1.5 text-[14px] leading-5 text-brand-text-secondary">{T.knopki}</p>}
          <Shagi shagi={m.shagi} />
          {m.okna && (
            <div className="mt-3">
              <button type="button" onClick={() => setOkna(x => !x)} aria-expanded={okna} className="min-h-11 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-accent rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
                {T.okna}<ChevronDown className={`w-4 h-4 transition-transform ${okna ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {okna && <><h3 className={`mt-1 ${H}`}>{T.snimi}</h3><Shagi shagi={m.okna.snyat} /><h3 className={`mt-4 ${H}`}>{T.smontiruy('CapCut')}</h3><Shagi shagi={m.okna.shagi} /></>}
            </div>
          )}
        </>
      ) : (
        <><Shagi shagi={v.kakSnyat.map(prostymiSlovami)} />{nadpisi.length > 0 && <SpisokNadpisey xs={nadpisi} />}</>
      )}
    </div>
  )
  if (aside) return (
    <div className="rounded-[20px] bg-brand-card shadow-[0_1px_2px_rgba(59,42,34,0.06)] p-5">
      <h2 className="text-[17px] font-semibold text-brand-text">{zag}</h2>
      {sutP}{body}
    </div>
  )
  return (
    <div id="kak-snyat" className="mt-3 scroll-mt-16 rounded-2xl border border-brand-border bg-brand-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full min-h-11 px-4 py-2.5 flex items-center gap-2 text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-brand-accent">
        <span className={`min-w-0 flex-1 ${H}`}>{zag}</span>
        <ChevronDown className={`w-5 h-5 text-brand-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {sutP}
      {open && body}
    </div>
  )
}
