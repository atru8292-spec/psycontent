'use client'

// Экран «Сделать» для генератора zh13 (19.11, у всех по умолчанию: /api/me zh13). Спецификация designer-psycont 19.11,
// правки по аудиту UI 19.11 (Б1, Б2, В1-В5, В14, В15, В18):
// ввод (своя мысль голосом или текстом, формат заранее, по умолчанию «Под тему») → ожидание → результат.
// Финал знакомства передает тему и одноразовый признак go (lib/make-handoff.ts): первый текст пишется сразу.
// Тексты кончились: вместо серой кнопки карточка с путем к оплате (EndCard).
// Результат: крупный заголовок из темы или первой строки, вид и формат серой строкой над ним, текст целиком,
// «Править текст» в карточке, «Описание» своим блоком, после копирования «Уже в блоге? Отметь» и «Следующая тема»,
// ниже «Эта же мысль в другом формате». На телефоне шапки кабинета и нижнего меню нет (useShellBare), снизу липко
// «Скопировать текст» и «•••». Рилс: «Как снять» справа с 1280 px (колонка текста гибкая), на телефоне свернутым блоком.
// Карусель: слайды в первом предложенном стиле сверху, главная «Сохранить слайды», копирование текста в «•••».
// Тап по формату пишет новый вариант на ту же тему или мысль (на пробном один раз за сессию спрашиваем про трату),
// прошлые остаются (стрелки и лист «Прошлые варианты»). Каждый формат это 1 текст. Генерация /api/generate-post/zh13.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, ChevronDown, Mic, Loader2, Check, MoreHorizontal, ArrowRight, Copy, PenLine } from 'lucide-react'
import Squiggle from '@/components/Squiggle'
import CaptionBlock from '@/components/CaptionBlock'
import CarouselDesigner from '@/components/CarouselDesigner'
import { useShellBare } from '@/components/dashboard/DashboardShell'
import BottomSheet from '../BottomSheet'
import VoiceSheet, { VOICE_MAX, VOICE_NEAR } from '../VoiceSheet'
import EndCard from './EndCard'
import HelpCard from './HelpCard'
import PohozheNaTebya from './PohozheNaTebya'
import { BTN_P, BTN_S, BTN_T } from './knopki'
import { useVoiceRecorder } from '@/lib/use-voice-recorder'
import { useDashboardMe } from '@/lib/dashboard-me'
import { track } from '@/lib/track'
import { goalFirst, prepareFirsts } from '@/lib/metrika'
import { isMaterials, spendLine, END, NEDELYA, TARIFF_HREF, TRIAL_SPEND, type Materials } from '@/lib/limit-texts'
import { GOING, RUN_WAIT_MS, newRunId, sleepMs, zhdatTekst, type Run } from '@/lib/zh13-zapusk'
import * as pishu from '@/lib/pishetsya'
import PishetsyaMetka from '@/components/dashboard/PishetsyaMetka'
import { dateRu } from '@/lib/billing/pay-texts'
import Kadry from './Kadry'
import KakSnyat from './KakSnyat'
import SobratVideo from './SobratVideo'
import { scenariy } from '@/lib/rils/sceny'
import { razobratKadry, vseNadpisi, KADRY_T } from '@/lib/kadry'
import { FORMATY, NE_NA_TYAZHELOM, imyaNaEkrane, korotkoNaEkrane, sTipom, sZaglavnoy } from '@/lib/generation/zh13/formaty'
import { ISTORIYA_MAX } from '@/lib/o-tebe'
import { readMakeParam, takeMakeOnce, pometitZh13Post, etoZh13Post } from '@/lib/make-handoff'
import { useRouter } from 'next/navigation'
import PlanSegodnya, { type PlanDannye, type PlanSlot } from './PlanSegodnya'
import NedelyaStroka from './NedelyaStroka'
import GlavnayaSboku, { useShirina1280 } from './GlavnayaSboku'
import Accent from '@/components/landing/Accent'
import { Polosa } from './PlanOsnova'
import FormatList from './FormatList'
import { PLAN_SLOT_KEY } from './PlanVse'
import { BEZ_LICA_PLAN } from '@/lib/kontent-plan/semka'
import { GLAVNAYA_T, PLAN_T } from '@/lib/kontent-plan/teksty'

type Ready = {
  status: 'ready'; postId: string; groupId: string; kod: string; vid: 'reels' | 'carousel' | 'post'; imya: string
  glavnoe: string; podpis: string; nadpis: string; kakSnyat: string[]; podoydet: { kod: string; imya: string; pochemu: string }[]
  tema: string | null; mysl: string | null; edited?: string; text?: string
  vTekste?: string // какой основной текст сейчас стоит в text (content): исходный или сохраненная правка
  vernut?: boolean // была быстрая правка, ее можно отменить
  video?: boolean // сервер умеет собирать видео (стоит ffmpeg)
  oTebe?: boolean // в описании стоит строка о психологе: под ним ссылка ее поменять
  bezBystroy?: boolean // карусель и тексты о мыслях о смерти: только ручная правка
  // выбранный формат, замененный из-за мыслей о смерти (01.12, решение Арины: показывать почему)
  zamenaS?: string | null
  // после копирования или сохранения слайдов: строка «Уже в блоге? Отметь»
  vzyat?: boolean; otmetka?: 'busy' | 'done' | 'fail' | 'fail_snyat'
}
type Variant = Ready | { status: 'pending'; kod: string | null } | { status: 'failed'; kod: string | null; error: string; limit?: boolean; zanovo?: boolean; fromPostId?: string; dead?: boolean }

// Запуск генерации идет (26.11, активация): номер запуска (uuid) уходит на сервер и в sessionStorage до запроса.
// Если ответ оборвался (сам fetch упал или прокси вернул 502-504 без нашего JSON), а сервер текст дописал и
// списал, экран до 4 минут спрашивает GET ?run=<номер> и показывает ровно этот текст, вместо «сбоя» и второго
// потраченного пробного. Наш собственный ответ об ошибке (JSON с error) ждать не заставляет: сразу сбой.
const RUN_KEY = 'psy_zh13_run'
const readRun = (): Run | null => { try { const r = JSON.parse(sessionStorage.getItem(RUN_KEY) || 'null'); return r && typeof r.t === 'number' && typeof r.id === 'string' && Date.now() - r.t < RUN_WAIT_MS ? r : null } catch { return null } }
const markRun = (r: Run) => { try { sessionStorage.setItem(RUN_KEY, JSON.stringify(r)) } catch {} }
// стираем только свою отметку: старый опрос не должен стереть отметку нового запуска
const clearRun = (id: string) => { try { if (readRun()?.id === id || !readRun()) sessionStorage.removeItem(RUN_KEY) } catch {} }

const SHADOW = 'shadow-[0_1px_2px_rgba(59,42,34,.05)]'
const PAD = 'px-4 pt-3 lg:px-12 lg:pt-11 pb-8'
// этапы ожидания по времени (сервер так и идет: тема и ситуация, текст, проверка и чистка); полоса заполняется к
// обычному времени генерации и не доходит до конца, пока текст не пришел
const ETAPY: { s: number; t: string }[] = [{ s: 0, t: 'Подбираем живую ситуацию' }, { s: 7, t: 'Пишем' }, { s: 32, t: 'Проверяем текст и убираем лишнее' }]
function Ozhidanie() {
  const [sek, setSek] = useState(0)
  useEffect(() => { const t0 = Date.now(); const id = setInterval(() => setSek((Date.now() - t0) / 1000), 500); return () => clearInterval(id) }, [])
  const dolya = Math.min(0.95, 1 - Math.exp(-sek / 22))
  const etap = [...ETAPY].reverse().find(e => sek >= e.s)!.t
  return (
    <div className="mt-5 max-w-[360px]">
      <div role="progressbar" aria-label={etap} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(dolya * 100)} aria-valuetext={etap}
        className="h-2 rounded-full bg-brand-soft-2 border border-brand-border-soft overflow-hidden">
        <div className="h-full rounded-full bg-brand-accent transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${Math.round(dolya * 100)}%` }} />
      </div>
      <p className="mt-2 text-[14px] text-brand-text" aria-live="polite">{etap}</p>
    </div>
  )
}
const GRUPPY = [{ vid: 'reels', imya: 'Рилсы' }, { vid: 'carousel', imya: 'Карусели' }, { vid: 'post', imya: 'Посты' }] as const
const AUTO = { imya: 'Под тему', korotko: 'PsyCont выберет формат под тему' }
const imyaFormata = (kod: string | null) => (kod ? sTipom(kod) : AUTO.imya)
const vidFormata = (kod: string | null) => (kod ? FORMATY.find(f => f.kod === kod)?.vid || null : null)
const SBOY = 'Текст не дописался из-за сбоя в PsyCont.'
// OpenAI не принимает запросы (кончились деньги или ключ): сбой надолго, «через минуту» тут неправда (12.12).
// Тексты copywriter-psycont 12.12
const DOLGIY_SBOY = 'Сейчас PsyCont не может писать тексты: сбой на нашей стороне, мы уже чиним. Мысль осталась в поле, ничего не списано, попробуй позже'
const DOLGIY_SBOY_KOROTKO = 'Сейчас PsyCont не может писать тексты: сбой на нашей стороне, мы уже чиним. Ничего не списано, попробуй позже'
const DOLGIY_SBOY_VARIANT = 'Другой вариант сейчас не написать: сбой на нашей стороне, уже чиним. Прошлый вариант на месте, ничего не списано'
const PRAVKA_POD = 'Правка сохранится в «Текстах» и учтется в голосе'
const PRAVKA_OSH = 'Правка не сохранилась. Нажми «Править текст» и «Готово» еще раз'
const BYSTRO = {
  pod: 'Быстрая правка, бесплатно',
  knopki: [{ kak: 'korotche', imya: 'Короче' }, { kak: 'proshche', imya: 'Проще' }, { kak: 'zhivee', imya: 'Живее' }],
  vernut: 'Вернуть как было',
  idet: 'Переписывается, около 20 секунд',
  sboy: 'Поправить не получилось. Проверь интернет и попробуй еще раз',
}
const FAKTY = 'Тут нужна твоя история. Впиши в «Свою мысль», что с тобой было'
const POVOD = 'Тут нужен повод. Впиши в «Свою мысль», что тебя задело'
const TREBUET: Record<string, string> = { fakty: 'Нужна твоя история, впиши ее в «Свою мысль»', scena: 'Сработает, если под тему найдется подходящий фильм', mysl: 'Нужен повод, впиши в «Свою мысль», что тебя задело' }
const sub = (f: { kod: string; trebuet?: string }) => {
  const k = korotkoNaEkrane(f.kod)
  return f.trebuet ? `${k}. ${TREBUET[f.trebuet]}` : k
}
const TRIAL_OK = 'psy_trial_spend_ok' // sessionStorage: на пробном уже согласились тратить на другие форматы

