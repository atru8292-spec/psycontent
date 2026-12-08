'use client'
// Раздел «Блог» (контент-план v3, спецификация designer-psycont 02.12): у каждой вещи один дом. Сверху «Для кого твой блог»
// и «Профиль в Instagram» со своим состоянием, ниже «План» (ритм одной строкой с листом, очередь тем), внизу «В текстах
// плана»: приглашение на консультацию и рубрика, каждое строкой с листом. План собирает код, тут смотреть и менять.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronRight, Loader2 } from 'lucide-react'
import Nedeli from './PlanNedeli'
import PlanKalendar from './PlanKalendar'
import TemaOkno, { type Okno } from './TemaOkno'
import Squiggle from '@/components/Squiggle'
import BottomSheet from '../BottomSheet'
import { BTN_P } from './knopki'
import { sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { OKNO, OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { newRunId, zhdatTekst } from '@/lib/zh13-zapusk'
import * as pishu from '@/lib/pishetsya'
import { useDashboardMe } from '@/lib/dashboard-me'
import { track } from '@/lib/track'
import { RubrikaList } from './PlanOsnova'
import type { PlanDannye, PlanSlot } from './PlanSegodnya'

export const PLAN_SLOT_KEY = 'psy_plan_slot'
const post = (body: Record<string, unknown>) => fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)

// строка-ссылка раздела: заголовок, состояние, действие справа
function Stroka({ href, onClick, zag, sost, deystvie }: { href?: string; onClick?: () => void; zag: string; sost: string; deystvie: string }) {
  const vnutri = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-brand-muted">{zag}</span>
        <span className="block text-[16px] leading-[22px] text-brand-text break-words">{sost}</span>
      </span>
      <span className="shrink-0 inline-flex items-center text-[14px] font-semibold text-brand-accent">{deystvie}<ChevronRight className="w-4 h-4" /></span>
    </>
  )
  const cls = 'w-full text-left flex items-center gap-3 rounded-2xl bg-brand-card border border-brand-border p-3.5 min-w-0 hover:bg-brand-soft-2 cursor-pointer'
  return href ? <Link href={href} className={cls}>{vnutri}</Link> : <button type="button" onClick={onClick} className={cls}>{vnutri}</button>
}

// компьютер (от 1280 px): календарь вместо списка по неделям; на 1024 колонка дня 85 px, слова рвались посреди
// (снимок 02.12), поэтому там список; до первого замера список (телефон чаще)
function useShirokiy() {
  // PlanVse только на клиенте (страница 'use client', показ после загрузки плана): ширину знаем сразу, список не мелькает
  const [v, setV] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    const f = () => setV(mq.matches)
    f(); mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return v
}

