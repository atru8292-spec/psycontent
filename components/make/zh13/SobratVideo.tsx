'use client'
// Видео из рилса без голоса (17.12, Арина: «чтобы сервис собирал целиком»): выбрать фон, собрать, посмотреть, сохранить.
// Превью фонов рисует браузер на CSS: картинки с сервера занимали сайт (ревью 17.12).
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Check, Copy, Download, ImageIcon, Loader2, MoreHorizontal, RefreshCw } from 'lucide-react'
import { cvetaFona, type Cveta } from '@/lib/rils/cveta'
import { FONY, type Fon, type Scenariy } from '@/lib/rils/sceny'
import { klipDlya } from '@/lib/rils/fony'
import { seedIz } from '@/lib/seed'
import { track } from '@/lib/track'
import { BTN_P, BTN_S } from './knopki'

const T = {
  zag: 'Видео без съемки', pod: 'Выбери фон, а надписи сложатся в ролик сами', fotoFon: 'Твое фото', drugoe: 'Другое видео',
  fon: 'Фон', sobrat: 'Собрать видео', idet: 'Собирается', sobirayu: 'Обычно это меньше минуты. Не закрывай страницу', zanovo: 'Собрать с этим фоном',
  foto: 'Сохранить в Фото', skachat: 'Скачать видео', opisanie: 'Скопировать описание', skopirovano: 'Описание скопировано',
  dalshe: 'Ролик у тебя в телефоне. Открой Instagram, нажми «+», выбери Reels и этот ролик. Звука в нем нет: музыку добавь там же, значок ноты',
  osh: { net_foto: 'Фото не нашлось. Загрузи его заново в оформлении карусели или выбери другой фон', ne_sohraneno: 'Правка еще не сохранилась. Попробуй через несколько секунд', zanyato: 'Сейчас собирается другой ролик. Попробуй через минуту', slishkom_chasto: 'За этот час видео собрали уже много раз. Попробуй позже', ne_podhodit: 'Видео не сложилось. Проверь, что каждый кадр начинается с «Кадр 1:», «Кадр 2:», а надписи не длиннее двух предложений' } as Record<string, string>,
  oshibka: 'Видео не собралось. Попробуй еще раз',
}
// в «Фото» файл из меню «Поделиться» сохраняет айфон; на Android такого пункта часто нет, там скачивание надежнее
const ayfon = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const fonCss = (c: Cveta) => [
  `radial-gradient(circle at 15% 15%, ${c.pyatna[0]} 0, transparent 55%)`, `radial-gradient(circle at 95% 42%, ${c.pyatna[1]} 0, transparent 50%)`,
  `radial-gradient(circle at 12% 80%, ${c.pyatna[2]} 0, transparent 55%)`, `radial-gradient(circle at 95% 98%, ${c.pyatna[0]} 0, transparent 45%)`,
].join(', ')

