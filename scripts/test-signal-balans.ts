// Тест сигнала «у OpenAI кончились деньги / ключ не принят» (10.12) без сети и без базы.
// Распознавание кодов, раз в час на вид, общий признак (два процесса через одно хранилище), одновременные сбои,
// обычный 429 rate_limit не шлет, сбой отправки не бросает и дает повтор через 5 минут, таймер сигналов
// деньги и ключ не дублирует. Запуск: npx tsx scripts/test-signal-balans.ts
import assert from 'node:assert/strict'
import { noKeyError } from '../lib/safe-error'
import { openAiDeadKind, openAiMertv, makeDeadSignal, deadKey, DEAD_TEXT, DEAD_WINDOW_MS, DEAD_RETRY_MS, type DeadStore } from '../lib/bot/balans'
import { openAiError } from '../lib/safe-error'
import { evaluateSignals, openAiSignalKey } from '../lib/bot/report'
import { noteOpenAiError } from '../lib/bot/incidents'
import { istoriiOSebe } from '../lib/generation/settings'

// хранилище в памяти с той же семантикой, что условный update и insert в bot_signal_state
function memStore() {
  const rows = new Map<string, string>()
  const calls = { claim: 0, unclaim: 0 }
  const store: DeadStore = {
    async claim(key, nowIso, cutoffIso) {
      calls.claim++
      const last = rows.get(key)
      if (last === undefined) { rows.set(key, nowIso); return true }
      if (last < cutoffIso) { rows.set(key, nowIso); return true }
      return false
    },
    async unclaim(key, claimedIso, retryFromIso) {
      calls.unclaim++
      if (rows.get(key) === claimedIso) rows.set(key, retryFromIso)
    },
  }
  return { store, rows, calls }
}

const T0 = new Date('2026-12-10T10:00:00Z').getTime()
const clock = { t: T0 }
const at = (min: number) => { clock.t = T0 + min * 60e3 }

function mk(o: { store?: DeadStore | null; enabled?: boolean; sendOk?: boolean | 'throw'; slowMs?: number } = {}) {
  const sent: string[] = []
  const cfg = { sendOk: o.sendOk ?? true as boolean | 'throw', enabled: o.enabled ?? true }
  const sig = makeDeadSignal({
    enabled: () => cfg.enabled,
    send: async text => {
      if (o.slowMs) await new Promise(r => setTimeout(r, o.slowMs))
      if (cfg.sendOk === 'throw') throw new Error('net https://api.telegram.org/botSECRET/sendMessage')
      if (!cfg.sendOk) return false
      sent.push(text); return true
    },
    store: o.store === undefined ? null : o.store,
    now: () => new Date(clock.t),
  })
  return { sig, sent, cfg }
}

const quotaBody = JSON.stringify({ error: { message: 'You exceeded your current quota, please check your plan and billing details.', type: 'insufficient_quota', param: null, code: 'insufficient_quota' } })
const creditBody = JSON.stringify({ error: { message: 'Your credit balance is too low', type: 'invalid_request_error', code: 'credit_balance_exhausted' } })
const keyBody = JSON.stringify({ error: { message: 'Incorrect API key provided: sk-...', type: 'invalid_request_error', code: 'invalid_api_key' } })
const rateBody = JSON.stringify({ error: { message: 'Rate limit reached for gpt-5.4', type: 'requests', code: 'rate_limit_exceeded' } })