export default function PlanVse({ plan, onReload, sboy }: { plan: PlanDannye; onReload: () => void; sboy?: boolean }) {
  const [ritm, setRitm] = useState(plan.ritm)
  const [busy, setBusy] = useState(false)
  const [osh, setOsh] = useState(false)
  const [list, setList] = useState<'' | 'ritm' | 'prigl' | 'rub'>('')
  const [prigl, setPrigl] = useState(plan.osnova?.priglashat !== false)
  useEffect(() => setRitm(plan.ritm), [plan.ritm])
  useEffect(() => setPrigl(plan.osnova?.priglashat !== false), [plan.osnova?.priglashat])

  const vybratRitm = async (v: 1 | 2 | 4) => {
    if (busy || v === ritm) return
    setBusy(true); setRitm(v); setOsh(false)
    track('plan_ritm', { v })
    const r = await post({ action: 'ritm', v })
    setBusy(false)
    if (!r || !r.ok) { setRitm(plan.ritm); setOsh(true) } else { setList(''); onReload() }
  }
  const pereklPrigl = async () => {
    const v = !prigl
    setPrigl(v); setOsh(false)
    const r = await post({ action: 'prigl', on: v })
    if (!r || !r.ok) { setPrigl(!v); setOsh(true) } else onReload()
  }
  const ubratRubriku = async () => {
    setBusy(true)
    const r = await post({ action: 'rubrika_ubrat' })
    setBusy(false)
    if (r && r.ok) { setList(''); onReload() } else setOsh(true)
  }
  // нажатие на тему или готовый текст открывает окно поверх плана, а не уводит на «Написать» (Арина 02.12)
  const [okno, setOkno] = useState<Okno>(null)
  const oknoRef = useRef<Okno>(null)
  oknoRef.current = okno
  const napisat = (s: PlanSlot, o?: { den?: number; segodnya?: boolean }) => setOkno({ slot: s, den: o?.den, segodnya: o?.segodnya ?? s.id === plan.segodnya?.id })
  const otkrytTekst = (postId: string) => setOkno({ postId })

  // Запись темы из окна ведет «Блог», а не окно (ревью 03.12): окно можно закрыть и открыть другое, запуск не
  // теряется и не попадает в чужое окно. Пишущиеся отсюда темы добавляются в plan.pishu, поэтому список и
  // календарь показывают «Пишется», а «Написать всю неделю» ждет. Сервер свою отметку ставит сам (vRabote)
  const { refresh } = useDashboardMe()
  const [pishuLok, setPishuLok] = useState<string[]>([])
  const zhivRef = useRef(true)
  useEffect(() => { zhivRef.current = true; return () => { zhivRef.current = false } }, [])
  const [oshSlot, setOshSlot] = useState<Record<string, string>>({})
  const napisatVOkne = async (slot: PlanSlot) => {
    if (pishuLok.includes(slot.id)) return
    setPishuLok(p => [...p, slot.id])
    setOshSlot(o => { const n = { ...o }; delete n[slot.id]; return n })
    const run = { t: Date.now(), id: newRunId() }
    // «пишется» на любом экране кабинета (lib/pishetsya, 08.12): ушла из «Блога», плашка доведет до готового текста
    pishu.nachat(run.id, slot.kod)
    let d: any = null, status = 0
    try {
      const r = await fetch('/api/generate-post/zh13', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runId: run.id, format: slot.kod, slot: { ...slot, iz: slot.id } }),
      })
      status = r.status
      d = await r.json().catch(() => null)
    } catch { status = 0 }
    // ответ оборвался (связь, предел прокси): сервер мог дописать, ищем текст этого запуска до 4 минут
    if (!status || (status >= 502 && status <= 504 && !(d && ('error' in d || 'glavnoe' in d)))) {
      d = await zhdatTekst(run)
      status = d ? 200 : 0
    }
    setPishuLok(p => p.filter(x => x !== slot.id))
    onReload(); refresh?.()
    const okno = oknoRef.current
    const vidno = zhivRef.current && !!okno && 'slot' in okno && okno.slot.id === slot.id
    if (status === 200 && d?.glavnoe && d.postId) {
      if (vidno) pishu.ubrat(run.id); else pishu.gotovo(run.id, d.postId)
    } else if (vidno || zhivRef.current) pishu.ubrat(run.id)
    else pishu.oshibka(run.id, !status ? 'nevedomo' : status === 429 || status === 409 || status === 422 ? 'otkaz' : 'sboy', typeof d?.message === 'string' ? d.message : '')
    if (status === 200 && d?.glavnoe && d.postId) {
      const cur = oknoRef.current
      // окно этой темы еще открыто: показываем готовый текст; закрыто или открыто другое: текст ждет в плане
      if (cur && 'slot' in cur && cur.slot.id === slot.id) setOkno({ postId: d.postId })
      return
    }
    const msg = status === 409 && d?.error === 'slot_stale' ? OKNO.ustarel : !status ? OKNO.obryv : typeof d?.message === 'string' && d.message ? d.message : OKNO.neVyshlo
    setOshSlot(o => ({ ...o, [slot.id]: msg }))
  }
  const planDlya: PlanDannye = pishuLok.length ? { ...plan, pishu: [...new Set([...(plan.pishu || []), ...pishuLok])] } : plan

  const os = plan.osnova
  const estZapis = !!os?.zapis && os.zapis.kak !== 'net'
  const ritmImya = PLAN_T.ritmStroka(ritm)
  const shirokiy = useShirokiy()
  const priglSost = !prigl ? OSNOVA_T.priglVykl : !estZapis ? OSNOVA_T.priglNetZapisiKor : OSNOVA_T.priglVkl
  const rubSost = os?.rubrika ? `«${os.rubrika.imya}»` : OSNOVA_T.rubNet

  return (
    // на компьютере календарь шире (дизайнер 02.12): колонка до 1076 px, остальные блоки держат прежние 656 px
    <div className="px-4 pt-3 lg:px-12 lg:pt-11 pb-8 xl:max-w-[1076px]">
      <h1 className="text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{OSNOVA_T.blog}</h1>
      <Squiggle variant={0} width="90px" />

      <div className="mt-4 space-y-2 max-w-[656px]">
        <Stroka href="/dashboard/osnova" zag={OSNOVA_T.dlyaKogo} sost={os?.bol || OSNOVA_T.dlyaKogoVybrat} deystvie={os?.bol ? OSNOVA_T.pomenyat : OSNOVA_T.polosaBolK} />
        <Stroka href="/dashboard/osnova/profil" zag={OSNOVA_T.nastrProfil}
          sost={plan.profil?.sobrano ? OSNOVA_T.profilGotovo(plan.profil.gotovo) : OSNOVA_T.profilNe}
          deystvie={plan.profil?.sobrano ? OSNOVA_T.otkryt : OSNOVA_T.polosaProfilK} />
        {plan.razbor && <Stroka href="/dashboard/razbor" zag={OSNOVA_T.razborBloga} sost={`@${plan.razbor.nik}`} deystvie={OSNOVA_T.otkryt} />}
      </div>

      <section className="mt-7" aria-labelledby="plan-zag">
        <h2 id="plan-zag" className="text-[20px] font-semibold text-brand-text">{OSNOVA_T.plan}</h2>
        {!shirokiy && (
          <button type="button" onClick={() => setList('ritm')} className="mt-1 min-h-11 inline-flex items-center gap-1 text-[15px] text-brand-text-secondary cursor-pointer">
            {ritmImya}<span className="font-semibold text-brand-accent">{' · '}{OSNOVA_T.pomenyat}</span>
          </button>
        )}

        {/* готовый текст недели и так стоит в карточке «Эта неделя» с «Текст готов, открыть»: второй раз не показываем */}
        {plan.nezabran && !(plan.napisanoNedeli || []).some(x => x.postId === plan.nezabran!.postId) && (
          <div className="mt-3 max-w-[656px] rounded-2xl bg-brand-card border border-brand-border p-4">
            <p className="text-[13px] text-brand-muted">{PLAN_T.nezabranMetka}</p>
            <p className="mt-1 text-[16px] leading-[22px] font-semibold text-brand-text">{sZaglavnoy(plan.nezabran.stroka)}</p>
            <button type="button" onClick={() => otkrytTekst(plan.nezabran!.postId)} className="mt-2 inline-flex h-11 items-center font-semibold text-brand-accent cursor-pointer">{PLAN_T.otkryt}</button>
          </div>
        )}

        {!plan.vse.length && (
          <div className="mt-3">
            <p className="text-[15px] text-brand-text">{PLAN_T.pusto}</p>
            <Link href="/dashboard/edit-profile" className="mt-2 inline-flex h-11 items-center font-semibold text-brand-accent">{PLAN_T.pustoKnopka}</Link>
          </div>
        )}
        {/* один из двух по ширине экрана (не скрытием стилями): у обоих опрос плана, пока пишется неделя */}
        {shirokiy
          ? <PlanKalendar plan={planDlya} ritm={ritm} napisat={napisat} otkrytTekst={otkrytTekst} onReload={onReload} onRitm={() => setList('ritm')} ritmImya={ritmImya} />
          : <Nedeli plan={planDlya} ritm={ritm} napisat={napisat} otkrytTekst={otkrytTekst} onReload={onReload} />}
        <p className="mt-3 text-[13px] text-brand-muted">{PLAN_T.podozhdet}</p>
      </section>

      <section className="mt-7 max-w-[656px]" aria-labelledby="plan-v-tekstah">
        <h2 id="plan-v-tekstah" className="text-[20px] font-semibold text-brand-text">{OSNOVA_T.vTekstah}</h2>
        <div className="mt-2 space-y-2">
          <Stroka onClick={() => setList('prigl')} zag={OSNOVA_T.priglZag} sost={priglSost} deystvie={OSNOVA_T.pomenyat} />
          <Stroka onClick={() => setList('rub')} zag={OSNOVA_T.rubZag} sost={rubSost} deystvie={os?.rubrika ? OSNOVA_T.pomenyat : plan.rubrikaPredlozhenie ? OSNOVA_T.polosaRubK : OSNOVA_T.podrobnee} />
        </div>
      </section>
      {(osh || sboy) && <p role="status" className="mt-3 text-[14px] text-brand-text">{PLAN_T.neVyshlo}</p>}

      <TemaOkno key={okno ? ('postId' in okno ? `t${okno.postId}` : `s${okno.slot.id}`) : 'net'} okno={okno}
        pishetsya={!!okno && 'slot' in okno && (planDlya.pishu || []).includes(okno.slot.id)}
        oshibka={okno && 'slot' in okno ? oshSlot[okno.slot.id] : undefined}
        onNapisat={napisatVOkne} onClose={() => setOkno(null)} onIzmenilos={onReload} />

      {/* ритм */}
      <BottomSheet open={list === 'ritm'} onClose={() => setList('')} title={PLAN_T.ritmZag}>
        <div role="radiogroup" aria-label={PLAN_T.ritmZag} className="space-y-2 pb-2">
          {PLAN_T.ritm.map(r => (
            <button key={r.v} type="button" role="radio" aria-checked={ritm === r.v} onClick={() => vybratRitm(r.v)} disabled={busy}
              className={`w-full min-h-[56px] px-4 py-2.5 rounded-2xl border-[1.5px] text-left flex items-center gap-3 cursor-pointer ${ritm === r.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-brand-text">{r.imya}</span>
                <span className="block text-[14px] text-brand-text-secondary">{r.pod}</span>
              </span>
              {busy && ritm === r.v ? <Loader2 className="w-4 h-4 animate-spin" /> : ritm === r.v ? <Check className="w-5 h-5 text-brand-accent" aria-hidden="true" /> : null}
            </button>
          ))}
          <p className="text-[13px] text-brand-muted">{PLAN_T.ritmPod}</p>
        </div>
      </BottomSheet>

      {/* приглашение */}
      <BottomSheet open={list === 'prigl'} onClose={() => setList('')} title={OSNOVA_T.priglZag}>
        <div className="pb-2">
          <button type="button" role="switch" aria-checked={prigl} onClick={pereklPrigl} className="w-full min-h-11 flex items-start gap-3 text-left cursor-pointer">
            <span className="min-w-0 flex-1 text-[15px] leading-[22px] text-brand-text-secondary">{OSNOVA_T.priglPod}</span>
            <span aria-hidden className={`shrink-0 mt-0.5 relative w-[52px] h-8 rounded-full transition ${prigl ? 'bg-brand-accent' : 'bg-brand-border'}`}>
              <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${prigl ? 'left-[24px]' : 'left-1'}`} />
            </span>
          </button>
          {prigl && !estZapis && (
            <p className="mt-3 text-[15px] leading-[22px] text-brand-text">{OSNOVA_T.priglNetZapisi}{' '}
              <Link href="/dashboard/osnova/profil?shag=2" className="font-semibold text-brand-accent">{OSNOVA_T.ukazatZapis}</Link></p>
          )}
          {prigl && estZapis && !!os?.priglasheniya?.length && (
            <div className="mt-3">
              <p className="text-[13px] text-brand-muted">{OSNOVA_T.priglPrimery}</p>
              <ul className="mt-1 space-y-1">{os.priglasheniya.slice(0, 3).map(s => <li key={s} className="text-[15px] leading-[22px] text-brand-text-secondary">«{s}»</li>)}</ul>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* рубрика: своя, предложение или «предложим позже» */}
      {plan.rubrikaPredlozhenie && !os?.rubrika
        ? <RubrikaList open={list === 'rub'} rubrika={plan.rubrikaPredlozhenie} onClose={() => setList('')} onGotovo={() => { setList(''); onReload() }} />
        : (
          <BottomSheet open={list === 'rub'} onClose={() => setList('')} title={OSNOVA_T.rubZag}
            footer={os?.rubrika ? <button type="button" disabled={busy} onClick={ubratRubriku} className={`w-full ${BTN_P}`}>{OSNOVA_T.rubUbrat}</button> : undefined}>
            <div className="pb-2">
              {os?.rubrika ? <>
                <p className="text-[17px] font-semibold text-brand-text">«{os.rubrika.imya}»</p>
                <p className="mt-0.5 text-[15px] leading-[22px] text-brand-text-secondary">{os.rubrika.kak}</p>
              </> : <p className="text-[15px] leading-[22px] text-brand-text-secondary">{OSNOVA_T.rubPozzhe}{os?.rubrika === undefined ? `. ${os?.bol ? OSNOVA_T.rubKogda : OSNOVA_T.rubKogdaBezBol}` : ''}</p>}
            </div>
          </BottomSheet>
        )}
    </div>
  )
}
