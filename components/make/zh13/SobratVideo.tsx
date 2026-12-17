'use client'
// Готовое видео из рилса без голоса (17.12, Арина: «чтобы сервис собирал целиком»): выбрать фон, собрать, посмотреть, сохранить.
import { useEffect, useRef, useState } from 'react'
import { Check, Download, Loader2, MoreHorizontal } from 'lucide-react'
import { FONY, type Fon } from '@/lib/rils/sceny'
import { seedIz } from '@/lib/seed'
import { track } from '@/lib/track'
import { BTN_P, BTN_S } from './knopki'

const T = {
  zag: 'Готовое видео', pod: 'Снимать не нужно. Выбери фон, а надписи сложатся в ролик сами',
  fon: 'Фон', sobrat: 'Собрать видео', idet: 'Собирается', sobirayu: 'Видео собирается, около 20 секунд', zanovo: 'Собрать с этим фоном',
  foto: 'Сохранить в Фото', skachat: 'Скачать видео',
  dalshe: 'Теперь открой Instagram, нажми «+» и выбери этот ролик. Звука в нем нет: тихую музыку добавь там же, значок ноты',
  osh: { zanyato: 'Сейчас собирается много роликов. Попробуй через минуту', slishkom_chasto: 'За этот час видео собрали уже много раз. Попробуй позже', ne_podhodit: 'Из этого текста видео не сложилось. Проверь, что каждый кадр начинается со слов «Кадр 1:», «Кадр 2:»' } as Record<string, string>,
  oshibka: 'Видео не собралось. Попробуй еще раз',
}

