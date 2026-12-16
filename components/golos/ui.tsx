'use client'

// Общие кирпичики экрана «Голос» (components/golos/*): чипы выбора, поля, строка-раскрывашка, отметка «Сохранено».
// Выбранный чип без зеленой заливки (спецификация 09.12): сирень bg-brand-soft, шоколадная рамка, галочка зеленым.

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent'
export const FIELD = 'w-full px-4 py-3 rounded-xl border border-brand-border bg-white text-[15px] text-brand-text placeholder:text-brand-muted/70 focus:outline-none focus:ring-2 focus:ring-brand-accent'
export const CARD = 'rounded-[20px] bg-brand-card border border-brand-border'
export const H2 = 'text-[18px] leading-6 lg:text-[20px] lg:leading-7 font-semibold text-brand-text'
export const LABEL = 'block text-[15px] font-semibold text-brand-text'
export const HINT = 'text-[14px] leading-5 text-brand-muted'
// подпись под кнопкой: «Сохранено», ошибка, статус записи
export const NOTE = 'text-[14px] leading-5 text-brand-text-secondary'

export function Chip({ on, off, onClick, children, ...rest }: {
  on: boolean
  off?: boolean
  onClick: () => void
  children: React.ReactNode
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  return (
    <button type="button" aria-pressed={on} aria-disabled={off || undefined} onClick={onClick} {...rest}
      className={`min-h-11 px-4 py-2 rounded-full text-[15px] leading-5 text-left inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${FOCUS} ${on
        ? 'bg-brand-soft border-brand-text text-brand-text font-semibold'
        : off ? 'bg-white border-dashed border-brand-border text-brand-muted'
          : 'bg-white border-brand-border text-brand-text-secondary hover:border-brand-text'}`}>
      {on && <Check className="w-4 h-4 shrink-0 text-brand-accent" aria-hidden="true" />}
      <span className="min-w-0">{children}</span>
    </button>
  )
}

export function Choice<T extends string | number>({ value, options, onChange, label }: {
  value: T | null
  options: readonly { v: T; label: string }[]
  onChange: (v: T) => void
  label?: string
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(o => <Chip key={String(o.v)} on={value === o.v} onClick={() => onChange(o.v)}>{o.label}</Chip>)}
    </div>
  )
}

// «Сохранено» у поля на 2 секунды, ошибка висит, пока не поправят
export type Mark = { kind: 'ok' | 'err'; text: string } | null
export function useMark(): [Mark, (m: Mark) => void] {
  const [mark, setMark] = useState<Mark>(null)
  const t = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (t.current) clearTimeout(t.current) }, [])
  const set = (m: Mark) => {
    if (t.current) clearTimeout(t.current)
    setMark(m)
    if (m?.kind === 'ok') t.current = setTimeout(() => setMark(null), 2000)
  }
  return [mark, set]
}
export function MarkLine({ mark, className = '' }: { mark: Mark; className?: string }) {
  return (
    <span role="status" aria-live="polite" className={`text-[13px] leading-5 ${mark?.kind === 'err' ? 'text-brand-text font-medium' : 'text-brand-muted'} ${className}`}>
      {mark ? <span className="inline-flex items-center gap-1">{mark.kind === 'ok' && <Check className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />}{mark.text}</span> : null}
    </span>
  )
}
// Название ручки и ее «Сохранено» в одной строке: пустая отметка не занимает места под ручкой
export function HeadMark({ children, mark, id, htmlFor }: { children: React.ReactNode; mark: Mark; id?: string; htmlFor?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      {htmlFor ? <label htmlFor={htmlFor} id={id} className={LABEL}>{children}</label> : <p id={id} className={LABEL}>{children}</p>}
      <MarkLine mark={mark} />
    </div>
  )
}

// Строка-раскрывашка в списке (Г и Д): название, строка «что дает», статус справа, стрелка
export function RowHead({ id, open, onToggle, title, sub, status, done, deystvie }: {
  id: string
  open: boolean
  onToggle: () => void
  title: string
  sub?: string
  status?: string
  done?: boolean
  deystvie?: string // «Вставить ссылку» справа, пока не сделано и не раскрыто
}) {
  return (
    <button type="button" id={`${id}-h`} aria-expanded={open} aria-controls={`${id}-b`} onClick={onToggle}
      className={`w-full flex items-start gap-3 py-4 text-left cursor-pointer rounded-xl ${FOCUS}`}>
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] leading-6 font-semibold text-brand-text">{title}</span>
        {/* на телефоне статус под названием: справа он сжимал название до слова в строке */}
        {status && <span className="sm:hidden mt-0.5 block"><Status status={status} done={done} /></span>}
        {sub && <span className="block mt-0.5 text-[14px] leading-5 text-brand-muted">{sub}</span>}
      </span>
      {status && <span className="max-sm:hidden shrink-0 mt-0.5"><Status status={status} done={done} /></span>}
      {deystvie && !status && !open && <span className="shrink-0 text-[15px] leading-6 font-semibold text-brand-accent">{deystvie}</span>}
      <ChevronDown aria-hidden="true" className={`shrink-0 mt-0.5 w-5 h-5 text-brand-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
    </button>
  )
}

function Status({ status, done }: { status: string; done?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[13px] leading-5 ${done ? 'text-brand-text font-medium' : 'text-brand-muted'}`}>
      {done && <Check className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />}{status}
    </span>
  )
}

export const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