// panel: на телефоне главная кнопка живет внизу экрана (как «Скопировать текст» у других), меняется вместе с шагом
export default function SobratVideo({ postId, tekst, scenariy, opisanie, onOpisanie, onVzyato, panel, onMore }: {
  postId: string; tekst: string; scenariy: Scenariy; opisanie: string; onOpisanie: () => void; onVzyato?: () => void; panel: boolean; onMore: () => void
}) {
  const [svoi, setSvoi] = useState<Cveta | null>(null)
  const [estFoto, setEstFoto] = useState(false)
  const [videoFony, setVideoFony] = useState<{ kod: string; imya: string; est: number[] }[]>([])
  // клип в каждом настроении: свой у каждого текста, «Другое видео» листает дальше
  const [shag, setShag] = useState<Record<string, number>>({})
  const seed = seedIz(postId)
  const klip = (kod: string) => klipDlya(kod.replace('video:', ''), seed, shag[kod] || 0, videoFony.find(v => v.kod === kod)?.est || [])
  const [fon, setFon] = useState<Fon>('siren')
  const vybirala = useRef(false) // свои цвета пришли позже, чем человек выбрал фон: его выбор не трогаем
  const [idet, setIdet] = useState(false)
  const [osh, setOsh] = useState('')
  const [gotovo, setGotovo] = useState<{ url: string; file: File; fon: Fon } | null>(null)
  const [share, setShare] = useState(false)
  const [sohraneno, setSohraneno] = useState(false)
  const [kop, setKop] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const zhiv = useRef(true)
  const seychas = useRef(tekst); seychas.current = tekst
  const otmena = useRef<AbortController | null>(null)

  useEffect(() => {
    zhiv.current = true
    fetch(`/api/rils?post=${postId}`).then(r => (r.ok ? r.json() : null)).then(d => {
      if (!zhiv.current || !d) return
      if (d.svoi) setSvoi(d.svoi)
      setEstFoto(!!d.foto)
      const v = (Array.isArray(d.video) ? d.video : []).map((x: any) => ({ kod: String(x?.kod), imya: String(x?.imya), est: Array.isArray(x?.est) ? x.est.filter((i: unknown) => typeof i === 'number') : [] })).filter((x: { est: number[] }) => x.est.length)
      setVideoFony(v)
      // живой фон выглядит лучше цвета: первым выбран он (решение 17.12)
      if (!vybirala.current) setFon(v[0]?.kod || (d.svoi ? 'svoy' : 'siren'))
    }).catch(() => {})
    return () => { zhiv.current = false; otmena.current?.abort() }
  }, [])
  // текст поправили: прежнее видео уже не про него, а начатая сборка не нужна
  useEffect(() => { otmena.current?.abort(); setGotovo(null); setOsh(''); setSohraneno(false) }, [tekst])
  useEffect(() => { const u = gotovo?.url; return () => { if (u) URL.revokeObjectURL(u) } }, [gotovo?.url])

  const sobrat = async () => {
    if (idet) return
    const moy = tekst, ac = new AbortController()
    otmena.current = ac
    setIdet(true); setOsh(''); setSohraneno(false)
    const poprosit = () => fetch('/api/rils', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, fon, v: seedIz(moy), ...(fon.startsWith('video:') ? { klip: klip(fon)?.id } : {}) }) })
    try {
      let r = await poprosit()
      // правка еще сохраняется: сервер видит прежний текст, ждем и просим еще раз
      for (let i = 0; i < 3 && r.status === 409; i++) { await new Promise(k => setTimeout(k, 1200)); r = await poprosit() }
      if (!r.ok) { const j = await r.json().catch(() => null); if (zhiv.current && moy === seychas.current) setOsh(T.osh[j?.error] || T.oshibka); return }
      const file = new File([await r.blob()], 'rils.mp4', { type: 'video/mp4' })
      if (!zhiv.current || moy !== seychas.current) return
      setShare(ayfon() && !!navigator.canShare && navigator.canShare({ files: [file] }))
      setGotovo({ url: URL.createObjectURL(file), file, fon: `${fon}${fon.startsWith('video:') ? `#${klip(fon)?.id}` : ''}` as Fon })
      setTimeout(() => video.current?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 80)
    } catch { if (zhiv.current && !ac.signal.aborted) setOsh(T.oshibka) } finally { if (zhiv.current) setIdet(false) }
  }
  const vzyato = (via: string) => { setSohraneno(true); track('video_sohraneno', { fon: String(gotovo?.fon || fon).replace(/[:#]/g, '_'), via }); onVzyato?.() }
  const vFoto = async () => {
    if (!gotovo) return
    try { await navigator.share({ files: [gotovo.file] }); vzyato('share') } catch (e: any) { if (e?.name !== 'AbortError') setShare(false) }
  }
  const vybrat = (f: Fon) => { vybirala.current = true; setFon(f) }
  const kopOpisanie = () => navigator.clipboard.writeText(opisanie).then(() => { setKop(true); onOpisanie() }).catch(() => {})

  const G = `w-full lg:w-auto ${BTN_P}`
  const glavnaya = !gotovo ? <button type="button" onClick={sobrat} disabled={idet} aria-busy={idet} className={G}>{idet && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{idet ? T.idet : T.sobrat}</button>
    : share ? <button type="button" onClick={vFoto} className={G}><Download className="w-5 h-5" aria-hidden="true" />{T.foto}</button>
    : <a href={gotovo.url} download="rils.mp4" onClick={() => vzyato('download')} className={G}><Download className="w-5 h-5" aria-hidden="true" />{T.skachat}</a>
  // в превью вторая сцена: по ней видно и заголовок сверху, и крупное слово
  const pr = scenariy.sceny[scenariy.shapka && scenariy.sceny.length > 1 ? 1 : 0]

  return (
    <section aria-labelledby="gv-h" className="mt-3 rounded-[20px] bg-brand-card shadow-[0_1px_2px_rgba(59,42,34,.05)] p-5 lg:px-8 lg:py-7 min-w-0">
      <h2 id="gv-h" className="text-[17px] font-semibold text-brand-text">{T.zag}</h2>
      <p className="mt-0.5 text-[15px] leading-[22px] text-brand-text-secondary">{T.pod}</p>
      <div role="radiogroup" aria-label={T.fon} className="mt-3 -mx-5 px-5 lg:mx-0 lg:px-0 flex gap-2.5 overflow-x-auto pb-1">
        {videoFony.map(v => {
          const k = klip(v.kod), on = fon === v.kod
          return (
            <Plitka key={v.kod} on={on} imya={v.imya} onClick={() => vybrat(v.kod as Fon)} disabled={idet}>
              {k && <img src={`/rils/fony/${k.id}.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover" />}
              <span className="absolute inset-0 bg-black/35" />
              <Nadpis pr={pr} shapka={scenariy.shapka} c={{ text: '#FFFFFF', bg: '#3B2A22', akcent: '#EDE4F7' }} />
            </Plitka>
          )
        })}
        {estFoto && (
          <Plitka on={fon === 'foto'} imya={T.fotoFon} onClick={() => vybrat('foto')} disabled={idet}>
            <span className="absolute inset-0 bg-brand-text/80 flex items-center justify-center"><ImageIcon className="w-7 h-7 text-white/80" /></span>
          </Plitka>
        )}
        {FONY.filter(f => f.kod !== 'svoy' || svoi).map(f => {
          const c = cvetaFona(f.kod, svoi)
          return (
            <Plitka key={f.kod} on={fon === f.kod} imya={f.imya} onClick={() => vybrat(f.kod)} disabled={idet} style={{ backgroundColor: c.bg, backgroundImage: fonCss(c) }}>
              <Nadpis pr={pr} shapka={scenariy.shapka} c={c} />
            </Plitka>
          )
        })}
      </div>
      {fon.startsWith('video:') && (videoFony.find(v => v.kod === fon)?.est.length || 0) > 1 && (
        <button type="button" disabled={idet} onClick={() => setShag(x => ({ ...x, [fon]: (x[fon] || 0) + 1 }))} className="mt-2 -ml-2 min-h-11 px-2 inline-flex items-center gap-1.5 rounded-xl text-[15px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand-accent">
          <RefreshCw className="w-4 h-4" aria-hidden="true" />{T.drugoe}
        </button>
      )}
      {gotovo && (
        <div className="mt-4">
          <video ref={video} src={gotovo.url} controls playsInline loop muted autoPlay className="block mx-auto w-full max-w-[280px] aspect-[9/16] rounded-2xl border border-brand-border bg-brand-soft-2" />
          <div className="mt-3 flex flex-col lg:flex-row gap-2">
            <div className={panel ? 'max-lg:hidden' : ''}>{glavnaya}</div>
            {gotovo.fon !== `${fon}${fon.startsWith('video:') ? `#${klip(fon)?.id}` : ''}` && <button type="button" onClick={sobrat} disabled={idet} className={`w-full lg:w-auto ${BTN_S}`}>{idet && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{T.zanovo}</button>}
            {/* описание лежит ниже, и о нем вспоминали уже в Instagram (проход новичком) */}
            {opisanie && <button type="button" onClick={kopOpisanie} className={`w-full lg:w-auto ${BTN_S}`}>{kop ? <Check className="w-5 h-5" aria-hidden="true" /> : <Copy className="w-5 h-5" aria-hidden="true" />}{kop ? T.skopirovano : T.opisanie}</button>}
          </div>
          {sohraneno && <p role="status" className="mt-3 text-[14px] leading-5 text-brand-text">{T.dalshe}</p>}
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

function Plitka({ on, imya, onClick, disabled, style, children }: { on: boolean; imya: string; onClick: () => void; disabled: boolean; style?: CSSProperties; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={imya} onClick={onClick} disabled={disabled}
      className="shrink-0 w-[92px] text-left rounded-xl cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent">
      <span aria-hidden="true" className={`relative flex flex-col items-center justify-center text-center rounded-xl overflow-hidden aspect-[9/16] border-2 px-1.5 ${on ? 'border-brand-accent' : 'border-brand-border'}`} style={style}>
        {children}
        {on && <span className="absolute right-1 bottom-1 w-5 h-5 rounded-full bg-brand-accent text-white flex items-center justify-center ring-1 ring-white"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>}
      </span>
      <span className={`mt-1 block text-[13px] leading-[18px] ${on ? 'font-semibold text-brand-text' : 'text-brand-muted'}`}>{imya}</span>
    </button>
  )
}
const kor = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t)
function Nadpis({ pr, shapka, c }: { pr: { krupno?: string; tekst: string }; shapka: string; c: { text: string; bg: string; akcent: string } }) {
  return (
    <span className="relative flex flex-col items-center" style={{ color: c.text }}>
      {shapka && <span className="absolute -top-16 inset-x-0 rounded-[6px] px-1 py-0.5 text-[6px] leading-[8px] font-semibold" style={{ background: c.text, color: c.bg }}>{kor(shapka, 44)}</span>}
      {pr.krupno && <span className="text-[13px] leading-4 font-bold break-all" style={{ color: c.akcent }}>{kor(pr.krupno, 12)}</span>}
      {pr.tekst && <span className={`${pr.krupno ? 'text-[7px] leading-[9px]' : 'text-[9px] leading-3 font-bold'} break-words`}>{kor(pr.tekst, 60)}</span>}
    </span>
  )
}