// panel: на телефоне главная кнопка живет внизу экрана (как «Скопировать текст» у других), меняется вместе с шагом
export default function SobratVideo({ postId, tekst, onVzyato, panel, onMore }: { postId: string; tekst: string; onVzyato?: () => void; panel: boolean; onMore: () => void }) {
  const [fony, setFony] = useState<Fon[]>(FONY.map(f => f.kod).filter(k => k !== 'svoy'))
  const [fon, setFon] = useState<Fon>('siren')
  const [idet, setIdet] = useState(false)
  const [osh, setOsh] = useState('')
  const [gotovo, setGotovo] = useState<{ url: string; file: File; fon: Fon; share: boolean } | null>(null)
  const [sohraneno, setSohraneno] = useState(false)
  const v = seedIz(tekst).toString(36)
  const video = useRef<HTMLVideoElement>(null)
  const zhiv = useRef(true)
  // текст поправили: прежнее видео уже не про него
  useEffect(() => { setGotovo(null); setOsh(''); setSohraneno(false) }, [tekst])
  useEffect(() => () => { if (gotovo) URL.revokeObjectURL(gotovo.url) }, [gotovo])
  useEffect(() => { zhiv.current = true; return () => { zhiv.current = false } }, [])

  // «Твои цвета» есть не у всех: спрашиваем картинку заранее, чтобы вариант не мигал
  useEffect(() => {
    const i = new Image()
    i.onload = () => { if (zhiv.current) { setFony(FONY.map(f => f.kod)); setFon('svoy') } }
    i.src = `/api/rils?post=${postId}&fon=svoy&v=${v}`
    return () => { i.onload = null }
  }, [postId]) // eslint-disable-line react-hooks/exhaustive-deps

  const sobrat = async () => {
    if (idet) return
    setIdet(true); setOsh(''); setSohraneno(false)
    try {
      const r = await fetch('/api/rils', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, fon }) })
      if (!r.ok) { const j = await r.json().catch(() => null); if (zhiv.current) setOsh(T.osh[j?.error] || T.oshibka); return }
      const file = new File([await r.blob()], 'rils.mp4', { type: 'video/mp4' })
      const share = typeof navigator !== 'undefined' && !!navigator.canShare && window.matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [file] })
      if (!zhiv.current) return
      setGotovo({ url: URL.createObjectURL(file), file, fon, share })
      setTimeout(() => video.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 80)
    } catch { if (zhiv.current) setOsh(T.oshibka) } finally { if (zhiv.current) setIdet(false) }
  }
  const vzyato = (via: string) => { setSohraneno(true); track('video_sohraneno', { fon: gotovo?.fon || fon, via }); onVzyato?.() }
  const vFoto = async () => {
    if (!gotovo) return
    try { await navigator.share({ files: [gotovo.file] }); vzyato('share') } catch (e: any) { if (e?.name !== 'AbortError') setGotovo({ ...gotovo, share: false }) }
  }

  const G = `w-full lg:w-auto ${BTN_P}`
  const glavnaya = !gotovo ? <button type="button" onClick={sobrat} disabled={idet} aria-busy={idet} className={G}>{idet && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{idet ? T.idet : T.sobrat}</button>
    : gotovo.share ? <button type="button" onClick={vFoto} className={G}><Download className="w-5 h-5" aria-hidden="true" />{T.foto}</button>
    : <a href={gotovo.url} download="rils.mp4" onClick={() => vzyato('download')} className={G}><Download className="w-5 h-5" aria-hidden="true" />{T.skachat}</a>

  return (
    <section id="gotovoe-video" aria-labelledby="gv-h" className="mt-3 scroll-mt-16 rounded-[20px] bg-brand-card shadow-[0_1px_2px_rgba(59,42,34,.05)] p-5 lg:px-8 lg:py-7 min-w-0">
      <h2 id="gv-h" className="text-[17px] font-semibold text-brand-text">{T.zag}</h2>
      <p className="mt-0.5 text-[15px] leading-[22px] text-brand-text-secondary">{T.pod}</p>
      <div role="radiogroup" aria-label={T.fon} className="mt-3 -mx-5 px-5 lg:mx-0 lg:px-0 flex gap-2.5 overflow-x-auto pb-1 snap-x scroll-px-5">
        {FONY.filter(f => fony.includes(f.kod)).map(f => (
          <button key={f.kod} type="button" role="radio" aria-checked={fon === f.kod} aria-label={f.imya} onClick={() => setFon(f.kod)} disabled={idet}
            className="shrink-0 snap-start w-[92px] text-left rounded-xl cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent">
            <span className={`relative block rounded-xl overflow-hidden bg-brand-soft-2 aspect-[9/16] border-2 ${fon === f.kod ? 'border-brand-accent' : 'border-brand-border'}`}>
              <img src={`/api/rils?post=${postId}&fon=${f.kod}&v=${v}`} alt="" loading="lazy" className="w-full h-full object-cover" />
              {fon === f.kod && <span className="absolute right-1 top-1 w-5 h-5 rounded-full bg-brand-accent text-white flex items-center justify-center"><Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" /></span>}
            </span>
            <span className={`mt-1 block text-[13px] leading-[18px] ${fon === f.kod ? 'font-semibold text-brand-text' : 'text-brand-muted'}`}>{f.imya}</span>
          </button>
        ))}
      </div>
      {gotovo && (
        <div className="mt-4">
          <video ref={video} src={gotovo.url} controls playsInline loop muted autoPlay className="block mx-auto w-full max-w-[280px] aspect-[9/16] rounded-2xl border border-brand-border bg-brand-soft-2" />
          <div className="mt-3 flex flex-col lg:flex-row gap-2">
            <div className={panel ? 'max-lg:hidden' : ''}>{glavnaya}</div>
            {gotovo.fon !== fon && <button type="button" onClick={sobrat} disabled={idet} className={`w-full lg:w-auto ${BTN_S}`}>{idet ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null}{T.zanovo}</button>}
          </div>
          {sohraneno && <p role="status" className="mt-2 text-[14px] leading-5 text-brand-text">{T.dalshe}</p>}
        </div>
      )}
      {!gotovo && <div className={`mt-4 ${panel ? 'max-lg:hidden' : ''}`}>{glavnaya}</div>}
      <p role="status" className="empty:hidden mt-2 text-[14px] leading-5 text-brand-text">{idet ? T.sobirayu : osh}</p>
      {panel && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-brand-card border-t border-brand-border px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] flex items-center gap-2">
          <div className="flex-1 min-w-0">{glavnaya}</div>
          <button type="button" onClick={onMore} aria-label="Еще" className="w-12 h-12 shrink-0 rounded-xl border border-brand-border bg-brand-card flex items-center justify-center cursor-pointer"><MoreHorizontal className="w-5 h-5" /></button>
        </div>
      )}
    </section>
  )
}
