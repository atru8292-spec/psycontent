'use client'
// «Твой профиль» (упаковка, 02.12; спецификация designer-psycont): анкета фактов на трех коротких экранах, потом хаб:
// шапка с «Скопировать», два круга «Актуального» с превью, стиль профиля, совет про закреп. Факты только с ее слов,
// пропущенное не попадает в сторис. Голос purpose=osnova: в память голоса не идет.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, ChevronRight, Copy, Loader2 } from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import { VoiceButton, VoiceStatus } from '@/components/VoiceButton'
import { appendVoiceText } from '@/components/VoiceTextarea'
import { useVoiceRecorder } from '@/lib/use-voice-recorder'
import { BTN_P, BTN_S } from '@/components/make/zh13/knopki'
import { OSNOVA_T, UPAK_T } from '@/lib/kontent-plan/teksty'
import BottomSheet from '@/components/make/BottomSheet'
import { track } from '@/lib/track'

type Fakty = { imya?: string; metod?: string; stazh?: string; obrazovanie?: string; gde?: string; gorod?: string; dlit?: number; cena?: number | null; otmena?: string; znakomstvo?: boolean; skolko?: string }
export type UpakView = {
  v2: boolean; bol: string | null; zapis: { kak: string; adres?: string } | null; imyaProfilya: string; fakty: Fakty | null; shapka: { imya: string; bio: string } | null
  krugi: Record<string, { rol: string }[]>; gotovo?: Partial<Record<'shapka' | 'terapiya' | 'obomne' | 'zakrep', boolean>>; versiya: string; stil: string; foto: boolean; sobrano: boolean; pravki: boolean; dlinno: Record<string, boolean[]>
}
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center gap-1.5 hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40'
const POLE = 'w-full rounded-xl bg-brand-card border border-brand-border px-3 text-[16px] text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-accent'
const post = (body: Record<string, unknown>) => fetch('/api/upakovka', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
export const pngUrl = (krug: string, n: number, v: string) => `/api/upakovka/png?krug=${krug}&n=${n}&v=${v}`

function Chips<T extends string>({ id, label, var: vs, value, onChange }: { id: string; label: string; var: { v: T; imya: string }[]; value: T | undefined; onChange: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend id={id} className="text-[15px] font-semibold text-brand-text">{label}</legend>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 flex flex-wrap gap-2">
        {vs.map(x => (
          <button key={x.v} type="button" role="radio" aria-checked={value === x.v} onClick={() => onChange(x.v)}
            className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer inline-flex items-center gap-1.5 ${value === x.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
            {value === x.v && <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" />}{x.imya}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function ProfilUpakovka() {
  const router = useRouter()
  const [d, setD] = useState<UpakView | null>(null)
  const [err, setErr] = useState(false)
  const [shag, setShag] = useState<0 | 1 | 2 | null>(null) // null: хаб
  const [f, setF] = useState<Fakty>({})
  const [sbor, setSbor] = useState<'' | 'idet' | 'osh' | 'chasto' | 'netBoli'>('')
  const [shapka, setShapka] = useState({ imya: '', bio: '' })
  const [kop, setKop] = useState<'' | 'imya' | 'bio'>('')
  const [shSave, setShSave] = useState<'' | 'ok' | 'osh'>('')
  const [tochno, setTochno] = useState(false) // подтверждение пересборки, если сторис правили руками
  const [shapkaOpen, setShapkaOpen] = useState(false)
  // как к тебе записаться (переехало из «Для кого твой блог», дизайнер 02.12): пишется в план, оттуда берут приглашения и сторис
  const [zapis, setZapis] = useState<{ kak: string; adres?: string } | null>(null)
  const [tg, setTg] = useState('')
  const [tgOsh, setTgOsh] = useState(false)
  const [zapisOsh, setZapisOsh] = useState(false)
  const [otmOsh, setOtmOsh] = useState(false)
  const [zakrepOpen, setZakrepOpen] = useState(false)
  const [stilOpen, setStilOpen] = useState(false)
  const [gotovo, setGotovo] = useState<Partial<Record<'shapka' | 'terapiya' | 'obomne' | 'zakrep', boolean>>>({})
  const [skop, setSkop] = useState<{ imya?: boolean; bio?: boolean }>({})
  const rec = useVoiceRecorder(t => setF(x => ({ ...x, metod: appendVoiceText(x.metod || '', t) })), { purpose: 'osnova' })

  // keep: после смены стиля шапку на экране не трогаем (ревью 02.12: правка затиралась раньше, чем доходило сохранение)
  const zagruzit = (keep = false) => fetch('/api/upakovka').then(r => (r.ok ? r.json() : Promise.reject())).then((j: UpakView) => {
    if (!j.v2) { router.replace('/dashboard/make'); return }
    setD(j); setErr(false)
    if (!keep) {
      setGotovo(j.gotovo || {})
      setZapis(j.zapis || null); setTg(j.zapis?.kak === 'tg' ? j.zapis.adres || '' : '')
      setF(j.fakty || { imya: j.imyaProfilya || '' })
      if (j.shapka) setShapka(j.shapka)
      // ?shag=2: сразу шаг «Запись» (из «Блога»: «Указать, как записаться»)
      const sh = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('shag') : null
      setShag(sh === '2' ? 2 : j.sobrano ? null : 0)
    }
  }).catch(() => setErr(true))
  useEffect(() => { zagruzit() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<Fakty>) => setF(x => ({ ...x, ...p }))
  const sohranitZapis = async (kak: string, adres?: string) => {
    setTgOsh(false)
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'zapis', kak, ...(adres ? { adres } : {}) }) }).catch(() => null)
    if (r && r.status === 400) { setTgOsh(true); return }
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (j?.ok) { setZapis({ kak, ...(j.adres ? { adres: j.adres } : {}) }); if (j.adres) setTg(j.adres); setZapisOsh(false) }
    else setZapisOsh(true)
  }
  const sobrat = async () => {
    setTochno(false)
    setSbor('idet')
    const r1 = await post({ action: 'fakty', fakty: f })
    if (!r1 || !r1.ok) { setSbor('osh'); return }
    const r = await post({ action: 'sobrat' })
    if (r && r.status === 429) { setSbor('chasto'); return }
    if (r && r.status === 409) { setSbor('netBoli'); return }
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (!j) { setSbor('osh'); return }
    setD(j); if (j.shapka) setShapka(j.shapka); setShag(null); setSbor('')
  }
  const otmetit = async (shag: 'shapka' | 'terapiya' | 'obomne' | 'zakrep', v: boolean) => {
    setGotovo(g => ({ ...g, [shag]: v }))
    setOtmOsh(false)
    const r = await post({ action: 'otmetka', shag, v })
    if (!r || !r.ok) { setGotovo(g => ({ ...g, [shag]: !v })); setOtmOsh(true) }
  }
  const kopirovat = async (pole: 'imya' | 'bio') => {
    const t = shapka[pole]
    try {
      await navigator.clipboard.writeText(t); setKop(pole); track('pack_copy', { field: pole }); setTimeout(() => setKop(''), 2000)
      // шапка отмечается сама, когда скопированы обе строки
      const sk = { ...skop, [pole]: true }; setSkop(sk)
      if (sk.imya && sk.bio && !gotovo.shapka) otmetit('shapka', true)
    } catch {}
  }
  const sohranitShapku = async () => {
    if (d?.shapka && d.shapka.imya === shapka.imya && d.shapka.bio === shapka.bio) return
    const r = await post({ action: 'shapka', imya: shapka.imya, bio: shapka.bio })
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (j?.ok) { setShSave('ok'); setD(x => (x ? { ...x, shapka: { ...shapka } } : x)); setTimeout(() => setShSave(''), 2000) } else setShSave('osh')
  }
  const stil = async (style: string) => {
    if (!d || style === d.stil) return
    setD({ ...d, stil: style })
    const r = await post({ action: 'stil', style })
    if (r && r.ok) zagruzit(true)
  }

  const PAD = 'px-4 pt-3 lg:px-12 lg:pt-11 pb-10 xl:max-w-[752px]'
  // назад туда, откуда пришли: с полоски на «Написать» к тексту, иначе в «Блог» (дизайнер 02.12)
  const nazadHref = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('iz') === 'segodnya' ? '/dashboard/make' : '/dashboard/content-plan'
  if (err) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.neVyshlo}</p><button type="button" onClick={() => zagruzit()} className={`mt-3 ${BTN_S}`}>{UPAK_T.eshche}</button></div>
  if (!d) return <div className={PAD}><Loader2 className="w-5 h-5 animate-spin text-brand-muted" /></div>
  if (!d.bol) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.netBoli}</p><Link href="/dashboard/osnova" className={`mt-3 ${BTN_P}`}>{UPAK_T.vybrat}</Link></div>

  // ---------- анкета ----------
  if (shag !== null) {
    const posled = shag === 2
    return (
      <div className="flex flex-col overflow-x-clip">
        <div className={`${PAD} flex-1`}>
          <button type="button" onClick={() => (shag === 0 ? (d.sobrano ? setShag(null) : router.push(nazadHref)) : setShag((shag - 1) as 0 | 1))} aria-label={UPAK_T.nazad}
            className="-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2 cursor-pointer"><ArrowLeft className="w-5 h-5" /></button>
          <p className="mt-1 text-[13px] text-brand-muted">{UPAK_T.zag} · {shag + 1} из 3</p>
          <h1 className="mt-0.5 text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{UPAK_T.shagi[shag]}</h1>
          <Squiggle variant={0} width="90px" />
          <div className="mt-5 space-y-6">
            {shag === 0 && <>
              <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.imya}</span>
                <input id="u-imya" value={f.imya || ''} onChange={e => set({ imya: e.target.value.slice(0, 40) })} className={`mt-2 h-12 ${POLE}`} /></label>
              <div><span id="u-metod-l" className="text-[15px] font-semibold text-brand-text">{UPAK_T.metod}</span>
                <div className="relative mt-2">
                  <textarea id="u-metod" aria-labelledby="u-metod-l" value={f.metod || ''} onChange={e => set({ metod: e.target.value.slice(0, 300) })} placeholder={UPAK_T.metodPh} rows={3} className={`py-3 pb-12 resize-none ${POLE}`} />
                  <div className="absolute right-3 bottom-3"><VoiceButton rec={rec} /></div>
                </div><VoiceStatus rec={rec} /></div>
              <Chips id="u-stazh" label={UPAK_T.stazh} var={UPAK_T.stazhVar} value={f.stazh} onChange={v => set({ stazh: v })} />
              <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.obrazovanie}</span>
                <input id="u-obr" value={f.obrazovanie || ''} onChange={e => set({ obrazovanie: e.target.value.slice(0, 160) })} placeholder={UPAK_T.obrazovaniePh} className={`mt-2 h-12 ${POLE}`} /></label>
            </>}
            {shag === 1 && <>
              <Chips id="u-gde" label={UPAK_T.gde} var={UPAK_T.gdeVar} value={f.gde} onChange={v => set({ gde: v })} />
              {(f.gde === 'gorod' || f.gde === 'oba') && <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.gorod}</span>
                <input id="u-gorod" value={f.gorod || ''} onChange={e => set({ gorod: e.target.value.slice(0, 40) })} className={`mt-2 h-12 ${POLE}`} /></label>}
              <Chips id="u-dlit" label={UPAK_T.dlit} var={[{ v: '50', imya: '50 минут' }, { v: '55', imya: '55 минут' }, { v: '60', imya: '60 минут' }, { v: '90', imya: '90 минут' }]} value={f.dlit ? String(f.dlit) as '50' : undefined} onChange={v => set({ dlit: Number(v) })} />
              <div>
                <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.cena}</span>
                  <input id="u-cena" inputMode="numeric" disabled={f.cena === null} value={typeof f.cena === 'number' ? String(f.cena) : ''} onChange={e => { const n = parseInt(e.target.value.replace(/\D/g, '').slice(0, 6), 10); set({ cena: Number.isFinite(n) ? n : undefined }) }} className={`mt-2 h-12 max-w-[200px] disabled:opacity-50 ${POLE}`} /></label>
                <label className="mt-2 flex items-center gap-2 min-h-11 cursor-pointer text-[15px] text-brand-text">
                  <input id="u-bezceny" type="checkbox" checked={f.cena === null} onChange={e => set({ cena: e.target.checked ? null : undefined })} className="w-5 h-5 accent-[var(--color-brand-accent)]" />{UPAK_T.bezCeny}</label>
                <p className="text-[13px] leading-[18px] text-brand-muted">{UPAK_T.cenaPod}</p>
              </div>
            </>}
            {shag === 2 && <>
              <div>
                <Chips id="u-zapis" label={OSNOVA_T.zapisZag} var={OSNOVA_T.zapisVar} value={zapis?.kak as 'direct' | undefined} onChange={v => { setZapis({ kak: v }); if (v !== 'tg') sohranitZapis(v) }} />
                {zapis?.kak === 'tg' && <input id="u-tg" value={tg} onChange={e => setTg(e.target.value)} onBlur={() => sohranitZapis('tg', tg.trim())} placeholder={OSNOVA_T.tgPlaceholder} aria-label={OSNOVA_T.tgPlaceholder} className={`mt-2 h-12 ${POLE}`} />}
                {zapis?.kak === 'tg' && tgOsh && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.tgOsh}</p>}
                {zapisOsh && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
                <p className="mt-1.5 text-[13px] text-brand-muted">{OSNOVA_T.zapisPod}</p>
              </div>
              <Chips id="u-otmena" label={UPAK_T.otmena} var={UPAK_T.otmenaVar} value={f.otmena} onChange={v => set({ otmena: v || undefined })} />
              <Chips id="u-zn" label={UPAK_T.znakomstvo} var={[{ v: 'da', imya: 'Да' }, { v: 'net', imya: 'Нет' }]} value={f.znakomstvo === undefined ? undefined : f.znakomstvo ? 'da' : 'net'} onChange={v => set({ znakomstvo: v === 'da' })} />
              <Chips id="u-sk" label={UPAK_T.skolko} var={UPAK_T.skolkoVar} value={f.skolko} onChange={v => set({ skolko: v })} />
            </>}
          </div>
          {sbor && sbor !== 'idet' && <p role="status" className="mt-4 text-[15px] text-brand-text">{UPAK_T[sbor === 'osh' ? 'oshibka' : sbor]}</p>}
        </div>
        <div className="sticky bottom-0 max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))] z-10 bg-brand-bg/95 backdrop-blur border-t border-brand-border px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-12 xl:max-w-[752px] flex flex-col lg:flex-row lg:items-center gap-1">
          <button type="button" disabled={sbor === 'idet'} onClick={() => (posled ? sobrat() : setShag((shag + 1) as 1 | 2))} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>
            {sbor === 'idet' ? <><Loader2 className="w-4 h-4 animate-spin" />{UPAK_T.sobirayu}</> : posled ? UPAK_T.sobrat : UPAK_T.dalshe}
          </button>
          {!posled && <button type="button" onClick={() => setShag((shag + 1) as 1 | 2)} className={`${TIHO} justify-center lg:ml-3`}>{UPAK_T.propustit}</button>}
        </div>
      </div>
    )
  }

  // ---------- хаб ----------
  const krugi = ['terapiya', 'obomne'].filter(k => d.krugi[k]?.length)
  const gotovoN = (['shapka', 'terapiya', 'obomne', 'zakrep'] as const).filter(k => gotovo[k]).length
  return (
    <div className={PAD}>
      <Link href={nazadHref} aria-label="Назад" className="-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2"><ArrowLeft className="w-5 h-5" /></Link>
      <h1 className="mt-1 text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{UPAK_T.zag}</h1>
      <Squiggle variant={0} width="90px" />
      <p className="mt-3 text-[15px] leading-[22px] text-brand-text-secondary">{UPAK_T.pod}</p>

      {/* схема профиля как в Instagram (02.12, Арина: экран полями был непонятен): каждая часть нажимается */}
      <section className="mt-6" aria-labelledby="u-prev">
        <h2 id="u-prev" className="text-[17px] font-semibold text-brand-text">{UPAK_T.prevZag}</h2>
        <p className="text-[14px] text-brand-muted">{UPAK_T.prevPod}</p>
        <div className="mt-2 rounded-2xl bg-brand-card border border-brand-border p-4">
          <button type="button" onClick={() => setShapkaOpen(true)} className="w-full text-left flex items-start gap-4 rounded-xl -m-1.5 p-1.5 hover:bg-brand-soft-2 cursor-pointer" aria-label={UPAK_T.pravkaShapki}>
            {d.foto
              /* eslint-disable-next-line @next/next/no-img-element */
              ? <img src={`/api/upakovka/png?avatar=1&v=${d.versiya}`} alt="" width={72} height={72} className="w-[72px] h-[72px] rounded-full object-cover shrink-0 border border-brand-border" />
              : <span aria-hidden className="w-[72px] h-[72px] rounded-full bg-brand-soft border border-brand-border-soft flex items-center justify-center text-[28px] font-semibold text-brand-text shrink-0">{(shapka.imya || d.imyaProfilya || '·').slice(0, 1).toUpperCase()}</span>}
            <span className="min-w-0 flex-1 pt-1">
              <span className="block text-[15px] font-semibold leading-5 text-brand-text break-words">{shapka.imya || UPAK_T.shapkaImya}</span>
              <span className="block mt-1 text-[14px] leading-5 text-brand-text whitespace-pre-line break-words">{shapka.bio}</span>
            </span>
          </button>
          <div className="mt-4 flex gap-4 overflow-x-auto min-w-0" aria-label={UPAK_T.aktualnoe}>
            {krugi.map(k => (
              <Link key={k} href={`/dashboard/osnova/profil/krug?k=${k}`} className="shrink-0 w-[72px] flex flex-col items-center gap-1.5 rounded-xl hover:bg-brand-soft-2 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/upakovka/png?cover=${k}&v=${d.versiya}`} alt="" width={60} height={60} className="w-[60px] h-[60px] rounded-full border-2 border-brand-border" />
                <span className="text-[12px] leading-4 text-brand-text text-center">{k === 'terapiya' ? 'Терапия' : 'Обо мне'}</span>
              </Link>
            ))}
          </div>
          {/* закрепы одной строкой, ведет к шагу (дизайнер 02.12: сетка дублировала чек-лист и сдвигала его вниз) */}
          <button type="button" onClick={() => document.getElementById('u-shag-zakrep')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="mt-3 w-full min-h-11 rounded-lg border border-dashed border-brand-border-soft bg-brand-soft-2 text-[13px] text-brand-muted cursor-pointer">{UPAK_T.zakrepMesta}</button>
        </div>
        {!d.foto && <p className="mt-2 text-[14px] leading-5 text-brand-muted">{UPAK_T.foto} · <Link href="/dashboard/settings#carousel" className="font-semibold text-brand-text-secondary underline-offset-2 hover:underline">{UPAK_T.fotoKnopka}</Link></p>}
      </section>

      {/* чек-лист «Готово N из 4» (дизайнер 02.12): шапка, два круга, закреп; каждый шаг отмечается */}
      <section className="mt-7" aria-labelledby="u-shagi">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="u-shagi" className="text-[17px] font-semibold text-brand-text">{UPAK_T.shagiZag}</h2>
          <span className="shrink-0 text-[14px] text-brand-muted tabular-nums">{UPAK_T.gotovoN(gotovoN)}</span>
        </div>
        {gotovoN >= 4 && (
          <div className="mt-2 rounded-2xl bg-brand-soft-2 border border-brand-border-soft p-4">
            <p className="text-[15px] leading-[22px] text-brand-text">{UPAK_T.vseGotovo}</p>
            <Link href="/dashboard/make" className={`mt-3 w-full lg:w-auto ${BTN_P} lg:px-7`}>{UPAK_T.napisatTekst}</Link>
          </div>
        )}
        <ol className="mt-3 space-y-3">
          <Shag n={1} gotov={!!gotovo.shapka} zag={UPAK_T.shapka} onToggle={() => otmetit('shapka', !gotovo.shapka)}>
            <p className="text-[14px] leading-5 text-brand-text-secondary">{UPAK_T.shapkaKak}</p>
            {(['imya', 'bio'] as const).map(pole => (
              <div key={pole} className="mt-2">
                <p className="text-[13px] text-brand-muted">{pole === 'imya' ? UPAK_T.shapkaImya : UPAK_T.shapkaBio}</p>
                <p className="mt-0.5 rounded-xl bg-brand-bg border border-brand-border px-3 py-2 text-[15px] leading-[21px] text-brand-text whitespace-pre-line break-words">{shapka[pole]}</p>
                <button type="button" onClick={() => kopirovat(pole)} className={TIHO}>{kop === pole ? <><Check className="w-4 h-4" />{UPAK_T.skopirovano}</> : <><Copy className="w-4 h-4" />{UPAK_T.skopirovat}</>}</button>
              </div>
            ))}
          </Shag>
          {krugi.map((k, i) => (
            <Shag key={k} n={i + 2} gotov={!!gotovo[k as 'terapiya']} zag={UPAK_T.krugZag(UPAK_T.krugi[k])} onToggle={() => otmetit(k as 'terapiya', !gotovo[k as 'terapiya'])}>
              {i === 0 && (
                <div className="flex flex-wrap items-center gap-x-1 text-[14px] text-brand-text-secondary">
                  {UPAK_T.stilStroka(UPAK_T.stili.find(s => s.v === d.stil)?.imya || UPAK_T.stili[1].imya)}
                  <button type="button" onClick={() => setStilOpen(x => !x)} aria-expanded={stilOpen} className="min-h-11 px-1 font-semibold text-brand-accent cursor-pointer">{UPAK_T.pomenyat}</button>
                </div>
              )}
              {i === 0 && stilOpen && (
                <div role="radiogroup" aria-label={UPAK_T.stil} className="mt-1 mb-2 flex flex-wrap gap-2">
                  {UPAK_T.stili.map(s => (
                    <button key={s.v} type="button" role="radio" aria-checked={d.stil === s.v} onClick={() => stil(s.v)}
                      className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer ${d.stil === s.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>{s.imya}</button>
                  ))}
                </div>
              )}
              <Link href={`/dashboard/osnova/profil/krug?k=${k}`} className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pngUrl(k, 1, d.versiya)} alt="" width={45} height={80} className="w-[45px] h-[80px] rounded-md border border-brand-border bg-brand-card shrink-0" />
                <span className="min-w-0 flex-1 text-[14px] text-brand-muted">{UPAK_T.storisN(d.krugi[k].length)}</span>
                <span className="shrink-0 inline-flex items-center text-[15px] font-semibold text-brand-accent">{UPAK_T.otkryt}<ChevronRight className="w-4 h-4" /></span>
              </Link>
            </Shag>
          ))}
          <Shag id="u-shag-zakrep" n={krugi.length + 2} gotov={!!gotovo.zakrep} zag={UPAK_T.zakrep} onToggle={() => otmetit('zakrep', !gotovo.zakrep)}>
            <p className="text-[14px] leading-5 text-brand-text-secondary">{UPAK_T.zakrepTekst}</p>
            {!gotovo.zakrep && <button type="button" onClick={() => otmetit('zakrep', true)} className={TIHO}>{UPAK_T.ponyatno}</button>}
          </Shag>
        </ol>
        {otmOsh && <p role="status" className="mt-2 text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
      </section>

      <div className="mt-6 flex flex-wrap gap-x-4">
        <button type="button" onClick={() => setShag(0)} className={TIHO}>{UPAK_T.fakty}</button>
        <button type="button" disabled={sbor === 'idet'} onClick={() => (d.pravki ? setTochno(true) : sobrat())} className={TIHO}>{sbor === 'idet' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}{UPAK_T.zanovo}</button>
      </div>
      {tochno && (
        <div role="alertdialog" aria-label={UPAK_T.zanovoTochno} className="mt-2 rounded-2xl border border-brand-border bg-brand-card p-4">
          <p className="text-[15px] text-brand-text">{UPAK_T.zanovoTochno}</p>
          <div className="mt-2 flex flex-wrap gap-x-4">
            <button type="button" onClick={sobrat} className="h-11 font-semibold text-brand-accent cursor-pointer">{UPAK_T.zanovoDa}</button>
            <button type="button" onClick={() => setTochno(false)} className={TIHO}>{UPAK_T.otmena2}</button>
          </div>
        </div>
      )}
      {sbor && sbor !== 'idet' && <p role="status" className="mt-2 text-[14px] text-brand-text">{UPAK_T[sbor === 'osh' ? 'oshibka' : sbor]}</p>}

      <BottomSheet open={shapkaOpen} onClose={() => { setShapkaOpen(false); sohranitShapku() }} title={UPAK_T.pravkaShapki}
        footer={<button type="button" onClick={() => { sohranitShapku(); setShapkaOpen(false) }} className={`w-full ${BTN_P}`}>{UPAK_T.sohranit}</button>}>
        <div className="space-y-4 pb-2">
          {(['imya', 'bio'] as const).map(pole => {
            const max = pole === 'imya' ? 64 : 150
            return (
              <div key={pole}>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`u-sh-${pole}`} className="text-[14px] font-semibold text-brand-text">{pole === 'imya' ? UPAK_T.shapkaImya : UPAK_T.shapkaBio}</label>
                  <span className="text-[13px] tabular-nums text-brand-muted">{shapka[pole].length}/{max}</span>
                </div>
                {pole === 'imya' && <p className="text-[13px] text-brand-muted">{UPAK_T.shapkaImyaPod}</p>}
                <textarea id={`u-sh-${pole}`} value={shapka[pole]} rows={pole === 'imya' ? 2 : 4} maxLength={max} onChange={e => setShapka(s => ({ ...s, [pole]: e.target.value.slice(0, max) }))}
                  className={`mt-1.5 py-2.5 resize-none leading-6 ${POLE}`} />
              </div>
            )
          })}
          <p role="status" className="min-h-5 text-[13px] text-brand-muted">{shSave === 'ok' ? UPAK_T.sohraneno : shSave === 'osh' ? UPAK_T.neVyshlo : ''}</p>
        </div>
      </BottomSheet>
    </div>
  )
}

// шаг чек-листа: кружок-отметка, номер, заголовок, содержимое
function Shag({ id, n, gotov, zag, onToggle, children }: { id?: string; n: number; gotov: boolean; zag: string; onToggle: () => void; children: React.ReactNode }) {
  return (
    <li id={id} className={`rounded-2xl border p-4 ${gotov ? 'bg-brand-card border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
      <div className="flex items-center gap-3">
        <button type="button" role="checkbox" aria-checked={gotov} aria-label={zag} onClick={onToggle}
          className={`shrink-0 w-11 h-11 -m-1.5 flex items-center justify-center cursor-pointer`}>
          <span className={`w-7 h-7 rounded-full flex items-center justify-center border-2 ${gotov ? 'bg-brand-accent border-brand-accent text-white' : 'border-brand-border text-brand-muted text-[13px] font-semibold'}`}>
            {gotov ? <Check className="w-4 h-4" aria-hidden="true" /> : n}
          </span>
        </button>
        <p className="min-w-0 flex-1 text-[16px] font-semibold text-brand-text">{zag}</p>
      </div>
      <div className="mt-2 pl-[38px]">{children}</div>
    </li>
  )
}
