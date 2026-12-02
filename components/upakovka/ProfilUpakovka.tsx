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
import { UPAK_T } from '@/lib/kontent-plan/teksty'
import BottomSheet from '@/components/make/BottomSheet'
import { track } from '@/lib/track'

type Fakty = { imya?: string; metod?: string; stazh?: string; obrazovanie?: string; gde?: string; gorod?: string; dlit?: number; cena?: number | null; otmena?: string; znakomstvo?: boolean; skolko?: string }
export type UpakView = {
  v2: boolean; bol: string | null; imyaProfilya: string; fakty: Fakty | null; shapka: { imya: string; bio: string } | null
  krugi: Record<string, { rol: string }[]>; versiya: string; stil: string; foto: boolean; sobrano: boolean; pravki: boolean; dlinno: Record<string, boolean[]>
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
  const [zakrepOpen, setZakrepOpen] = useState(false)
  const rec = useVoiceRecorder(t => setF(x => ({ ...x, metod: appendVoiceText(x.metod || '', t) })), { purpose: 'osnova' })

  // keep: после смены стиля шапку на экране не трогаем (ревью 02.12: правка затиралась раньше, чем доходило сохранение)
  const zagruzit = (keep = false) => fetch('/api/upakovka').then(r => (r.ok ? r.json() : Promise.reject())).then((j: UpakView) => {
    if (!j.v2) { router.replace('/dashboard/make'); return }
    setD(j); setErr(false)
    if (!keep) {
      setF(j.fakty || { imya: j.imyaProfilya || '' })
      if (j.shapka) setShapka(j.shapka)
      setShag(j.sobrano ? null : 0)
    }
  }).catch(() => setErr(true))
  useEffect(() => { zagruzit() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<Fakty>) => setF(x => ({ ...x, ...p }))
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
  const kopirovat = async (pole: 'imya' | 'bio') => {
    const t = shapka[pole]
    try { await navigator.clipboard.writeText(t); setKop(pole); track('pack_copy', { field: pole }); setTimeout(() => setKop(''), 2000) } catch {}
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
  if (err) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.neVyshlo}</p><button type="button" onClick={() => zagruzit()} className={`mt-3 ${BTN_S}`}>{UPAK_T.eshche}</button></div>
  if (!d) return <div className={PAD}><Loader2 className="w-5 h-5 animate-spin text-brand-muted" /></div>
  if (!d.bol) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.netBoli}</p><Link href="/dashboard/osnova" className={`mt-3 ${BTN_P}`}>{UPAK_T.vybrat}</Link></div>

  // ---------- анкета ----------
  if (shag !== null) {
    const posled = shag === 2
    return (
      <div className="min-h-[calc(100dvh-64px)] lg:min-h-0 flex flex-col overflow-x-clip">
        <div className={`${PAD} flex-1`}>
          <button type="button" onClick={() => (shag === 0 ? (d.sobrano ? setShag(null) : router.push('/dashboard/osnova')) : setShag((shag - 1) as 0 | 1))} aria-label={UPAK_T.nazad}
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
              <Chips id="u-otmena" label={UPAK_T.otmena} var={UPAK_T.otmenaVar} value={f.otmena} onChange={v => set({ otmena: v || undefined })} />
              <Chips id="u-zn" label={UPAK_T.znakomstvo} var={[{ v: 'da', imya: 'Да' }, { v: 'net', imya: 'Нет' }]} value={f.znakomstvo === undefined ? undefined : f.znakomstvo ? 'da' : 'net'} onChange={v => set({ znakomstvo: v === 'da' })} />
              <Chips id="u-sk" label={UPAK_T.skolko} var={UPAK_T.skolkoVar} value={f.skolko} onChange={v => set({ skolko: v })} />
            </>}
          </div>
          {sbor && sbor !== 'idet' && <p role="status" className="mt-4 text-[15px] text-brand-text">{UPAK_T[sbor === 'osh' ? 'oshibka' : sbor]}</p>}
        </div>
        <div className="sticky bottom-0 z-10 bg-brand-bg/95 backdrop-blur border-t border-brand-border px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-12 xl:max-w-[752px] flex flex-col lg:flex-row lg:items-center gap-1">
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
  return (
    <div className={PAD}>
      <Link href="/dashboard/osnova" aria-label="Назад" className="-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2"><ArrowLeft className="w-5 h-5" /></Link>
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
          <div className="mt-4 grid grid-cols-3 gap-1">
            {[0, 1, 2].map(i => (
              <button key={i} type="button" onClick={() => setZakrepOpen(x => !x)} aria-expanded={zakrepOpen}
                className="aspect-[4/5] rounded-md bg-brand-soft-2 border border-dashed border-brand-border-soft flex items-center justify-center text-[12px] text-brand-muted cursor-pointer">{UPAK_T.zakrepMesto}</button>
            ))}
          </div>
          {zakrepOpen && <p className="mt-2 text-[14px] leading-5 text-brand-text-secondary">{UPAK_T.zakrepTekst}</p>}
        </div>
        {!d.foto && <p className="mt-2 text-[14px] leading-5 text-brand-muted">{UPAK_T.foto} · <Link href="/dashboard/settings#carousel" className="font-semibold text-brand-text-secondary underline-offset-2 hover:underline">{UPAK_T.fotoKnopka}</Link></p>}
      </section>

      {/* что сделать в Instagram по шагам, с «Скопировать» прямо в шаге */}
      <section className="mt-7" aria-labelledby="u-shagi">
        <h2 id="u-shagi" className="text-[17px] font-semibold text-brand-text">{UPAK_T.shagiZag}</h2>
        <ol className="mt-2 space-y-4 list-decimal pl-5 text-[15px] leading-[22px] text-brand-text">
          {(['imya', 'bio'] as const).map(pole => (
            <li key={pole}>
              <p className="text-brand-text-secondary">{pole === 'imya' ? UPAK_T.shagImya : UPAK_T.shagBio}</p>
              <p className="mt-1 rounded-xl bg-brand-card border border-brand-border px-3 py-2 whitespace-pre-line break-words">{shapka[pole]}</p>
              <button type="button" onClick={() => kopirovat(pole)} className={TIHO}>{kop === pole ? <><Check className="w-4 h-4" />{UPAK_T.skopirovano}</> : <><Copy className="w-4 h-4" />{UPAK_T.skopirovat}</>}</button>
            </li>
          ))}
          <li>
            <p className="text-brand-text-secondary">{UPAK_T.shagKrugi}</p>
            <div className="mt-1 flex flex-wrap gap-x-4">
              {krugi.map(k => <Link key={k} href={`/dashboard/osnova/profil/krug?k=${k}`} className="inline-flex h-11 items-center font-semibold text-brand-accent">{UPAK_T.krugi[k]}<ChevronRight className="w-4 h-4" /></Link>)}
            </div>
          </li>
          <li><p className="text-brand-text-secondary">{UPAK_T.zakrepTekst}</p></li>
        </ol>
      </section>

      <section className="mt-7" aria-labelledby="u-stil">
        <h2 id="u-stil" className="text-[17px] font-semibold text-brand-text">{UPAK_T.stil}</h2>
        <p className="text-[14px] text-brand-muted">{UPAK_T.stilPod}</p>
        <div role="radiogroup" aria-labelledby="u-stil" className="mt-2 flex flex-wrap gap-2">
          {UPAK_T.stili.map(s => (
            <button key={s.v} type="button" role="radio" aria-checked={d.stil === s.v} onClick={() => stil(s.v)}
              className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer ${d.stil === s.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>{s.imya}</button>
          ))}
        </div>
      </section>

      <section className="mt-7" aria-labelledby="u-zakrep">
        <h2 id="u-zakrep" className="text-[17px] font-semibold text-brand-text">{UPAK_T.zakrep}</h2>
        <p className="mt-1 text-[15px] leading-[22px] text-brand-text-secondary">{UPAK_T.zakrepTekst}</p>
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
        </div>
      </BottomSheet>
      <p role="status" className="mt-2 min-h-5 text-[13px] text-brand-muted">{shSave === 'ok' ? UPAK_T.sohraneno : shSave === 'osh' ? UPAK_T.neVyshlo : ''}</p>
    </div>
  )
}
