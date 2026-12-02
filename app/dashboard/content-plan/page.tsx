'use client'

import { track } from '@/lib/track'
import { makeHref } from '@/lib/make-handoff'
import { useState, useEffect } from 'react'
import NextImage from 'next/image'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { generatePDF } from '@/lib/pdf-export'
import {
  ArrowLeft, Loader2, CalendarDays,
  AlignLeft, Image, Film, FileText,
  CheckCircle2, Circle, PenTool, X,
  RefreshCw, Lightbulb, ChevronRight,
  Download, Copy, FileSpreadsheet, Check,
  Layers,
} from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import PlanVse from '@/components/make/zh13/PlanVse'
import { PLAN_T } from '@/lib/kontent-plan/teksty'
import type { PlanDannye } from '@/components/make/zh13/PlanSegodnya'
import { QUIET_BTN } from '@/lib/ui-classes'
import { NOT_MATERIAL_FORMAT } from '@/components/make/formats'
import TopicIdeas, { pillarLabel } from '@/components/TopicIdeas'
import { useDashboardMe } from '@/lib/dashboard-me'
import EmptyState from '@/components/EmptyState'
import { LimitNotice } from '@/components/LimitNotice'
import { ServerErrorNotice } from '@/components/ServerErrorNotice'
import { staryyPlan } from '@/lib/kontent-plan/staryy'

type DayItem = {
  day: number
  pillar: string
  topic: string
  format: string
  hook: string
  tip: string
  done?: boolean
  // план zh6: формат каталога и задача дня (нет у старых планов)
  format_kod?: string
  format_name?: string
  zadacha?: string
  reakciya?: string
}

// Кнопка дня по формату: глагол по делу. Сторис в «Написать» нет (20.11): старые дни плана со сторис показываются
// и открываются как пост (dayFormat)
const GO_TEXT: Record<string, string> = { carousel: 'Собрать карусель', reels: 'Написать рилс' }
const dayFormat = (f: string) => (f === 'stories' ? 'post' : f)
const goText = (f: string) => GO_TEXT[f] || 'Написать пост'

const FORMAT_META: Record<string, { icon: any; label: string; color: string; bg: string }> = {
  post:     { icon: AlignLeft, label: 'Пост',     color: 'text-brand-accent', bg: 'bg-brand-soft' },
  carousel: { icon: Layers,    label: 'Карусель', color: 'text-brand-accent', bg: 'bg-brand-soft' },
  reels:    { icon: Film,      label: 'Рилс',     color: 'text-brand-accent', bg: 'bg-brand-soft' },
}

const PILLAR_META: Record<string, { color: string; dot: string }> = {
  'Психообразование': { color: 'text-brand-accent bg-brand-soft border-brand-border-soft', dot: 'bg-brand-accent' },
  'Личное':           { color: 'text-brand-text bg-brand-soft border-brand-border-soft', dot: 'bg-brand-muted' },
  'Практика':         { color: 'text-brand-sage bg-brand-soft border-brand-border-soft', dot: 'bg-brand-sage' },
  'Истории':          { color: 'text-brand-muted bg-brand-soft border-brand-border-soft', dot: 'bg-brand-muted' },
  'Позиционирование': { color: 'text-brand-accent bg-brand-soft border-brand-border-soft', dot: 'bg-brand-accent' },
}

// Ключи рубрик хранятся в плане (content_plans.plan) и уходят в генерацию: их не меняем,
// на экране и в выгрузке человеческое имя через pillarLabel (общий словарь в TopicIdeas, 17.11)

function getPillarMeta(pillar: string) {
  return PILLAR_META[pillar] || { color: 'text-gray-600 bg-gray-50 border-gray-200', dot: 'bg-gray-400' }
}

// ============ ТРЕКЕР РИТМА (North Star: 4+ материала в месяц) ============
// Считаем созданные материалы (посты/карусели/рилс) за текущий календарный месяц.
// Спокойный трекер, не геймификация: сегменты к цели 4 + живой рост числа.
const RHYTHM_GOAL = 4

function pluralMaterial(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'текст'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'текста'
  return 'текстов'
}

function rhythmCaption(n: number): string {
  if (n === 0) return 'В этом месяце пока ни одного текста. Напишешь первый, и тут появится твой ритм.'
  if (n < RHYTHM_GOAL) return `До цели еще ${RHYTHM_GOAL - n} ${pluralMaterial(RHYTHM_GOAL - n)}`
  return 'Четыре в месяц: так тебя видно регулярно, а это то, что приводит людей'
}

