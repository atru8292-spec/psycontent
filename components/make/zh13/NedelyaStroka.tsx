// Строка недели на «Главной» (08.12, макет): семь дней пн..вс по Москве. День, в который текст взят (отметка
// «Опубликовано» или копирование, как и счет недели в плане), закрашен и подписан форматом; сегодня обведено и
// подписано форматом темы дня. Над днями заголовок недели словами (GLAVNAYA_T.nedelya) и ссылка на весь план.
import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'
import { tipPo } from '@/lib/generation/zh13/formaty'
import { GLAVNAYA_T, PLAN_T } from '@/lib/kontent-plan/teksty'
import { track } from '@/lib/track'

const DNI = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
const KOROTKO: Record<string, string> = { 'Пост': 'пост', 'Рилс': 'рилс', 'Карусель': 'карус.' }
const DEN = 86400000
const nachaloMsk = () => { const msk = new Date(Date.now() + 3 * 3600000); return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() - (msk.getUTCDay() + 6) % 7) - 3 * 3600000 }

export default function NedelyaStroka({ vzyato, nachalo, ritm, segodnyaKod, className = '' }: {
  vzyato: { kod: string; kogda?: number }[]
  nachalo?: number
  ritm: 1 | 2 | 4
  segodnyaKod: string | null   // формат темы дня (под сегодняшним днем), если сегодня еще ничего не взято
  className?: string
}) {
  // вкладка открыта через полночь на понедельник: прошлая неделя устарела, считаем новую с нуля (ревью 08.12)
  const svezh = nachalo !== undefined && Date.now() - nachalo < 7 * DEN
  const n0 = svezh ? nachalo : nachaloMsk()
  if (!svezh && nachalo !== undefined) vzyato = []
  const segodnya = Math.min(6, Math.max(0, Math.floor((Date.now() - n0) / DEN)))
  const poDnyam: string[][] = DNI.map(() => [])
  for (const v of vzyato) {
    if (typeof v.kogda !== 'number') continue
    const d = Math.floor((v.kogda - n0) / DEN)
    if (d >= 0 && d <= 6) poDnyam[d].push(tipPo(v.kod) || 'Текст')
  }
  const zagolovok = GLAVNAYA_T.nedelya(vzyato.map(v => tipPo(v.kod)).filter(Boolean), ritm, segodnyaKod ? tipPo(segodnyaKod) : '')
  return (
    <section className={className} aria-labelledby="nedelya-zag">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="nedelya-zag" className="text-[15px] leading-5 font-semibold text-brand-text">{zagolovok}</h2>
        <Link href="/dashboard/content-plan" onClick={() => track('plan_full_open')} className="shrink-0 min-h-11 -my-3 inline-flex items-center text-[15px] font-semibold text-brand-accent hover:text-brand-accent-hover">
          {PLAN_T.vesPlan}<ChevronRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
      <p className="sr-only">{GLAVNAYA_T.nedelyaSr}</p>
      <ol className="grid grid-cols-7">
        {DNI.map((d, i) => {
          const est = poDnyam[i]
          const seg = i === segodnya
          // подпись короткая, ячейка на 320 около 41 px (ревью 08.12); несколько текстов за день: число в кружке
          const podpis = est.length ? KOROTKO[est[0]] || est[0] : seg && segodnyaKod ? KOROTKO[tipPo(segodnyaKod)] || tipPo(segodnyaKod) : ''
          const chto = est.length ? GLAVNAYA_T.denVzyat(est) : seg ? GLAVNAYA_T.denSegodnya : ''
          return (
            <li key={d} className="grid justify-items-center gap-[5px]" aria-current={seg ? 'date' : undefined}>
              <span className={`text-[13px] leading-4 ${seg ? 'font-semibold text-brand-text' : 'text-brand-muted'}`}>{d}<span className="sr-only">{chto ? `, ${chto}` : ''}</span></span>
              {est.length ? (
                <span aria-hidden="true" className="w-7 h-7 rounded-full bg-brand-accent grid place-items-center text-[13px] font-semibold text-white">{est.length > 1 ? est.length : <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
              ) : seg ? (
                <span aria-hidden="true" className="w-7 h-7 rounded-full border-2 border-brand-accent bg-brand-card shadow-[0_0_0_4px_var(--color-brand-soft)]" />
              ) : (
                <span aria-hidden="true" className="w-7 h-7 grid place-items-center"><span className="w-1.5 h-1.5 rounded-full bg-brand-border" /></span>
              )}
              <span aria-hidden="true" className="min-h-4 max-w-full truncate text-[12px] leading-4 text-brand-text text-center">{podpis}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