// Заголовок результата: тема, своя мысль или первая строка текста, до ~60 знаков по границе слова
function zagolovok(v: Ready): string {
  const pervaya = (v.edited ?? v.glavnoe).split('\n').map(l => l.trim()).find(Boolean) || ''
  const src = (v.tema || v.mysl || pervaya).replace(/^[А-ЯЁA-Z][А-Яа-яЁёA-Za-z\s\d-]{0,24}:\s+/u, '').replace(/\s+/g, ' ').trim()
  if (src.length <= 60) return sZaglavnoy(src)
  const cut = src.slice(0, 60)
  const sp = cut.lastIndexOf(' ')
  return sZaglavnoy(`${(sp > 30 ? cut.slice(0, sp) : cut).replace(/[\s,;:.-]+$/u, '')}…`)
}
// серая строка над заголовком: «Пост · Признание», «Рилс · Кусок сессии», у карусели просто «Карусель»
const rubrika = (v: Ready) => sTipom(v.kod)
// дизайнеру карусели весь текст с подписью: правка слайдов подставляется в content, голую правку не отдаем (ревью 08.12)
const karuselTekst = (v: Ready): string => {
  const t = v.text || ''
  if (v.edited === undefined) return t
  const base = v.vTekste ?? v.glavnoe
  const k = t.lastIndexOf(base)
  return k >= 0 ? t.slice(0, k) + v.edited + t.slice(k + base.length) : t
}

function deystvie(postId: string, action: 'copy' | 'copy_podpis' | 'edit') {
  fetch('/api/generate-post/zh13/deystvie', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, action }) }).catch(() => {})
}