function RhythmTracker({ count }: { count: number }) {
  const reached = count >= RHYTHM_GOAL
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-brand-soft border border-brand-border-soft rounded-2xl px-4 py-3.5 md:px-5 md:py-4 mb-6 md:mb-8"
    >
      <p className="text-[15px] font-semibold text-brand-text mb-2">Ритм месяца</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        {/* Число за месяц */}
        <div className="shrink-0 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className={`text-[28px] md:text-[32px] leading-none font-bold ${count === 0 ? 'text-brand-muted' : 'text-brand-accent'}`}>{count}</span>
          <span className="text-sm text-brand-text-secondary">{pluralMaterial(count)} за месяц</span>
          {reached && (
            <span className="inline-flex items-center gap-1 text-brand-accent text-xs font-semibold ml-1">
              <Check className="w-3.5 h-3.5" /> в ритме
            </span>
          )}
        </div>
        {/* Движение к цели + подпись */}
        <div className="sm:flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: RHYTHM_GOAL }).map((_, i) => (
                <span key={i} className={`h-1.5 w-8 rounded-full ${i < Math.min(count, RHYTHM_GOAL) ? 'bg-brand-accent' : 'bg-brand-border-soft'}`} />
              ))}
            </div>
            <span className="text-[11px] text-brand-muted shrink-0">цель: от 4 в месяц</span>
          </div>
          <p className="text-[13px] md:text-sm text-brand-text-secondary leading-snug">{rhythmCaption(count)}</p>
        </div>
      </div>
    </motion.div>
  )
}

