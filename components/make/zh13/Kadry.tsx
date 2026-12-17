'use client'
// Рилс без голоса списком кадров (17.12, Арина; раскладка designer-psycont): в Instagram надписи вставляют по одной, поэтому у
// каждой своя кнопка, а действие стоит отдельно словами. Экран результата и окно темы в плане.
import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { podKadrami, KADRY_T, type Kadr } from '@/lib/kadry'

// prosto: ролик собирает сервис, копировать и считать секунды не нужно, только прочитать и поправить
export default function Kadry({ kadry, onCopy, prosto }: { kadry: Kadr[]; onCopy?: () => void; prosto?: boolean }) {
  // галочка держится до следующей надписи: вернулась из Instagram и видно, где остановилась
  const [last, setLast] = useState<number | null>(null)
  const [osh, setOsh] = useState(false)
  const raznye = new Set(kadry.map(k => k.sekundy)).size > 1
  const kopirovat = async (i: number) => {
    try { await navigator.clipboard.writeText(kadry[i].nadpis) } catch { setLast(null); setOsh(true); return }
    setOsh(false); setLast(i); onCopy?.()
  }
  return (
    <div>
      <h2 className="text-[17px] font-semibold text-brand-text">{KADRY_T.zag}</h2>
      <p className="mt-0.5 text-[14px] leading-5 text-brand-muted">{prosto ? KADRY_T.prosto : podKadrami(kadry)}</p>
      <ol className="mt-2 divide-y divide-brand-border">
        {kadry.map((k, i) => (
          <li key={i} className="flex items-start gap-2.5 py-2">
            <span className="mt-2.5 w-6 h-6 shrink-0 rounded-full bg-brand-soft-2 text-[13px] font-semibold text-brand-text flex items-center justify-center tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1 py-[9px]">
              {k.nadpis && <p className="text-[16px] leading-[26px] lg:text-[17px] font-medium text-brand-text whitespace-pre-line break-words">{k.nadpis}</p>}
              {k.deystvie && <p className={`${k.nadpis ? 'mt-1 ' : ''}text-[15px] leading-[22px] text-brand-text-secondary break-words`}>{KADRY_T.vKadre} {k.deystvie}</p>}
              {!prosto && raznye && k.sekundy && <p className="mt-1 text-[13px] leading-[18px] text-brand-muted">{KADRY_T.sekund(k.sekundy)}</p>}
            </div>
            {k.nadpis && !prosto && (
              <button type="button" onClick={() => kopirovat(i)} aria-label={last === i ? KADRY_T.skopirovana(i + 1) : KADRY_T.skopirovat(i + 1)}
                className="w-11 h-11 -mr-2 shrink-0 rounded-xl flex items-center justify-center text-brand-accent hover:bg-brand-soft-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
                {last === i ? <Check className="w-5 h-5" aria-hidden="true" /> : <Copy className="w-5 h-5" aria-hidden="true" />}
              </button>
            )}
          </li>
        ))}
      </ol>
      <p role="status" className="empty:hidden mt-1 text-[14px] leading-5 text-brand-text">{osh ? KADRY_T.osh : ''}</p>
    </div>
  )
}