// реплики ролей («Психолог:», «Клиентка:») и надписи по кадрам: метка жирным, текст обычным
function Glavnoe({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/)
  // метка роли или кадра, а не начало обычной фразы («Вопрос такой: ...»): роль в тексте повторяется
  const metki = new Map<string, number>()
  for (const l of text.split('\n')) { const m = l.match(/^\s*([А-ЯЁA-Z][А-Яа-яЁёA-Za-z\s\d-]{0,24}):\s+/u); if (m) metki.set(m[1], (metki.get(m[1]) || 0) + 1) }
  const metka = (x: string) => /^(?:Кадр|Слайд|Экран)\s*\d|^[А-ЯЁ][а-яё]*$/u.test(x) || (metki.get(x) || 0) > 1
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <div key={i} className="space-y-1.5">
          {b.split('\n').map((l, j) => {
            const m = l.match(/^\s*([А-ЯЁA-Z][А-Яа-яЁёA-Za-z\s\d-]{0,24}):\s+(.*)$/u)
            return (
              <p key={j} className="text-[16px] leading-[26px] lg:text-[17px] lg:leading-[28px] text-brand-text whitespace-pre-wrap break-words">
                {m && metka(m[1]) ? <><span className="font-semibold">{m[1]}:</span> {m[2]}</> : l}
              </p>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// На телефоне длинный текст свернут примерно на экран (15 строк по 26 px) с затуханием и «Читать дальше».
// Короче 16 строк показывается целиком. На десктопе всегда целиком. Копируется всегда весь текст.
const SVERNUTO_PX = 15 * 26
const POROG_PX = 16 * 26
function Svernutyi({ open, onOpen, children }: { open: boolean; onOpen: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [dlinnyi, setDlinnyi] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const mq = window.matchMedia('(min-width: 1024px)')
    const check = () => setDlinnyi(!mq.matches && el.scrollHeight > POROG_PX + 8)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    mq.addEventListener('change', check)
    return () => { ro.disconnect(); mq.removeEventListener('change', check) }
  }, [])
  const svernut = dlinnyi && !open
  return (
    <div>
      <div ref={ref} className="relative overflow-hidden" style={svernut ? { maxHeight: SVERNUTO_PX } : undefined}>
        {children}
        {svernut && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-brand-card" />}
      </div>
      {svernut && (
        <button type="button" onClick={onOpen} className={`mt-1 -ml-2 ${BTN_T}`}>Читать дальше<ChevronDown className="w-4 h-4" /></button>
      )}
    </div>
  )
}

const kadryIz = (v: Ready) => v.vid === 'reels' ? razobratKadry(v.edited ?? v.glavnoe, v.kakSnyat, v.kod) : null

// шапка «Главной»: дата по Москве и заголовок с маркером на главном слове (макет 08.12)
function Shapka({ nabrana, titleRef }: { nabrana: boolean; titleRef?: React.RefObject<HTMLHeadingElement | null> }) {
  const [data, setData] = useState('')
  useEffect(() => {
    const d = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' })
    setData(d.charAt(0).toUpperCase() + d.slice(1))
  }, [])
  const zag = nabrana ? GLAVNAYA_T.zagNabrana : GLAVNAYA_T.zag
  const mark = nabrana ? GLAVNAYA_T.zagNabranaMark : GLAVNAYA_T.zagMark
  const k = zag.indexOf(mark)
  return (
    <div>
      <p className="min-h-5 text-[15px] leading-5 text-brand-text-secondary">{data}</p>
      <h1 ref={titleRef} tabIndex={-1} className="mt-0.5 outline-none text-[28px] leading-[34px] lg:text-[34px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">
        {k < 0 ? zag : <>{zag.slice(0, k)}<Accent on="cream">{mark}</Accent>{zag.slice(k + mark.length)}</>}
      </h1>
    </div>
  )
}

export default function Zh13Flow() {
  const { me, loaded: meLoaded, typing, refresh: refreshMe } = useDashboardMe()
  // ответ базы «было ли раньше» нужен до первого нажатия «Написать» (цели Метрики make_first_click, first_material)
  useEffect(() => { prepareFirsts() }, [])
  const materials: Materials | null = isMaterials(me?.materials) ? me.materials : null
  const until = useMemo(() => { try { return me?.paidUntil ? dateRu(me.paidUntil) : undefined } catch { return undefined } }, [me?.paidUntil])
  const noMaterials = !!materials && materials.remaining <= 0
  const planCode: string | null = me?.plan?.code ?? null
  const paymentsOn = me?.paymentsOn === true

  const [mysl, setMysl] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)
  // текущий запуск и отмена опроса при уходе с экрана: результат старого опроса не трогает новый запуск
  const runRef = useRef<string | null>(null)
  const pollAbort = useRef<AbortController | null>(null)
  // экран открыт: итог запуска человек видит здесь; после ухода его покажет оболочка (lib/pishetsya)
  const zhivoyRef = useRef(true)
  useEffect(() => { zhivoyRef.current = true; return () => { zhivoyRef.current = false } }, [])
  useEffect(() => () => pollAbort.current?.abort(), [])
  const [formatKod, setFormatKod] = useState<string | null>(null)
  const [formatOpen, setFormatOpen] = useState(false)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [topic, setTopic] = useState<string | null>(null)
  // тема, которую сервер возьмет при пустом поле (26.11): только для подсказки, на сервер не уходит, он выберет сам
  const [temaKruga, setTemaKruga] = useState<string | null>(null)
  const [temy3, setTemy3] = useState<string[]>([]) // три темы на выбор под пустым полем (02.12)
  // текст открыт из «Моих текстов» (?post=): слева «‹ Мои тексты», а не «Новая мысль» (дизайнер 02.12: был тупик)
  const [izTekstov, setIzTekstov] = useState(false)
  const [varianty, setVarianty] = useState<Variant[]>([])
  const [idx, setIdx] = useState(0)
  const [view, setView] = useState<'compose' | 'result'>('compose')
  const [composeError, setComposeError] = useState<{ text: string; limit?: boolean } | null>(null)
  const [kakOpen, setKakOpen] = useState(false)
  useEffect(() => { if (new URLSearchParams(window.location.search).get('kak') === '1') setKakOpen(true) }, []) // «Как снять» из окна темы
  const [esheOpen, setEsheOpen] = useState(false) // «Эта же мысль в другом формате» свернута: под текстом и так много всего (17.12)
  const [vseOpen, setVseOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [spisokOpen, setSpisokOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const pravkaRef = useRef<HTMLTextAreaElement>(null)
  const router = useRouter()
  // открывается свой текст (?post=): пока он грузится, заготовка экрана текста, а не «Главная» (без мигания, 08.12)
  const [postZhdu, setPostZhdu] = useState(() => typeof window !== 'undefined' && !!readMakeParam('post'))
  const shirokiy = useShirina1280()
  const sohranennaya = useRef<Record<string, string>>({})
  const pravkaNomer = useRef<Record<string, number>>({})
  const pravkaIdet = useRef<Record<string, Promise<unknown>>>({})
  const [pravkaOsh, setPravkaOsh] = useState(false)
  const [popravlyayu, setPopravlyayu] = useState<string | null>(null)
  const [popravkaOsh, setPopravkaOsh] = useState<string | null>(null)
  const [polnost, setPolnost] = useState(false) // «Читать дальше» на телефоне
  const [copied, setCopied] = useState(false)
  const [slow, setSlow] = useState(false)
  const [trialAsk, setTrialAsk] = useState<string | null>(null) // формат, который ждет «Потратить 1 пробный текст?»
  const area = useRef<HTMLTextAreaElement>(null)
  const doneBar = useRef<HTMLDivElement>(null)
  const autoRan = useRef(false)
  // контент-план v2 (01.12): undefined пока грузится, null выключен или сбой (тогда экран как раньше)
  const [plan, setPlan] = useState<PlanDannye | null | undefined>(undefined)
  const [planErr, setPlanErr] = useState(false)
  const [planRezhim, setPlanRezhim] = useState<'plan' | 'mysl'>('plan')
  const [slotCur, setSlotCur] = useState<PlanSlot | null>(null)
  const [slotOrig, setSlotOrig] = useState<string | null>(null) // id слота очереди: «Пропустить» после «Другой темы» уводит его
  const [pokazanyStroki, setPokazanyStroki] = useState<string[]>([])
  const [nezSkryt, setNezSkryt] = useState(false)
  const [tost, setTost] = useState<string | null>(null) // id пропущенного слота для «Вернуть»
  const [planZanyat, setPlanZanyat] = useState(false)
  const [planOsh, setPlanOsh] = useState(false)
  const [planNetTem, setPlanNetTem] = useState(false)
  const myslPlanDraft = useRef('') // мысль, набранная до «Вернуться» к плану
  const [polosaSkryta, setPolosaSkryta] = useState(false) // крестик на полоске под «Сегодня» (до перезагрузки плана)
  const goRef = useRef<string | null>(null)
  const zagruzitPlan = useCallback(() => {
    fetch('/api/plan').then(r => (r.ok ? r.json() : Promise.reject(r.status))).then((d: PlanDannye) => {
      if (!d?.v2) { setPlan(null); return }
      setPlan(d); setPlanErr(false); setPokazanyStroki([])
      // тема, выбранная в «Весь план», встает в карточку вместо первой в очереди
      let vybrana: PlanSlot | null = null
      try { const id = sessionStorage.getItem(PLAN_SLOT_KEY); if (id) { sessionStorage.removeItem(PLAN_SLOT_KEY); vybrana = d.vse.find(x => x.id === id) || null } } catch {}
      setSlotCur(vybrana || d.segodnya); setSlotOrig((vybrana || d.segodnya)?.id || null)
      if (vybrana) setNezSkryt(true)
      track('plan_today_view', { state: d.nezabran ? 'nezabran' : d.segodnya ? 'slot' : 'pusto' })
    }).catch(e => { setPlan(null); setPlanErr(e === 500) }) // «не загрузился» только у тех, у кого план включен (сервер ответил 500)
  }, [])
  useEffect(() => { zagruzitPlan() }, [zagruzitPlan])
  // «Написать всю неделю» идет в фоне: тихо перечитываем план раз в 8 с (только данные, без сброса выбранной темы и без
  // события просмотра), чтобы «Пишется» на карточке сменилось готовым текстом (ревью 02.12)
  const pishuN = plan?.pishu?.length || 0
  useEffect(() => {
    if (!pishuN) return
    const t = setInterval(() => {
      fetch('/api/plan').then(r => (r.ok ? r.json() : null)).then((d: PlanDannye | null) => { if (d?.v2) setPlan(d) }).catch(() => {})
    }, 8000)
    return () => clearInterval(t)
  }, [pishuN])
  // вернулись к вводу после текста: план перечитываем (слот написан или взят, счетчик недели), своя мысль снова план
  const bylView = useRef<'compose' | 'result' | null>(null)
  useEffect(() => {
    if (bylView.current === 'result' && view === 'compose') { setPlanRezhim('plan'); setNezSkryt(false); zagruzitPlan() }
    bylView.current = view
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // тема из адреса или из передачи по ключу h (финал знакомства, «Темы», «Идеи» кладут ее в sessionStorage,
    // lib/make-handoff.ts): пишем на нее, а не на тему по кругу
    const t = readMakeParam('topic'); if (t && t.trim()) setTopic(t.trim().slice(0, 300))
    // «Написать карусель» (оформление каруселей, старая страница карусели): сразу формат карусели
    if (readMakeParam('format') === 'carousel' && FORMATY.some(f => f.kod === 'karusel')) setFormatKod('karusel')
    // «Написать текст» у истории в «О тебе» (17.12): история встает своей мыслью, формат «Своя история» уже выбран
    const ist = readMakeParam('mysl')
    if (ist && ist.trim()) {
      setMysl(ist.trim().slice(0, ISTORIYA_MAX)); setPlanRezhim('mysl')
      const k = readMakeParam('fkod'); if (k && FORMATY.some(f => f.kod === k && f.trebuet === 'fakty')) setFormatKod(k)
    }
    const post = readMakeParam('post') || ''
    if (post) setIzTekstov(true)
    // свой текст из «Моих текстов» (?post=<id>): сразу результат; старый текст (404) открывает прежний экран (make/page.tsx)
    if (post) fetch(`/api/generate-post/zh13?post=${encodeURIComponent(post)}`).then(async r => {
      setPostZhdu(false)
      // свой текст по помете, а его нет (удален): говорим прямо, а не молча показываем Главную
      if (r.status === 404) { if (etoZh13Post(post)) setComposeError({ text: 'Этот текст не найден. Его могли удалить' }); return }
      const d = r.ok ? await r.json() : null
      // отметка «Опубликовано» из базы: иначе квадратик пуст у вышедшего текста, и нажатие затерло бы дату (ревью 08.12)
      if (d && typeof d.glavnoe === 'string') { if (typeof d.edited === 'string') sohranennaya.current[d.postId] = d.edited; setVarianty([{ status: 'ready', ...d, vTekste: typeof d.edited === 'string' ? d.edited : d.glavnoe, ...(d.opublikovan ? { otmetka: 'done' } : {}) }]); setIdx(0); setView('result') }
      else setComposeError({ text: 'Не получилось открыть текст. Обнови страницу, он сохранен в «Текстах»' })
    }).catch(() => { setPostZhdu(false); setComposeError({ text: 'Не получилось открыть текст. Проверь интернет и обнови страницу' }) })
    // страницу обновили, пока писался текст: показываем ожидание и ждем его (26.11)
    const run = post ? null : readRun()
    if (run) {
      runRef.current = run.id
      pishu.zhdetStranica(run.id)
      const ac = new AbortController()
      pollAbort.current = ac
      setVarianty([{ status: 'pending', kod: null }]); setIdx(0); setView('result')
      void zhdatTekst(run, ac.signal).then(d => {
        // ушла с экрана, не дождавшись: дальше ждет метка оболочки
        if (ac.signal.aborted) { pishu.peredat(run.id); return }
        if (runRef.current !== run.id) return
        clearRun(run.id)
        pishu.ubrat(run.id)
        if (d) { setVarianty([{ status: 'ready', ...d }]); refreshMe?.() }
        else { setVarianty([]); setView('compose'); setComposeError({ text: `${SBOY} Попробуй через минуту` }) }
      })
    }
  }, [])

  // при каждом возврате к вводу: какая тема будет при пустом поле (после текста круг сдвигается)
  useEffect(() => {
    setTemaKruga(null) // пока идет запрос, не показываем тему прошлого круга
    if (view !== 'compose' || topic) return
    let on = true
    fetch('/api/generate-post/zh13?tema=1', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!on) return
        setTemaKruga(typeof d?.tema === 'string' && d.tema.trim() ? d.tema.trim().slice(0, 300) : null)
        setTemy3(Array.isArray(d?.temy) ? d.temy.filter((x: unknown) => typeof x === 'string').map((x: string) => x.slice(0, 300)).slice(0, 3) : [])
      }).catch(() => {})
    return () => { on = false }
  }, [view, topic])

  const appendVoice = useCallback((v: string) => setMysl(prev => (prev.trim() ? `${prev.trim()} ${v}` : v)), [])
  const rec = useVoiceRecorder(appendVoice, { maxSeconds: VOICE_MAX, nearSeconds: VOICE_NEAR })
  const transcribing = rec.state === 'transcribing'

  const cur = varianty[idx]
  const ready = cur?.status === 'ready' ? cur : null
  const busy = varianty.some(v => v.status === 'pending')
  const lastReady = [...varianty].reverse().find((v): v is Ready => v.status === 'ready') || null
  // телефон: на готовом тексте без шапки кабинета и нижнего меню (В2). Держим и пока пишется новый вариант
  // (ready → pending), если готовый уже был: иначе меню мигает на каждом «Еще вариант»
  const bare = view === 'result' && !!lastReady
  useShellBare(bare)

  useEffect(() => {
    if (!busy) { setSlow(false); return }
    const t = setTimeout(() => setSlow(true), 60000)
    return () => clearTimeout(t)
  }, [busy])
  useEffect(() => { setEditing(false); setCopied(false); setVseOpen(false); setPolnost(false); setPravkaOsh(false); setPopravkaOsh(null) }, [idx])

  // поле правки растет под текст (08.12): без внутренней прокрутки, чтобы правка не перестраивала экран
  const tekstPravki = (() => { const v = varianty[idx]; return v && v.status === 'ready' ? v.edited ?? v.glavnoe : '' })()
  useLayoutEffect(() => {
    const el = pravkaRef.current
    if (!editing || !el) return
    const y = window.scrollY
    el.style.minHeight = `${el.offsetHeight}px`
    el.style.height = 'auto'
    el.style.minHeight = ''
    el.style.height = `${el.scrollHeight}px`
    if (window.scrollY !== y) window.scrollTo({ top: y })
  }, [editing, tekstPravki])

  // правка на телефоне: клавиатура кладется поверх, «Готово» держим над ней (тот же прием, что в анкете express)
  useEffect(() => {
    if (!editing) return
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!vv) return
    const onResize = () => doneBar.current?.scrollIntoView({ block: 'nearest' })
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [editing])

  const patchPost = (postId: string, patch: Partial<Ready>) =>
    setVarianty(prev => prev.map(v => (v.status === 'ready' && v.postId === postId ? { ...v, ...patch } : v)))

  const napisat = async (opts: { kod: string | null; fromPostId?: string; zanovo?: boolean; first?: boolean; topic?: string; slot?: PlanSlot; bezPrigl?: boolean }) => {
    if (busy) return
    setComposeError(null)
    const pos = opts.first ? 0 : varianty.length
    const tema = opts.topic ?? topic
    setVarianty(prev => (opts.first ? [{ status: 'pending', kod: opts.kod }] : [...prev, { status: 'pending', kod: opts.kod }]))
    setIdx(pos)
    if (opts.first) setView('result')
    // цель Метрики «первый запуск» (один раз на человека); база отвечает до того, как сервер запишет make_start (26.11)
    void goalFirst('make')
    const run: Run = { t: Date.now(), id: newRunId() }
    runRef.current = run.id
    markRun(run)
    pishu.nachat(run.id, opts.kod)
    // итог для плашки «пишется», если человек ушел с экрана: sboy (ошибка сервера, не списано), otkaz (лимит,
    // план обновился, нужен факт: только строка сервера), nevedomo (обрыв: сервер мог дописать и списать)
    const itog = (postId: string | null, vid: 'sboy' | 'otkaz' | 'nevedomo' = 'sboy', text = '') => {
      if (zhivoyRef.current) pishu.ubrat(run.id)
      else if (postId) pishu.gotovo(run.id, postId)
      else pishu.oshibka(run.id, vid, text)
    }
    // ответ оборвался, а текст мог дописаться: ждем ровно этот запуск до 4 минут, только потом сбой
    const iskat = async (): Promise<boolean> => {
      pollAbort.current?.abort()
      const ac = new AbortController()
      pollAbort.current = ac
      const d = await zhdatTekst(run, ac.signal)
      if (!d || runRef.current !== run.id || ac.signal.aborted) return false
      clearRun(run.id)
      itog(typeof d.postId === 'string' ? d.postId : null)
      setVarianty(prev => prev.map((x, i) => (i === pos ? { status: 'ready', ...d } : x)))
      refreshMe?.()
      return true
    }
    try {
      let r: Response | null = null
      try {
        r = await fetch('/api/generate-post/zh13', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runId: run.id,
          format: opts.kod || 'auto', ...(opts.fromPostId ? { fromPostId: opts.fromPostId, zanovo: !!opts.zanovo } : {}),
          // iz: слот очереди до «Другой темы» (по нему сервер берет рубрику и приглашение), bezPrigl: «Убрать в этот раз»
          ...(opts.slot ? { slot: { ...opts.slot, iz: slotOrig || opts.slot.id }, ...(opts.bezPrigl ? { bezPrigl: true } : {}) } : {}),
          ...(!opts.slot && opts.first && mysl.trim() ? { mysl: mysl.trim() } : {}), ...(!opts.slot && opts.first && tema && !mysl.trim() ? { topic: tema } : {}),
          voice: rec.state !== 'idle',
        }),
        })
      } catch { r = null } // сам запрос оборвался: сервер мог дописать
      const d: any = r ? await r.json().catch(() => null) : null
      // ждем только обрыв: нет ответа или 502-504 от прокси без нашего JSON (наша ошибка всегда JSON с error)
      const obryv = !r || (r.status >= 502 && r.status <= 504 && !(d && typeof d === 'object' && ('error' in d || 'glavnoe' in d)))
      if (obryv) {
        if (await iskat()) return
        if (runRef.current !== run.id) return // за это время запустили новый текст
        // ушла с экрана: отметку оставляем, при возврате за 4 минуты ожидание продолжится (ревью 26.11);
        // ждать текст дальше будет оболочка кабинета (lib/pishetsya)
        if (pollAbort.current?.signal.aborted) { pishu.peredat(run.id); return }
        throw new Error('obryv')
      }
      clearRun(run.id)
      if (!r) throw new Error('obryv')
      // 429 с server_error это сбой чтения счетчика, а не конец тарифа: показываем как обычный сбой
      if (r.status === 429 && d?.error !== 'server_error') {
        const text = typeof d?.message === 'string' && d.message.trim() ? d.message.trim() : END.trial.short
        // остаток перечитываем: при нуле вместо кнопки встанет карточка с тарифом
        refreshMe?.()
        itog(null, 'otkaz', text)
        if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text, limit: true }) }
        else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: text, limit: true, zanovo: opts.zanovo, fromPostId: opts.fromPostId } : v)))
        return
      }
      // слот устарел (план поменялся, пока вкладка была открыта): перечитываем план, ничего не списано
      // тема уже пишется кнопкой «Написать всю неделю» (вкладка открыта до запуска): второй текст не пишем
      if (r.status === 409 && d?.error === 'pishetsya') {
        zagruzitPlan()
        const t = typeof d?.message === 'string' ? d.message : NEDELYA.pishetsya
        itog(null, 'otkaz', t)
        if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text: t }) }
        else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: t } : v)))
        return
      }
      if (r.status === 409 && d?.error === 'slot_stale') {
        zagruzitPlan()
        itog(null, 'otkaz', 'План обновился. Нажми «Написать» еще раз')
        if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text: 'План обновился. Нажми «Написать» еще раз' }) }
        else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: 'План обновился. Нажми «Написать» еще раз' } : v)))
        return
      }
      // формат требует фактов о себе или сцены: понятное объяснение, ничего не списано
      if (r.status === 422 && typeof d?.message === 'string') {
        itog(null, 'otkaz', d.message)
        if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text: d.message }) }
        else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: d.message } : v)))
        return
      }
      if (d?.error === 'ai_unavailable') {
        itog(null, 'sboy', DOLGIY_SBOY_KOROTKO)
        if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text: mysl.trim() ? DOLGIY_SBOY : DOLGIY_SBOY_KOROTKO }) }
        else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: DOLGIY_SBOY_VARIANT, zanovo: opts.zanovo, fromPostId: opts.fromPostId, dead: true } : v)))
        return
      }
      if (!r.ok || typeof d?.glavnoe !== 'string') throw new Error(String(r.status))
      const v: Ready = { status: 'ready', postId: d.postId, groupId: d.groupId, oTebe: d.oTebe === true, video: d.video === true, kod: d.kod, vid: d.vid, imya: d.imya, glavnoe: d.glavnoe, podpis: d.podpis || '', nadpis: d.nadpis || '', kakSnyat: d.kakSnyat || [], podoydet: d.podoydet || [], tema: d.tema, mysl: d.mysl, text: d.text, zamenaS: d.zamenaS || null, ...(d.bezBystroy === true ? { bezBystroy: true } : {}) }
      itog(v.postId || null)
      setVarianty(prev => prev.map((x, i) => (i === pos ? v : x)))
      void goalFirst('material') // цель Метрики: первый готовый текст
      refreshMe?.()
    } catch (e: any) {
      clearRun(run.id)
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      const text = offline ? 'Пропала связь. Проверь интернет и нажми еще раз, мысль на месте' : `${SBOY} ${opts.first ? 'Мысль на месте, попробуй через минуту' : 'Прошлый вариант на месте'}`
      itog(null, offline || e?.message === 'obryv' ? 'nevedomo' : 'sboy')
      if (opts.first) { setVarianty([]); setView('compose'); setComposeError({ text }) }
      else setVarianty(prev => prev.map((v, i) => (i === pos ? { status: 'failed', kod: opts.kod, error: text, zanovo: opts.zanovo, fromPostId: opts.fromPostId } : v)))
    }
  }

  // Б1: финал знакомства («Написать первый текст») передал тему и go=1: пишем сразу, без второго нажатия.
  // Признак стирается при чтении (takeMakeOnce), ref страхует от второго запуска при перерисовке.
  // Текстов нет: не запускаем, на вводе стоит карточка с тарифом
  useEffect(() => {
    if (autoRan.current) return
    autoRan.current = true
    if (takeMakeOnce('go') !== '1' || readMakeParam('post')) return
    const t = (readMakeParam('topic') || '').trim().slice(0, 300)
    if (!t || noMaterials) return
    // первый текст после знакомства по первому дню плана (Арина 01.12), если план включен; ждем ответа плана
    goRef.current = t
    if (plan !== undefined) zapustitGo()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const zapustitGo = () => {
    const t = goRef.current
    if (!t || plan === undefined) return
    goRef.current = null
    // по слоту тема из финала больше не нужна: иначе карточка «Сегодня» не вернулась бы до конца сессии (ревью 01.12)
    // первый текст после разбора блога: формат ее сработавшего поста (fkod) на тему из разбора, без слота плана
    const fkod = readMakeParam('fkod')
    if (fkod && FORMATY.some(f => f.kod === fkod && !f.trebuet)) napisat({ kod: fkod, first: true, topic: t })
    else if (plan?.segodnya && !plan.nezabran) { setTopic(null); napisat({ kod: plan.segodnya.kod, first: true, slot: plan.segodnya }) }
    else napisat({ kod: null, first: true, topic: t })
  }
  useEffect(() => { zapustitGo() }, [plan]) // eslint-disable-line react-hooks/exhaustive-deps

  const copyText = () => {
    if (!ready) return
    const t = ready.edited ?? ready.glavnoe, kadry = kadryIz(ready)
    // рилс без голоса: в буфер только надписи, без «Кадр 1» и действий (17.12)
    navigator.clipboard.writeText((kadry && vseNadpisi(kadry)) || t).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500) }).catch(() => {})
    track('material_take', { how: 'copy_text', format: ready.vid, post: ready.postId })
    // правка перед копированием идет в память голоса, как у zh6 (пара «было → стало»)
    if (ready.edited !== undefined && ready.edited !== ready.glavnoe) fetch('/api/voice-events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'copy', postId: ready.postId, generated: ready.glavnoe, copied: t }) }).catch(() => {})
    deystvie(ready.postId, 'copy')
    if (!ready.vzyat) patchPost(ready.postId, { vzyat: true })
  }
  const kInstrukcii = () => {
    setKakOpen(true); track('feature_open', { feature: 'kak_snyat' })
    setTimeout(() => document.getElementById('kak-snyat')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60)
  }
  // одна надпись: взятие текста считаем один раз на текст, а не на каждый кадр
  const kadrVzyat = useRef('')
  const kopiyaKadra = () => {
    if (!ready || kadrVzyat.current === ready.postId) return
    kadrVzyat.current = ready.postId
    track('material_take', { how: 'copy_text', format: ready.vid, post: ready.postId })
    deystvie(ready.postId, 'copy')
    if (!ready.vzyat) patchPost(ready.postId, { vzyat: true })
  }
  // «Уже в блоге? Отметь»: published_at, сервер сам пишет material_take how=published (роут published)
  const otmetit = async () => {
    if (!ready || ready.otmetka === 'busy') return
    const id = ready.postId
    const snyat = ready.otmetka === 'done' || ready.otmetka === 'fail_snyat'
    patchPost(id, { otmetka: 'busy' })
    try {
      const r = await fetch('/api/generate-post/published', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId: id, ...(snyat ? { undo: true } : {}) }) })
      patchPost(id, { otmetka: r.ok ? (snyat ? undefined : 'done') : snyat ? 'fail_snyat' : 'fail' })
    } catch { patchPost(id, { otmetka: snyat ? 'fail_snyat' : 'fail' }) }
  }
  // «Следующая тема»: на ввод с пустой мыслью, тему подберет сервер по кругу
  const sleduyushchaya = () => {
    track('make_next_topic')
    setMysl(''); setTopic(null); setComposeError(null)
    setVarianty([]); setIdx(0); setView('compose')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 })
  }
  const pisatFormat = (kod: string) => { if (lastReady && !noMaterials) napisat({ kod, fromPostId: (ready || lastReady).postId }) }
  // В4: на пробном перед первой тратой на другой формат спрашиваем один раз за сессию
  const drugoyFormat = (kod: string) => {
    if (!lastReady || noMaterials) return
    let ok = false
    try { ok = sessionStorage.getItem(TRIAL_OK) === '1' } catch { ok = true }
    if (materials?.kind === 'trial' && !ok) { setTrialAsk(kod); return }
    pisatFormat(kod)
  }
  const trialYes = () => {
    const kod = trialAsk
    setTrialAsk(null)
    try { sessionStorage.setItem(TRIAL_OK, '1') } catch {}
    track('trial_spend_confirm', { answer: 'yes' })
    if (kod) pisatFormat(kod)
  }
  const trialNo = () => { setTrialAsk(null); track('trial_spend_confirm', { answer: 'no' }) }
  const zanovo = () => { if (ready && !noMaterials) napisat({ kod: ready.kod, fromPostId: ready.postId, zanovo: true }) }
  const novayaMysl = () => { if (!busy) { setView('compose'); setVarianty([]); setIdx(0) } }

  const spend = materials ? spendLine(materials, 1, until) : ''
  const trebuet = FORMATY.find(f => f.kod === formatKod)?.trebuet
  const nuzhnyFakty = (trebuet === 'fakty' || trebuet === 'mysl') && !mysl.trim()
  const stick = !typing && !noMaterials

  // ---------- контент-план v2: карточка «Сегодня» ----------
  const planEst = !!plan && !!(plan.segodnya || plan.nezabran) && !topic
  const planVid = planEst && planRezhim === 'plan' && !mysl.trim() && !transcribing
  // темы на выбор под пустым полем: слот плана пишется с выбранным форматом (если у формата нет требований), тема из
  // знакомства пишется на эту тему
  // темы на выбор под пустой мыслью только без плана (дизайнер 02.12: при плане человек сам выбрал «Свою мысль», лишние темы
  // сбивают; тема на сегодня и так в карточке «Сегодня»)
  const vyborTem: { klyuch: string; tekst: string; pisat: () => void }[] = plan?.vse?.length ? [] : temy3.map(t => ({ klyuch: t, tekst: t, pisat: () => napisat({ kod: formatKod, first: true, topic: t }) }))
  // кнопка ждет мысль, если есть другой ясный источник темы (план или темы на выбор)
  const zhdetMysl = !mysl.trim() && !topic && (!!plan?.vse?.length || vyborTem.length > 0)
  const metkaDlya = (kod: string): string | null => {
    if (!plan || FORMATY.find(f => f.kod === kod)?.vid !== 'reels') return null
    return BEZ_LICA_PLAN.includes(kod) ? 'bez_lica' : plan.semka
  }
  const planTema = async () => {
    if (!slotCur || planZanyat) return
    setPlanZanyat(true); setPlanOsh(false)
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'drugaya', id: slotCur.id, slot: slotCur, kod: slotCur.kod, pokazany: pokazanyStroki }) }).catch(() => null)
    const d = r && r.ok ? await r.json().catch(() => null) : null
    setPlanZanyat(false)
    setPlanNetTem(false)
    if (d?.slot) { setPokazanyStroki(p => [...p, slotCur.stroka]); setSlotCur({ ...d.slot, kod: slotCur.kod, metka: slotCur.metka }) }
    else if (d && 'slot' in d) setPlanNetTem(true)
    else setPlanOsh(true)
  }
  const planFormat = (kod: string) => {
    if (!slotCur || kod === slotCur.kod) return
    setSlotCur({ ...slotCur, kod, metka: metkaDlya(kod) })
    track('plan_slot_swap', { what: 'format' })
  }
  const planSkip = async () => {
    if (!slotCur || planZanyat) return
    const id = slotOrig || slotCur.id
    setPlanZanyat(true); setPlanOsh(false)
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'skip', id }) }).catch(() => null)
    setPlanZanyat(false)
    if (r && r.ok) { setTost(id); zagruzitPlan(); setTimeout(() => setTost(t => (t === id ? null : t)), 8000) }
    else setPlanOsh(true)
  }
  const planVernut = async () => {
    const id = tost
    if (!id) return
    setTost(null)
    const r = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'unskip', id }) }).catch(() => null)
    if (r && r.ok) zagruzitPlan()
  }

  // ---------- ввод ----------
  if (view === 'compose' && postZhdu) {
    return (
      <div className={`${PAD} xl:max-w-[752px]`} aria-busy="true">
        <div className="h-4 w-20 rounded bg-brand-soft-2" />
        <div className="mt-3 h-8 w-3/4 rounded bg-brand-soft-2" />
        <div className={`mt-5 rounded-[20px] bg-brand-card ${SHADOW} p-5 lg:px-8 lg:py-7 space-y-3`}>
          <div className="h-5 rounded bg-brand-soft-2" /><div className="h-5 w-11/12 rounded bg-brand-soft-2" /><div className="h-5 w-4/5 rounded bg-brand-soft-2" /><div className="h-5 w-2/3 rounded bg-brand-soft-2" />
        </div>
      </div>
    )
  }
  // пока план грузится, заготовка карточки «Сегодня» (дизайнер 02.12: мелькал экран «Своя мысль» с темами, по ним уходили мимо плана)
  if (view === 'compose' && plan === undefined && !topic && !mysl.trim()) {
    return (
      <div className={`${PAD} xl:max-w-[1160px]`} aria-busy="true">
        <Shapka nabrana={false} />
        <div className={`mt-4 lg:mt-6 xl:mr-[380px] rounded-[20px] bg-brand-card ${SHADOW} p-4 lg:p-5`}>
          <div className="h-4 w-24 rounded bg-brand-soft-2" /><div className="mt-3 h-6 w-4/5 rounded bg-brand-soft-2" /><div className="mt-2 h-6 w-3/5 rounded bg-brand-soft-2" /><div className="mt-5 h-12 rounded-xl bg-brand-soft-2" />
        </div>
      </div>
    )
  }
  if (view === 'compose' && planVid && plan) {
    // «Главная» по макету 08.12: дата, заголовок с маркером, карточка темы со сценой Веры, поле своей темы, неделя;
    // с 1280 справа «Твой блог», последние тексты и голос. Одна зеленая кнопка на экран (в карточке темы)
    const nabrana = plan.nedelya >= (plan.ritm === 4 ? 3 : plan.ritm) && !plan.nezabran
    const kodDnya = (!nezSkryt && plan.nezabran?.kod) || slotCur?.kod || null
    // переход синхронно (flushSync), фокус в том же жесте: иначе iOS не открывает клавиатуру
    const vMysl = (golosom: boolean) => {
      track('feature_open', { feature: golosom ? 'glavnaya_golosom' : 'glavnaya_svoya' })
      flushSync(() => { setPlanRezhim('mysl'); setMysl(myslPlanDraft.current); if (golosom) { rec.reset(); setVoiceOpen(true) } })
      if (!golosom) area.current?.focus()
    }
    return (
      <div className={`${PAD} xl:max-w-[1160px]`}>
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-10 xl:items-start">
          <div className="min-w-0">
            <Shapka nabrana={nabrana} titleRef={titleRef} />
            {/* текст дописался, пока человек был на другом экране: итог карточкой в потоке, не плашкой поверх кнопки */}
            <PishetsyaMetka place="inline" />
            <PlanSegodnya plan={plan} slot={slotCur} nezabranSkryt={nezSkryt} noMaterials={!!noMaterials} busy={busy} zanyat={planZanyat} oshibka={planOsh} netTem={planNetTem} spend={spend}
              onWrite={(sl, bezPrigl) => napisat({ kod: sl.kod, first: true, slot: sl, bezPrigl })}
              onOpen={id => { pometitZh13Post(id); router.push(`/dashboard/make?post=${encodeURIComponent(id)}`) }}
              onNext={() => setNezSkryt(true)} onTema={planTema} onFormat={planFormat} onSkip={planSkip} />
            {composeError && !(composeError.limit && noMaterials) && (
              <div role="status" className="mt-4 rounded-2xl bg-brand-card border border-brand-border p-4 text-[15px] text-brand-text">
                <p>{composeError.text}</p>
                {composeError.limit && <Link href={TARIFF_HREF} className={`mt-3 ${BTN_S}`}>{END.button}</Link>}
              </div>
            )}
            {noMaterials && materials && <div className="mt-4 lg:mt-6"><EndCard materials={materials} planCode={planCode} paymentsOn={paymentsOn} /></div>}
            {/* своя тема: поле ведет в режим своей мысли (там формат и запись голосом), набранное до «Вернуться» сохранено */}
            {!noMaterials && (
              <div className="mt-4 lg:mt-5">
                <p id="gl-svoya-p" className="mb-1.5 text-[15px] leading-5 text-brand-text-secondary">{GLAVNAYA_T.svoyaPodpis}</p>
                <div className="h-[52px] lg:h-14 flex items-center rounded-[14px] border border-brand-border bg-brand-card pl-3.5 lg:pl-4 pr-1 focus-within:border-brand-accent">
                  <button type="button" onClick={() => vMysl(false)} aria-labelledby="gl-svoya-p"
                    className="min-w-0 flex-1 h-full text-left text-[17px] text-brand-muted truncate cursor-text focus:outline-none">{GLAVNAYA_T.svoyaPrimer}</button>
                  <button type="button" onClick={() => vMysl(true)} aria-label={GLAVNAYA_T.svoyaMic}
                    className="w-11 h-11 shrink-0 rounded-xl grid place-items-center text-brand-text hover:bg-brand-soft-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
                    <Mic className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
            <NedelyaStroka className="mt-5 lg:mt-6 xl:rounded-[20px] xl:border xl:border-brand-border xl:bg-brand-card xl:px-5 xl:py-[18px]"
              vzyato={plan.nedelyaSpisok || []} nachalo={plan.nedelyaNachalo} ritm={plan.ritm} segodnyaKod={kodDnya} />
            {/* одна полоска-предложение за заход (для кого, профиль, рубрика): под неделей, после главного */}
            {plan.polosa && !polosaSkryta && !noMaterials && <Polosa vid={plan.polosa} rubrika={plan.rubrikaPredlozhenie} onGone={() => { setPolosaSkryta(true); zagruzitPlan() }} />}
            {/* тост над нижним меню (дизайнер 01.12: в потоке на 375 он уходил ниже первого экрана) */}
            {tost && (
              <div role="status" className="fixed z-40 inset-x-4 bottom-[calc(64px+env(safe-area-inset-bottom))] lg:inset-x-auto lg:right-8 lg:bottom-8 lg:w-[380px] flex items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-card px-4 py-1 text-[14px] text-brand-text shadow-[0_4px_16px_rgba(59,42,34,.12)]">
                <span className="min-w-0">{PLAN_T.tostPropusk}</span>
                <button type="button" onClick={planVernut} className="shrink-0 h-11 px-2 font-semibold text-brand-accent cursor-pointer">{PLAN_T.vernut}</button>
              </div>
            )}
          </div>
          {shirokiy && (
            <aside className="pt-[86px]" aria-label={GLAVNAYA_T.blog}>
              <GlavnayaSboku bol={plan.osnova?.bol || null} razbor={plan.razbor || null} skanMozhno={!!plan.skanMozhno} />
            </aside>
          )}
        </div>
      </div>
    )
  }

  if (view === 'compose') {
    return (
      <div className={`${PAD} xl:max-w-[752px]`}>
        <div className={`min-w-0 ${stick ? 'max-lg:pb-[120px]' : ''}`}>
          {/* застряла или вернулась после паузы: помощь с конкретным шагом (26.11); при конце текстов там своя карточка */}
          {/* только когда сводка пришла и тексты есть: иначе показ тратился бы на того, у кого сейчас появится EndCard */}
          {meLoaded && materials && !noMaterials && (
            <HelpCard skip={() => !!mysl.trim() || document.activeElement === area.current} onClose={() => titleRef.current?.focus()} />
          )}
          <h1 ref={titleRef} tabIndex={-1} className="outline-none text-[26px] leading-8 lg:text-[32px] lg:leading-10 font-semibold tracking-[-0.3px] text-brand-text">О чем сегодня?</h1>
          <Squiggle variant={0} width="150px" />
          <PishetsyaMetka place="inline" />

          {planEst && slotCur && (
            <div className="mt-3 flex items-center gap-2 text-[14px] leading-5 text-brand-muted">
              <span className="min-w-0 flex-1 truncate">{PLAN_T.poPlanu(sZaglavnoy(slotCur.stroka))}</span>
              <button type="button" onClick={() => { myslPlanDraft.current = mysl; setMysl(''); setPlanRezhim('plan') }} className="shrink-0 min-h-11 px-1 font-semibold text-brand-accent cursor-pointer">{PLAN_T.vernutsya}</button>
            </div>
          )}
          {planErr && (
            <div className="mt-3 flex items-center gap-2 text-[14px] leading-5 text-brand-muted">
              <span className="min-w-0 flex-1">{PLAN_T.oshibka}</span>
              <button type="button" onClick={zagruzitPlan} className="shrink-0 min-h-11 px-1 font-semibold text-brand-accent cursor-pointer">{PLAN_T.eshche}</button>
            </div>
          )}
          <div className={`mt-4 lg:mt-5 rounded-[20px] bg-brand-card ${SHADOW} ring-brand-accent/40 focus-within:ring-2 transition`}>
            <label htmlFor="zh13-mysl" className="block px-4 lg:px-5 pt-3.5 lg:pt-4 text-[14px] font-semibold text-brand-text">Своя мысль</label>
            <textarea id="zh13-mysl" ref={area} value={mysl} onChange={e => setMysl(e.target.value)} onFocus={() => setPlanRezhim('mysl')} readOnly={transcribing} rows={3}
              placeholder={transcribing ? 'Расшифровка...' : 'О чем хочется сказать? Хватит пары слов'}
              className={`block w-full resize-none bg-transparent px-4 lg:px-5 pt-1.5 text-[16px] lg:text-[17px] leading-[26px] text-brand-text placeholder:text-[#A39A8C] focus:outline-none ${transcribing ? 'animate-pulse' : ''}`} />
            <div className="h-[68px] flex items-center gap-2 pl-4 lg:pl-5 pr-3">
              <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-brand-muted" aria-live="polite">
                {transcribing ? <span className="inline-flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />Расшифровка...</span>
                  : mysl.trim() ? 'Текст будет из этой мысли, смысл не поменяется' : plan?.vse?.length ? PLAN_T.myslPusto : topic ? `Если пусто, напишу на тему «${topic}»` : (vyborTem.length ? 'Не знаешь, о чем? Выбери тему ниже' : temaKruga ? `Если пусто, напишу на тему «${temaKruga}»` : 'Если пусто, напишу на тему из того, с чем ты работаешь')}
              </p>
              <button type="button" onClick={() => { rec.reset(); setVoiceOpen(true) }} disabled={transcribing} aria-label="Записать голосом"
                className="w-14 h-14 rounded-full bg-brand-accent text-white flex items-center justify-center hover:bg-brand-accent-hover active:scale-95 transition cursor-pointer disabled:opacity-50 shrink-0">
                <Mic className="w-6 h-6" />
              </button>
            </div>
          </div>
          {rec.state === 'error' && rec.errorKind === 'network' && (
            <div className="mt-2 flex items-center justify-between gap-2 text-[14px] text-brand-text">
              <span className="min-w-0">Не получилось расшифровать. Запись цела</span>
              <button type="button" onClick={rec.retry} className="h-11 px-4 rounded-full border border-brand-border font-semibold cursor-pointer shrink-0">Еще раз</button>
            </div>
          )}

          {/* три темы на выбор при пустом поле (02.12, Арина): из плана, если он есть (ситуации про ее одну боль), иначе из знакомства */}
          {!mysl.trim() && !transcribing && !topic && vyborTem.length > 0 && (
            <div className="mt-3" role="group" aria-label="Темы на выбор">
              <div className="flex flex-col gap-2">
                {vyborTem.map(t => (
                  <button key={t.klyuch} type="button" disabled={busy || !!noMaterials} onClick={t.pisat}
                    className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl border border-brand-border bg-brand-card text-left text-[15px] leading-[21px] text-brand-text cursor-pointer hover:bg-brand-soft-2 disabled:opacity-50 flex items-center gap-2">
                    <span className="min-w-0 flex-1 break-words">{t.tekst}</span><ArrowRight className="w-4 h-4 text-brand-muted shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" onClick={() => setFormatOpen(true)} className="mt-3 w-full min-h-[52px] px-4 flex items-center gap-2 rounded-2xl border border-brand-border bg-brand-card text-left cursor-pointer hover:bg-brand-soft-2">
            <span className="text-[15px] text-brand-text-secondary shrink-0">Формат</span>
            <span className="min-w-0 flex-1 text-right text-[15px] font-semibold text-brand-text truncate">{imyaFormata(formatKod)}</span>
            <ChevronRight className="w-4 h-4 text-brand-muted shrink-0" />
          </button>

          {composeError && !(composeError.limit && noMaterials) && (
            <div role="status" className="mt-4 rounded-2xl bg-brand-card border border-brand-border p-4 text-[15px] text-brand-text">
              <p>{composeError.text}</p>
              {composeError.limit && <Link href={TARIFF_HREF} className={`mt-3 ${BTN_S}`}>{END.button}</Link>}
            </div>
          )}

          {/* Б2: текстов нет, вместо серой кнопки карточка с путем к тарифу */}
          {noMaterials && materials ? (
            <div className="mt-4 lg:mt-6"><EndCard materials={materials} planCode={planCode} paymentsOn={paymentsOn} /></div>
          ) : (
            <div className={`${stick ? 'max-lg:fixed max-lg:inset-x-0 max-lg:z-30 max-lg:bottom-[calc(56px+env(safe-area-inset-bottom))] max-lg:px-4 max-lg:pt-3 max-lg:pb-2 max-lg:bg-brand-bg max-lg:border-t max-lg:border-brand-border' : 'max-lg:mt-4'} lg:mt-6 lg:flex lg:items-center lg:gap-4`}>
              {nuzhnyFakty && <p className="mb-2 text-[14px] text-brand-text">{trebuet === 'mysl' ? POVOD : FAKTY}</p>}
              {/* пустая мысль при плане: пишем по плану (дизайнер 01.12: иначе две темы по умолчанию на одном экране) */}
              <button type="button" onClick={() => napisat({ kod: formatKod, first: true })} disabled={transcribing || nuzhnyFakty || zhdetMysl}
                className={`w-full lg:w-auto ${BTN_P} lg:px-7`}>
                Написать · 1 текст
              </button>
              <p className="max-lg:mt-1.5 empty:hidden max-lg:text-center text-[14px] leading-5 text-brand-muted" aria-live="polite">{spend}</p>
            </div>
          )}
        </div>

        <FormatList open={formatOpen} onClose={() => setFormatOpen(false)} tekushiy={formatKod} onPick={setFormatKod} avto tvoi={plan?.tvoi || []} bezLicaChip={plan?.semka === 'v_kadre'} />
        <VoiceSheet open={voiceOpen} rec={rec} onClose={() => setVoiceOpen(false)} onWriteText={() => { setVoiceOpen(false); setTimeout(() => area.current?.focus(), 50) }} prompt="Говори, как в камеру. Паузы не страшны." />
      </div>
    )
  }

  // ---------- результат и ожидание ----------
  const n = varianty.length
  const pokazany = new Set([ready?.kod, ...(ready?.podoydet || []).map(p => p.kod)])
  const vse = FORMATY.filter(f => !pokazany.has(f.kod) && ((f.trebuet !== 'fakty' && f.trebuet !== 'mysl') || !!ready?.mysl))
  const podzagolovok = mysl.trim() || topic || ''
  const karusel = ready?.vid === 'carousel' && !!ready.text
  const tekst = ready ? ready.edited ?? ready.glavnoe : ''
  const kadry = ready ? kadryIz(ready) : null // рилс без голоса: список надписей вместо сплошного текста
  const sVideo = useMemo(() => ready?.video && ready.postId ? scenariy(ready.kod, kadry, !!ready.podpis) : null, [ready?.video, ready?.postId, ready?.kod, tekst, !!ready?.podpis]) // eslint-disable-line react-hooks/exhaustive-deps
  const setTekst = (t: string) => setVarianty(prev => prev.map((v, i) => (i === idx && v.status === 'ready' ? { ...v, edited: t } : v)))
  // быстрая правка (09.12): сервер переписывает и сохраняет, результат становится новым исходным текстом
  const popravit = async (kak: string) => {
    if (!ready || popravlyayu) return
    const { postId } = ready
    const editedDo = ready.edited
    setPopravlyayu(kak); setPopravkaOsh(null)
    try {
      // ручная правка еще сохраняется: ждем ее, иначе быстрая правка взяла бы старый текст (ревью 09.12)
      await pravkaIdet.current[postId]?.catch(() => {})
      const r = await fetch('/api/generate-post/zh13/popravit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, kak }) })
      const d = await r.json().catch(() => null)
      if (!r.ok || typeof d?.glavnoe !== 'string') { setPopravkaOsh(typeof d?.message === 'string' ? d.message : BYSTRO.sboy); return }
      delete sohranennaya.current[postId]
      setVarianty(prev => prev.map(v => (v.status === 'ready' && v.postId === postId ? { ...v, glavnoe: d.glavnoe, vTekste: d.glavnoe, vernut: d.vernut === true, ...(v.edited === editedDo ? { edited: undefined } : {}) } : v)))
      setPolnost(true)
    } catch { setPopravkaOsh(BYSTRO.sboy) } finally { setPopravlyayu(null) }
  }
  // «Готово»: правка сохраняется на сервере (08.12), иначе пропадала после ухода с экрана; не сохранилась: говорим прямо
  const gotovo = () => {
    if (!ready) return
    setEditing(false)
    if (ready.edited === undefined || ready.edited === sohranennaya.current[ready.postId]) return
    const { postId, edited } = ready
    setPravkaOsh(false)
    // сохранения одного текста по очереди, ошибку показывает только последнее (ревью 08.12: гонка «Готово» подряд)
    const nomer = (pravkaNomer.current[postId] || 0) + 1
    pravkaNomer.current[postId] = nomer
    const prosh = pravkaIdet.current[postId] || Promise.resolve()
    pravkaIdet.current[postId] = prosh.then(() => {
      if (pravkaNomer.current[postId] !== nomer) return
      return fetch('/api/generate-post/zh13/deystvie', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, action: 'edit', tekst: edited }) })
        .then(r => {
          if (!r.ok) { if (pravkaNomer.current[postId] === nomer) setPravkaOsh(true); return }
          sohranennaya.current[postId] = edited
          // в text теперь сохраненная правка: карусель дальше подставляет новые правки на ее место
          setVarianty(prev => prev.map(v => (v.status === 'ready' && v.postId === postId ? { ...v, ...(v.vid === 'carousel' && v.text ? { text: karuselTekst({ ...v, edited }) } : {}), vTekste: edited } : v)))
        })
        .catch(() => { if (pravkaNomer.current[postId] === nomer) setPravkaOsh(true) })
    })
  }

  return (
    <div className={`${PAD} max-lg:pt-0`}>
      {/* одна строка: на телефоне знак и «Новая мысль» вместо шапки кабинета (В2); на компьютере знак в меню слева */}
      <div className={`h-14 lg:h-11 flex items-center gap-2 max-lg:-mx-4 max-lg:px-4 max-lg:mb-2 ${bare ? 'max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:bg-brand-bg/95 max-lg:backdrop-blur max-lg:box-content max-lg:pt-[env(safe-area-inset-top)]' : ''} xl:max-w-[1064px]`}>
        {bare && <Image src="/brand/psycont-icon.svg" alt="" width={32} height={32} className="lg:hidden w-8 h-8 shrink-0" />}
        <button type="button" onClick={() => (izTekstov ? router.push('/dashboard/post-history') : novayaMysl())} disabled={busy && !izTekstov}
          className="h-11 pl-1 pr-2 lg:-ml-2 inline-flex items-center gap-0.5 text-[15px] font-medium text-brand-text cursor-pointer shrink-0 rounded-xl hover:bg-brand-soft-2 disabled:opacity-40">
          <ChevronLeft className="w-5 h-5" />{izTekstov ? 'Тексты' : 'Новая мысль'}
        </button>
        <span className="flex-1" />
        {copied ? (
          <span role="status" className="shrink-0 h-9 px-3.5 inline-flex items-center gap-1.5 rounded-full bg-brand-accent text-white text-[14px] font-semibold"><Check className="w-4 h-4" />Скопировано</span>
        ) : n > 1 ? (
          <div className="flex items-center gap-0.5 shrink-0" aria-label="Варианты">
            <button type="button" onClick={() => setIdx(i => Math.max(0, i - 1))} disabled={idx === 0} aria-label="Прошлый вариант" className="w-11 h-11 flex items-center justify-center rounded-full cursor-pointer disabled:opacity-30"><ChevronLeft className="w-5 h-5" /></button>
            <button type="button" onClick={() => setSpisokOpen(true)} className="h-11 px-1.5 text-[15px] font-medium text-brand-text tabular-nums cursor-pointer">{idx + 1} из {n}</button>
            <button type="button" onClick={() => setIdx(i => Math.min(n - 1, i + 1))} disabled={idx === n - 1} aria-label="Следующий вариант" className="w-11 h-11 flex items-center justify-center rounded-full cursor-pointer disabled:opacity-30"><ChevronRight className="w-5 h-5" /></button>
          </div>
        ) : null}
      </div>

      {/* ожидание */}
      {cur?.status === 'pending' && (
        <div className="xl:max-w-[704px]">
          <p className="text-[14px] text-brand-muted truncate">{podzagolovok}</p>
          <div className={`mt-3 rounded-[20px] bg-brand-card ${SHADOW} p-6 lg:p-8`}>
            <p className="text-[20px] leading-7 font-semibold text-brand-text">{cur.kod ? GOING[vidFormata(cur.kod) || 'reels'] : 'Подбираем формат и пишем'}</p>
            {cur.kod && <p className="mt-1 text-[15px] text-brand-text-secondary">{imyaNaEkrane(cur.kod)}</p>}
            <Ozhidanie key={idx} />
            <p className="mt-4 text-[15px] leading-[22px] text-brand-text-secondary">
              {slow ? 'Пишется дольше обычного. Текст не потеряется, он появится здесь или в «Текстах»' : 'Обычно 20-60 секунд. Можно закрыть вкладку, текст сохранится в «Текстах»'}
            </p>
            {idx > 0 && <button type="button" onClick={() => setIdx(idx - 1)} className={`mt-4 -ml-2 ${BTN_T}`}><ChevronLeft className="w-4 h-4" />Открыть прошлый вариант</button>}
          </div>
        </div>
      )}

      {cur?.status === 'failed' && (
        <div className={`xl:max-w-[704px] rounded-[20px] bg-brand-card ${SHADOW} p-5`}>
          {cur.limit && materials && noMaterials ? (
            <EndCard materials={materials} planCode={planCode} paymentsOn={paymentsOn} compact />
          ) : (
            <>
              <p className="text-[15px] text-brand-text">{cur.error}</p>
              {/* долгий сбой OpenAI: повтор сейчас не поможет, зеленой кнопки нет (ревью 12.12) */}
              {!cur.dead && <div className="mt-3 flex flex-wrap gap-2">
                {cur.limit ? <Link href={TARIFF_HREF} className={BTN_P}>{END.button}</Link>
                  : <button type="button" disabled={busy} onClick={() => { const k = cur.kod, z = cur.zanovo, from = cur.fromPostId || lastReady?.postId; setVarianty(prev => prev.filter((_, i) => i !== idx)); setIdx(Math.max(0, idx - 1)); if (from) napisat({ kod: k, fromPostId: from, zanovo: z }) }} className={BTN_P}>Попробовать еще раз</button>}
              </div>}
            </>
          )}
          {idx > 0 && <button type="button" onClick={() => setIdx(idx - 1)} className={`mt-2 ${BTN_S}`}>К прошлому варианту</button>}
        </div>
      )}

      {ready && (
        <div className="xl:flex xl:items-start xl:gap-10 max-lg:pb-[calc(84px+env(safe-area-inset-bottom))]">
          {/* колонка текста гибкая (до 704): на 1280 «Как снять» 320 рядом без прокрутки вбок (В14) */}
          <div className="min-w-0 xl:flex-1 xl:max-w-[704px]">
            <p className="text-[13px] leading-5 text-brand-muted truncate">{rubrika(ready)}</p>
            <h1 className="mt-0.5 text-[24px] leading-8 lg:text-[28px] lg:leading-9 font-semibold tracking-[-0.2px] text-brand-text break-words">{zagolovok(ready)}</h1>
            {ready.zamenaS && (
              <p className="mt-2 rounded-[12px] border border-brand-border-soft bg-brand-soft-2 px-3 py-2 text-[14px] leading-5 text-brand-text">
                {`${NE_NA_TYAZHELOM.has(ready.zamenaS) ? 'Тема тяжелая' : 'В теме есть мысли о смерти'}, шутка тут может больно задеть, поэтому вместо «${imyaNaEkrane(ready.zamenaS)}» здесь «${imyaNaEkrane(ready.kod)}».`}
              </p>
            )}

            {/* карусель: слайды в предложенном стиле на первом экране, главная «Сохранить слайды» (В18) */}
            {karusel && (
              <div className="mt-4">
                <CarouselDesigner key={ready.postId} postId={ready.postId} text={karuselTekst(ready)} mobileBar="bare" autoStyle
                  onTextChange={t => setVarianty(prev => prev.map((v, i) => (i === idx && v.status === 'ready' ? { ...v, text: t } : v)))}
                  onExported={() => { if (!ready.vzyat) patchPost(ready.postId, { vzyat: true }) }}
                  moreItems={[
                    { label: kadry ? KADRY_T.vse : 'Скопировать текст', onClick: copyText },
                    { label: 'Сделать заново · 1 текст', onClick: zanovo, disabled: busy || noMaterials },
                    ...(n > 1 ? [{ label: 'Прошлые варианты', onClick: () => setSpisokOpen(true) }] : []),
                  ]} />
              </div>
            )}

            {/* рилс без голоса сервис собирает сам (17.12); инструкция для тех, кто хочет снять по-своему, стоит ниже */}
            {/* пока текст правят, блока нет на всех ширинах: он пересчитывался на каждую букву (ревью 17.12) */}
            {sVideo ? (editing ? null : <SobratVideo key={ready.postId} postId={ready.postId} tekst={tekst} scenariy={sVideo} opisanie={ready.podpis} onOpisanie={() => deystvie(ready.postId, 'copy_podpis')} onVzyato={kopiyaKadra} panel={!typing} onMore={() => setMoreOpen(true)} />)
              : <div className="xl:hidden"><KakSnyat v={ready} kadry={kadry} open={kakOpen} onToggle={() => setKakOpen(o => !o)} /></div>}

            {/* компьютер: действия над текстом, чтобы «Скопировать» не уезжала под длинный текст */}
            {/* во время правки ряд остается на месте: карточка не прыгает (Арина 08.12: «будто перестраивает») */}
            {!karusel && (
              <div className="hidden lg:flex mt-4 flex-wrap items-center gap-2.5">
                <button type="button" onClick={copyText} className={`${editing ? BTN_S : BTN_P} min-w-[220px]`}><Copy className="w-5 h-5" />{copied ? 'Скопировано' : kadry ? KADRY_T.vse : 'Скопировать текст'}</button>
                {!editing && <button type="button" onClick={zanovo} disabled={busy || noMaterials} className={BTN_S}>Сделать заново · 1 текст</button>}
              </div>
            )}

            <div className={`mt-4 rounded-[20px] bg-brand-card ${SHADOW} p-5 lg:px-8 lg:py-7 min-w-0`}>
              {karusel && <p className="mb-3 text-[15px] font-semibold text-brand-text">Текст карусели</p>}
              {editing ? (
                <>
                  <label htmlFor="zh13-pravka" className="sr-only">Текст</label>
                  {/* поле растет под текст, а не обрезается окном с прокруткой: под ним видно все остальное, как до правки */}
                  <textarea id="zh13-pravka" ref={pravkaRef} value={tekst} maxLength={20000} autoFocus onChange={e => setTekst(e.target.value)} rows={2}
                    className="block w-[calc(100%+24px)] max-w-none overflow-hidden -mx-3 px-3 py-2 rounded-xl border border-brand-border bg-white text-brand-text text-[16px] lg:text-[17px] leading-[26px] focus:outline-none focus:border-brand-accent resize-none" />
                  {/* липкая панель: над клавиатурой и у нижнего края, пока поле длинное */}
                  {kadry?.some(k => k.deystvie) && <p className="mt-2 text-[14px] leading-5 text-brand-muted">{KADRY_T.pravka}</p>}
                  <p className="lg:hidden mt-2 text-[14px] leading-5 text-brand-muted">{PRAVKA_POD}</p>
                  <div ref={doneBar} className="sticky bottom-0 -mx-5 lg:-mx-8 px-5 lg:px-8 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-brand-card rounded-b-[20px] flex items-center gap-2">
                    <button type="button" onClick={gotovo} className={`${BTN_P} max-lg:flex-1`}>Готово</button>
                    <p className="max-lg:hidden text-[14px] leading-5 text-brand-muted">{PRAVKA_POD}</p>
                  </div>
                </>
              ) : (
                <>
                  {kadry ? <Kadry key={`${ready.postId}:${tekst}`} kadry={kadry} onCopy={kopiyaKadra} prosto={!!sVideo} />
                    : <Svernutyi key={`${idx}:${tekst.length}`} open={polnost} onOpen={() => setPolnost(true)}><Glavnoe text={tekst} /></Svernutyi>}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={() => { setPolnost(true); setEditing(true) }} disabled={!!popravlyayu} className={BTN_S}><PenLine className="w-[18px] h-[18px]" />Править текст</button>
                    {pravkaOsh && <p role="status" className="text-[14px] leading-5 text-brand-text">{PRAVKA_OSH}</p>}
                  </div>
                  {/* быстрая правка (09.12): переписывает этот же текст, лимит не тратит; у карусели слайды правятся в оформлении */}
                  {!karusel && !ready.bezBystroy && (
                    <div className="mt-3 pt-3 border-t border-brand-border">
                      <p className="text-[13px] leading-[18px] text-brand-muted">{BYSTRO.pod}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {BYSTRO.knopki.map(k => (
                          <button key={k.kak} type="button" onClick={() => popravit(k.kak)} disabled={!!popravlyayu || busy} aria-busy={popravlyayu === k.kak}
                            className="h-11 px-4 rounded-full border border-brand-border bg-white text-[15px] font-medium text-brand-text inline-flex items-center gap-1.5 hover:border-brand-text cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-brand-accent">
                            {popravlyayu === k.kak && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{k.imya}
                          </button>
                        ))}
                        {ready.vernut && <button type="button" onClick={() => popravit('vernut')} disabled={!!popravlyayu} className={`${BTN_T} text-[15px]`}>{BYSTRO.vernut}</button>}
                      </div>
                      <p role="status" aria-live="polite" className="mt-1.5 empty:hidden text-[14px] leading-5 text-brand-text">{popravlyayu && popravlyayu !== 'vernut' ? BYSTRO.idet : popravkaOsh || ''}</p>
                    </div>
                  )}
                </>
              )}
            </div>

            {ready.podpis && (
              <div className={`mt-3 ${editing ? 'max-lg:hidden' : ''}`}>
                <CaptionBlock caption={ready.podpis} format={ready.vid} postId={ready.postId} onCopy={() => deystvie(ready.postId, 'copy_podpis')}
                  pod={ready.oTebe && <Link href="/dashboard/voice?from=tekst#o-tebe" className="-mb-2 min-h-11 inline-flex items-center text-[14px] font-semibold text-brand-accent rounded-xl focus-visible:outline-2 focus-visible:outline-brand-accent">Изменить строку о тебе</Link>} />
              </div>
            )}

            {sVideo && <div className={`xl:hidden ${editing ? 'max-lg:hidden' : ''}`}><KakSnyat v={ready} kadry={kadry} open={kakOpen} onToggle={() => setKakOpen(o => !o)} zag="Хочу снять по-своему" /></div>}

            {/* В3: отметка «в блоге» (North Star) и следующий шаг; с 08.12 видна сразу, без копирования (критик) */}
            {ready.postId && (
              <div className={`mt-3 rounded-2xl border border-brand-border bg-brand-card px-4 py-3 ${editing ? 'max-lg:hidden' : ''}`}>
                {/* отметка квадратиком «Опубликовано», как в «Текстах» (08.12: без рода автора, понятно как отметка для себя) */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button type="button" role="checkbox" aria-checked={ready.otmetka === 'done' || ready.otmetka === 'fail_snyat'} aria-busy={ready.otmetka === 'busy'} aria-describedby="otmetka-pod"
                    onClick={otmetit}
                    className="h-12 -ml-1 px-1 inline-flex items-center gap-2.5 rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
                    <span aria-hidden className={`w-6 h-6 rounded-[7px] inline-flex items-center justify-center ${ready.otmetka === 'done' || ready.otmetka === 'fail_snyat' ? 'bg-brand-accent text-white' : 'border-[1.5px] border-brand-muted bg-brand-card'}`}>
                      {ready.otmetka === 'busy' ? <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-muted" /> : ready.otmetka === 'done' || ready.otmetka === 'fail_snyat' ? <Check className="w-4 h-4" strokeWidth={3} /> : null}
                    </span>
                    <span className="text-[16px] font-semibold text-brand-text">Опубликовано</span>
                  </button>
                  <p id="otmetka-pod" aria-live="polite" className="text-[14px] leading-5 text-brand-muted">{ready.otmetka === 'fail' ? 'Отметка не сохранилась. Нажми еще раз' : ready.otmetka === 'fail_snyat' ? 'Отметка не снялась. Нажми еще раз' : ready.otmetka === 'done' ? 'Отмечено, текст в блоге' : 'Отметка для тебя, в Instagram ничего не уйдет'}</p>
                </div>
                <button type="button" onClick={sleduyushchaya} disabled={busy} className={`mt-1 -ml-2 ${BTN_T}`}>Следующая тема<ArrowRight className="w-4 h-4" /></button>
              </div>
            )}

            {/* главный показатель продукта: звучит ли как человек (26.11, на старом экране это было в FormatPane); ниже отметки «в блоге» (North Star) */}
            {ready.postId && <div className={editing ? 'max-lg:hidden' : ''}><PohozheNaTebya key={ready.postId} postId={ready.postId} /></div>}

            {/* Эта же мысль в другом формате */}
            <section className={`mt-4 rounded-[20px] bg-brand-card ${SHADOW} p-4 lg:p-5 scroll-mt-16 ${editing ? 'max-lg:hidden' : ''}`} aria-labelledby="zh13-eshe-h" id="zh13-eshe">
              <h2 id="zh13-eshe-h">
                <button type="button" onClick={() => setEsheOpen(o => !o)} aria-expanded={esheOpen} className="w-full min-h-11 flex items-center gap-2 text-left text-[17px] font-semibold text-brand-text rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-accent">
                  <span className="min-w-0 flex-1">Эта же мысль в другом формате</span>
                  <ChevronDown className={`w-5 h-5 shrink-0 text-brand-muted transition-transform ${esheOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </h2>
              {!esheOpen ? null : noMaterials && materials ? (
                <div className="mt-2"><EndCard materials={materials} planCode={planCode} paymentsOn={paymentsOn} compact /></div>
              ) : (
                <>
                  <p className="mt-0.5 text-[13px] text-brand-muted">Каждый формат это 1 текст{materials ? ` · осталось ${materials.remaining}` : ''}</p>
                  <div className="mt-2 divide-y divide-brand-border">
                    {ready.podoydet.map(p => (
                      <button key={p.kod} type="button" onClick={() => drugoyFormat(p.kod)} disabled={busy}
                        className="w-full min-h-16 py-2.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-40 group">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-semibold text-brand-text">{sTipom(p.kod)}</span>
                          <span className="block mt-0.5 text-[14px] leading-5 text-brand-text-secondary break-words">{sZaglavnoy(p.pochemu)}</span>
                        </span>
                        <ArrowRight className="w-5 h-5 text-brand-muted group-hover:text-brand-accent shrink-0" />
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setVseOpen(o => !o)} aria-expanded={vseOpen} className={`mt-1 -ml-2 ${BTN_T}`}>
                    Все форматы<ChevronDown className={`w-4 h-4 transition-transform ${vseOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {vseOpen && (
                    <div className="mt-1">
                      {vse.filter(f => f.kod === 'mysl').map(f => <FormatRow key={f.kod} imya={imyaNaEkrane(f.kod)} sub={sub(f)} disabled={busy} onClick={() => drugoyFormat(f.kod)} />)}
                      {GRUPPY.map(g => {
                        const xs = vse.filter(f => f.vid === g.vid && f.kod !== 'mysl')
                        if (!xs.length) return null
                        return (
                          <div key={g.vid} className="mt-2">
                            <p className="px-1 py-1.5 text-[13px] font-semibold text-brand-muted">{g.imya}</p>
                            {xs.map(f => <FormatRow key={f.kod} imya={imyaNaEkrane(f.kod)} sub={sub(f)} disabled={busy} onClick={() => drugoyFormat(f.kod)} />)}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          {/* с 1280 справа «Как снять», раскрыт всегда; 320 px, текст рядом сжимается (В14) */}
          {ready.vid === 'reels' && (
            <aside className="hidden xl:block w-[320px] shrink-0 sticky top-6 mt-[120px]">
              <KakSnyat v={ready} kadry={kadry} open onToggle={() => {}} aside zag={sVideo ? 'Хочу снять по-своему' : undefined} />
            </aside>
          )}

          {/* телефон: липкая панель у нижнего края (нижнего меню на этом экране нет); у карусели своя панель слайдов */}
          {!typing && !editing && !karusel && !sVideo && (
            <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-brand-card border-t border-brand-border px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2">
                {/* у ролика без голоса надписи нужны по одной, поэтому главная кнопка ведет к инструкции (17.12) */}
                {kadry ? <button type="button" onClick={kakOpen ? () => setKakOpen(false) : kInstrukcii} className={`flex-1 min-w-0 whitespace-nowrap max-[359px]:px-2 max-[359px]:text-[15px] ${kakOpen ? BTN_S : BTN_P}`}>{kakOpen ? 'Свернуть инструкцию' : 'Как снять и смонтировать'}</button>
                  : <button type="button" onClick={copyText} className={`flex-1 min-w-0 whitespace-nowrap max-[359px]:px-2 max-[359px]:text-[15px] ${BTN_P}`}><Copy className="w-5 h-5 shrink-0" />{copied ? 'Скопировано' : 'Скопировать текст'}</button>}
                <button type="button" onClick={() => setMoreOpen(true)} aria-label="Еще" className="w-12 h-12 shrink-0 rounded-xl border border-brand-border bg-brand-card flex items-center justify-center cursor-pointer"><MoreHorizontal className="w-5 h-5" /></button>
              </div>
            </div>
          )}
        </div>
      )}

      <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Еще">
        <div className="pt-1">
          {kadry && <button type="button" onClick={() => { setMoreOpen(false); copyText() }} className="w-full h-[52px] text-left text-[16px] text-brand-text cursor-pointer">Скопировать все надписи</button>}
          <button type="button" onClick={() => { setMoreOpen(false); zanovo() }} disabled={busy || noMaterials} className="w-full h-[52px] text-left text-[16px] text-brand-text cursor-pointer disabled:opacity-40">Сделать заново · 1 текст</button>
          {n > 1 && <button type="button" onClick={() => { setMoreOpen(false); setSpisokOpen(true) }} className="w-full h-[52px] text-left text-[16px] text-brand-text cursor-pointer">Прошлые варианты</button>}
        </div>
      </BottomSheet>

      <BottomSheet open={spisokOpen} onClose={() => setSpisokOpen(false)} title="Прошлые варианты">
        <div className="pt-1 pb-2 space-y-1">
          {varianty.map((v, i) => (
            <button key={i} type="button" onClick={() => { setIdx(i); setSpisokOpen(false) }} aria-current={i === idx ? 'true' : undefined}
              className={`w-full min-h-[56px] px-3 py-2 rounded-xl flex items-center gap-3 text-left cursor-pointer ${i === idx ? 'bg-brand-soft' : 'hover:bg-brand-soft-2'}`}>
              <span className="w-6 text-[14px] text-brand-muted tabular-nums shrink-0">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-brand-text truncate">{imyaFormata(v.kod)}</span>
                <span className="block text-[13px] text-brand-muted truncate">{v.status === 'ready' ? (v.edited ?? v.glavnoe).split('\n')[0] : v.status === 'pending' ? 'Пишется' : 'Не дописался'}</span>
              </span>
              {i === idx && <Check className="w-4 h-4 text-brand-accent shrink-0" />}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* В4: на пробном один раз за сессию перед тратой на другой формат */}
      <BottomSheet open={!!trialAsk} onClose={trialNo} title={TRIAL_SPEND.title}>
        <div className="pt-1 pb-2">
          {materials && <p className="text-[15px] leading-[22px] text-brand-text-secondary">{TRIAL_SPEND.line(materials.remaining - 1)}</p>}
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={trialYes} className={`w-full ${BTN_P}`}>{TRIAL_SPEND.yes}</button>
            <button type="button" onClick={trialNo} className={`w-full ${BTN_S}`}>{TRIAL_SPEND.no}</button>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}

function FormatRow({ imya, sub, on, disabled, onClick }: { imya: string; sub?: string; on?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      className={`w-full min-h-[52px] px-3 py-2 rounded-xl flex items-center gap-3 text-left cursor-pointer disabled:opacity-40 ${on ? 'bg-brand-soft' : 'hover:bg-brand-soft-2'}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-brand-text">{imya}</span>
        {sub && <span className="block text-[13px] leading-[18px] text-brand-text-secondary">{sub}</span>}
      </span>
      {on && <Check className="w-4 h-4 text-brand-accent shrink-0" />}
    </button>
  )
}
