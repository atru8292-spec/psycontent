'use client'
// Карточка «Сегодня» на «Написать» (контент-план v2, 01.12; спецификация designer-psycont, тексты copywriter-psycont).
// Одна зеленая кнопка: «Написать» по слоту (или «Открыть текст», если текст по плану готов и еще не взят).
// «Другая тема», «Другой формат», «Пропустить» ничего не тратят. Счетчик недели только после первого взятого текста.
import { useEffect, useState } from 'react'
import { ArrowLeftRight, ChevronDown, Loader2, RefreshCw } from 'lucide-react'
import FormatList from './FormatList'
import VeraScena, { type VeraVid } from './VeraScena'
import { BTN_P } from './knopki'
import { FORMATY, SUT, korotkoNaEkrane, sTipom, sZaglavnoy, tipPo } from '@/lib/generation/zh13/formaty'
import { dozvoleny, type Semka } from '@/lib/kontent-plan/semka'
import { GLAVNAYA_T, OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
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
  razbor?: { nik: string; shapka?: 'ok' | 'mozhno' | 'pravit' | null } | null
  skanMozhno?: boolean
  tvoi?: string[]
  rubrikaPredlozhenie?: { imya: string; kak: string; kod: string } | null
}

const SHADOW = 'shadow-[0_1px_2px_rgba(59,42,34,.05)]'
// тихие кнопки карточки: свой цвет без BTN_T (там text-brand-accent спорил бы с серым), поле касания 44
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-medium text-brand-text inline-flex items-center gap-1.5 hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
const GRUPPY = [{ vid: 'reels', imya: 'Рилсы' }, { vid: 'carousel', imya: 'Карусели' }, { vid: 'post', imya: 'Посты' }] as const

export default function PlanSegodnya({ plan, slot, nezabranSkryt, noMaterials, busy, zanyat, oshibka, netTem, spend, onWrite, onOpen, onNext, onTema, onFormat, onSkip }: {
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
  // над темой: рубрика или «на эту неделю хватит»; что происходит, говорит метка на сцене (макет 08.12)
  const verh = nez ? '' : rubrika ? OSNOVA_T.metkaRubrika(rubrika) : nabrana ? PLAN_T.nedelyaNabrana : ''
  const pishetsyaTema = !nez && (plan.pishu || []).includes(s.id)
  const vera: VeraVid = nez ? 'pokazyvaet' : pishetsyaTema ? 'slushaet' : nabrana ? 'raduetsya' : 'privet'
  const metkaSceny = nez ? GLAVNAYA_T.metkaGotovo(tipPo(nez.kod)) : pishetsyaTema ? GLAVNAYA_T.metkaPishetsya : nabrana ? GLAVNAYA_T.metkaNabrana : GLAVNAYA_T.metkaTema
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
      <section className="mt-4 lg:mt-6 rounded-[20px] bg-brand-card border border-brand-border shadow-[0_1px_2px_rgba(59,42,34,.05),0_10px_24px_rgba(59,42,34,.06)] overflow-hidden flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_200px] min-[1440px]:grid-cols-[minmax(0,1fr)_250px]" aria-labelledby="plan-tema">
        <VeraScena vid={vera} metka={metkaSceny} className="lg:order-2" />
        <div className="p-4 pb-3 lg:px-7 lg:pt-7 lg:pb-5 min-w-0 flex flex-col">
        {verh && <p className="text-[13px] leading-5 text-brand-muted">{verh}</p>}
        <h2 id="plan-tema" aria-live="polite"
          className={`${verh ? 'mt-1.5' : ''} text-[21px] leading-[28px] lg:text-[22px] lg:leading-[30px] min-[1440px]:text-[24px] min-[1440px]:leading-8 font-semibold text-brand-text break-words line-clamp-5`}>{sZaglavnoy(s.stroka)}</h2>
        {/* что человек будет делать, обычными словами (дизайнер 08.12: по «Портрет состояния» не понять) */}
        {korotkoNaEkrane(s.kod) && <p className="mt-1.5 text-[15px] leading-[22px] text-brand-text">{korotkoNaEkrane(s.kod)}</p>}
        <p className="mt-1 text-[14px] leading-5 text-brand-text-secondary">
          <span>{sTipom(s.kod)}</span>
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

        <div className="flex-1 min-h-0 lg:min-h-4" />
        <div className="mt-4 lg:flex lg:flex-col lg:items-start lg:gap-1.5">
          {nez ? (
            <button type="button" onClick={() => onOpen(nez.postId)} className={`w-full lg:w-auto ${BTN_P} lg:px-7 whitespace-nowrap shrink-0`}>{GLAVNAYA_T.otkrytTip(tipPo(nez.kod))}</button>
          ) : (plan.pishu || []).includes(s.id) ? (
            // тема уже пишется кнопкой «Написать всю неделю» в «Блоге»: второй раз не запускаем (02.12)
            <p className="w-full lg:w-auto min-h-12 px-4 rounded-xl bg-brand-soft-2 border border-brand-border-soft inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-brand-text" role="status">
              <Loader2 className="w-4 h-4 animate-spin text-brand-accent" aria-hidden="true" />{NEDELYA.pishetsya}
            </p>
          ) : (
            <button type="button" onClick={() => onWrite(s, bezPrigl)} disabled={busy} className={`w-full lg:w-auto ${BTN_P} lg:px-7 whitespace-nowrap shrink-0`}>{GLAVNAYA_T.napisat}</button>
          )}
          {!nez && <p className="max-lg:mt-1.5 empty:hidden max-lg:text-center text-balance text-[14px] leading-5 text-brand-muted" aria-live="polite">{spend}</p>}
        </div>
        <div className="mt-1 flex flex-wrap items-center max-lg:justify-center gap-x-3">
          {nez ? (
            <button type="button" onClick={onNext} className={TIHO}>{PLAN_T.sleduyushchiy}</button>
          ) : (
            <>
              <button type="button" onClick={onTema} disabled={busy || zanyat} className={TIHO}><RefreshCw className="w-4 h-4" aria-hidden="true" />{PLAN_T.drugayaTema}</button>
              <button type="button" onClick={() => setFormatOpen(true)} disabled={busy || zanyat} className={TIHO}><ArrowLeftRight className="w-4 h-4" aria-hidden="true" />{PLAN_T.drugoyFormat}</button>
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
        </div>
      </section>

      <FormatList open={formatOpen} onClose={() => setFormatOpen(false)} tekushiy={s.kod} onPick={k => { if (k) onFormat(k) }} mozhno={mozhno} planKod={slot?.kod || s.kod} tvoi={plan.tvoi || []} bezLicaChip={plan.semka === 'v_kadre'} />
    </>
  )
}
