'use client'
// План по неделям (просьба Арины 02.12: «сплошной список непонятно, как календарь»; спецификация designer-psycont).
// «Эта неделя» карточкой: счетчик сегментами по ритму, взятое с галочкой, готовые тексты («Текст готов, открыть»),
// темы недели. Дальше недели подзаголовком с датой начала («Следующая неделя · с 7 декабря»), у тем дат нет: что не
// выложено, переезжает дальше, просроченного не бывает. Нумерации и «Взять на сегодня» у каждой строки нет: нажимается
// вся строка, зеленое «Написать» только у темы на сегодня. Показываем эту неделю и еще три, остальное за «Еще N тем».
// «Написать всю неделю» (02.12): кнопка внизу карточки пишет все оставшиеся темы недели в фоне (/api/plan/nedelya),
// пока пишется, экран раз в 8 с перечитывает план, у тем «Пишется» и «В очереди».
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Loader2 } from 'lucide-react'
import { sTipom, sZaglavnoy, tipPo } from '@/lib/generation/zh13/formaty'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { NEDELYA, isMaterials } from '@/lib/limit-texts'
import { useDashboardMe } from '@/lib/dashboard-me'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

const NEDEL_VIDNO = 3
const DEN = 86400000

// «3 или 4» набрана с трех, как на «Сегодня» (дизайнер 01.12)
export const izRitma = (ritm: 1 | 2 | 4) => (ritm === 4 ? 3 : ritm)

// раскладка по неделям: на этой неделе остаток до ритма за вычетом взятого и уже написанного (так же считает сервер,
// lib/kontent-plan/plan.ts ostalosNaNedelyu), дальше по ритму в неделю
export function razlozhit(vse: PlanSlot[], ritm: 1 | 2 | 4, nedelya: number, napisano = 0): { eta: PlanSlot[]; dalee: PlanSlot[][] } {
  const iz = izRitma(ritm)
  const ost = Math.max(iz - nedelya - napisano, 0)
  const eta = vse.slice(0, ost)
  const dalee: PlanSlot[][] = []
  for (let i = ost; i < vse.length; i += iz) dalee.push(vse.slice(i, i + iz))
  return { eta, dalee }
}

const dataNedeli = (nachalo: number) => new Date(nachalo).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' })
const STROKA = 'min-h-14 -mx-2 px-2 py-2.5 rounded-xl flex items-center gap-3'

function Podpis({ s }: { s: PlanSlot }) {
  // у рубрики название формата и есть название рубрики: тип без повтора имени
  return <span className="mt-0.5 block text-[13px] text-brand-muted">{s.rubrika ? [OSNOVA_T.metkaRubrika(s.rubrika), tipPo(s.kod)].filter(Boolean).join(' · ') : sTipom(s.kod)}{s.metka ? ` · ${PLAN_T.metki[s.metka]}` : ''}{s.prigl ? ` · ${OSNOVA_T.sPrigl}` : ''}</span>
}

function Tema({ s, segodnya, onClick }: { s: PlanSlot; segodnya: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-label={`${segodnya ? `${PLAN_T.metka}, ` : ''}${sTipom(s.kod)}, ${s.stroka}`}
        className={`${STROKA} text-left cursor-pointer hover:bg-brand-soft-2`}>
        <span className="min-w-0 flex-1">
          {segodnya && <span className="block text-[13px] font-semibold text-brand-text">{PLAN_T.metka}</span>}
          <span className="block text-[16px] leading-[22px] text-brand-text break-words">{sZaglavnoy(s.stroka)}</span>
          <Podpis s={s} />
        </span>
        {segodnya
          ? <span className="shrink-0 text-[14px] font-semibold text-brand-accent">{PLAN_T.napisatKor}</span>
          : <ChevronRight className="w-4 h-4 text-brand-muted shrink-0" aria-hidden="true" />}
      </button>
    </li>
  )
}

// тема, которая пишется в фоне: без нажатия, вместо стрелки статус
function TemaVPishu({ s, seychas }: { s: PlanSlot; seychas: boolean }) {
  return (
    <li className={STROKA}>
      <span className="min-w-0 flex-1">
        <span className={`block text-[13px] font-semibold ${seychas ? 'text-brand-accent' : 'text-brand-muted'}`}>{seychas ? NEDELYA.pishetsya : NEDELYA.vOcheredi}</span>
        <span className="block text-[16px] leading-[22px] text-brand-text break-words">{sZaglavnoy(s.stroka)}</span>
        <Podpis s={s} />
      </span>
      {seychas && <Loader2 className="w-4 h-4 text-brand-accent animate-spin shrink-0" aria-hidden="true" />}
    </li>
  )
}

