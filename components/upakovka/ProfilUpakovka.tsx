'use client'
// «Профиль в Instagram» (упаковка 02.12, путь короче 17.12 по спецификации designer-psycont): для шапки один экран из четырех
// вопросов (имя, стаж, где, запись), известное из «Профиля практики» уже подставлено. Потом профиль: карточка как в Instagram,
// выбор первой строки, копирование, ниже круги «Актуального» и закрепы. Цену, правила и образование спрашиваем, только когда
// человек открывает круг. Модель зовем один раз (sobrat), новые ответы вставляет код (peresobrat). Голос purpose=osnova.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, ChevronRight, Copy, Loader2, Pencil } from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import { VoiceButton, VoiceStatus } from '@/components/VoiceButton'
import { appendVoiceText } from '@/components/VoiceTextarea'
import { useVoiceRecorder } from '@/lib/use-voice-recorder'
import { BTN_P, BTN_S } from '@/components/make/zh13/knopki'
import { OSNOVA_T, UPAK_T } from '@/lib/kontent-plan/teksty'
import BottomSheet from '@/components/make/BottomSheet'
import { track } from '@/lib/track'

type Fakty = { imya?: string; metod?: string; stazh?: string; obrazovanie?: string; gde?: string; gorod?: string; dlit?: number; cena?: number | null; otmena?: string; znakomstvo?: boolean; skolko?: string }
type Krug = 'terapiya' | 'obomne'
type Shag = 'shapka' | Krug | 'zakrep'
export type UpakView = {
  v2: boolean; bol: string | null; zapis: { kak: string; adres?: string } | null; imyaProfilya: string; izPraktiki: { stazh?: string; gde?: string }; fakty: Fakty | null; shapka: { imya: string; bio: string } | null
  pervye: string[]; neVoshlo: boolean; shapkaRuchnaya: boolean; sprosheno: Partial<Record<Krug, boolean>>
  krugi: Record<string, { rol: string }[]>; gotovo?: Partial<Record<Shag, boolean>>; versiya: string; stil: string; foto: boolean; sobrano: boolean; pravki: boolean; pravleny: Record<Krug, boolean>; dlinno: Record<string, boolean[]>
}
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center gap-1.5 hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40'
const POLE = 'w-full rounded-xl bg-brand-card border border-brand-border px-3 text-[16px] text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-accent'
const H2 = 'text-[17px] font-semibold text-brand-text'
const MAX = { imya: 64, bio: 150 } as const
const post = (body: Record<string, unknown>) => fetch('/api/upakovka', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
export const pngUrl = (krug: string, n: number, v: string) => `/api/upakovka/png?krug=${krug}&n=${n}&v=${v}`

function Chips<T extends string>({ id, label, var: vs, value, onChange }: { id: string; label: string; var: { v: T; imya: string }[]; value: T | undefined; onChange: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend id={id} className="text-[15px] font-semibold text-brand-text">{label}</legend>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 flex flex-wrap gap-2">
        {vs.map(x => (
          <button key={x.v} type="button" role="radio" aria-checked={value === x.v} onClick={() => onChange(x.v)}
            className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent ${value === x.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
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
  const [ekran, setEkran] = useState<'profil' | 'shapka' | Krug>('profil')
  const [f, setF] = useState<Fakty>({})
  const [izPraktiki, setIzPraktiki] = useState(false) // часть ответов подставлена, просим проверить
  const [sbor, setSbor] = useState<'' | 'idet' | 'osh' | 'chasto' | 'netBoli'>('')
  const [shapka, setShapka] = useState({ imya: '', bio: '' })
  const [chernovik, setChernovik] = useState<{ imya: string; bio: string } | null>(null) // открытый лист правки
  const [shSave, setShSave] = useState<'' | 'idet' | 'osh'>('')
  const [kop, setKop] = useState<'' | 'imya' | 'bio' | 'osh'>('')
  const [skop, setSkop] = useState<{ imya?: boolean; bio?: boolean }>({})
  const [svoyaStroka, setSvoyaStroka] = useState('') // первая строка, которую человек написал руками
  const [vybor, setVybor] = useState<'' | 'idet' | 'osh' | 'dlinno'>('')
  const [tochno, setTochno] = useState<Krug | 'vse' | null>(null) // пересборка сотрет правки в сторис: переспрашиваем
  const [zapis, setZapis] = useState<{ kak: string; adres?: string } | null>(null)
  const [tg, setTg] = useState('')
  const [tgOsh, setTgOsh] = useState(false)
  const [zapisOsh, setZapisOsh] = useState(false)
  const [gotovo, setGotovo] = useState<Partial<Record<Shag, boolean>>>({})
  const [otmOsh, setOtmOsh] = useState(false)
  const [zakrepOpen, setZakrepOpen] = useState(false)
  const zapisRef = useRef<HTMLDivElement>(null)
  const rec = useVoiceRecorder(t => setF(x => ({ ...x, metod: appendVoiceText(x.metod || '', t).slice(0, 240) })), { purpose: 'osnova' })

  const prinyat = (j: UpakView) => {
    setD(j); setGotovo(j.gotovo || {})
    if (j.shapka) {
      setShapka(j.shapka)
      const perv = j.shapka.bio.split('\n')[0]
      if (perv && j.shapkaRuchnaya && !j.pervye.includes(perv)) setSvoyaStroka(perv)
    }
  }
  const otkryt = (e: typeof ekran) => { setEkran(e); setSbor(''); setTochno(null); window.scrollTo({ top: 0 }) }
  const zagruzit = () => fetch('/api/upakovka').then(r => (r.ok ? r.json() : Promise.reject())).then((j: UpakView) => {
    if (!j.v2) { router.replace('/dashboard/make'); return }
    prinyat(j); setErr(false)
    setZapis(j.zapis || null); setTg(j.zapis?.kak === 'tg' ? j.zapis.adres || '' : '')
    const bylo = j.fakty || {}
    // известное из «Профиля практики» подставляем только в пустое
    setF({ ...bylo, imya: bylo.imya || j.imyaProfilya || '', stazh: bylo.stazh || j.izPraktiki?.stazh, gde: bylo.gde || j.izPraktiki?.gde })
    setIzPraktiki(!j.sobrano && !j.fakty && !!(j.izPraktiki?.stazh || j.izPraktiki?.gde))
    // ?shag=2 из «Блога» («Указать, как записаться»): вопросы шапки сразу на записи; ?shag=terapiya из круга: его вопросы
    const sh = new URLSearchParams(window.location.search).get('shag')
    setEkran(!j.sobrano || sh === '2' ? 'shapka' : sh === 'terapiya' || sh === 'obomne' ? sh : 'profil')
    if (sh === '2') setTimeout(() => zapisRef.current?.scrollIntoView({ block: 'center' }), 100)
  }).catch(() => setErr(true))
  useEffect(() => { zagruzit() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<Fakty>) => setF(x => ({ ...x, ...p }))
  // как записаться пишется в план: оттуда берут приглашения, шапка и последняя сторис
  const sohranitZapis = async (kak: string, adres?: string): Promise<boolean> => {
    setTgOsh(false); setZapisOsh(false)
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'zapis', kak, ...(adres ? { adres } : {}) }) }).catch(() => null)
    if (r && r.status === 400) { setTgOsh(true); return false }
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (!j?.ok) { setZapisOsh(true); return false }
    setZapis({ kak, ...(j.adres ? { adres: j.adres } : {}) }); if (j.adres) setTg(j.adres)
    return true
  }
  const otvet = async (r: Response | null): Promise<UpakView | null> => {
    if (r && r.status === 429) { setSbor('chasto'); return null }
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (!j) setSbor(r && r.status === 409 ? 'netBoli' : 'osh')
    return j
  }
  // сервер не дал стереть правки в сторис: переспрашиваем
  const estPravki = async (r: Response | null) => !!r && r.status === 409 && (await r.clone().json().catch(() => null))?.error === 'pravki'
  // шапка: первый раз и «Собрать заново» с моделью, после новых ответов без нее
  const sobratShapku = async (zanovo = false, soglasna = false) => {
    if (sbor === 'idet') return
    setTochno(null); setSbor('idet')
    if (zapis?.kak === 'tg' && !(await sohranitZapis('tg', tg.trim()))) { setSbor(''); zapisRef.current?.scrollIntoView({ block: 'center' }); return }
    const r1 = await post({ action: 'fakty', fakty: f })
    if (!r1 || !r1.ok) { setSbor('osh'); return }
    // шапку правили руками: новые ответы ее не трогают (решает сервер), обновить можно кнопкой под ней
    const bezModeli = d?.sobrano && !zanovo
    const r = await post(bezModeli ? { action: 'peresobrat' } : { action: 'sobrat', tochno: soglasna })
    if (await estPravki(r)) { setSbor(''); setEkran('profil'); setTochno('vse'); return }
    const j = await otvet(r)
    if (!j) return
    setPosle(!bezModeli ? '' : j.shapkaRuchnaya ? 'shapka' : j.pravleny.terapiya || j.pravleny.obomne ? 'storis' : '')
    prinyat(j); setSkop({}); otkryt('profil')
  }
  const [posle, setPosle] = useState<'' | 'shapka' | 'storis'>('') // новые ответы не попали туда, где правили руками
  const obnovitShapku = async () => {
    setSbor('idet')
    const j = await otvet(await post({ action: 'peresobrat', obnovitShapku: true }))
    if (!j) return
    setSvoyaStroka(''); prinyat(j); setPosle(''); setSbor('')
  }
  // вопросы круга: ответы в его сторис ставит код, потом сразу круг
  const sobratKrug = async (k: Krug, soglasna = false) => {
    if (sbor === 'idet') return
    setTochno(null); setSbor('idet')
    const r1 = await post({ action: 'fakty', fakty: f })
    if (!r1 || !r1.ok) { setSbor('osh'); return }
    const r = await post({ action: 'peresobrat', krug: k, tochno: soglasna })
    if (await estPravki(r)) { setSbor(''); setTochno(k); return }
    if (await otvet(r)) router.push(`/dashboard/osnova/profil/krug?k=${k}`)
  }
  const propustit = (k: Krug) => { void post({ action: 'sprosheno', krug: k }); router.push(`/dashboard/osnova/profil/krug?k=${k}`) }
  // вопросы круга показываем один раз: дальше они открываются из самого круга
  const estOtvety = (k: Krug) => !!d?.sprosheno?.[k] || (k === 'terapiya'
    ? !!(d?.fakty?.dlit || d?.fakty?.cena !== undefined || d?.fakty?.otmena || d?.fakty?.znakomstvo !== undefined || d?.fakty?.skolko)
    : !!(d?.fakty?.metod || d?.fakty?.obrazovanie))
  const vKrug = (k: Krug) => (estOtvety(k) ? router.push(`/dashboard/osnova/profil/krug?k=${k}`) : otkryt(k))

  const otmetit = async (shag: Shag, v: boolean) => {
    setGotovo(g => ({ ...g, [shag]: v })); setOtmOsh(false)
    const r = await post({ action: 'otmetka', shag, v })
    if (!r || !r.ok) { setGotovo(g => ({ ...g, [shag]: !v })); setOtmOsh(true) }
  }
  const kopirovat = async (pole: 'imya' | 'bio') => {
    try { await navigator.clipboard.writeText(shapka[pole]) } catch { setKop('osh'); return }
    setKop(pole); track('pack_copy', { field: pole }); setTimeout(() => setKop(k => (k === pole ? '' : k)), 2000)
    const sk = { ...skop, [pole]: true }; setSkop(sk)
    if (sk.imya && sk.bio && !gotovo.shapka) otmetit('shapka', true)
  }
  const pervaya = shapka.bio.split('\n')[0]
  const varianty = d ? [...d.pervye, ...(svoyaStroka && !d.pervye.includes(svoyaStroka) ? [svoyaStroka] : [])] : []
  const vybrat = async (i: number) => {
    const v = varianty[i]
    if (!d || !v || v === pervaya || vybor === 'idet') return
    setVybor('idet')
    if (d.shapkaRuchnaya) {
      // свою шапку меняем только в первой строке, остальное остается как написано
      const bio = [v, ...shapka.bio.split('\n').slice(1)].join('\n')
      if (bio.length > MAX.bio) { setVybor('dlinno'); return }
      const r = await post({ action: 'shapka', imya: shapka.imya, bio })
      const j = r && r.ok ? await r.json().catch(() => null) : null
      if (!j?.ok) { setVybor('osh'); return }
      if (!d.pervye.includes(pervaya)) setSvoyaStroka(pervaya)
      setShapka(j.shapka || { ...shapka, bio })
    } else {
      const r = await post({ action: 'pervaya', n: i })
      const j = r && r.ok ? await r.json().catch(() => null) : null
      if (!j) { setVybor('osh'); return }
      prinyat(j)
    }
    setVybor(''); setSkop(s => ({ ...s, bio: false }))
  }
  const sohranitPravku = async () => {
    if (!chernovik) return
    const c = { imya: chernovik.imya.trim(), bio: chernovik.bio.trim() }
    if (c.imya === shapka.imya && c.bio === shapka.bio) { setChernovik(null); return }
    setShSave('idet')
    const r = await post({ action: 'shapka', imya: c.imya, bio: c.bio })
    const j = r && r.ok ? await r.json().catch(() => null) : null
    if (!j?.ok) { setShSave('osh'); return }
    const sh = j.shapka || c // как сохранилось на сервере: тире и пустые строки чистятся
    setShSave(''); setShapka(sh); setChernovik(null); setSkop({}); setVybor('')
    setD(x => x && { ...x, shapka: sh, shapkaRuchnaya: true, neVoshlo: false })
    const p = sh.bio.split('\n')[0]; if (p && d && !d.pervye.includes(p)) setSvoyaStroka(p)
  }

  const PAD = 'px-4 pt-3 lg:px-12 lg:pt-11 pb-10 xl:max-w-[860px]'
  // назад туда, откуда пришли: с полоски на «Написать» к тексту, иначе в «Блог» (дизайнер 02.12)
  const nazadHref = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('iz') === 'segodnya' ? '/dashboard/make' : '/dashboard/content-plan'
  const STRELKA = '-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2 cursor-pointer'
  const zagolovok = (t: string) => <><h1 className="mt-1 text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">{t}</h1><Squiggle variant={0} width="90px" /></>
  if (err) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.neVyshlo}</p><button type="button" onClick={() => zagruzit()} className={`mt-3 ${BTN_S}`}>{UPAK_T.eshche}</button></div>
  if (!d) return <div className={PAD}><Loader2 className="w-5 h-5 animate-spin text-brand-muted" /></div>
  if (!d.bol) return (
    <div className={PAD}>
      <Link href={nazadHref} aria-label={UPAK_T.nazad} className={STRELKA}><ArrowLeft className="w-5 h-5" /></Link>
      {zagolovok(UPAK_T.zag)}
      <p className="mt-4 text-[16px] leading-6 text-brand-text">{UPAK_T.netBoli}</p>
      <Link href="/dashboard/osnova?iz=profil" className={`mt-5 w-full lg:w-auto ${BTN_P} lg:px-7`}>{UPAK_T.vybrat}</Link>
    </div>
  )

  // ---------- вопросы: шапка или круг ----------
  if (ekran !== 'profil') {
    const idet = sbor === 'idet', krug = ekran === 'shapka' ? null : ekran
    return (
      <div className="flex flex-col overflow-x-clip">
        <div className={`${PAD} flex-1`}>
          <button type="button" disabled={idet} onClick={() => (d.sobrano ? otkryt('profil') : router.push(nazadHref))} aria-label={UPAK_T.nazad} className={STRELKA}><ArrowLeft className="w-5 h-5" /></button>
          {zagolovok(krug ? UPAK_T.krugi[krug] : d.sobrano ? UPAK_T.zagOtvety : UPAK_T.zagVoprosy)}
          <p className="mt-3 text-[15px] leading-[22px] text-brand-text-secondary">{krug ? UPAK_T.krugPod[krug] : d.sobrano ? UPAK_T.podOtvety : izPraktiki ? UPAK_T.izPraktiki : UPAK_T.podVoprosy}</p>
          <fieldset disabled={idet} className="mt-5 space-y-6 min-w-0 disabled:opacity-60">
            {ekran === 'shapka' && <>
              <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.imya}</span>
                <input id="u-imya" value={f.imya || ''} autoComplete="name" onChange={e => set({ imya: e.target.value.slice(0, 40) })} className={`mt-2 h-12 ${POLE}`} /></label>
              <Chips id="u-stazh" label={UPAK_T.stazh} var={UPAK_T.stazhVar} value={f.stazh} onChange={v => set({ stazh: v })} />
              <Chips id="u-gde" label={UPAK_T.gde} var={UPAK_T.gdeVar} value={f.gde} onChange={v => set({ gde: v })} />
              {(f.gde === 'gorod' || f.gde === 'oba') && <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.gorod}</span>
                <input id="u-gorod" value={f.gorod || ''} onChange={e => set({ gorod: e.target.value.slice(0, 40) })} className={`mt-2 h-12 ${POLE}`} /></label>}
              <div ref={zapisRef}>
                <Chips id="u-zapis" label={OSNOVA_T.zapisZag} var={OSNOVA_T.zapisVar} value={zapis?.kak as 'direct' | undefined} onChange={v => { setZapis({ kak: v }); if (v !== 'tg') void sohranitZapis(v) }} />
                {zapis?.kak === 'tg' && <input id="u-tg" value={tg} onChange={e => { setTg(e.target.value); setTgOsh(false) }} placeholder={OSNOVA_T.tgPlaceholder} aria-label={OSNOVA_T.tgPlaceholder} aria-invalid={tgOsh} className={`mt-2 h-12 ${POLE}`} />}
                {tgOsh && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.tgOsh}</p>}
                {zapisOsh && <p role="status" className="mt-1.5 text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
              </div>
            </>}
            {ekran === 'terapiya' && <>
              <Chips id="u-dlit" label={UPAK_T.dlit} var={[{ v: '50', imya: '50 минут' }, { v: '55', imya: '55 минут' }, { v: '60', imya: '60 минут' }, { v: '90', imya: '90 минут' }]} value={f.dlit ? String(f.dlit) as '50' : undefined} onChange={v => set({ dlit: Number(v) })} />
              <div>
                <label className="block"><span className="block text-[15px] font-semibold text-brand-text">{UPAK_T.cena}</span>
                  <input id="u-cena" inputMode="numeric" disabled={f.cena === null} value={typeof f.cena === 'number' ? String(f.cena) : ''} onChange={e => { const n = parseInt(e.target.value.replace(/\D/g, '').slice(0, 6), 10); set({ cena: Number.isFinite(n) ? n : undefined }) }} className={`mt-2 h-12 max-w-[200px] disabled:opacity-50 ${POLE}`} /></label>
                <label className="mt-2 flex items-center gap-2 min-h-11 cursor-pointer text-[15px] text-brand-text">
                  <input id="u-bezceny" type="checkbox" checked={f.cena === null} onChange={e => set({ cena: e.target.checked ? null : undefined })} className="w-5 h-5 accent-[var(--color-brand-accent)]" />{UPAK_T.bezCeny}</label>
              </div>
              <Chips id="u-otmena" label={UPAK_T.otmena} var={UPAK_T.otmenaVar} value={f.otmena} onChange={v => set({ otmena: v || undefined })} />
              <Chips id="u-zn" label={UPAK_T.znakomstvo} var={[{ v: 'da', imya: 'Да' }, { v: 'net', imya: 'Нет' }]} value={f.znakomstvo === undefined ? undefined : f.znakomstvo ? 'da' : 'net'} onChange={v => set({ znakomstvo: v === 'da' })} />
              <Chips id="u-sk" label={UPAK_T.skolko} var={UPAK_T.skolkoVar} value={f.skolko} onChange={v => set({ skolko: v })} />
            </>}
            {ekran === 'obomne' && <>
              <div><label htmlFor="u-metod" className="text-[15px] font-semibold text-brand-text">{UPAK_T.metod}</label>
                <div className="relative mt-2">
                  <textarea id="u-metod" value={f.metod || ''} maxLength={240} onChange={e => set({ metod: e.target.value })} placeholder={UPAK_T.metodPh} rows={4} className={`py-3 pb-12 resize-none leading-6 ${POLE}`} />
                  <div className="absolute right-3 bottom-4"><VoiceButton rec={rec} /></div>
                </div>{rec.state !== 'idle' && <VoiceStatus rec={rec} />}
                <p className="mt-1 text-[13px] leading-[18px] text-brand-muted">{UPAK_T.metodPod}</p></div>
              <label className="block"><span className="text-[15px] font-semibold text-brand-text">{UPAK_T.obrazovanie}</span>
                <input id="u-obr" value={f.obrazovanie || ''} onChange={e => set({ obrazovanie: e.target.value.slice(0, 160) })} placeholder={UPAK_T.obrazovaniePh} className={`mt-2 h-12 ${POLE}`} /></label>
            </>}
          </fieldset>
        </div>
        <div className="sticky bottom-0 max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))] z-10 bg-brand-bg/95 backdrop-blur border-t border-brand-border px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-12 xl:max-w-[860px]">
          <p role="status" aria-live="polite" className="empty:hidden mb-2 text-[14px] leading-5 text-brand-text">{sbor ? (idet ? (krug || d.sobrano ? '' : UPAK_T.sobirayu) : UPAK_T[sbor === 'osh' ? 'oshibka' : sbor]) : ''}</p>
          {tochno === krug && krug ? (
            <div role="alertdialog" aria-label={UPAK_T.zanovoTochno}>
              <p className="text-[15px] text-brand-text">{UPAK_T.zanovoTochno}</p>
              <div className="mt-2 flex gap-2"><button type="button" onClick={() => sobratKrug(krug, true)} className={BTN_P}>{UPAK_T.zanovoDa}</button><button type="button" onClick={() => setTochno(null)} className={BTN_S}>{UPAK_T.otmena2}</button></div>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row lg:items-center gap-1">
              <button type="button" disabled={idet} aria-busy={idet} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}
                onClick={() => (!krug ? sobratShapku() : d.pravleny?.[krug] ? setTochno(krug) : sobratKrug(krug))}>
                {idet ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />{UPAK_T.sobiraem}</> : krug ? UPAK_T.sobratKrug : d.sobrano ? UPAK_T.sohranit : UPAK_T.sobrat}
              </button>
              {krug && !estOtvety(krug) && <button type="button" disabled={idet} onClick={() => propustit(krug)} className={`${TIHO} justify-center lg:ml-3`}>{UPAK_T.propustit[krug]}</button>}
            </div>
          )}
        </div>
      </div>
    )
  }

  // ---------- профиль ----------
  const krugi = (['terapiya', 'obomne'] as Krug[]).filter(k => d.krugi[k]?.length)
  const gotovoN = (['shapka', 'terapiya', 'obomne', 'zakrep'] as const).filter(k => gotovo[k]).length
  // зеленая та, что следующая: сначала имя, потом «О себе»; обе скопированы, обе спокойные
  const sled = skop.imya ? (skop.bio ? '' : 'bio') : 'imya'
  const knopkaKop = (pole: 'imya' | 'bio') => (
    <button type="button" onClick={() => kopirovat(pole)} className={`w-full ${sled === pole && !gotovo.shapka ? BTN_P : BTN_S}`}>
      {kop === pole ? <Check className="w-4 h-4" aria-hidden="true" /> : skop[pole] ? <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
      {kop === pole ? UPAK_T.skopirovano : UPAK_T.kop[pole]}
    </button>
  )
  return (
    <div className={PAD}>
      <Link href={nazadHref} aria-label={UPAK_T.nazad} className={STRELKA}><ArrowLeft className="w-5 h-5" /></Link>
      {zagolovok(UPAK_T.zag)}

      <div className="mt-5 lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
        <section aria-labelledby="u-prev">
          <h2 id="u-prev" className={H2}>{UPAK_T.prevZag}</h2>
          <div className="mt-2 rounded-2xl bg-brand-card border border-brand-border p-4">
            <div className="flex items-center gap-4">
              {d.foto
                /* eslint-disable-next-line @next/next/no-img-element */
                ? <img src={`/api/upakovka/png?avatar=1&v=${d.versiya}`} alt="" width={72} height={72} className="w-[72px] h-[72px] rounded-full object-cover shrink-0 border border-brand-border" />
                : <span aria-hidden className="w-[72px] h-[72px] rounded-full bg-brand-soft border border-brand-border-soft flex items-center justify-center text-[28px] font-semibold text-brand-text shrink-0">{(shapka.imya || d.imyaProfilya || '·').slice(0, 1).toUpperCase()}</span>}
              {!d.foto && <Link href="/dashboard/settings#carousel" className="min-h-11 inline-flex items-center text-[15px] font-semibold text-brand-accent">{UPAK_T.fotoKnopka}</Link>}
            </div>
            <button type="button" onClick={() => { setChernovik(shapka); setShSave('') }} aria-label={UPAK_T.pravkaShapki}
              className="group mt-2 -mx-2 w-[calc(100%+16px)] text-left rounded-xl p-2 hover:bg-brand-soft-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
              <span className="flex items-start gap-2">
                <span className="min-w-0 flex-1 text-[15px] font-semibold leading-5 text-brand-text break-words">{shapka.imya}</span>
                <Pencil className="w-4 h-4 mt-0.5 shrink-0 text-brand-muted" aria-hidden="true" />
              </span>
              <span className="block mt-1 text-[15px] leading-[21px] text-brand-text whitespace-pre-line break-words">{shapka.bio}</span>
            </button>
            {krugi.length > 0 && <div className="mt-3 flex gap-4 min-w-0" aria-label={UPAK_T.aktualnoe}>
              {krugi.map(k => (
                <button key={k} type="button" onClick={() => vKrug(k)} className="shrink-0 w-[72px] flex flex-col items-center gap-1.5 rounded-xl hover:bg-brand-soft-2 p-1 cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/upakovka/png?cover=${k}&v=${d.versiya}`} alt="" width={60} height={60} className="w-[60px] h-[60px] rounded-full border-2 border-brand-border" />
                  <span className="text-[12px] leading-4 text-brand-text text-center">{k === 'terapiya' ? 'Терапия' : 'Обо мне'}</span>
                </button>
              ))}
            </div>}
          </div>
          {d.neVoshlo && <p className="mt-2 text-[14px] leading-5 text-brand-text">{UPAK_T.neVoshlo}</p>}
          {(posle || d.shapkaRuchnaya) && (
            <div className="mt-2 text-[14px] leading-5 text-brand-text">
              {posle && <p role="status">{posle === 'shapka' ? UPAK_T.shapkaSvoya : UPAK_T.storisSvoi}</p>}
              {d.shapkaRuchnaya && <button type="button" disabled={sbor === 'idet'} onClick={obnovitShapku} className={TIHO}>{UPAK_T.obnovit}</button>}
            </div>
          )}
        </section>

        <div className="mt-6 lg:mt-0 space-y-6">
          {varianty.length > 1 && (
            <section aria-labelledby="u-perv">
              <h2 id="u-perv" className={H2}>{UPAK_T.pervZag}</h2>
              <p className="mt-0.5 text-[14px] leading-5 text-brand-muted">{UPAK_T.pervPod}</p>
              <div role="radiogroup" aria-labelledby="u-perv" aria-busy={vybor === 'idet'} className="mt-2 space-y-2">
                {varianty.map((v, i) => {
                  const on = v === pervaya
                  return (
                    <button key={v} type="button" role="radio" aria-checked={on} onClick={() => vybrat(i)}
                      className={`w-full min-h-12 text-left px-4 py-3 rounded-xl border-[1.5px] flex items-start gap-2 text-[15px] leading-[21px] text-brand-text cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent ${on ? 'bg-brand-soft border-brand-accent font-semibold' : 'bg-brand-card border-brand-border hover:border-brand-text'}`}>
                      <span className="min-w-0 flex-1">{v === svoyaStroka && !d.pervye.includes(v) && <span className="block text-[13px] font-normal text-brand-muted">{UPAK_T.tvoyaStroka}</span>}{v}</span>
                      {on && <Check className="w-4 h-4 mt-0.5 shrink-0 text-brand-accent" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
              <p role="status" className="empty:hidden mt-2 text-[14px] leading-5 text-brand-text">{vybor === 'osh' ? OSNOVA_T.neSohranilos : vybor === 'dlinno' ? UPAK_T.strokaDlinno : ''}</p>
            </section>
          )}
          <section aria-label={UPAK_T.kopZag} className="space-y-2">
            {knopkaKop('imya')}
            {knopkaKop('bio')}
            <p role="status" className="text-[14px] leading-5 text-brand-muted">{kop === 'osh' ? UPAK_T.neSkopirovalos : UPAK_T.shapkaKak}</p>
            {(zapis?.kak === 'link' || (zapis?.kak === 'tg' && !zapis.adres)) && <p className="text-[14px] leading-5 text-brand-muted">{UPAK_T.ssylkaKak}</p>}
          </section>
        </div>
      </div>

      <section className="mt-8" aria-labelledby="u-shagi">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="u-shagi" className={H2}>{UPAK_T.shagiZag}</h2>
          <span className="shrink-0 text-[14px] text-brand-muted tabular-nums">{UPAK_T.gotovoN(gotovoN)}</span>
        </div>
        {gotovoN >= 4 && (
          <div className="mt-2 rounded-2xl bg-brand-soft-2 border border-brand-border-soft p-4">
            <p className="text-[15px] leading-[22px] text-brand-text">{UPAK_T.vseGotovo}</p>
            <Link href="/dashboard/make" className={`mt-3 w-full lg:w-auto ${BTN_P} lg:px-7`}>{UPAK_T.napisatTekst}</Link>
          </div>
        )}
        <ul className="mt-2 rounded-2xl bg-brand-card border border-brand-border px-4 divide-y divide-brand-border">
          <Delo gotov={!!gotovo.shapka} zag={UPAK_T.shapka} onToggle={() => otmetit('shapka', !gotovo.shapka)} />
          {krugi.map(k => (
            <Delo key={k} gotov={!!gotovo[k]} zag={UPAK_T.krugZag(UPAK_T.krugi[k])} pod={estOtvety(k) ? UPAK_T.storisN(d.krugi[k].length) : UPAK_T.krugPod[k]} onToggle={() => otmetit(k, !gotovo[k])} onOpen={() => vKrug(k)} />
          ))}
          <Delo gotov={!!gotovo.zakrep} zag={UPAK_T.zakrep} onToggle={() => otmetit('zakrep', !gotovo.zakrep)} onOpen={() => setZakrepOpen(x => !x)} otkryt={zakrepOpen}>
            {zakrepOpen && <p className="pb-4 pl-10 text-[14px] leading-5 text-brand-text-secondary">{UPAK_T.zakrepTekst}</p>}
          </Delo>
        </ul>
        {otmOsh && <p role="status" className="mt-2 text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
      </section>

      <div className="mt-5 flex flex-wrap gap-x-4">
        <button type="button" onClick={() => otkryt('shapka')} className={TIHO}>{UPAK_T.fakty}</button>
        <button type="button" disabled={sbor === 'idet'} onClick={() => (d.pravki ? setTochno('vse') : sobratShapku(true))} className={TIHO}>{sbor === 'idet' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}{UPAK_T.zanovo}</button>
      </div>
      {tochno === 'vse' && (
        <div role="alertdialog" aria-label={UPAK_T.zanovoTochno} className="mt-2 rounded-2xl border border-brand-border bg-brand-card p-4">
          <p className="text-[15px] text-brand-text">{UPAK_T.zanovoTochno}</p>
          <div className="mt-2 flex flex-wrap gap-x-4">
            <button type="button" onClick={() => sobratShapku(true, true)} className="h-11 font-semibold text-brand-accent cursor-pointer">{UPAK_T.zanovoDa}</button>
            <button type="button" onClick={() => setTochno(null)} className={TIHO}>{UPAK_T.otmena2}</button>
          </div>
        </div>
      )}
      <p role="status" className="empty:hidden mt-2 text-[14px] text-brand-text">{sbor === 'idet' ? UPAK_T.sobirayu : sbor ? UPAK_T[sbor === 'osh' ? 'oshibka' : sbor] : ''}</p>

      <BottomSheet open={!!chernovik} onClose={() => setChernovik(null)} title={UPAK_T.pravkaShapki}
        footer={<button type="button" disabled={shSave === 'idet' || !chernovik || chernovik.imya.length > MAX.imya || chernovik.bio.length > MAX.bio} onClick={sohranitPravku} className={`w-full ${BTN_P}`}>{shSave === 'idet' ? <Loader2 className="w-4 h-4 animate-spin" /> : UPAK_T.sohranit}</button>}>
        {chernovik && <div className="space-y-4 pb-2">
          {(['imya', 'bio'] as const).map(pole => {
            const lishnie = chernovik[pole].length - MAX[pole]
            return (
              <div key={pole}>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={`u-sh-${pole}`} className="text-[14px] font-semibold text-brand-text">{pole === 'imya' ? UPAK_T.shapkaImya : UPAK_T.shapkaBio}</label>
                  <span className={`text-[13px] tabular-nums ${lishnie > 0 ? 'font-semibold text-brand-text' : 'text-brand-muted'}`}>{chernovik[pole].length}/{MAX[pole]}</span>
                </div>
                {pole === 'imya' && <p className="text-[13px] text-brand-muted">{UPAK_T.shapkaImyaPod}</p>}
                <textarea id={`u-sh-${pole}`} value={chernovik[pole]} rows={pole === 'imya' ? 2 : 5} aria-invalid={lishnie > 0}
                  onChange={e => setChernovik(s => s && { ...s, [pole]: pole === 'imya' ? e.target.value.replace(/\n/g, ' ') : e.target.value })}
                  className={`mt-1.5 py-2.5 resize-none leading-6 ${POLE} ${lishnie > 0 ? 'border-brand-text' : ''}`} />
                {lishnie > 0 && <p role="status" className="mt-1 text-[14px] text-brand-text">{UPAK_T.lishnie(lishnie)}</p>}
              </div>
            )
          })}
          {shSave === 'osh' && <p role="status" className="text-[14px] text-brand-text">{OSNOVA_T.neSohranilos}</p>}
        </div>}
      </BottomSheet>
    </div>
  )
}

// дело из списка: кружок-отметка, название, подпись; справа стрелка, если есть что открыть
function Delo({ gotov, zag, pod, onToggle, onOpen, otkryt, children }: { gotov: boolean; zag: string; pod?: string; onToggle: () => void; onOpen?: () => void; otkryt?: boolean; children?: React.ReactNode }) {
  const telo = <><span className="min-w-0 flex-1"><span className="block text-[16px] leading-[22px] font-semibold text-brand-text">{zag}</span>{pod && <span className="block text-[14px] leading-5 text-brand-muted">{pod}</span>}</span>
    {onOpen && <ChevronRight className={`w-5 h-5 shrink-0 text-brand-muted transition-transform motion-reduce:transition-none ${otkryt ? 'rotate-90' : ''}`} aria-hidden="true" />}</>
  return (
    <li>
      <div className="flex items-center gap-1">
        <button type="button" role="checkbox" aria-checked={gotov} aria-label={UPAK_T.otmetitGotovo(zag)} onClick={onToggle} className="shrink-0 w-11 h-11 -ml-2 flex items-center justify-center cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-brand-accent">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center border-2 ${gotov ? 'bg-brand-accent border-brand-accent text-white' : 'border-brand-border'}`}>{gotov && <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />}</span>
        </button>
        {onOpen ? <button type="button" onClick={onOpen} aria-expanded={otkryt} className="min-w-0 flex-1 min-h-14 py-2.5 flex items-center gap-2 text-left cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-brand-accent">{telo}</button>
          : <div className="min-w-0 flex-1 min-h-14 py-2.5 flex items-center gap-2">{telo}</div>}
      </div>
      {children}
    </li>
  )
}
