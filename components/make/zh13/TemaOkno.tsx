'use client'
// Окно темы плана поверх «Блога» (03.12, Арина: «чтобы открывалось свое окно, а не переходило куда-то, чтобы закрыть
// или вернуться ко всему»). Нажатие на тему в календаре или списке больше не уводит на «Написать»:
// - тема без текста: формат, метки и «Написать пост / рилс / Собрать карусель». Пишет «Блог» (PlanVse napisatVOkne),
//   окно только показывает состояние: так закрытие и повторное открытие ничего не теряет и не смешивает темы
//   (ревью 03.12). Тема в работе (plan.pishu) показывается «Пишется» без кнопки;
// - готовый или взятый текст: надпись, текст, описание, «Скопировать» (пишет действие copy, по нему текст «взят»),
//   «Уже в блоге» (published), «Открыть целиком» на «Написать» (правки, другой формат, оформление карусели).
// Окно ставится с key по теме или тексту (PlanVse): у другой темы чистое состояние.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Loader2 } from 'lucide-react'
import BottomSheet from '../BottomSheet'
import { BTN_P } from './knopki'
import { formatPo, sTipom, sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { OKNO, OSNOVA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { GOING } from '@/lib/zh13-zapusk'
import { track } from '@/lib/track'
import type { PlanSlot } from './PlanSegodnya'
import Kadry from './Kadry'
import { razobratKadry } from '@/lib/kadry'

export type Okno = { slot: PlanSlot; den?: number; segodnya?: boolean } | { postId: string } | null
type Tekst = { postId: string; kod: string; vid: string; glavnoe: string; podpis: string; nadpis: string; opublikovan?: boolean }

const TZ = 'Europe/Moscow'
// «3 декабря, понедельник» (ревью 03.12: «на пн, 3 декабря» читалось коряво)
const denStroka = (ms: number) => `${new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: TZ })}, ${new Date(ms).toLocaleDateString('ru-RU', { weekday: 'long', timeZone: TZ })}`

function Chast({ zag, tekst, onCopy, skopirovano }: { zag: string; tekst: string; onCopy?: () => void; skopirovano?: boolean }) {
  return (
    <section className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-brand-muted">{zag}</h3>
        {onCopy && (
          <button type="button" onClick={onCopy} className="min-h-11 -my-2 px-2 inline-flex items-center gap-1.5 rounded-xl text-[14px] font-semibold text-brand-accent hover:bg-brand-soft-2 cursor-pointer">
            {skopirovano ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}{skopirovano ? OKNO.skopirovano : OKNO.skopirovat}
          </button>
        )}
      </div>
      <p className="mt-1 whitespace-pre-line text-[15px] leading-[22px] text-brand-text break-words">{tekst}</p>
    </section>
  )
}

export default function TemaOkno({ okno, pishetsya, oshibka, onNapisat, onClose, onIzmenilos }: {
  okno: Okno
  pishetsya: boolean            // тема окна сейчас пишется (из окна, в другой вкладке или «Написать всю неделю»)
  oshibka?: string              // чем кончилась запись этой темы из окна
  onNapisat: (s: PlanSlot) => void
  onClose: () => void
  onIzmenilos: () => void
}) {
  const [tekst, setTekst] = useState<Tekst | null>(null)
  const [gruzhu, setGruzhu] = useState(false)
  const [osh, setOsh] = useState('')
  const [kopiya, setKopiya] = useState<'' | 'tekst' | 'podpis'>('')
  const [vylozheno, setVylozheno] = useState(false)
  const [otmechayu, setOtmechayu] = useState(false)
  const status = useRef<HTMLParagraphElement>(null)

  // открыли готовый текст: читаем его; ответ старого окна в новое не попадает (флаг на эффект, ревью 03.12)
  const postId = okno && 'postId' in okno ? okno.postId : null
  useEffect(() => {
    if (!postId) return
    let on = true
    setGruzhu(true)
    fetch(`/api/generate-post/zh13?post=${encodeURIComponent(postId)}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(d => { if (on) { setTekst({ ...d, glavnoe: d.edited ?? d.glavnoe }); // с ее правкой, если была (ревью 17.12)
        setVylozheno(!!d?.opublikovan); setGruzhu(false) } })
      .catch(() => { if (on) { setGruzhu(false); setOsh(OKNO.neOtkrylsya) } })
    return () => { on = false }
  }, [postId])
  // «Скопировано» гаснет через 2,5 с, как на «Написать»
  useEffect(() => { if (!kopiya) return; const t = setTimeout(() => setKopiya(''), 2500); return () => clearTimeout(t) }, [kopiya])
  // пошла запись: фокус на строку статуса, кнопка исчезла (доступность, ревью 03.12)
  useEffect(() => { if (pishetsya) status.current?.focus() }, [pishetsya])

  const slot = okno && 'slot' in okno ? okno.slot : null

  // в буфер только сам текст: надпись на видео в «Скопировать» не идет (правило ReelsScript), как copyText на «Написать»
  const kopirovat = async (chto: 'tekst' | 'podpis') => {
    if (!tekst) return
    try { await navigator.clipboard.writeText(chto === 'tekst' ? tekst.glavnoe : tekst.podpis) } catch { return }
    setKopiya(chto)
    fetch('/api/generate-post/zh13/deystvie', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: tekst.postId, action: chto === 'tekst' ? 'copy' : 'copy_podpis' }) })
      .then(() => onIzmenilos()).catch(() => {})
    track('material_take', { how: chto === 'tekst' ? 'copy_text' : 'copy_caption', format: tekst.vid, post: tekst.postId })
  }
  const kadry = tekst?.vid === 'reels' ? razobratKadry(tekst.glavnoe, [], tekst.kod) : null
  const kadrVzyat = useRef('')
  const kopiyaKadra = () => {
    if (!tekst || kadrVzyat.current === tekst.postId) return
    kadrVzyat.current = tekst.postId
    fetch('/api/generate-post/zh13/deystvie', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: tekst.postId, action: 'copy' }) }).then(() => onIzmenilos()).catch(() => {})
    track('material_take', { how: 'copy_text', format: tekst.vid, post: tekst.postId })
  }
  const otmetitVylozheno = async () => {
    if (!tekst || otmechayu || vylozheno) return
    setOtmechayu(true); setOsh('')
    const r = await fetch('/api/generate-post/published', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: tekst.postId }) }).catch(() => null)
    setOtmechayu(false)
    if (r?.ok) { setVylozheno(true); onIzmenilos() } else setOsh(OKNO.otmetkaOsh)
  }

  const kod = tekst?.kod || slot?.kod || ''
  const vid = formatPo(kod)?.vid
  const metki = slot ? [slot.rubrika ? OSNOVA_T.metkaRubrika(slot.rubrika) : '', slot.metka ? PLAN_T.metki[slot.metka] : '', slot.prigl ? OSNOVA_T.sPrigl : ''].filter(Boolean).join(' · ') : ''
  const nadDen = okno && 'slot' in okno ? (okno.segodnya ? OKNO.naSegodnya : okno.den ? OKNO.naDen(denStroka(okno.den)) : '') : ''
  const pokazOsh = osh || (!pishetsya && oshibka) || ''

  return (
    <BottomSheet open={!!okno} onClose={onClose} title={formatPo(kod) ? sTipom(kod) : OKNO.zag} shirokiy
      footer={tekst ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={otmetitVylozheno} disabled={vylozheno || otmechayu} aria-busy={otmechayu}
            className="min-h-11 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-text cursor-pointer disabled:cursor-default">
            {otmechayu ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : vylozheno && <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" />}{vylozheno ? OKNO.vylozheno : OKNO.uzheVylozheno}
          </button>
          <Link href={`/dashboard/make?post=${encodeURIComponent(tekst.postId)}${vid === 'reels' ? '&kak=1' : ''}`} className="min-h-11 inline-flex items-center text-[15px] font-semibold text-brand-accent">{vid === 'reels' ? OKNO.kakSnyat : OKNO.celikom}</Link>
        </div>
      ) : slot && !pishetsya ? (
        <div>
          <button type="button" onClick={() => onNapisat(slot)} className={`w-full ${BTN_P}`}>{OKNO.napisat(vid)}</button>
          <p className="mt-1.5 text-center text-[13px] text-brand-muted">{OKNO.napisatPod}</p>
        </div>
      ) : undefined}>
      {slot && !tekst && (
        <div className="pt-1">
          {nadDen && <p className="text-[13px] font-semibold text-brand-text-secondary">{nadDen}</p>}
          <p className="mt-1 text-[18px] leading-[24px] font-semibold text-brand-text break-words">{sZaglavnoy(slot.stroka)}</p>
          {metki && <p className="mt-1 text-[13px] text-brand-muted">{metki}</p>}
          {vid === 'reels' && formatPo(kod)?.korotko && <p className="mt-3 text-[14px] leading-5 text-brand-text-secondary">{sZaglavnoy(formatPo(kod)!.korotko)}</p>}
          {pishetsya && (
            <p ref={status} tabIndex={-1} className="mt-4 rounded-xl bg-brand-soft-2 border border-brand-border-soft px-3 py-3 flex items-center gap-2 text-[14px] text-brand-text outline-none" role="status">
              <Loader2 className="w-4 h-4 animate-spin text-brand-accent shrink-0" aria-hidden="true" />{OKNO.pishetsya(GOING[vid || ''])}
            </p>
          )}
        </div>
      )}
      {gruzhu && <div className="py-6 flex justify-center" role="status" aria-label={OKNO.gruzhu}><Loader2 className="w-5 h-5 animate-spin text-brand-muted" aria-hidden="true" /></div>}
      {tekst && (
        <div className="pb-1">
          {tekst.nadpis && <Chast zag={OKNO.nadpis} tekst={tekst.nadpis} />}
          {kadry ? <div className="mt-4"><Kadry key={tekst.postId} kadry={kadry} onCopy={kopiyaKadra} /></div> : <Chast zag={vid === 'reels' ? OKNO.rech : vid === 'carousel' ? OKNO.slaydy : OKNO.tekst} tekst={tekst.glavnoe} onCopy={() => kopirovat('tekst')} skopirovano={kopiya === 'tekst'} />}
          {tekst.podpis && <Chast zag={OKNO.opisanie} tekst={tekst.podpis} onCopy={() => kopirovat('podpis')} skopirovano={kopiya === 'podpis'} />}
        </div>
      )}
      {pokazOsh && <p className="mt-3 text-[14px] leading-5 text-brand-text" role="alert">{pokazOsh}</p>}
    </BottomSheet>
  )
}
