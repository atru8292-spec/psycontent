'use client'
// Лист «Формат» (спецификация designer-psycont 02.12): один компонент на «Сегодня» и «Свою мысль» вместо двух копий.
// Сначала короткий вид: «Подойдет» (формат плана или «Под тему», плюс два с другой задачей) и «Ты чаще берешь», потом
// «Все форматы» с сегментами «Рилсы · Карусели · Посты» и чипом «Только без лица». У строки одна метка по приоритету:
// «тебе заходит», «без лица», «часто у психологов» (частота из разборов, охват не обещаем).
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import BottomSheet from '../BottomSheet'
import { FORMATY, imyaNaEkrane, korotkoNaEkrane, sTipom, sZaglavnoy, type Format13 } from '@/lib/generation/zh13/formaty'
import { BEZ_LICA_PLAN } from '@/lib/kontent-plan/semka'
import { FORMAT_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'

const ZACHEM: Record<string, string> = FORMAT_T.zachem
const VIDY = [{ v: 'reels', imya: 'Рилсы' }, { v: 'carousel', imya: 'Карусели' }, { v: 'post', imya: 'Посты' }] as const

// Строка формата (проход Арины 02.12): в названии тип («Пост · Портрет состояния»), ниже что это такое целиком, потом зачем.
// Раньше вторая строка начиналась с цели и обрезалась, и было не понять, снимать видео или выложить текст
function Stroka({ f, on, metka, pochemu, tip = true, onClick }: { f: Format13; on: boolean; metka?: string; pochemu?: string; tip?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`w-full min-h-16 px-3 py-2 rounded-xl border-[1.5px] text-left cursor-pointer flex items-center gap-3 ${on ? 'bg-brand-soft border-brand-accent' : 'border-transparent hover:bg-brand-soft-2'}`}>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 min-w-0">
          <span className="min-w-0 line-clamp-2 text-[15px] leading-5 font-semibold text-brand-text">{tip ? sTipom(f.kod) : imyaNaEkrane(f.kod)}</span>
          {metka && <span className="shrink-0 px-2 py-0.5 rounded-full bg-brand-soft border border-brand-border-soft text-[12px] leading-4 text-brand-text">{metka}</span>}
        </span>
        <span className="mt-0.5 block text-[13px] leading-[18px] text-brand-text-secondary line-clamp-2">{korotkoNaEkrane(f.kod)}</span>
        <span className="block text-[12px] leading-4 text-brand-muted">{pochemu || sZaglavnoy(ZACHEM[f.cel] || '')}</span>
      </span>
      {on && <Check className="w-5 h-5 text-brand-accent shrink-0" aria-hidden="true" />}
    </button>
  )
}

