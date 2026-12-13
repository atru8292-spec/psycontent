// Боевые зависимости сигнала «генерация мертва» (10.12, логика в lib/bot/balans.ts).
// Включен только там же, где журнал сбоев: BOT_INCIDENTS=1 (ставится только на сервере сайта, иначе локальные
// прогоны с боевыми ключами будили бы Арину) и настроенный бот (TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID).
// Признак «уже сказали в этот час» общий на весь сервер: строка bot_signal_state (таблица из 20261118100000_bot.sql,
// новой миграции нет), занимается условным update, поэтому два процесса или два запроса не шлют дважды.
// База недоступна: держимся за память процесса. Токен бота в ошибки и журнал не попадает (lib/bot/telegram.ts).
import { getSupabaseAdmin } from '@/lib/generation/db'
import { makeTg } from './telegram'
import { makeDeadSignal, type DeadStore } from './balans'

const DB_TIMEOUT_MS = 5000

const dbReady = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY

const store: DeadStore = {
  async claim(key, nowIso, cutoffIso) {
    const db = getSupabaseAdmin()
    // окно прошло: занимаем строку условием на старую отметку (атомарно, строка блокируется update)
    const u = await db.from('bot_signal_state')
      .update({ last_sent_at: nowIso, suppressed: 0, updated_at: nowIso })
      .eq('key', key).lt('last_sent_at', cutoffIso).select('key')
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
    if (u.error) return null
    if (u.data && u.data.length) return true
    // строки нет совсем: первая вставка выигрывает, остальные получают 23505 (строка свежая, уже сказали)
    const i = await db.from('bot_signal_state')
      .insert({ key, last_sent_at: nowIso, suppressed: 0, updated_at: nowIso })
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
    if (!i.error) return true
    if (i.error.code === '23505') return false
    return null
  },
  async unclaim(key, claimedIso, retryFromIso) {
    // только свою отметку: если за это время кто-то занял окно заново, не трогаем
    await getSupabaseAdmin().from('bot_signal_state')
      .update({ last_sent_at: retryFromIso, updated_at: new Date().toISOString() })
      .eq('key', key).eq('last_sent_at', claimedIso)
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
  },
}

export const deadSignal = makeDeadSignal({
  enabled: () => process.env.BOT_INCIDENTS === '1' && !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_ADMIN_CHAT_ID,
  send: async text => {
    const tg = makeTg({ token: process.env.TELEGRAM_BOT_TOKEN || '', attempts: 2, timeoutMs: 8000, maxWaitMs: 5000 })
    const r = await tg.send(process.env.TELEGRAM_ADMIN_CHAT_ID || '', text)
    if (!r.ok) console.warn('openai dead signal:', r.code)
    else console.info('openai dead signal: sent')
    return r.ok
  },
  get store() { return dbReady() ? store : null },
  now: () => new Date(),
})