// Общее для списка (телефон) и календаря (компьютер, PlanKalendar.tsx): раскладка недели, запуск «Написать всю
// неделю», опрос плана, пока пишется. Рендерится только один из двух (по ширине экрана), иначе опрос шел бы дважды
export function useNedelya(plan: PlanDannye, ritm: 1 | 2 | 4, onReload?: () => void) {
  const { me, refresh } = useDashboardMe()
  const [busy, setBusy] = useState(false)
  const [osh, setOsh] = useState('')
  const iz = izRitma(ritm)
  const n = plan.nedelya
  const vzyato = plan.nedelyaSpisok || []
  const napisano = plan.napisanoNedeli || []
  const pishu = plan.pishu || []
  const nabrana = n >= iz
  // темы в фоновой записи берем из всего плана, а не из недели: после первого текста план пересобирается, и они могут
  // уехать ниже (ревью 02.12). Они стоят в неделе первыми, остальное раскладывается без них
  const vPishu = plan.vse.filter(s => pishu.includes(s.id))
  const ochered = plan.vse.filter(s => !pishu.includes(s.id))
  const { eta, dalee } = razlozhit(ochered, ritm, n, napisano.length + vPishu.length)
  // запасной понедельник по Москве (как nachaloNedeli на сервере; сервер всегда отдает свой)
  const nachalo = plan.nedelyaNachalo ?? (() => { const msk = new Date(Date.now() + 3 * 3600000); return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() - (msk.getUTCDay() + 6) % 7) - 3 * 3600000 })()
  // «Сегодня» только пока неделя не набрана: иначе спорит с «На эту неделю хватит» (дизайнер 02.12)
  // и пока пишется неделя: зеленое «Написать» рядом с записью сбивает
  // и только если она первая тема этой недели: тексты недели написаны, но не взяты (eta пуст), тогда «Сегодня» встало бы
  // на будущий день (ревью 02.12)
  const segodnyaId = !nabrana && !pishu.length && eta[0] && eta[0].id === plan.segodnya?.id ? eta[0].id : undefined
  const materials = isMaterials(me?.materials) ? me.materials : null
  // первый слот из пишущихся, который еще в плане, пишется сейчас; остальные ждут
  const seychasId = vPishu[0]?.id
  const pishetsya = pishu.length > 0

  // пока пишется: перечитываем план раз в 8 с; когда кончилось, обновляем остаток текстов в меню
  const bylo = useRef(pishu.length > 0)
  useEffect(() => {
    if (pishu.length && onReload) { const t = setInterval(onReload, 8000); bylo.current = true; return () => clearInterval(t) }
    if (bylo.current) { bylo.current = false; refresh?.() }
  }, [pishu.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const zapustit = async () => {
    setBusy(true); setOsh('')
    try {
      const r = await fetch('/api/plan/nedelya', { method: 'POST' })
      const d = await r.json().catch(() => ({}))
      if (r.status === 429) setOsh(NEDELYA.otkaz(Number(d?.n) || eta.length, materials))
      else if (!r.ok && d?.error !== 'uzhe') setOsh(NEDELYA.sboy)
      onReload?.()
    } catch { setOsh(NEDELYA.sboy) }
    setBusy(false)
  }
  return { iz, n, nabrana, vzyato, napisano, pishu, vPishu, ochered, eta, dalee, nachalo, segodnyaId, materials, seychasId, pishetsya, busy, osh, zapustit }
}

export default function Nedeli({ plan, ritm, napisat, otkrytTekst, onReload }: { plan: PlanDannye; ritm: 1 | 2 | 4; napisat: (s: PlanSlot, o?: { segodnya?: boolean }) => void; otkrytTekst: (postId: string) => void; onReload?: () => void }) {
  const [vse, setVse] = useState(false)
  const { iz, n, nabrana, vzyato, napisano, vPishu, eta, dalee, nachalo, segodnyaId, materials, seychasId, pishetsya, busy, osh, zapustit } = useNedelya(plan, ritm, onReload)
  const pishu = plan.pishu || []
  const vidno = vse ? dalee : dalee.slice(0, NEDEL_VIDNO)
  const skryto = dalee.slice(vidno.length).reduce((a, x) => a + x.length, 0)

  if (!plan.vse.length && !vzyato.length && !napisano.length) return null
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
        {(vzyato.length > 0 || napisano.length > 0 || vPishu.length > 0 || eta.length > 0) && (
          <ul className="divide-y divide-brand-border">
            {vzyato.map(v => (
              <li key={v.postId}>
                <button type="button" onClick={() => otkrytTekst(v.postId)} className={`${STROKA} w-[calc(100%+16px)] text-left cursor-pointer hover:bg-brand-soft-2`}>
                  <span className="w-6 h-6 rounded-full bg-brand-soft flex items-center justify-center shrink-0"><Check className="w-4 h-4 text-brand-accent" aria-label={PLAN_T.sdelano} /></span>
                  <span className="min-w-0 flex-1 text-[15px] leading-[22px] text-brand-text-secondary break-words">{v.stroka ? sZaglavnoy(v.stroka) : PLAN_T.izMysli}</span>
                  <ChevronRight className="w-4 h-4 text-brand-muted shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
            {napisano.map(v => (
              <li key={v.postId}>
                <button type="button" onClick={() => otkrytTekst(v.postId)} className={`${STROKA} w-[calc(100%+16px)] text-left cursor-pointer hover:bg-brand-soft-2`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-brand-accent">{NEDELYA.gotov}</span>
                    <span className="block text-[16px] leading-[22px] text-brand-text break-words">{v.stroka ? sZaglavnoy(v.stroka) : PLAN_T.izMysli}</span>
                    {v.kod && <span className="mt-0.5 block text-[13px] text-brand-muted">{sTipom(v.kod)}</span>}
                  </span>
                  <ChevronRight className="w-4 h-4 text-brand-accent shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
            {vPishu.map(s => <TemaVPishu key={s.id} s={s} seychas={s.id === seychasId} />)}
            {eta.map(s => <Tema key={s.id} s={s} segodnya={s.id === segodnyaId} onClick={() => napisat(s, { segodnya: s.id === segodnyaId })} />)}
          </ul>
        )}
        {nabrana && !napisano.length && <p className="py-2 text-[14px] leading-5 text-brand-text-secondary">{PLAN_T.nedelyaNabranaPod}</p>}
        {pishetsya ? (
          <p className="py-3 text-[14px] leading-5 text-brand-text-secondary" role="status">{NEDELYA.pishutsya(Math.max(vPishu.length, 1))}</p>
        ) : eta.length > 0 && (
          <div className="pt-2 pb-2">
            {/* одна понятная кнопка (Арина 02.12): что напишется и сколько текстов спишется, видно до нажатия */}
            <button type="button" onClick={zapustit} disabled={busy}
              className="w-full min-h-12 px-4 rounded-xl border-[1.5px] border-brand-accent bg-brand-card text-[15px] font-semibold text-brand-accent inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-brand-soft-2 disabled:opacity-60">
              {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{NEDELYA.knopka(eta.length)}
            </button>
            <p className="mt-1.5 text-[13px] leading-[18px] text-brand-muted">{NEDELYA.pod(eta.length, materials)}</p>
          </div>
        )}
        {osh && <p className="pb-2 text-[14px] leading-5 text-brand-text" role="alert">{osh}</p>}
        {!pishetsya && !osh && (plan.pishuOshibki || 0) > 0 && <p className="pb-2 text-[14px] leading-5 text-brand-text" role="status">{NEDELYA.neVyshlo(plan.pishuOshibki!)}</p>}
      </div>

      {vidno.map((nd, k) => (
        <section key={k} className="mt-6" aria-labelledby={`nedelya-${k}`}>
          <h3 id={`nedelya-${k}`} className="mb-1 text-[14px] font-semibold text-brand-text-secondary">
            {k === 0 ? PLAN_T.nedelyaSled(dataNedeli(nachalo + 7 * DEN)) : PLAN_T.nedelyaS(dataNedeli(nachalo + (k + 1) * 7 * DEN))}
          </h3>
          <ul className="divide-y divide-brand-border">
            {nd.map(s => <Tema key={s.id} s={s} segodnya={s.id === segodnyaId} onClick={() => napisat(s, { segodnya: s.id === segodnyaId })} />)}
          </ul>
        </section>
      ))}
      {skryto > 0 && (
        <button type="button" onClick={() => setVse(true)} className="mt-3 min-h-11 text-[14px] font-semibold text-brand-accent cursor-pointer">{PLAN_T.eshcheTem(skryto)}</button>
      )}
    </div>
  )
}
