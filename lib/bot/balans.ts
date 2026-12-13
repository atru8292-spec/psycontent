// Сигнал Арине «генерация мертва» (10.12): у OpenAI кончились деньги (429 insufficient_quota, credit_balance_exhausted,
// billing_*) или ключ не принимается (401 invalid_api_key, 403). Раньше такой ответ попадал в журнал сбоев и таймер
// сигналов раз в 5 минут называл его «OpenAI отвечает 429 (слишком много запросов)», а credit_balance_exhausted
// вообще не узнавал как деньги. Теперь одно короткое сообщение сразу из места вызова модели
// (lib/bot/incidents.ts noteOpenAiError), не чаще раза в час на вид, общий признак на весь сервер.
// Чистая логика с зависимостями: тест scripts/test-signal-balans.ts без сети и базы. Боевые зависимости в
// lib/bot/balans-signal.ts. Никогда не бросает: сбой отправки не трогает генерацию.
// код в тексте сигнала: только [A-Za-z0-9_.:-] до 60 знаков, как в журнале сбоев (lib/bot/incidents.ts)
const cleanCode = (c: unknown) => String(c ?? '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 60) || 'unknown'

export type DeadKind = 'quota' | 'key'

// Код ошибки OpenAI (lib/safe-error.ts openAiError: openai_<статус>[_<код OpenAI>]) -> вид «генерация мертва» или null.
// Обычный 429 (rate_limit_exceeded, частота запросов) сюда НЕ попадает: он проходит сам, сигнал о нем у таймера.
export function openAiDeadKind(e: { code?: unknown; status?: unknown } | string | null | undefined): DeadKind | null {
  const code = typeof e === 'string' ? e : String(e?.code ?? '')
  const status = typeof e === 'string' ? Number((/^openai_(\d{3})/.exec(e) || [])[1]) : Number(e?.status)
  if (!/^openai_/.test(code)) return null // только ошибки OpenAI: 401/403 от базы или Telegram сюда не относятся
  if (/insufficient_quota|credit_balance|billing/i.test(code)) return 'quota'
  if (/invalid_api_key|account_deactivated|no_key/i.test(code)) return 'key'
  if (status === 401 || status === 403 || /^openai_40[13](_|$)/.test(code)) return 'key'
  return null
}

// генерация мертва (деньги или ключ) по ошибке из catch: код ошибки или сообщение вида openai_<статус>_<код>.
// Один признак для экрана (zh13 ai_unavailable) и плана недели, вместо своих регулярок в каждом месте (ревью 12.12)
export const openAiMertv = (e: any): boolean => !!(openAiDeadKind(e) || openAiDeadKind(String(e?.message || '').trim()))

export const DEAD_WINDOW_MS = 60 * 60 * 1000   // один сигнал на вид не чаще раза в час
export const DEAD_RETRY_MS = 5 * 60 * 1000     // не дошло до Telegram: следующая попытка не раньше чем через 5 минут

export const deadKey = (k: DeadKind) => `openai_dead_${k}` // ключ строки в bot_signal_state (^[a-z0-9_:]{1,60}$)

// тексты только для Арины (служебные, черновые), без «ё» и длинных тире
export const DEAD_TEXT: Record<DeadKind, (code: string) => string> = {
  quota: code => `OpenAI не принимает запросы: кончились деньги на счете. Психологи сейчас не получают тексты. Пополни баланс в кабинете OpenAI.\nКод: ${code}. Если не починится, напомню через час.`,
  key: code => `OpenAI не принимает ключ. Психологи сейчас не получают тексты. Проверь ключ в кабинете OpenAI и OPENAI_API_KEY на сервере, или OpenAI закрыл доступ с сервера: смотри код.\nКод: ${code}. Если не починится, напомню через час.`,
}

// Общий признак на весь сервер. claim атомарно занимает окно (true: занято нами, false: уже отправлено за последний
// час, null: хранилище недоступно, тогда держимся только за память процесса). unclaim сдвигает отметку так, чтобы
// следующая попытка была возможна через DEAD_RETRY_MS (сообщение не дошло).
export interface DeadStore {
  claim(key: string, nowIso: string, cutoffIso: string): Promise<boolean | null>
  unclaim(key: string, claimedIso: string, retryFromIso: string): Promise<void>
}

export type DeadDeps = {
  enabled: () => boolean
  send: (text: string) => Promise<boolean>
  store: DeadStore | null
  now: () => Date
}

export type DeadResult = 'skip' | 'off' | 'muted' | 'sent' | 'failed'

export function makeDeadSignal(d: DeadDeps) {
  const nextAt = new Map<DeadKind, number>()     // память процесса: раньше этого времени даже базу не спрашиваем
  const inflight = new Set<DeadKind>()           // одновременные сбои одного вида: отправляет только первый

  async function note(e: { code?: unknown; status?: unknown } | string | null | undefined): Promise<DeadResult> {
    let kind: DeadKind | null = null
    let mine = false
    try {
      kind = openAiDeadKind(e)
      if (!kind) return 'skip'
      if (!d.enabled()) return 'off'
      const now = d.now()
      const t = now.getTime()
      if (inflight.has(kind) || t < (nextAt.get(kind) || 0)) return 'muted'
      inflight.add(kind)
      mine = true
      const key = deadKey(kind)
      const nowIso = now.toISOString()
      let claimed: boolean | null = null
      if (d.store) {
        try { claimed = await d.store.claim(key, nowIso, new Date(t - DEAD_WINDOW_MS).toISOString()) } catch { claimed = null }
      }
      if (claimed === false) {
        // другой процесс или прошлый запуск уже сказал Арине в этот час: проверим снова через 5 минут
        nextAt.set(kind, t + DEAD_RETRY_MS)
        return 'muted'
      }
      const code = cleanCode(typeof e === 'string' ? e : e?.code ?? `openai_${e?.status ?? ''}`)
      let ok = false
      try { ok = await d.send(DEAD_TEXT[kind](code)) } catch { ok = false }
      if (ok) { nextAt.set(kind, t + DEAD_WINDOW_MS); return 'sent' }
      nextAt.set(kind, t + DEAD_RETRY_MS)
      if (claimed === true && d.store) {
        try { await d.store.unclaim(key, nowIso, new Date(t - DEAD_WINDOW_MS + DEAD_RETRY_MS).toISOString()) } catch {}
      }
      return 'failed'
    } catch {
      return 'failed'
    } finally {
      if (kind && mine) inflight.delete(kind)
    }
  }

  return { note }
}
