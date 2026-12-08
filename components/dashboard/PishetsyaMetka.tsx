'use client'
// «Пишется» на любом экране кабинета (08.12, неделя 1 плана «Кабинет заново»). Источник: lib/pishetsya (запуски
// вкладки). Что показывать, решает vidnaZapis: на «Написать» прячем только «пишется». Сирот (запрос умер с прошлой
// страницей) дожидается dozhdatSirot: один опрос на вкладку, сколько бы меток ни было смонтировано.
// place: menu (меню компьютера, развернутое) или float (над нижним меню телефона; на компьютере при свернутом меню).
import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Check, ChevronRight, X } from 'lucide-react'
import { usePishu, vidnaZapis, itogZapis, slushatSirot, ubrat, slova } from '@/lib/pishetsya'
import { track } from '@/lib/track'
import { pometitZh13Post } from '@/lib/make-handoff'

function Koltso() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="shrink-0 motion-safe:animate-spin [animation-duration:1.6s]">
      <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-brand-border)" strokeWidth="3" />
      <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="var(--color-brand-accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

// place inline: экран «Написать» показывает итог карточкой в потоке, только готово и сбой
export default function PishetsyaMetka({ place, deskToo = false, hidden = false }: { place: 'menu' | 'float' | 'inline'; deskToo?: boolean; hidden?: boolean }) {
  const list = usePishu()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => slushatSirot(), [])

  const p = place === 'inline' ? itogZapis(list) : vidnaZapis(list, pathname)
  if (!p || hidden) return null
  const otkryt = () => {
    if (!p.postId) return
    track('feature_open', { feature: 'pishetsya_open' })
    ubrat(p.id)
    // переход внутри кабинета без перезагрузки (08.12): экран «Написать» монтируется заново по ?post= (key в make/page)
    pometitZh13Post(p.postId)
    router.push(`/dashboard/make?post=${encodeURIComponent(p.postId)}`)
  }
  const w = slova(p.kod)
  // otkaz (лимит, план обновился): только строка сервера; nevedomo: не дождались, обещать «не списан» нельзя
  const zag = p.status === 'idet' ? `${w.idet}, около минуты` : p.status === 'gotovo' ? w.gotov
    : p.vid === 'otkaz' ? (p.tekst || w.ne) : p.vid === 'nevedomo' ? 'Ответ задерживается' : w.ne
  const pod = p.status === 'idet' ? 'Можно уйти с экрана, текст сохранится'
    : p.status === 'gotovo' ? ''
      : p.vid === 'otkaz' ? '' : p.vid === 'nevedomo' ? 'Проверь «Тексты» через пару минут, он может появиться там' : (p.tekst || 'Эта попытка в лимит не засчитана')

  const box = place === 'float'
    ? `${deskToo ? '' : 'lg:hidden'} fixed left-2 right-2 lg:left-auto lg:right-6 lg:w-[380px] z-40 bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-6 rounded-2xl flex`
    : place === 'inline' ? 'mt-4 rounded-2xl flex' : 'hidden lg:flex mb-2 rounded-xl'
  return (
    <div role="status" aria-live="polite" className={`${box} items-center gap-3 bg-brand-card border border-brand-border px-3.5 py-3 shadow-[0_1px_2px_rgba(59,42,34,.05),0_10px_24px_rgba(59,42,34,.06)]`}>
      {p.status === 'idet' ? <Koltso /> : p.status === 'gotovo'
        ? <span aria-hidden className="w-5 h-5 rounded-full bg-brand-accent text-white flex items-center justify-center shrink-0"><Check className="w-3 h-3" strokeWidth={3} /></span>
        : null}
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] leading-5 font-semibold text-brand-text">{zag}</span>
        {pod && <span className="block text-[13px] leading-[18px] text-brand-muted">{pod}</span>}
      </span>
      {p.status === 'gotovo' && (
        <button type="button" onClick={otkryt} className="h-9 px-3.5 rounded-xl bg-brand-accent text-white text-[14px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-brand-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent">
          Открыть<ChevronRight className="w-4 h-4" />
        </button>
      )}
      {p.status === 'oshibka' && p.vid === 'sboy' && place !== 'inline' && (
        <button type="button" onClick={() => { ubrat(p.id); router.push('/dashboard/make') }} className="h-9 px-3 rounded-xl border border-brand-border text-[14px] font-semibold text-brand-text inline-flex items-center cursor-pointer hover:bg-brand-soft-2 whitespace-nowrap">
          Написать еще раз
        </button>
      )}
      {p.status !== 'idet' && (
        <button type="button" onClick={() => ubrat(p.id)} aria-label="Закрыть" className="w-9 h-9 rounded-xl text-brand-muted hover:bg-brand-soft-2 inline-flex items-center justify-center cursor-pointer shrink-0">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