export default function FormatList({ open, onClose, tekushiy, onPick, mozhno, avto, planKod, tvoi = [], bezLicaChip }: {
  open: boolean
  onClose: () => void
  tekushiy: string | null            // выбранный формат (null: «Под тему»)
  onPick: (kod: string | null) => void
  mozhno?: Set<string> | null        // какие форматы доступны (план: по съемке и запретам); нет: все
  avto?: boolean                     // строка «Под тему · PsyCont выберет сам» (режим «Своя мысль»)
  planKod?: string | null            // формат, который стоит в плане
  tvoi?: string[]                    // что психологу заходит
  bezLicaChip?: boolean              // снимает в кадре: показать чип «Только без лица»
}) {
  const [vse, setVse] = useState(false)
  const [vid, setVid] = useState<'reels' | 'carousel' | 'post'>('reels')
  const [bezLica, setBezLica] = useState(false)
  // сегмент по текущему формату; без лица: чип включен сразу (дизайнер 02.12)
  useEffect(() => {
    if (!open) return
    setVse(false); track('feature_open', { feature: 'format_pick' })
    const t = FORMATY.find(f => f.kod === tekushiy)
    if (t) setVid(t.vid as 'reels')
    setBezLica(!bezLicaChip)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const dost = useMemo(() => FORMATY.filter(f => !mozhno || mozhno.has(f.kod)), [mozhno])
  const tvoiSet = new Set(tvoi)
  const bezLicaF = (f: Format13) => f.vid !== 'reels' || BEZ_LICA_PLAN.includes(f.kod)
  const metka = (f: Format13) => (f.trebuet === 'fakty' || f.trebuet === 'mysl' ? FORMAT_T.nuzhnaIstoriya : tvoiSet.has(f.kod) ? FORMAT_T.zahodit : f.vid === 'reels' && BEZ_LICA_PLAN.includes(f.kod) ? FORMAT_T.bezLica : f.chastota === 'chasto' ? FORMAT_T.chasto : undefined)
  const vybrat = (kod: string | null) => { onPick(kod); onClose() }

  // короткий вид: формат плана, два с другой задачей (часто у психологов), и что заходит
  const plan = planKod ? dost.find(f => f.kod === planKod) : null
  const drugie = dost.filter(f => f.kod !== planKod && f.chastota === 'chasto' && !f.trebuet && f.cel !== plan?.cel)
  const podhodyat = [...(plan ? [plan] : []), ...[...new Map(drugie.map(f => [f.cel, f])).values()].slice(0, plan ? 2 : 3)]
  const chasheBeresh = dost.filter(f => tvoiSet.has(f.kod) && !podhodyat.some(x => x.kod === f.kod)).slice(0, 2)
  const spisok = dost.filter(f => f.vid === vid && (!bezLica || bezLicaF(f)))

  return (
    <BottomSheet open={open} onClose={onClose} title={FORMAT_T.zag}>
      <div className="pt-1 pb-2">
        {!vse ? (
          <>
            <p className="px-1 py-1.5 text-[13px] font-semibold text-brand-muted">{planKod ? FORMAT_T.podoydetTeme : FORMAT_T.podoydet}</p>
            {avto && (
              <button type="button" onClick={() => vybrat(null)} aria-pressed={tekushiy === null}
                className={`w-full min-h-16 px-3 py-2 rounded-xl border-[1.5px] text-left cursor-pointer flex items-center gap-3 ${tekushiy === null ? 'bg-brand-soft border-brand-accent' : 'border-transparent hover:bg-brand-soft-2'}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-brand-text">{FORMAT_T.avto}</span>
                  <span className="block text-[13px] leading-[18px] text-brand-text-secondary">{FORMAT_T.avtoPod}</span>
                </span>
                {tekushiy === null && <Check className="w-5 h-5 text-brand-accent shrink-0" aria-hidden="true" />}
              </button>
            )}
            {podhodyat.map((f, i) => <Stroka key={f.kod} f={f} on={tekushiy === f.kod} metka={metka(f)} pochemu={i === 0 && plan ? FORMAT_T.poPlanu(ZACHEM[f.cel] || '') : undefined} onClick={() => vybrat(f.kod)} />)}
            {chasheBeresh.length > 0 && <>
              <p className="mt-3 px-1 py-1.5 text-[13px] font-semibold text-brand-muted">{FORMAT_T.chasheBeresh}</p>
              {chasheBeresh.map(f => <Stroka key={f.kod} f={f} on={tekushiy === f.kod} metka={metka(f)} onClick={() => vybrat(f.kod)} />)}
            </>}
            <button type="button" onClick={() => setVse(true)} className="mt-3 w-full min-h-12 px-3 rounded-xl border border-brand-border bg-brand-card flex items-center justify-between text-[15px] font-semibold text-brand-text cursor-pointer hover:bg-brand-soft-2">
              {FORMAT_T.vse(dost.length)}<ChevronRight className="w-4 h-4 text-brand-muted" />
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setVse(false)} className="-ml-1 mb-1 h-11 px-1 text-[14px] font-semibold text-brand-text-secondary cursor-pointer">{'‹ '}{FORMAT_T.nazad}</button>
            <div role="tablist" aria-label={FORMAT_T.zag} className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-brand-soft-2 border border-brand-border-soft">
              {VIDY.map(x => (
                <button key={x.v} type="button" role="tab" aria-selected={vid === x.v} onClick={() => setVid(x.v)}
                  className={`min-h-11 rounded-lg text-[14px] font-semibold cursor-pointer ${vid === x.v ? 'bg-brand-card text-brand-text shadow-sm' : 'text-brand-text-secondary'}`}>{x.imya}</button>
              ))}
            </div>
            {vid === 'reels' && (
              <button type="button" aria-pressed={bezLica} onClick={() => setBezLica(x => !x)}
                className={`mt-2 min-h-11 px-4 rounded-full border-[1.5px] text-[14px] font-semibold text-brand-text cursor-pointer inline-flex items-center gap-1.5 ${bezLica ? 'bg-brand-soft border-brand-accent' : 'bg-brand-card border-brand-border'}`}>
                {bezLica && <Check className="w-4 h-4 text-brand-accent" aria-hidden="true" />}{FORMAT_T.tolkoBezLica}
              </button>
            )}
            <div className="mt-2">
              {spisok.map(f => <Stroka key={f.kod} f={f} tip={false} on={tekushiy === f.kod} metka={metka(f)} onClick={() => vybrat(f.kod)} />)}
              {!spisok.length && <p className="px-1 py-3 text-[14px] text-brand-muted">{FORMAT_T.pusto}</p>}
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  )
}