async function main() {
  // 1. распознавание
  assert.equal(openAiDeadKind('openai_429_insufficient_quota'), 'quota')
  assert.equal(openAiDeadKind('openai_429_credit_balance_exhausted'), 'quota')
  assert.equal(openAiDeadKind('openai_429_billing_hard_limit_reached'), 'quota')
  assert.equal(openAiDeadKind('openai_401_invalid_api_key'), 'key')
  assert.equal(openAiDeadKind('openai_401'), 'key')
  assert.equal(openAiDeadKind('openai_000_no_key'), 'key') // нет OPENAI_API_KEY на сервере
  assert.equal(openAiMertv(noKeyError()), true)
  // 401/403 не от OpenAI (база, Telegram) не будят сигнал про ключ
  assert.equal(openAiDeadKind({ code: 'PGRST301', status: 401 }), null)
  assert.equal(openAiDeadKind({ code: 'tg_403_forbidden', status: 403 }), null)
  assert.equal(openAiDeadKind({ status: 403 }), null)
  assert.equal(openAiDeadKind('openai_403_unsupported_country_region_territory'), 'key')
  assert.equal(openAiDeadKind('openai_429_rate_limit_exceeded'), null, 'частота запросов это не «мертва»')
  assert.equal(openAiDeadKind('openai_429'), null)
  assert.equal(openAiDeadKind('openai_500'), null)
  assert.equal(openAiDeadKind('openai_400_invalid_request_error'), null)
  assert.equal(openAiDeadKind('openai_bad_json'), null)
  assert.equal(openAiDeadKind('tg_401_unauthorized'), null, 'чужие коды не трогаем')
  assert.equal(openAiDeadKind(null), null)
  assert.equal(openAiDeadKind({}), null)
  // настоящие ответы OpenAI через openAiError (как в lib/generation/ai.ts и lib/openrouter.ts)
  const eq = openAiError(429, quotaBody), ec = openAiError(429, creditBody), ek = openAiError(401, keyBody), er = openAiError(429, rateBody)
  assert.equal(eq.code, 'openai_429_insufficient_quota'); assert.equal(openAiDeadKind(eq), 'quota')
  assert.equal(ec.code, 'openai_429_credit_balance_exhausted'); assert.equal(openAiDeadKind(ec), 'quota')
  assert.equal(ek.code, 'openai_401_invalid_api_key'); assert.equal(openAiDeadKind(ek), 'key')
  assert.equal(er.code, 'openai_429_rate_limit_exceeded'); assert.equal(openAiDeadKind(er), null)
  assert.equal(openAiDeadKind(openAiError(401, 'не json')), 'key', '401 без тела тоже ключ')
  assert.equal(openAiDeadKind(openAiError(429, 'не json')), null, '429 без тела не знаем, деньги ли: не будим')

  // 2. тексты: без «ё», без длинных тире, с кодом, без текста ответа OpenAI
  for (const k of ['quota', 'key'] as const) {
    const t = DEAD_TEXT[k]('openai_429_insufficient_quota')
    assert.ok(!/[ёЁ—–]/.test(t), 'без ё и длинных тире')
    assert.ok(t.includes('Психологи сейчас не получают тексты'))
    assert.ok(t.includes('Код: openai_429_insufficient_quota'))
  }
  assert.ok(DEAD_TEXT.quota('x').startsWith('OpenAI не принимает запросы: кончились деньги на счете.'))

  // 3. раз в час: первый сбой шлет, повторы в течение часа молчат, через час снова
  {
    const m = memStore(); const { sig, sent } = mk({ store: m.store })
    at(0); assert.equal(await sig.note(ec), 'sent')
    assert.equal(sent.length, 1); assert.ok(sent[0].includes('кончились деньги')); assert.ok(sent[0].includes('credit_balance_exhausted'))
    at(1); assert.equal(await sig.note(eq), 'muted')
    at(30); assert.equal(await sig.note(ec), 'muted')
    at(59); assert.equal(await sig.note(ec), 'muted')
    assert.equal(sent.length, 1, 'за час одно сообщение')
    at(61); assert.equal(await sig.note(ec), 'sent')
    assert.equal(sent.length, 2)
    // другой вид (ключ) свой час
    at(62); assert.equal(await sig.note(ek), 'sent')
    assert.ok(sent[2].includes('не принимает ключ'))
    at(63); assert.equal(await sig.note(openAiError(401, '')), 'muted')
    assert.equal(sent.length, 3)
    assert.ok(m.rows.has(deadKey('quota')) && m.rows.has(deadKey('key')))
    assert.ok(/^[a-z0-9_:]{1,60}$/.test(deadKey('quota')), 'ключ проходит check таблицы')
  }

  // 4. обычный 429 rate_limit и прочие ошибки не шлют и хранилище не трогают
  {
    const m = memStore(); const { sig, sent } = mk({ store: m.store })
    at(0)
    assert.equal(await sig.note(er), 'skip')
    assert.equal(await sig.note(openAiError(500, '')), 'skip')
    assert.equal(await sig.note(openAiError(429, '')), 'skip')
    assert.equal(sent.length, 0); assert.equal(m.calls.claim, 0)
  }

  // 5. выключен (нет BOT_INCIDENTS=1 или бота): ничего не шлет
  {
    const m = memStore(); const { sig, sent } = mk({ store: m.store, enabled: false })
    at(0); assert.equal(await sig.note(eq), 'off')
    assert.equal(sent.length, 0); assert.equal(m.calls.claim, 0)
  }

  // 6. общий признак на сервер: второй процесс (свой экземпляр, та же база) молчит в этот час
  {
    const m = memStore()
    const p1 = mk({ store: m.store }), p2 = mk({ store: m.store })
    at(0); assert.equal(await p1.sig.note(eq), 'sent')
    at(2); assert.equal(await p2.sig.note(eq), 'muted')
    // перезапуск процесса (память пустая) в тот же час тоже молчит
    const p3 = mk({ store: m.store })
    at(10); assert.equal(await p3.sig.note(ec), 'muted')
    assert.equal(p1.sent.length + p2.sent.length + p3.sent.length, 1)
    at(61); assert.equal(await p2.sig.note(eq), 'sent', 'через час скажет первый, кто поймал сбой')
    at(62); assert.equal(await p1.sig.note(eq), 'muted')
    assert.equal(p1.sent.length + p2.sent.length + p3.sent.length, 2)
  }

  // 7. одновременные сбои (параллельные запросы) дают одно сообщение
  {
    const m = memStore(); const { sig, sent } = mk({ store: m.store, slowMs: 30 })
    at(0)
    const r = await Promise.all(Array.from({ length: 20 }, () => sig.note(eq)))
    assert.equal(sent.length, 1)
    assert.equal(r.filter(x => x === 'sent').length, 1)
    assert.equal(r.filter(x => x === 'muted').length, 19)
  }

  // 8. Telegram не ответил: не бросает, окно освобождается, повтор не раньше чем через 5 минут
  {
    const m = memStore(); const { sig, sent, cfg } = mk({ store: m.store, sendOk: false })
    at(0); assert.equal(await sig.note(eq), 'failed')
    assert.equal(m.calls.unclaim, 1)
    at(2); assert.equal(await sig.note(eq), 'muted', 'чаще чем раз в 5 минут Telegram не дергаем')
    cfg.sendOk = true
    at(DEAD_RETRY_MS / 60e3 + 0.1); assert.equal(await sig.note(eq), 'sent', 'через 5 минут повтор проходит')
    assert.equal(sent.length, 1)
    // отправка бросила исключение (в нем адрес с токеном): note не бросает, наружу ничего
    const x = mk({ store: memStore().store, sendOk: 'throw' })
    at(100); assert.equal(await x.sig.note(eq), 'failed')
  }

  // 9. база недоступна или бросает: работает память процесса, раз в час все равно держится
  {
    const broken: DeadStore = { async claim() { throw new Error('db down') }, async unclaim() { throw new Error('db down') } }
    for (const store of [null, broken, { async claim() { return null }, async unclaim() {} } as DeadStore]) {
      const { sig, sent } = mk({ store })
      at(0); assert.equal(await sig.note(eq), 'sent')
      at(30); assert.equal(await sig.note(eq), 'muted')
      at(DEAD_WINDOW_MS / 60e3 + 1); assert.equal(await sig.note(eq), 'sent')
      assert.equal(sent.length, 2)
    }
  }

  // 10. таймер сигналов (раз в 5 минут) деньги и ключ не дублирует, частоту оставляет
  assert.equal(openAiSignalKey('openai_429_credit_balance_exhausted'), null)
  assert.equal(openAiSignalKey('openai_429_insufficient_quota'), null)
  assert.equal(openAiSignalKey('openai_401_invalid_api_key'), null)
  assert.equal(openAiSignalKey('openai_429_rate_limit_exceeded'), 'openai_429')
  const s = evaluateSignals({ streak: 0, genHour: 0, fresh: [{ kind: 'openai', code: 'openai_429_credit_balance_exhausted' }, { kind: 'openai', code: 'openai_401' }] })
  assert.deepEqual(s, [], 'деньги и ключ таймер не шлет: их уже сказал сигнал из места вызова')

  // 11. боевая точка вызова без BOT_INCIDENTS: не бросает и ничего не шлет (тест без сети)
  delete process.env.BOT_INCIDENTS
  assert.doesNotThrow(() => noteOpenAiError(eq, null))
  assert.doesNotThrow(() => noteOpenAiError(null, null))
  assert.doesNotThrow(() => noteOpenAiError({ code: 'openai_401', status: 401 }, 'не-uuid'))

  // openAiMertv (12.12): экран zh13 и план недели, тот же признак, что у сигнала
  const oe = (st: number, code?: string) => openAiError(st, code ? JSON.stringify({ error: { code, type: code } }) : undefined)
  for (const e of [oe(429, 'insufficient_quota'), oe(429, 'credit_balance_exhausted'), oe(401, 'invalid_api_key'), oe(403, 'unsupported_country_region_territory'), new Error('openai_429_credit_balance_exhausted')]) assert.equal(openAiMertv(e), true, String((e as any).code || e.message))
  for (const e of [oe(429, 'rate_limit_exceeded'), oe(429), oe(500), oe(503), { code: 'PGRST301', status: 401 }, new Error('fetch failed'), null, undefined]) assert.equal(openAiMertv(e), false, JSON.stringify(e))
  // истории о себе (12.12): «Из практики» и без уровня как свои не идут
  assert.deepEqual(istoriiOSebe([{ text: 'a', level: 'practice' }, { text: 'b', level: 'personal' }, { text: 'c', level: 'work' }, { text: 'd' } as any]).map(x => x.text), ['b', 'c'])
  console.log('test-signal-balans: все проверки прошли')
}

main().catch(e => { console.error(e); process.exit(1) })
