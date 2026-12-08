// Сцена главной карточки (08.12, макет «Главная», выбор Арины: сирень и большой круг, как в первой версии).
// Вера одна на экран и только в моменты: тема ждет (машет), пишется (слушает), готово (показывает), неделя собрана (радуется).
// Метка в углу говорит, что происходит, подпись снизу называет формат. На компьютере сцена встает справа от темы (wide).
import Image from 'next/image'

export type VeraVid = 'privet' | 'slushaet' | 'pokazyvaet' | 'raduetsya'
const VERA: Record<VeraVid, { w: number; alt: string }> = {
  privet: { w: 278, alt: 'Вера машет рукой' },
  slushaet: { w: 264, alt: 'Вера слушает' },
  pokazyvaet: { w: 338, alt: 'Вера показывает на готовый текст' },
  raduetsya: { w: 299, alt: 'Вера радуется' },
}

export default function VeraScena({ vid, metka, podpis, className = '' }: { vid: VeraVid; metka?: string; podpis?: string; className?: string }) {
  const v = VERA[vid]
  return (
    <div className={`relative overflow-hidden bg-brand-soft h-[130px] lg:h-auto lg:min-h-[260px] ${className}`}>
      <span aria-hidden="true" className="absolute rounded-full bg-brand-border-soft w-[220px] h-[220px] -right-[30px] -bottom-[60px] lg:w-[300px] lg:h-[300px] lg:-left-[20px] lg:right-auto lg:-bottom-[70px]" />
      {metka && <span className="absolute left-4 top-4 rounded-full bg-brand-card px-3 py-[5px] text-[13px] leading-4 font-semibold text-brand-text">{metka}</span>}
      {podpis && <span className="absolute left-4 bottom-4 text-[15px] leading-5 font-medium text-brand-text lg:hidden">{podpis}</span>}
      <Image src={`/vera/${vid}.webp`} alt="" width={v.w} height={360} priority
        className="absolute bottom-[-4px] right-[22px] h-[120px] w-auto lg:h-[200px] min-[1440px]:h-[230px] lg:right-auto lg:left-4 min-[1440px]:left-6 lg:bottom-[-6px]" />
    </div>
  )
}