// ============ EXPORT COMPONENT ============
function ExportMenu({ plan }: { plan: DayItem[] }) {
  const [copied, setCopied] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)

  const copyAsText = () => {
    const text = plan.map(day =>
`День ${day.day}
Рубрика: ${pillarLabel(day.pillar)}
Формат: ${day.format_name || day.format}
Тема: ${day.topic}
${day.hook ? `Первая строка: ${day.hook}` : ''}
---`
    ).join('\n\n')

    navigator.clipboard.writeText(text)
    setCopied(true)
    setShowMenu(false)
    setTimeout(() => setCopied(false), 2000)
  }

  const exportToCSV = () => {
    const headers = ['День', 'Рубрика', 'Формат', 'Тема', 'Первая строка', 'Статус']
    const rows = plan.map(day => [
      day.day,
      `"${pillarLabel(day.pillar)}"`,
      `"${(day.format_name || day.format).replace(/"/g, '""')}"`,
      `"${day.topic.replace(/"/g, '""')}"`,
      `"${(day.hook || '').replace(/"/g, '""')}"`,
      day.done ? 'Готово' : 'Не готово'
    ])

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `plan-tem-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setShowMenu(false)
  }

  const exportToPDF = async () => {
    setExporting(true)
    setExportFailed(false)
    setShowMenu(false)
    try {
      await generatePDF(plan)
    } catch (error) {
      console.error('PDF export error:', error)
      setExportFailed(true)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => { setExportFailed(false); setShowMenu(!showMenu) }}
        disabled={exporting}
        aria-label="Скачать план тем"
        className="flex items-center justify-center w-11 h-11 md:w-auto md:h-auto md:gap-2 md:px-4 md:py-2 text-sm font-medium text-brand-text-secondary hover:text-brand-text bg-white border border-brand-border rounded-xl hover:border-brand-accent/50 transition cursor-pointer disabled:opacity-50"
      >
        {exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
        <span className="hidden md:inline">{exporting ? 'PDF собирается...' : 'Скачать'}</span>
      </button>
      {exportFailed && (
        <p role="alert" className="absolute right-0 top-full mt-2 w-60 z-40 rounded-xl bg-brand-soft border border-brand-border-soft px-4 py-3 text-[15px] md:text-sm text-brand-text">
          PDF не собрался. Попробуй скачать еще раз
        </p>
      )}

      {showMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
          <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-brand-border rounded-xl shadow-lg z-50 overflow-hidden">
            <button onClick={copyAsText} className="w-full flex items-center gap-3 px-5 py-4 text-base md:text-sm text-brand-text hover:bg-brand-bg transition cursor-pointer text-left">
              {copied ? <Check className="w-5 h-5 text-brand-sage" /> : <Copy className="w-5 h-5 text-brand-text-secondary" />}
              {copied ? 'Скопировано' : 'Скопировать текст'}
            </button>
            <button onClick={exportToCSV} className="w-full flex items-center gap-3 px-5 py-4 text-base md:text-sm text-brand-text hover:bg-brand-bg transition cursor-pointer text-left border-t border-brand-border">
              <FileSpreadsheet className="w-5 h-5 text-brand-sage shrink-0" />
              <div>
                <p>Google Sheets / Excel</p>
                <p className="text-sm text-brand-text-secondary">Скачать CSV</p>
              </div>
            </button>
            <button onClick={exportToPDF} className="w-full flex items-center gap-3 px-5 py-4 text-base md:text-sm text-brand-text hover:bg-brand-bg transition cursor-pointer text-left border-t border-brand-border">
              <FileText className="w-5 h-5 text-brand-sage shrink-0" />
              <div>
                <p>Скачать PDF</p>
                <p className="text-sm text-brand-text-secondary">В оформлении PsyCont</p>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

// ============ DAY CARD ============
function DayCard({ item, onToggle, onGenerate }: { item: DayItem; onToggle: () => void; onGenerate: () => void }) {
  const [hover, setHover] = useState(false)
  const fmt = FORMAT_META[item.format] || FORMAT_META.post
  const pillar = getPillarMeta(item.pillar)
  const Icon = fmt.icon

  const buttonText = goText(item.format)

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`relative rounded-2xl border transition-colors duration-150 overflow-hidden ${
        item.done ? 'border-brand-border-soft bg-brand-soft/30 opacity-70' : 'border-brand-border bg-white hover:border-brand-accent/40'
      }`}
    >
      {/* Шапка */}
      <div className="flex items-center justify-between p-5 pb-3 md:p-4 md:pb-2">
        <div className="flex items-center gap-3">
          <span className={`text-[15px] md:text-xs font-bold w-10 h-10 md:w-7 md:h-7 rounded-full flex items-center justify-center shrink-0 ${item.done ? 'bg-brand-soft text-brand-muted' : 'bg-brand-highlight text-brand-accent'}`}>
            {item.day}
          </span>
          <span className={`text-[15px] md:text-xs font-semibold px-3 py-1.5 md:px-2 md:py-0.5 rounded-full border ${pillar.color}`}>
            {pillarLabel(item.pillar)}
          </span>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onToggle(); }} className="cursor-pointer transition p-2 -mr-2 md:p-0 md:mr-0">
          {item.done
            ? <CheckCircle2 className="w-7 h-7 md:w-5 md:h-5 text-brand-sage" />
            : <Circle className={`w-7 h-7 md:w-5 md:h-5 ${hover ? 'text-brand-accent' : 'text-gray-300'} transition`} />
          }
        </button>
      </div>

      {/* Формат */}
      <div className="px-5 pb-2 md:px-4">
        <div className={`max-w-full inline-flex items-center gap-2 px-3 py-1.5 md:gap-1.5 md:px-2 md:py-0.5 rounded-lg ${fmt.bg}`}>
          <Icon className={`w-[18px] h-[18px] md:w-3.5 md:h-3.5 shrink-0 ${fmt.color}`} />
          <span className={`min-w-0 text-[15px] md:text-xs font-semibold break-words ${fmt.color}`}>{item.format_name || fmt.label}</span>
        </div>
      </div>

      {/* Тема */}
      <div className="px-5 pb-3 md:px-4 md:pb-2">
        <p className={`text-[18px] md:text-base font-bold leading-snug ${item.done ? 'text-gray-400 line-through' : 'text-brand-text'}`}>
          {item.topic}
        </p>
      </div>

      {/* Идея */}
      {(item as any).tip && !item.done && (
        <div className="px-5 pb-3 md:px-4 md:pb-2">
          <p className="text-[16px] md:text-sm text-brand-text-secondary leading-relaxed">
            {(item as any).tip}
          </p>
        </div>
      )}

      {/* Хук */}
      {item.hook && !item.done && (
        <div className="mx-5 mb-4 p-4 md:mx-4 md:mb-3 md:p-3 rounded-xl bg-brand-highlight/50 border border-brand-accent/20">
          <p className="text-[13px] md:text-xs text-brand-text-muted font-semibold mb-1.5">Первая строка</p>
          <p className="text-[16px] md:text-sm text-brand-text italic leading-relaxed">«{item.hook}»</p>
        </div>
      )}

      {/* Кнопка */}
      {!item.done && (
        <div className={`px-5 pb-5 md:px-4 md:pb-4 ${hover ? 'md:block' : 'md:hidden'} block`}>
          <button
            onClick={(e) => { e.stopPropagation(); onGenerate(); }}
            className={`w-full flex items-center justify-center gap-2.5 py-4 md:py-2.5 rounded-xl text-white text-[16px] md:text-xs font-semibold transition cursor-pointer active:scale-[0.98] ${
              item.format === 'carousel'
                ? 'bg-brand-accent hover:bg-brand-accent-hover active:bg-brand-accent-hover'
                : 'bg-brand-accent hover:bg-brand-accent-hover'
            }`}
          >
            {item.format === 'carousel' ? <Layers className="w-5 h-5 md:w-3.5 md:h-3.5" /> : <PenTool className="w-5 h-5 md:w-3.5 md:h-3.5" />}
            {buttonText}
          </button>
        </div>
      )}
    </motion.div>
  )
}

// ============ DETAIL PANEL ============
function DetailPanel({ item, onClose, onGenerate }: { item: DayItem; onClose: () => void; onGenerate: () => void }) {
  const fmt = FORMAT_META[item.format] || FORMAT_META.post
  const pillar = getPillarMeta(item.pillar)
  const Icon = fmt.icon

  const isCarousel = item.format === 'carousel'
  const buttonText = goText(item.format)
  const buttonClass = isCarousel
    ? 'bg-brand-accent hover:bg-brand-accent-hover shadow-brand-accent/20'
    : 'bg-brand-accent hover:bg-brand-accent-hover shadow-brand-accent/20'

  return (
    <div className="bg-white rounded-t-3xl md:rounded-2xl border border-brand-border p-6 md:sticky md:top-24">
      {/* Ручка для мобильного */}
      <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-6 md:hidden" />

      <div className="flex items-start justify-between mb-5">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 md:w-8 md:h-8 rounded-full bg-brand-highlight text-brand-accent text-xl md:text-sm font-bold flex items-center justify-center">{item.day}</span>
          <span className={`text-[16px] md:text-xs font-semibold px-3 py-1.5 md:px-2 md:py-0.5 rounded-full border ${pillar.color}`}>{pillarLabel(item.pillar)}</span>
        </div>
        <button onClick={onClose} className="cursor-pointer text-brand-text-secondary hover:text-brand-text transition p-2 -mr-2 md:p-1 md:mr-0">
          <X className="w-7 h-7 md:w-5 md:h-5" />
        </button>
      </div>

      <h3 className="text-[22px] md:text-lg font-bold text-brand-text mb-5 leading-snug">{item.topic}</h3>

      <div className={`max-w-full inline-flex items-center gap-2 px-4 py-2 md:gap-1.5 md:px-3 md:py-1.5 rounded-lg ${fmt.bg} mb-5`}>
        <Icon className={`w-5 h-5 md:w-4 md:h-4 shrink-0 ${fmt.color}`} />
        <span className={`min-w-0 text-[16px] md:text-sm font-semibold break-words ${fmt.color}`}>{item.format_name || fmt.label}</span>
      </div>

      {item.hook && (
        <div className="mb-5">
          <p className="text-[13px] md:text-xs font-bold text-brand-text-secondary mb-2.5">Первая строка</p>
          <div className="p-4 md:p-3 bg-brand-highlight rounded-xl border border-brand-accent/20">
            <p className="text-[17px] md:text-sm text-brand-text italic leading-relaxed">«{item.hook}»</p>
          </div>
        </div>
      )}

      {item.tip && (
        <div className="mb-7 md:mb-6">
          <p className="text-[13px] md:text-xs font-bold text-brand-text-secondary mb-2.5">Подсказка</p>
          <div className="flex items-start gap-3 p-4 md:p-3 bg-brand-soft rounded-xl border border-brand-border-soft">
            <Lightbulb className="w-6 h-6 md:w-4 md:h-4 text-brand-sage mt-0.5 shrink-0" />
            <p className="text-[16px] md:text-sm text-brand-text leading-relaxed">{item.tip}</p>
          </div>
        </div>
      )}

      <button
        onClick={onGenerate}
        className={`w-full flex items-center justify-center gap-2.5 py-4.5 md:py-3 rounded-xl text-white text-[18px] md:text-sm font-semibold transition shadow-lg cursor-pointer active:scale-[0.98] ${buttonClass}`}
      >
        {isCarousel ? <Layers className="w-6 h-6 md:w-4 md:h-4" /> : <PenTool className="w-6 h-6 md:w-4 md:h-4" />}
        {buttonText}
        <ChevronRight className="w-6 h-6 md:w-4 md:h-4" />
      </button>
    </div>
  )
}

// ============ BATCH CONFIG ============
const BATCH_SIZE = 5
const TOTAL_DAYS = 30
// сколько пачек по умолчанию (старый план по 5 дней); план zh6 отдает свое число в totalBatches
const TOTAL_BATCHES = Math.ceil(TOTAL_DAYS / BATCH_SIZE)

// ============ MAIN PAGE ============
// контент-план v2 (01.12, решение Арины «заменить очередью»): при KONTENT_PLAN=v2 вместо плана на 30 дней очередь тем
export default function ContentPlanPage() {
  const [plan, setPlan] = useState<PlanDannye | null | undefined>(undefined)
  const [osh, setOsh] = useState(false)
  // сбой /api/plan не открывает старый план на 30 дней (дизайнер 01.12): только «выключено» (v2: false) ведет туда
  const zagruzit = () => {
    setOsh(false)
    // сбой перезагрузки после правки: прошлый план остается, ошибка только строкой (дизайнер 02.12)
    fetch('/api/plan').then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(d => setPlan(d?.v2 ? d : null)).catch(() => { setOsh(true) })
  }
  useEffect(() => { zagruzit() }, [])
  if (osh && !plan) return (
    <div className="px-4 pt-6 lg:px-12 lg:pt-11 text-[15px] text-brand-text">
      {PLAN_T.oshibka}{' '}<button type="button" onClick={zagruzit} className="min-h-11 font-semibold text-brand-accent cursor-pointer">{PLAN_T.eshche}</button>
    </div>
  )
  if (plan === undefined) return <div className="px-4 pt-6 lg:px-12 lg:pt-11"><Loader2 className="w-5 h-5 animate-spin text-brand-muted" /></div>
  if (plan) return <PlanVse plan={plan} onReload={zagruzit} sboy={osh} />
  return <ContentPlan />
}

function ContentPlan() {
  const [user, setUser] = useState<any>(null)
  const [plan, setPlan] = useState<DayItem[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [currentBatch, setCurrentBatch] = useState(0)
  const [totalBatches, setTotalBatches] = useState(TOTAL_BATCHES)
  const [error, setError] = useState<string | null>(null)
  const [needOnboarding, setNeedOnboarding] = useState(false)
  const [serverError, setServerError] = useState(false)
  const [selected, setSelected] = useState<DayItem | null>(null)
  const [filter, setFilter] = useState<string>('all')
  const [postsThisMonth, setPostsThisMonth] = useState(0)
  // Новое меню (newPipeline): экран «Темы» с вкладками «Идеи · План», вкладка в адресе ?tab=ideas|plan
  // Флаг берем из layout (там /api/me уже запрошен), загрузку плана он не держит
  const { me } = useDashboardMe()
  const newMenu = me?.newPipeline === true
  const [tab, setTab] = useState<'ideas' | 'plan' | null>(null)
  // «Идеи» монтируем, когда их впервые открыли: смонтированные скрытыми, они застревали в анимации появления
  // на нулевой прозрачности. Дальше держим смонтированными, чтобы подбор тем не терялся при переключении
  const [ideasMounted, setIdeasMounted] = useState(false)
  useEffect(() => { if (tab === 'ideas') setIdeasMounted(true) }, [tab])
  // feature_open при каждом открытии вкладки «Идеи» или «План»
  useEffect(() => { if (newMenu && tab) track('feature_open', { feature: tab === 'ideas' ? 'ideas' : 'plan' }) }, [tab, newMenu])
  const router = useRouter()

  // Вкладка из адреса; без параметра «План», если он уже есть, иначе «Идеи». Назад/вперед по истории тоже
  useEffect(() => {
    if (!newMenu || loading) return
    const read = () => {
      const t = new URLSearchParams(window.location.search).get('tab')
      setTab(t === 'ideas' || t === 'plan' ? t : plan.length ? 'plan' : 'ideas')
    }
    read()
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newMenu, loading])

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/'); return }
      setUser(user)

      // Начало текущего календарного месяца (локально), для счетчика ритма.
      const now = new Date()
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

      const [planRes, countRes] = await Promise.all([
        supabase.from('content_plans').select('plan').eq('user_id', user.id).single(),
        // Считаем материалы (посты, сторис, карусели, рилс, доработанные черновики rewrite_*, 12.11).
        // Хуки (format:'hooks') не материал на экране, их не считаем (components/make/formats.ts isMaterialFormat).
        supabase.from('generated_posts').select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .gte('created_at', monthStart)
          .not('format', 'eq', NOT_MATERIAL_FORMAT),
      ])

      // массив старого плана или он же из v2 (staryy): объект на старом экране ронял .filter (ревью 01.12)
      if (planRes.data?.plan) setPlan(staryyPlan(planRes.data.plan))
      setPostsThisMonth(countRes.count || 0)
      setLoading(false)
    }
    init()
  }, [router])

  const handleGenerate = async () => {
    if (!user) return
    setGenerating(true)
    setError(null)
    setNeedOnboarding(false)
    setServerError(false)
    setPlan([])
    setCurrentBatch(0)
    setTotalBatches(TOTAL_BATCHES)

    try {
      let total = TOTAL_BATCHES
      for (let batch = 1; batch <= total; batch++) {
        setCurrentBatch(batch)

        const res = await fetch('/api/generate-content-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, batch }),
        })

        // 504 от nginx приходит HTML-страницей: без разбора и без сырого текста ошибки, мягкая плашка с повтором
        const data = await res.json().catch(() => null)
        if (data?.error === 'need_onboarding') { setNeedOnboarding(true); return }
        if (!data || data?.error === 'server_error' || !res.ok) { setServerError(true); return }
        const tb = Number(data?.totalBatches)
        if (Number.isInteger(tb) && tb >= 1 && tb <= 30 && tb !== total) { total = tb; setTotalBatches(tb) }

        setPlan(data.plan)

        if (data.complete) break
      }
    } catch (err: any) {
      // сырой текст ошибки не показываем: fetch падает здесь при обрыве связи
      void err
      setError('Пропала связь. Проверь интернет и нажми еще раз')
    } finally {
      setGenerating(false)
      setCurrentBatch(0)
    }
  }

  const toggleDone = (day: number) => {
    const updated = plan.map(item => item.day === day ? { ...item, done: !item.done } : item)
    setPlan(updated)
    supabase.from('content_plans').upsert({
      user_id: user?.id,
      plan: updated,
      generated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
  }

  const handleGoGenerate = (item: DayItem) => {
    // Все форматы открываются в «Сделать»: без нового движка оно само отправит карусель на старую страницу.
    // Тексты (тема, рубрика, задача, реакция, ситуация) идут не в адрес, а через sessionStorage (lib/make-handoff.ts)
    router.push(makeHref({
      topic: item.topic,
      pillar: item.pillar,
      format: dayFormat(item.format),
      // план zh6: формат каталога и задача дня, «Сделать» отдаст их генерации с первым запуском
      fkod: item.format_kod,
      rol: item.zadacha,
      reakciya: item.reakciya,
      // ситуация, ради которой тема в плане (у zh6 она в tip), уходит в генерацию деталью
      sit: item.format_kod && item.tip ? item.tip.slice(0, 300) : undefined,
    }))
  }

  const pillars = ['all', 'Психообразование', 'Личное', 'Практика', 'Истории', 'Позиционирование']
  const filtered = filter === 'all' ? plan : plan.filter(d => d.pillar === filter)
  const done = plan.filter(d => d.done).length
  const progressPercent = plan.length > 0 ? Math.round((done / plan.length) * 100) : 0

  const genProgress = currentBatch > 0 ? Math.round((currentBatch / totalBatches) * 100) : 0
  const batchSize = Math.ceil(TOTAL_DAYS / totalBatches)
  const currentDayStart = (currentBatch - 1) * batchSize + 1
  const currentDayEnd = Math.min(currentBatch * batchSize, TOTAL_DAYS)

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center">
        <div className="animate-spin w-10 h-10 border-4 border-brand-accent border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-brand-bg">
      {/* ===== NAV ===== (в новом меню своей шапки нет: шапка и таб-бар у layout) */}
      {!newMenu && (
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur border-b border-brand-border">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="h-14 md:h-16 flex items-center justify-between gap-2">
            <button onClick={() => router.push('/dashboard')} className="flex items-center gap-1.5 text-brand-text-secondary hover:text-brand-text transition cursor-pointer shrink-0 p-2 -ml-2">
              <ArrowLeft className="w-6 h-6 md:w-5 md:h-5" />
            </button>
            <div className="flex items-center gap-2 md:gap-3">
              {plan.length > 0 && !generating && (
                <>
                  <ExportMenu plan={plan} />
                  <button onClick={handleGenerate} disabled={generating} className="flex items-center justify-center gap-1.5 w-11 h-11 md:w-auto md:px-4 rounded-xl border border-brand-border bg-brand-card text-sm font-semibold text-brand-text-secondary hover:bg-brand-soft-2 hover:text-brand-text transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-brand-accent disabled:opacity-50">
                    <RefreshCw className={`w-5 h-5 md:w-4 md:h-4 shrink-0 ${generating ? 'animate-spin' : ''}`} />
                    <span className="hidden md:inline">Обновить план</span>
                  </button>
                </>
              )}
              <div className="flex items-center gap-1.5">
                <NextImage src="/brand/psycont-wordmark.svg" alt="PsyCont" width={104} height={28} className="h-6 w-auto" />
              </div>
            </div>
          </div>
        </div>
      </nav>
      )}

      {/* ===== CONTENT ===== */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10">
        {/* Заголовок: при новом меню это экран «Темы» (вкладки ниже) */}
        {newMenu ? (
          <h1 className="text-[26px] md:text-4xl font-bold text-brand-text mb-4 leading-tight">Темы</h1>
        ) : (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6 md:mb-8">
          <div className="inline-flex items-center gap-2 bg-brand-soft text-brand-accent px-4 py-2 rounded-full text-[15px] md:text-sm font-medium mb-4">
            <CalendarDays className="w-5 h-5 md:w-4 md:h-4" />
            План тем
          </div>
          <h1 className="text-[26px] md:text-4xl font-bold text-brand-text mb-2 leading-tight">
            Темы на 30 дней для&nbsp;твоего блога
          </h1>
          <Squiggle variant={1} width="55%" />
          <p className="text-[16px] md:text-base text-brand-text-secondary leading-relaxed mt-3">
            План под то, с чем ты работаешь. Нажми на карточку, и текст напишется по этой теме.
          </p>
        </motion.div>
        )}

        {/* ===== ВКЛАДКИ «Идеи · План» (новое меню) ===== */}
        {newMenu && (
          <div role="tablist" aria-label="Темы" className="mb-6 flex w-full md:max-w-[320px] h-[52px] p-1 rounded-full bg-brand-soft">
            {([['ideas', 'Идеи'], ['plan', 'План']] as const).map(([k, label]) => (
              <button key={k} type="button" role="tab" id={`tab-${k}`} aria-controls={`panel-${k}`} aria-selected={tab === k}
                onClick={() => { setTab(k); const q = new URLSearchParams(window.location.search); q.set('tab', k); window.history.replaceState(null, '', `?${q.toString()}`) }}
                className={`flex-1 rounded-full text-[15px] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent ${tab === k ? 'bg-white shadow-sm font-semibold text-brand-text' : 'text-brand-muted'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        {/* «Идеи» не размонтируем при переключении: подбор идет около минуты, результат не должен теряться */}
        {newMenu && ideasMounted && (
          <div role="tabpanel" id="panel-ideas" aria-labelledby="tab-ideas" hidden={tab !== 'ideas'}>
            <TopicIdeas embedded />
          </div>
        )}

        {(!newMenu || tab === 'plan') && (<div {...(newMenu ? { role: 'tabpanel', id: 'panel-plan', 'aria-labelledby': 'tab-plan' } : {})}>
        {newMenu && plan.length > 0 && !generating && (
          <div className="mb-4 flex items-center justify-end gap-2">
            <ExportMenu plan={plan} />
            <button onClick={handleGenerate} disabled={generating} className="flex items-center gap-1.5 h-11 px-4 text-[15px] font-medium text-brand-text-secondary hover:text-brand-text bg-white border border-brand-border rounded-xl transition cursor-pointer">
              <RefreshCw className="w-4 h-4 shrink-0" />
              Обновить план
            </button>
          </div>
        )}
        {/* ===== ТРЕКЕР РИТМА (виден всегда, кроме генерации) ===== */}
        {!generating && <RhythmTracker count={postsThisMonth} />}

        {/* ===== ПУСТОЕ СОСТОЯНИЕ ===== */}
        {!plan.length && !generating && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
            <EmptyState
              variant={2}
              title="План тем на месяц"
              subtitle="30 тем под то, с чем ты работаешь, у каждой готова первая строка. Собирается за минуту."
              actionLabel="Составить план тем"
              onAction={handleGenerate}
            />
            {needOnboarding && <div className="mt-4"><LimitNotice title="Сначала расскажи о себе" message="План тем собирается под то, с чем ты работаешь. Шесть коротких вопросов, и можно составлять." actionLabel="Рассказать о себе" actionHref="/onboarding/express" /></div>}
            {serverError && <div className="mt-4"><ServerErrorNotice onRetry={handleGenerate} /></div>}
            {error && !needOnboarding && !serverError && <div className="mt-4 p-4 bg-brand-soft border border-brand-border-soft rounded-xl text-brand-text text-[15px] md:text-sm">{error}</div>}
          </motion.div>
        )}

        {/* ===== ГЕНЕРАЦИЯ ===== */}
        {generating && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16 md:py-24">
            <div className="relative w-20 h-20 md:w-16 md:h-16 mx-auto mb-6">
              <Loader2 className="w-20 h-20 md:w-16 md:h-16 text-brand-accent animate-spin" />
              <CalendarDays className="w-8 h-8 md:w-6 md:h-6 text-brand-accent absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <h2 className="text-[22px] md:text-xl font-bold text-brand-text mb-3">
              Собираются дни {currentDayStart}-{currentDayEnd}...
            </h2>
            <p className="text-[17px] md:text-base text-brand-text-secondary mb-6">Темы подбираются под твой голос и то, с чем ты работаешь</p>

                       <div className="max-w-md mx-auto px-4">
              <div className="flex justify-between text-[13px] md:text-xs text-brand-text-secondary mb-2">
                {Array.from({ length: totalBatches }, (_, i) => i + 1).map(b => (
                  <span key={b} className={currentBatch >= b ? 'text-brand-accent font-medium' : ''}>
                    {(b - 1) * batchSize + 1}-{Math.min(b * batchSize, TOTAL_DAYS)}
                  </span>
                ))}
              </div>
              <div className="h-3 md:h-2 bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-brand-accent"
                  initial={{ width: '0%' }}
                  animate={{ width: `${genProgress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>

            {plan.length > 0 && (
              <p className="inline-flex items-center gap-1.5 text-[16px] md:text-sm text-brand-text mt-4">
                <Check className="w-4 h-4 text-brand-sage" aria-hidden="true" /> Готово дней: {plan.length}
              </p>
            )}
          </motion.div>
        )}

        {/* ===== ПЛАН ===== */}
        {plan.length > 0 && !generating && (
          <div className={`flex flex-col lg:flex-row gap-6 lg:gap-8 ${selected ? 'items-start' : ''}`}>
            <div className="flex-1 min-w-0">
              {/* Прогресс */}
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-brand-border p-5 mb-5 md:mb-6">
                <div className="flex items-center justify-between mb-4 md:mb-3">
                  <div className="flex items-center gap-6">
                    <div>
                      <p className="text-[28px] md:text-2xl font-bold text-brand-accent">{done}</p>
                      <p className="text-[14px] md:text-xs text-brand-text-secondary">опубликовано</p>
                    </div>
                    <div>
                      <p className="text-[28px] md:text-2xl font-bold text-brand-text">{plan.length - done}</p>
                      <p className="text-[14px] md:text-xs text-brand-text-secondary">осталось</p>
                    </div>
                    <div>
                      <p className="text-[28px] md:text-2xl font-bold text-brand-text">{progressPercent}%</p>
                      <p className="text-[14px] md:text-xs text-brand-text-secondary">готово</p>
                    </div>
                  </div>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3 md:h-2">
                  <motion.div className="bg-brand-accent h-3 md:h-2 rounded-full" initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} transition={{ duration: 0.6 }} />
                </div>
              </motion.div>

              {/* Фильтры */}
              <div className="flex gap-2.5 md:gap-2 overflow-x-auto pb-3 mb-5 scrollbar-none -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
                {pillars.map(p => (
                  <button
                    key={p}
                    onClick={() => setFilter(p)}
                    className={`shrink-0 px-4 py-2.5 md:px-4 md:py-1.5 rounded-full text-[15px] md:text-sm font-medium transition cursor-pointer whitespace-nowrap active:scale-[0.97] ${
                      filter === p
                        ? 'bg-brand-accent text-white'
                        : 'bg-white border border-brand-border text-brand-text-secondary hover:border-brand-accent/50'
                    }`}
                  >
                    {p === 'all' ? `Все ${plan.length}` : pillarLabel(p)}
                  </button>
                ))}
              </div>

              {/* Сетка карточек */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 md:gap-3">
                <AnimatePresence>
                  {filtered.map((item, i) => (
                    <motion.div
                      key={item.day}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.02 }}
                      onClick={() => setSelected(selected?.day === item.day ? null : item)}
                      className={`cursor-pointer ${selected?.day === item.day ? 'ring-2 ring-brand-accent ring-offset-2 rounded-2xl' : ''}`}
                    >
                      <DayCard item={item} onToggle={() => toggleDone(item.day)} onGenerate={() => handleGoGenerate(item)} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* Детальная панель */}
            <AnimatePresence>
              {selected && (
                <>
                  {/* Мобильный оверлей */}
                  <motion.div
                    key="overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/40 z-50 lg:hidden"
                    onClick={() => setSelected(null)}
                  />

                  {/* Мобильная шторка снизу */}
                  <motion.div
                    key="detail-mobile"
                    initial={{ opacity: 0, y: '100%' }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="fixed inset-x-0 bottom-0 z-50 lg:hidden max-h-[90vh] overflow-y-auto"
                  >
                    <DetailPanel item={selected} onClose={() => setSelected(null)} onGenerate={() => handleGoGenerate(selected)} />
                  </motion.div>

                  {/* Десктоп сайдбар */}
                  <motion.div
                    key="detail-desktop"
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 320 }}
                    exit={{ opacity: 0, width: 0 }}
                    className="shrink-0 hidden lg:block"
                    style={{ width: 320 }}
                  >
                    <DetailPanel item={selected} onClose={() => setSelected(null)} onGenerate={() => handleGoGenerate(selected)} />
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Ошибка */}
        {error && !needOnboarding && !serverError && !generating && (
          <div className="max-w-lg mx-auto mt-6 p-5 md:p-4 bg-brand-soft border border-brand-border-soft rounded-xl text-brand-text text-[16px] md:text-sm text-center">
            {error}
            <div className="mt-3">
              <button type="button" onClick={handleGenerate} className={QUIET_BTN}>
                Попробовать еще раз
              </button>
            </div>
          </div>
        )}
        </div>)}
      </div>
    </div>
  )
}
