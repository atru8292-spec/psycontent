'use client'
// Календарь плана на компьютере от 1280 px (02.12, решение Арины «календарь по дням»; спецификация designer-psycont).
// Сетка пн..вс на 4 недели от этой недели одной белой таблицей. Темы на предложенных днях по ритму, первая тема
// недели на сегодня с зеленым «Написать» (единственное зеленое слово в сетке), взятое с галочкой в свой день, готовое
// «Текст готов» в день написания, в записи «Пишется» и «В очереди» на сегодня. Прошедший день без текста пустой:
// просроченного нет. Цвет типа только фоном плашки: пост сирень, рилс шалфей, карусель белая с рамкой. Где что
// стоит, считает lib/kontent-plan/kalendar.ts. На телефоне вместо календаря список по неделям (PlanNedeli.tsx).
import { Check, Loader2 } from 'lucide-react'
import { formatPo, imyaNaEkrane, sTipom, sZaglavnoy, TIP } from '@/lib/generation/zh13/formaty'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { NEDELYA } from '@/lib/limit-texts'
import { razlozhitPoDnyam, zaKalendarem } from '@/lib/kontent-plan/kalendar'
import { useNedelya } from './PlanNedeli'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

const TZ = 'Europe/Moscow'
const DNI = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
const FON: Record<string, string> = { post: 'bg-brand-soft', reels: 'bg-brand-sage/25', carousel: 'bg-brand-card border border-brand-border-soft' }
const den = (ms: number) => Number(new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', timeZone: TZ }))
const mesyacKor = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { month: 'short', timeZone: TZ }).replace('.', '')
const mesyac = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { month: 'long', timeZone: TZ })
const dlyaChteniya = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ })
const metki = (s: PlanSlot) => [s.rubrika ? OSNOVA_T.metkaRubrika(s.rubrika) : '', s.metka ? PLAN_T.metki[s.metka] : '', s.prigl ? OSNOVA_T.sPrigl : ''].filter(Boolean).join(' · ')

function Tip({ kod, bezImeni }: { kod: string; bezImeni?: boolean }) {
  const f = formatPo(kod)
  const tip = f ? TIP[f.vid] : imyaNaEkrane(kod)
  const imya = imyaNaEkrane(kod)
  return (
    <span className="flex min-w-0 text-[12px] leading-4 font-semibold text-brand-text">
      <span className="shrink-0">{tip}</span>
      {imya !== tip && !bezImeni && <span className="hidden xl:inline truncate font-normal text-brand-text-secondary">{' · '}{imya}</span>}
    </span>
  )
}

function TemaPlashka({ s, segodnya, onClick }: { s: PlanSlot; segodnya: boolean; onClick: () => void }) {
  const vid = formatPo(s.kod)?.vid || 'carousel'
  const m = metki(s)
  return (
    <button type="button" onClick={onClick} title={`${sTipom(s.kod)}: ${s.stroka}`}
      aria-label={`${segodnya ? `${PLAN_T.metka}, ` : ''}${sTipom(s.kod)}, ${s.stroka}${m ? `, ${m}` : ''}`}
      className={`w-full text-left rounded-lg p-1.5 cursor-pointer hover:brightness-[0.97] ${FON[vid]}`}>
      {segodnya && <span className="block text-[12px] leading-4 font-semibold text-brand-text">{PLAN_T.metka}</span>}
      <Tip kod={s.kod} bezImeni={!!s.rubrika} />
      <span className="mt-0.5 block text-[13px] leading-[17px] text-brand-text line-clamp-3 break-words">{sZaglavnoy(s.stroka)}</span>
      {m && <span className="mt-0.5 block text-[12px] leading-4 text-brand-muted truncate">{m}</span>}
      {segodnya && <span className="mt-1 block text-[13px] font-semibold text-brand-accent">{PLAN_T.napisatKor}</span>}
    </button>
  )
}

