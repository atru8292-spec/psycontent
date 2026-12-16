'use client'
// Экран круга «Актуального» (упаковка, 02.12; спецификация designer-psycont): лента миниатюр 9:16, крупное превью,
// правка сторис в нижнем листе, «Убрать», «Вернуть как было», «Сохранить в Фото» (файлы готовим заранее: share на айфоне
// срабатывает только сразу по нажатию), на компьютере архив, инструкция «Как добавить в Актуальное».
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, Loader2 } from 'lucide-react'
import BottomSheet from '@/components/make/BottomSheet'
import { BTN_P, BTN_S } from '@/components/make/zh13/knopki'
import { UPAK_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'
import { pngUrl } from './ProfilUpakovka'

type Story = { rol: string; zag?: string; punkty?: string[]; tekst?: string; plashka?: string; cifra?: string; podpis?: string }
const TIHO = 'h-11 -ml-2 px-2 rounded-xl text-[15px] font-semibold text-brand-text-secondary inline-flex items-center gap-1.5 hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40'
const POLE = 'w-full rounded-xl bg-brand-card border border-brand-border px-3 py-2.5 text-[16px] leading-6 text-brand-text placeholder:text-brand-muted focus:outline-none focus:border-brand-accent resize-none'
const post = (body: Record<string, unknown>) => fetch('/api/upakovka', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
// поля по роли и пределы длины: копия POLYA_ROLI и DLINA из lib/upakovka/sborka.ts (там сервер, тут экран без тяжелых модулей)
const POLYA_ROLI: Record<string, (keyof Story)[]> = {
  oblozhka: ['zag', 'podpis'], spisok: ['zag', 'punkty'], shagi: ['zag', 'punkty', 'plashka'], fakt: ['zag', 'cifra', 'podpis'],
  pravila: ['zag', 'punkty'], cena: ['zag', 'cifra', 'podpis'], deystvie: ['zag', 'tekst'], foto: ['zag', 'podpis'], tekst: ['zag', 'tekst'],
}
const DLINA: Record<string, number> = { zag: 60, punkty: 400, tekst: 240, plashka: 100, cifra: 12, podpis: 140 }

function mozhnoShare(): boolean {
  try {
    if (typeof navigator === 'undefined' || !navigator.canShare || !window.matchMedia('(pointer: coarse)').matches) return false
    return navigator.canShare({ files: [new File([new Uint8Array([0])], '01.png', { type: 'image/png' })] })
  } catch { return false }
}

export default function KrugEkran({ krug }: { krug: 'terapiya' | 'obomne' }) {
  const [st, setSt] = useState<Story[] | null>(null)
  const [v, setV] = useState('')
  const [dlinno, setDlinno] = useState<boolean[]>([])
  const [err, setErr] = useState(false)
  const [stil, setStil] = useState('')
  const [i, setI] = useState(0)
  const [pravka, setPravka] = useState<Story | null>(null)
  const [busy, setBusy] = useState(false)
  const [osh, setOsh] = useState(false)
  const [files, setFiles] = useState<File[] | null>(null)
  const [share, setShare] = useState(false)
  const [kak, setKak] = useState(false)
  // после сохранения: инструкция раскрыта, главная кнопка «Готово, выложено» (дизайнер 02.12)
  const [sohraneno, setSohraneno] = useState(false)
  // «Вернуть, как собрал PsyCont» только у сторис, которые правили в этот заход (дизайнер 02.12)
  const [pravleny, setPravleny] = useState<Set<number>>(new Set())

  const zagruzit = useCallback(() => fetch('/api/upakovka').then(r => (r.ok ? r.json() : Promise.reject())).then(j => {
    const s = j?.krugi?.[krug] as Story[] | undefined
    if (!s?.length) { setErr(true); return }
    setStil(String(j.stil || '')); setSt(s); setV(String(j.versiya || '')); setDlinno(j?.dlinno?.[krug] || []); setErr(false); setI(x => Math.min(x, s.length - 1))
  }).catch(() => setErr(true)), [krug])
  useEffect(() => { zagruzit(); setShare(mozhnoShare()) }, [zagruzit])

  // файлы для «Сохранить в Фото» заранее, после каждой версии
  useEffect(() => {
    if (!st || !share) return
    let zhiv = true
    setFiles(null)
    const adresa = [...st.map((_, n) => pngUrl(krug, n + 1, v)), `/api/upakovka/png?cover=${krug === 'terapiya' ? 'terapiya' : 'obomne'}&v=${v}`]
    Promise.all(adresa.map((a, n) => fetch(a).then(r => (r.ok ? r.blob() : Promise.reject())).then(b => new File([b], n < st.length ? `${String(n + 1).padStart(2, '0')}.png` : 'oblozhka.png', { type: 'image/png' }))))
      .then(fs => { if (zhiv) setFiles(fs) }).catch(() => { if (zhiv) setShare(false) })
    return () => { zhiv = false }
  }, [st, v, share, krug])

  const sohranitFoto = async () => {
    if (!files) return
    try { await navigator.share({ files }); track('pack_save', { krug, n: st?.length || 0, via: 'share' }); setSohraneno(true); setKak(true) } catch (e: any) { if (e?.name !== 'AbortError') setShare(false) }
  }
  const sohranitPravku = async () => {
    if (!pravka) return
    setBusy(true); setOsh(false)
    const r = await post({ action: 'story', krug, n: i + 1, story: pravka })
    const j = r && r.ok ? await r.json().catch(() => null) : null
    setBusy(false)
    if (!j?.ok) { setOsh(true); return }
    setPravleny(p => new Set(p).add(i)); setPravka(null); zagruzit()
  }
  const smenitStil = async (style: string) => {
    if (style === stil || busy) return
    const bylo = stil
    setStil(style); setBusy(true); setOsh(false)
    const r = await post({ action: 'stil', style })
    setBusy(false)
    if (r && r.ok) zagruzit(); else { setStil(bylo); setOsh(true) }
  }
  const gotovoVylozheno = async () => {
    await post({ action: 'otmetka', shag: krug, v: true })
    window.location.href = '/dashboard/osnova/profil'
  }
  const deystvie = async (action: 'ubrat' | 'zanovo') => {
    setBusy(true); setOsh(false)
    const r = await post({ action, krug, n: i + 1 })
    setBusy(false)
    if (!r || !r.ok) { setOsh(true); return }
    zagruzit()
  }

  const PAD = 'px-4 pt-3 lg:px-12 lg:pt-11 pb-10 xl:max-w-[752px]'
  if (err) return <div className={PAD}><p className="text-[15px] text-brand-text">{UPAK_T.neVyshlo}</p><Link href="/dashboard/osnova/profil" className={`mt-3 ${BTN_S}`}>{UPAK_T.nazad}</Link></div>
  if (!st) return <div className={PAD}><Loader2 className="w-5 h-5 animate-spin text-brand-muted" /></div>
  const s = st[i]

  return (
    <div className="overflow-x-clip">
      <div className={PAD}>
        <Link href="/dashboard/osnova/profil" aria-label={UPAK_T.nazad} className="-ml-2 inline-flex w-11 h-11 items-center justify-center rounded-xl text-brand-text-secondary hover:bg-brand-soft-2"><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="mt-1 text-[26px] leading-8 font-semibold tracking-[-0.3px] text-brand-text">{UPAK_T.krugi[krug]}</h1>

        {/* лента миниатюр и обложка */}
        <div className="mt-4 flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 min-w-0" role="tablist" aria-label={UPAK_T.krugi[krug]}>
          {st.map((_, n) => (
            <button key={n} type="button" role="tab" aria-selected={n === i} aria-label={`Сторис ${n + 1}`} onClick={() => setI(n)}
              className={`snap-start shrink-0 rounded-lg overflow-hidden border-2 cursor-pointer ${n === i ? 'border-brand-accent' : 'border-transparent'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pngUrl(krug, n + 1, v)} alt="" width={58} height={104} className="block w-[58px] h-[104px] bg-brand-soft-2" />
            </button>
          ))}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/upakovka/png?cover=${krug}&v=${v}`} alt="Обложка круга" width={58} height={58} className="shrink-0 self-center w-[58px] h-[58px] rounded-full border border-brand-border" />
        </div>

        {/* крупное превью выбранной сторис: на телефоне 40% высоты, иначе «Поправить» уходит под липкую кнопку (проход Арины 02.12).
            Пока картинка грузится, на ее месте сиреневая подложка того же размера, а не пустой белый прямоугольник */}
        <div className="mt-3 flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`${i}-${v}`} src={pngUrl(krug, i + 1, v)} alt={`Сторис ${i + 1}: ${s.zag || ''}`} width={1080} height={1920} className="h-[40dvh] lg:h-[52dvh] aspect-[9/16] w-auto max-w-full object-contain rounded-2xl border border-brand-border bg-brand-soft-2" />
          <div className="mt-2 flex flex-wrap justify-center gap-x-3">
            <button type="button" onClick={() => { setPravka({ ...s }); setOsh(false) }} className={TIHO}>{UPAK_T.pravit}</button>
            {st.length > 2 && i > 0 && <button type="button" disabled={busy} onClick={() => deystvie('ubrat')} className={TIHO}>{UPAK_T.ubrat}</button>}
            {pravleny.has(i) && <button type="button" disabled={busy} onClick={() => { deystvie('zanovo'); setPravleny(p => { const n = new Set(p); n.delete(i); return n }) }} className={TIHO}>{UPAK_T.vernut}</button>}
          </div>
          {dlinno[i] && <p role="status" className="mt-1 max-w-[320px] text-center text-[14px] leading-5 text-brand-text">{UPAK_T.dlinno}</p>}
          {osh && <p role="status" className="text-[14px] text-brand-text">{UPAK_T.neVyshlo}</p>}
        </div>

        <div className="mt-6">
          <p className="text-[15px] font-semibold text-brand-text">{UPAK_T.stil}</p>
          <div role="radiogroup" aria-label={UPAK_T.stil} className="mt-2 flex flex-wrap gap-2">
            {UPAK_T.stili.map(x => (
              <button key={x.v} type="button" role="radio" aria-checked={stil === x.v} onClick={() => smenitStil(x.v)}
                className={`min-h-11 px-4 rounded-full border-[1.5px] text-[15px] font-semibold text-brand-text cursor-pointer ${stil === x.v ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>{x.imya}</button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <Link href={`/dashboard/osnova/profil?shag=${krug}`} className={`${TIHO} w-fit`}>{UPAK_T.otvetyKruga}</Link>
          <button type="button" onClick={() => setKak(x => !x)} aria-expanded={kak} className={TIHO}>{UPAK_T.kakZag}<ChevronDown className={`w-4 h-4 transition ${kak ? 'rotate-180' : ''}`} /></button>
          {kak && <ol className="mt-1 space-y-2 list-decimal pl-5 text-[15px] leading-[22px] text-brand-text-secondary">{UPAK_T.kak.map(x => <li key={x}>{x}</li>)}</ol>}
        </div>
      </div>

      <div className="sticky bottom-0 max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))] z-10 bg-brand-bg/95 backdrop-blur border-t border-brand-border px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-12 xl:max-w-[752px]">
        {sohraneno ? (
          <button type="button" onClick={gotovoVylozheno} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>{UPAK_T.gotovoVylozheno}</button>
        ) : share ? (
          <button type="button" disabled={!files} onClick={sohranitFoto} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>
            {files ? UPAK_T.sohranitFoto(st.length + 1) : <><Loader2 className="w-4 h-4 animate-spin" />{UPAK_T.gotovlyu}</>}
          </button>
        ) : (
          <a href={`/api/upakovka/zip?krug=${krug}`} onClick={() => { setSohraneno(true); setKak(true) }} className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>{UPAK_T.arhiv}</a>
        )}
      </div>

      <BottomSheet open={!!pravka} onClose={() => setPravka(null)} title={UPAK_T.pravit}
        footer={<button type="button" disabled={busy} onClick={sohranitPravku} className={`w-full ${BTN_P}`}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : UPAK_T.sohranit}</button>}>
        {pravka && (
          <div className="space-y-4 pb-2">
            {(POLYA_ROLI[pravka.rol] || []).map(p => (
              <label key={p} className="block">
                <span className="text-[14px] font-semibold text-brand-text">{UPAK_T.pole[p]}</span>
                {p === 'punkty'
                  ? <textarea id={`u-p-${p}`} rows={5} maxLength={DLINA.punkty} value={(pravka.punkty || []).join('\n')} onChange={e => setPravka({ ...pravka, punkty: e.target.value.split('\n').slice(0, 5) })} className={`mt-1.5 ${POLE}`} />
                  : <textarea id={`u-p-${p}`} rows={p === 'tekst' ? 4 : 2} maxLength={DLINA[p]} value={String(pravka[p] || '')} onChange={e => setPravka({ ...pravka, [p]: e.target.value })} className={`mt-1.5 ${POLE}`} />}
              </label>
            ))}
            {osh && <p role="status" className="text-[14px] text-brand-text">{UPAK_T.neVyshlo}</p>}
          </div>
        )}
      </BottomSheet>
    </div>
  )
}
