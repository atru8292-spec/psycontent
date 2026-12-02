'use client'
// План по неделям (просьба Арины 02.12: «сплошной список непонятно, как календарь»; спецификация designer-psycont).
// «Эта неделя» карточкой: счетчик сегментами по ритму, взятое с галочкой (тап открывает текст), темы недели.
// Дальше недели подзаголовком с датой начала («Следующая неделя · с 7 декабря»), у тем дат нет: что не выложено,
// переезжает дальше, просроченного не бывает. Нумерации и «Взять на сегодня» у каждой строки нет: нажимается вся
// строка, зеленое «Написать» только у темы на сегодня. Показываем эту неделю и еще три, остальное за «Еще N тем».
import { useState } from 'react'
import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'
import { sTipom, sZaglavnoy, tipPo } from '@/lib/generation/zh13/formaty'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

const NEDEL_VIDNO = 3
const DEN = 86400000

// «3 или 4» набрана с трех, как на «Сегодня» (дизайнер 01.12)
export const izRitma = (ritm: 1 | 2 | 4) => (ritm === 4 ? 3 : ritm)

// раскладка по неделям: на этой неделе остаток до ритма, дальше по ритму в неделю
export function razlozhit(vse: PlanSlot[], ritm: 1 | 2 | 4, nedelya: number): { eta: PlanSlot[]; dalee: PlanSlot[][] } {
  const iz = izRitma(ritm)
  const ost = Math.max(iz - nedelya, 0)
  const eta = vse.slice(0, ost)
  const dalee: PlanSlot[][] = []
  for (let i = ost; i < vse.length; i += iz) dalee.push(vse.slice(i, i + iz))
  return { eta, dalee }
}

const dataNedeli = (nachalo: number) => new Date(nachalo).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' })

function Tema({ s, segodnya, onClick }: { s: PlanSlot; segodnya: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-label={`${segodnya ? PLAN_T.napisatKor : PLAN_T.vybrat}: ${s.stroka}`}
        className="min-h-14 -mx-2 px-2 py-2.5 rounded-xl flex items-center gap-3 text-left cursor-pointer hover:bg-brand-soft-2">
        <span className="min-w-0 flex-1">
          {segodnya && <span className="block text-[13px] font-semibold text-brand-text">{PLAN_T.metka}</span>}
          <span className="block text-[16px] leading-[22px] text-brand-text break-words">{sZaglavnoy(s.stroka)}</span>
          {/* у рубрики название формата и есть название рубрики: тип без повтора имени */}
          <span className="mt-0.5 block text-[13px] text-brand-muted">{s.rubrika ? [OSNOVA_T.metkaRubrika(s.rubrika), tipPo(s.kod)].filter(Boolean).join(' · ') : sTipom(s.kod)}{s.metka ? ` · ${PLAN_T.metki[s.metka]}` : ''}{s.prigl ? ` · ${OSNOVA_T.sPrigl}` : ''}</span>
        </span>
        {segodnya
          ? <span className="shrink-0 text-[14px] font-semibold text-brand-accent">{PLAN_T.napisatKor}</span>
          : <ChevronRight className="w-4 h-4 text-brand-muted shrink-0" aria-hidden="true" />}
      </button>
    </li>
  )
}

export default function Nedeli({ plan, ritm, napisat }: { plan: PlanDannye; ritm: 1 | 2 | 4; napisat: (s: PlanSlot) => void }) {
  const [vse, setVse] = useState(false)
  const iz = izRitma(ritm)
  const n = plan.nedelya
  const nabrana = n >= iz
  const vzyato = plan.nedelyaSpisok || []
  const { eta, dalee } = razlozhit(plan.vse, ritm, n)
  const vidno = vse ? dalee : dalee.slice(0, NEDEL_VIDNO)
  const skryto = dalee.slice(vidno.length).reduce((a, x) => a + x.length, 0)
  // начало этой недели по Москве с сервера; без него считаем от сегодняшнего понедельника
  const nachalo = plan.nedelyaNachalo ?? (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - ((d.getDay() + 6) % 7) * DEN })()
  // «Сегодня» только пока неделя не набрана: иначе спорит с «На эту неделю хватит» (дизайнер 02.12)
  const segodnyaId = !nabrana ? plan.segodnya?.id : undefined

  if (!plan.vse.length && !vzyato.length) return null
  return (
    <div className="mt-2">
      <div className="rounded-2xl bg-brand-card border border-brand-border px-3.5 py-2">
        <div className="min-h-11 flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-brand-text">{nabrana ? PLAN_T.nedelyaNabranaZag : PLAN_T.nedelyaEta(n, iz)}</h3>
          <span className="shrink-0 flex items-center gap-1" aria-hidden="true">
            {nabrana && <Check className="w-4 h-4 text-brand-accent mr-0.5" />}
            {Array.from({ length: iz }, (_, i) => <span key={i} className={`w-4 h-1.5 rounded-full ${i < n ? 'bg-brand-accent' : 'bg-brand-border'}`} />)}
          </span>
        </div>
        {(vzyato.length > 0 || eta.length > 0) && (
          <ul className="divide-y divide-brand-border">
            {vzyato.map(v => (
              <li key={v.postId}>
                <Link href={`/dashboard/make?post=${encodeURIComponent(v.postId)}`} className="min-h-14 -mx-2 px-2 py-2.5 rounded-xl flex items-center gap-3 hover:bg-brand-soft-2">
                  <span className="w-6 h-6 rounded-full bg-brand-soft flex items-center justify-center shrink-0"><Check className="w-4 h-4 text-brand-accent" aria-label={PLAN_T.sdelano} /></span>
                  <span className="min-w-0 flex-1 text-[15px] leading-[22px] text-brand-text-secondary break-words">{v.stroka ? sZaglavnoy(v.stroka) : PLAN_T.izMysli}</span>
                  <ChevronRight className="w-4 h-4 text-brand-muted shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {eta.map(s => <Tema key={s.id} s={s} segodnya={s.id === segodnyaId} onClick={() => napisat(s)} />)}
          </ul>
        )}
        {nabrana && <p className="py-2 text-[14px] leading-5 text-brand-text-secondary">{PLAN_T.nedelyaNabranaPod}</p>}
      </div>

      {vidno.map((nd, k) => (
        <section key={k} className="mt-6" aria-labelledby={`nedelya-${k}`}>
          <h3 id={`nedelya-${k}`} className="mb-1 text-[14px] font-semibold text-brand-text-secondary">
            {k === 0 ? PLAN_T.nedelyaSled(dataNedeli(nachalo + 7 * DEN)) : PLAN_T.nedelyaS(dataNedeli(nachalo + (k + 1) * 7 * DEN))}
          </h3>
          <ul className="divide-y divide-brand-border">
            {nd.map(s => <Tema key={s.id} s={s} segodnya={s.id === segodnyaId} onClick={() => napisat(s)} />)}
          </ul>
        </section>
      ))}
      {skryto > 0 && (
        <button type="button" onClick={() => setVse(true)} className="mt-3 min-h-11 text-[14px] font-semibold text-brand-accent cursor-pointer">{PLAN_T.eshcheTem(skryto)}</button>
      )}
    </div>
  )
}