export default function PlanKalendar({ plan, ritm, napisat, otkrytTekst, onReload, onRitm, ritmImya }: {
  plan: PlanDannye; ritm: 1 | 2 | 4; napisat: (s: PlanSlot, o?: { den?: number; segodnya?: boolean }) => void; otkrytTekst: (postId: string) => void; onReload?: () => void; onRitm: () => void; ritmImya: string
}) {
  const w = useNedelya(plan, ritm, onReload)
  // пустой план: сетку не рисуем, как список (под плашкой «заполни профиль» пустые 4 недели сбивают)
  if (!plan.vse.length && !w.vzyato.length && !w.napisano.length) return null
  const nedeli = razlozhitPoDnyam({ nachalo: w.nachalo, now: Date.now(), ritm, vse: w.ochered, pishu: w.vPishu, eta: w.eta.length, vzyato: w.vzyato, gotovo: w.napisano })
  const posle = zaKalendarem(w.ochered.length, w.eta.length, ritm)
  const konec = w.nachalo + 27 * 86400000
  const zag = mesyac(w.nachalo) === mesyac(konec) ? mesyac(w.nachalo) : `${mesyac(w.nachalo)} и ${mesyac(konec)}`

  return (
    <div className="mt-2">
      {/* над сеткой: ритм слева, неделя справа; строкой ниже кнопка недели с пояснением рядом */}
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={onRitm} className="min-h-11 inline-flex items-center gap-1 text-[15px] text-brand-text-secondary cursor-pointer">
          {ritmImya}<span className="font-semibold text-brand-accent">{' · '}{OSNOVA_T.pomenyat}</span>
        </button>
        <span className="flex items-center gap-2">
          <span className="text-[14px] font-semibold text-brand-text">{w.nabrana ? PLAN_T.nedelyaNabranaZag : PLAN_T.nedelyaEta(w.n, w.iz)}</span>
          <span className="flex items-center gap-1" aria-hidden="true">
            {w.nabrana && <Check className="w-4 h-4 text-brand-accent mr-0.5" />}
            {Array.from({ length: w.iz }, (_, i) => <span key={i} className={`w-4 h-1.5 rounded-full ${i < w.n ? 'bg-brand-accent' : 'bg-brand-border'}`} />)}
          </span>
        </span>
      </div>
      <div className="mt-2 min-h-12 flex items-center gap-4">
        {w.pishetsya ? (
          <p className="inline-flex items-center gap-2 text-[14px] text-brand-text-secondary" role="status">
            <Loader2 className="w-4 h-4 animate-spin text-brand-accent" aria-hidden="true" />{NEDELYA.pishutsya(Math.max(w.vPishu.length, 1))}
          </p>
        ) : w.eta.length > 0 ? (
          <>
            <button type="button" onClick={w.zapustit} disabled={w.busy}
              className="shrink-0 min-h-12 px-5 rounded-xl border-[1.5px] border-brand-accent bg-brand-card text-[15px] font-semibold text-brand-accent inline-flex items-center gap-2 cursor-pointer hover:bg-brand-soft-2 disabled:opacity-60">
              {w.busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{NEDELYA.knopka(w.eta.length)}
            </button>
            <p className="text-[13px] leading-[18px] text-brand-muted line-clamp-2">{NEDELYA.pod(w.eta.length, w.materials)}</p>
          </>
        ) : w.nabrana ? <p className="text-[14px] text-brand-text-secondary">{PLAN_T.nedelyaNabranaPod}</p> : null}
      </div>
      {w.osh && <p className="mt-1 text-[14px] text-brand-text" role="alert">{w.osh}</p>}
      {!w.pishetsya && !w.osh && (plan.pishuOshibki || 0) > 0 && <p className="mt-1 text-[14px] text-brand-text" role="status">{NEDELYA.neVyshlo(plan.pishuOshibki!)}</p>}

      <p className="mt-4 mb-1.5 text-[15px] font-semibold text-brand-text first-letter:uppercase">{zag}</p>
      <div className="rounded-2xl bg-brand-border border border-brand-border overflow-hidden">
        <div className="grid grid-cols-7 gap-px" aria-hidden="true">
          {DNI.map(d => <div key={d} className="bg-brand-card px-2 py-1.5 text-[13px] text-brand-muted">{d}</div>)}
        </div>
        {nedeli.map((nd, wi) => (
          <ul key={wi} className="grid grid-cols-7 gap-px mt-px">
            {nd.map(c => {
              const n = den(c.data)
              return (
                <li key={c.den} aria-label={`${dlyaChteniya(c.data)}${c.segodnya ? `, ${PLAN_T.metka.toLowerCase()}` : ''}`}
                  className={`bg-brand-card min-h-[120px] p-1.5 flex flex-col gap-1.5 min-w-0 ${c.segodnya ? 'ring-[1.5px] ring-inset ring-brand-accent' : ''}`}>
                  <span className={`text-[13px] leading-[22px] ${c.proshel ? 'text-brand-muted' : 'text-brand-text-secondary'}`}>
                    {c.segodnya
                      ? <span className="inline-flex w-[22px] h-[22px] rounded-full bg-brand-accent text-white items-center justify-center text-[12px] font-semibold">{n}</span>
                      : n}
                    {n === 1 && <span className="ml-1">{mesyacKor(c.data)}</span>}
                  </span>
                  {c.vzyato.map(v => (
                    <button type="button" key={v.postId} onClick={() => otkrytTekst(v.postId)} title={v.stroka || PLAN_T.izMysli}
                      className="w-full text-left cursor-pointer rounded-lg p-1.5 border border-brand-border flex items-start gap-1.5 hover:bg-brand-soft-2">
                      <span className="w-[18px] h-[18px] rounded-full bg-brand-soft flex items-center justify-center shrink-0"><Check className="w-3 h-3 text-brand-accent" aria-label={PLAN_T.sdelano} /></span>
                      <span className="min-w-0 text-[13px] leading-[17px] text-brand-text-secondary line-clamp-2 break-words">{v.stroka ? sZaglavnoy(v.stroka) : PLAN_T.izMysli}</span>
                    </button>
                  ))}
                  {c.gotovo.map(g => (
                    <button type="button" key={g.postId} onClick={() => otkrytTekst(g.postId)} title={g.stroka}
                      className="w-full text-left cursor-pointer rounded-lg p-1.5 bg-brand-card border-[1.5px] border-brand-accent hover:bg-brand-soft-2">
                      <span className="block text-[12px] leading-4 font-semibold text-brand-accent">{NEDELYA.gotov}</span>
                      <span className="mt-0.5 block text-[13px] leading-[17px] text-brand-text line-clamp-2 break-words">{g.stroka ? sZaglavnoy(g.stroka) : PLAN_T.izMysli}</span>
                    </button>
                  ))}
                  {c.pishu.map(s => (
                    <div key={s.id} className="rounded-lg p-1.5 bg-brand-soft-2" title={s.stroka}>
                      <span className={`flex items-center gap-1 text-[12px] leading-4 font-semibold ${s.id === w.seychasId ? 'text-brand-accent' : 'text-brand-muted'}`}>
                        {s.id === w.seychasId && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}{s.id === w.seychasId ? NEDELYA.pishetsya : NEDELYA.vOcheredi}
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-[17px] text-brand-text line-clamp-2 break-words">{sZaglavnoy(s.stroka)}</span>
                    </div>
                  ))}
                  {c.temy.map(s => <TemaPlashka key={s.id} s={s} segodnya={s.id === w.segodnyaId} onClick={() => napisat(s, { den: c.data, segodnya: s.id === w.segodnyaId })} />)}
                </li>
              )
            })}
          </ul>
        ))}
      </div>
      {posle > 0 && <p className="mt-3 text-[14px] text-brand-text-secondary">{PLAN_T.eshcheTem(posle)} {PLAN_T.dalshePlan(posle)}</p>}
    </div>
  )
}
