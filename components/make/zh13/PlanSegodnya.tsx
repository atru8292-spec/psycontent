'use client'
// Карточка «Сегодня» на «Написать» (контент-план v2, 01.12; спецификация designer-psycont, тексты copywriter-psycont).
// Одна зеленая кнопка: «Написать» по слоту (или «Открыть текст», если текст по плану готов и еще не взят).
// «Другая тема», «Другой формат», «Пропустить» ничего не тратят. Счетчик недели только после первого взятого текста.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, ChevronRight, Loader2 } from 'lucide-react'
import FormatList from './FormatList'
import { BTN_P } from './knopki'
import { FORMATY, SUT, korotkoNaEkrane, sTipom, sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { dozvoleny, type Semka } from '@/lib/kontent-plan/semka'
import { OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { NEDELYA } from '@/lib/limit-texts'
import { track } from '@/lib/track'

export type PlanSlot = { id: string; tema: string; stroka: string; kod: string; metka: string | null; zapret?: string[]; vid?: string; rubrika?: string; prigl?: boolean }
export type PlanNezabran = { slot: string; tema: string; stroka: string; kod: string; postId: string; metka: string | null }
export type PlanDannye = {
  v2: boolean; segodnya: PlanSlot | null; nezabran: PlanNezabran | null; dalshe: PlanSlot[]; vse: PlanSlot[]
  nedelya: number; ritm: 1 | 2 | 4; semka: Semka
  // план по неделям (02.12): что взято на этой неделе и начало недели по Москве (мс)
  nedelyaSpisok?: { stroka: string; postId: string; kod: string; kogda?: number }[]; nedelyaNachalo?: number
  // «Написать всю неделю»: готовые и не взятые тексты этой недели, какие слоты пишутся, сколько не вышло в прошлый раз
  napisanoNedeli?: { stroka: string; postId: string; kod: string; slot: string; kogda?: number }[]; pishu?: string[]; pishuOshibki?: number
  // v3 «Основа блога» (01.12)
  osnova?: { bol: string | null; zapis: { kak: string; adres?: string } | null; priglashat: boolean; rubrika: { imya: string; kak: string; kod: string } | null; priglasheniya: string[] }
  bolKartochka?: boolean
  polosa?: 'bol' | 'profil' | 'rubrika' | null
  profil?: { sobrano: boolean; gotovo: number }
  razbor?: { nik: string } | null
  tvoi?: string[]
  rubrikaPredlozhenie?: { imya: string; kak: string; kod: string } | null
}

const SHADOW = 'shadow-[0_1px_2px_rgba(59,42,34,.05)]'
// тихие кнопки карточки: свой цвет без BTN_T (там text-brand-accent спорил бы с серым), поле касания 44
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
const GRUPPY = [{ vid: 'reels', imya: 'Рилсы' }, { vid: 'carousel', imya: 'Карусели' }, { vid: 'post', imya: 'Посты' }] as const

export default function PlanSegodnya({ polosa, plan, slot, nezabranSkryt, noMaterials, busy, zanyat, oshibka, netTem, spend, onWrite, onOpen, onNext, onTema, onFormat, onSkip }: {
  polosa?: React.ReactNode            // одна полоска-предложение: между карточкой и «Дальше»
  plan: PlanDannye
  slot: PlanSlot | null               // текущий слот (после «Другая тема» и «Другой формат» уже замененный)
  nezabranSkryt: boolean              // «Написать следующий»: невзятый текст отложен до следующего захода
  noMaterials: boolean
  busy: boolean
  zanyat: boolean                     // идет запрос «Другая тема» или «Пропустить»: второй тап не шлем
  oshibka: boolean                    // запрос карточки не прошел
  netTem?: boolean                    // «Другая тема»: строки кончились
  spend: string
  onWrite: (s: PlanSlot, bezPrigl: boolean) => void
  onOpen: (postId: string) => void
  onNext: () => void
  onTema: () => void
  onFormat: (kod: string) => void
  onSkip: () => void
}) {
  const [kakOpen, setKakOpen] = useState(false)
  const [formatOpen, setFormatOpen] = useState(false)
  // «Убрать в этот раз»: приглашение не встанет в этот текст (сервер проверит, что оно там вообще было)
  const [bezPrigl, setBezPrigl] = useState(false)
  const nez = !nezabranSkryt ? plan.nezabran : null
  const s = nez ? { id: nez.slot, tema: nez.tema, stroka: nez.stroka, kod: nez.kod, metka: nez.metka } : slot
  // новый слот: приглашение снова на месте
  useEffect(() => { setBezPrigl(false) }, [s?.id])
  if (!s) return null
  // «3 или 4» набрана с трех (дизайнер 01.12: «3 из 4» давит)
  const iz = plan.ritm === 4 ? 3 : plan.ritm
  const nabrana = plan.nedelya >= iz
  const rubrika = !nez && slot?.rubrika && slot.kod === s.kod ? slot.rubrika : ''
  const prigl = !nez && !!slot?.prigl
  const verh = nez ? PLAN_T.nezabranMetka : rubrika ? OSNOVA_T.metkaRubrika(rubrika) : nabrana ? PLAN_T.nedelyaNabrana : PLAN_T.metka
  const schet = !nez && !nabrana && plan.nedelya > 0 ? PLAN_T.nedelya(plan.nedelya, iz) : ''
  const f = FORMATY.find(x => x.kod === s.kod)
  const sut = f?.vid === 'reels' ? SUT[s.kod] : ''
  const metka = s.metka ? PLAN_T.metki[s.metka] : ''
  // к строке о мыслях о смерти юмор и спор не предлагаем (zapret собирает сервер)
  const mozhno = new Set(dozvoleny(plan.semka).filter(k => !(s.zapret || []).includes(k)))

  // тексты кончились: карточка сжимается до темы, главное ниже (EndCard)
  if (noMaterials) {
    return (
      <div className={`mt-4 rounded-[20px] bg-brand-card ${SHADOW} px-4 py-3 lg:px-5`}>
        <p className="text-[15px] leading-6 text-brand-text">{PLAN_T.konchilis(sZaglavnoy(s.stroka))}</p>
        <p className="text-[13px] text-brand-muted">{PLAN_T.podozhdet}</p>
      </div>
    )
  }

  return (
    <>
      <section className={`mt-4 lg:mt-5 rounded-[20px] bg-brand-card ${SHADOW} p-4 lg:p-5`} aria-labelledby="plan-tema">
        <div className="flex items-baseline justify-between gap-3 text-[13px] leading-5 text-brand-muted">
          <span className="min-w-0">{verh}</span>
          {schet && <span className="shrink-0">{schet}</span>}
        </div>
        <h2 id="plan-tema" title={s.stroka} aria-live="polite"
          className="mt-1.5 text-[20px] leading-[26px] font-semibold text-brand-text break-words line-clamp-3">{sZaglavnoy(s.stroka)}</h2>
        <p className="mt-2 text-[15px] leading-[22px] text-brand-text-secondary">
          <span className="font-semibold text-brand-text">{sTipom(s.kod)}</span>
          {metka && <span title={s.metka === 'legkiy' ? PLAN_T.legkiyPodskazka : undefined}> · {metka}</span>}
          {sut && (
            <>
              {' · '}
              <button type="button" onClick={() => { setKakOpen(o => !o); if (!kakOpen) track('plan_kak_snyat') }} aria-expanded={kakOpen}
                className="relative inline-flex items-center gap-0.5 text-brand-accent font-semibold cursor-pointer before:absolute before:-inset-y-3 before:-inset-x-1 before:content-['']">
                {PLAN_T.kakSnyat}<ChevronDown className={`w-4 h-4 transition ${kakOpen ? 'rotate-180' : ''}`} />
              </button>
            </>
          )}
        </p>
        {s.metka === 'legkiy' && <p className="mt-1 text-[14px] leading-5 text-brand-muted">{PLAN_T.legkiyPodskazka}</p>}
        {kakOpen && sut && <p className="mt-2 text-[15px] leading-[22px] text-brand-text-secondary">{sut}</p>}
        {prigl && (
          <p className="mt-1 text-[14px] leading-5 text-brand-muted" aria-live="polite">
            {bezPrigl ? OSNOVA_T.priglUbrano : OSNOVA_T.prigl}{' · '}
            <button type="button" onClick={() => setBezPrigl(v => !v)} className="relative font-semibold text-brand-text-secondary cursor-pointer hover:underline underline-offset-2 before:absolute before:-inset-y-3 before:-inset-x-1 before:content-['']">
              {bezPrigl ? OSNOVA_T.priglVernut : OSNOVA_T.priglUbrat}
            </button>
          </p>
        )}

        <div className="mt-4 lg:flex lg:items-center lg:gap-4">
          {nez ? (
            <button type="button" onClick={() => onOpen(nez.postId)} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>{PLAN_T.otkryt}</button>
          ) : (plan.pishu || []).includes(s.id) ? (
            // тема уже пишется кнопкой «Написать всю неделю» в «Блоге»: второй раз не запускаем (02.12)
            <p className="w-full lg:w-auto min-h-12 px-4 rounded-xl bg-brand-soft-2 border border-brand-border-soft inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-brand-text" role="status">
              <Loader2 className="w-4 h-4 animate-spin text-brand-accent" aria-hidden="true" />{NEDELYA.pishetsya}
            </p>
          ) : (
            <button type="button" onClick={() => onWrite(s, bezPrigl)} disabled={busy} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>{PLAN_T.napisat}</button>
          )}
          {!nez && <p className="max-lg:mt-1.5 empty:hidden max-lg:text-center text-[14px] leading-5 text-brand-muted" aria-live="polite">{spend}</p>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1">
          {nez ? (
            <button type="button" onClick={onNext} className={TIHO}>{PLAN_T.sleduyushchiy}</button>
          ) : (
            <>
              <button type="button" onClick={onTema} disabled={busy || zanyat} className={TIHO}>{PLAN_T.drugayaTema}</button>
              <button type="button" onClick={() => setFormatOpen(true)} disabled={busy || zanyat} className={TIHO}>{PLAN_T.drugoyFormat}</button>
            </>
          )}
        </div>
        {oshibka && <p role="status" className="mt-1 text-[14px] leading-5 text-brand-text">{PLAN_T.neVyshlo}</p>}
        {/* «Пропустить» убрано (дизайнер 02.12: для психолога это то же, что «Другая тема»); когда другие строки кончились,
            тему можно отложить в конец плана */}
        {netTem && !oshibka && (
          <p role="status" className="mt-1 text-[14px] leading-5 text-brand-muted">
            {PLAN_T.netTem}{' · '}
            <button type="button" onClick={onSkip} disabled={busy || zanyat} className="min-h-11 font-semibold text-brand-text-secondary underline-offset-2 hover:underline cursor-pointer">{PLAN_T.otlozhit}</button>
          </p>
        )}
      </section>

      {polosa}
      {/* «Весь план» видно всегда (дизайнер 02.12): там ритм и очередь */}
      {(
        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-brand-muted">{PLAN_T.dalshe}</p>
            <Link href="/dashboard/content-plan" onClick={() => track('plan_full_open')} className="shrink-0 min-h-11 -my-3 inline-flex items-center text-[13px] font-semibold text-brand-accent">
              {PLAN_T.vesPlan}<ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          {plan.dalshe.length > 0 && <ul className="mt-1.5 divide-y divide-brand-border">
            {plan.dalshe.slice(0, 2).map(d => (
              <li key={d.id} className="py-2 min-w-0">
                <p className="text-[14px] leading-5 text-brand-text-secondary truncate">{sZaglavnoy(d.stroka)}</p>
                <p className="text-[13px] text-brand-muted">{sTipom(d.kod)}{d.metka ? ` · ${PLAN_T.metki[d.metka]}` : ''}</p>
              </li>
            ))}
          </ul>}
        </div>
      )}

      <FormatList open={formatOpen} onClose={() => setFormatOpen(false)} tekushiy={s.kod} onPick={k => { if (k) onFormat(k) }} mozhno={mozhno} planKod={slot?.kod || s.kod} tvoi={plan.tvoi || []} bezLicaChip={plan.semka === 'v_kadre'} />
    </>
  )
}
