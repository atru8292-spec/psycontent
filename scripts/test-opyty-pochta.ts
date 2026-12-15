// Опыты генератора по почте (14.12): npx tsx scripts/test-opyty-pochta.ts. Без базы и без модели.
import assert from 'node:assert/strict'
import { opyt, spisokOpytov } from '../lib/generation/zh13/opyt'
import { opytyCheloveka, sOpytami, suzitOpyty } from '../lib/generation/zh13/opyt-kontekst'
import { pochtaVSpiske } from '../lib/generation/zh13/flag'
import { g15, g16, g18 } from '../lib/generation/zh13/g15'

const POCHTY: Record<string, string | null> = { test: 'proba+g18@example.com', drugoy: 'kto@example.com', bezPochty: null }
let zaprosov = 0
const db = { auth: { admin: { getUserById: async (id: string) => {
  zaprosov++
  if (id === 'sboy') return { data: null, error: { code: 'boom', message: 'тут мог быть текст' } }
  if (id === 'brosok') throw new Error('сеть')
  return { data: { user: { email: POCHTY[id] } }, error: null }
} } } } as any
const pauza = (ms: number) => new Promise(r => setTimeout(r, ms))
// как в napisat
const pisat = async (id: string, f: () => Promise<boolean>) => { const o = await opytyCheloveka(db, id); return o === null ? f() : sOpytami(o, f) }

async function main() {
  // списка почт нет: ZH13_OPYT для всех, в auth не ходим
  process.env.ZH13_OPYT = 'g15, g16,g18'; delete process.env.ZH13_OPYT_EMAILS
  assert.ok(opyt('g15') && opyt('g16') && !opyt('g17') && g18())
  assert.equal(await opytyCheloveka(db, 'drugoy'), null); assert.equal(zaprosov, 0)
  assert.equal(await pisat('drugoy', async () => g16()), true)

  // список почт: только человеку из списка, вне napisat никому
  process.env.ZH13_OPYT_EMAILS = 'proba+*@example.com'
  assert.equal(spisokOpytov(), ''); assert.equal(opyt('g15'), false)
  assert.equal(await pisat('test', async () => { await pauza(5); return g15() && g16() && g18() }), true)
  for (const id of ['drugoy', 'bezPochty', 'sboy', 'brosok']) assert.equal(await pisat(id, async () => { await pauza(1); return g15() }), false, id)
  assert.equal(opyt('g15'), false)

  // «tri»: новое только у трех готовых форматов, у остальных прежний генератор; у параллельных запросов не смешивается
  const tri = (kod: string, ms: number) => sOpytami('g15,g16,g18,g19,tri', async () => { const do_ = [opyt('g19'), g18()]; await pauza(ms); suzitOpyty(kod); await pauza(ms); return [...do_, g18(), opyt('g19')].join() })
  assert.deepEqual(await Promise.all([tri('mysl', 5), tri('p_portret', 3), tri('scenka', 1), tri('perevod', 4), tri('karusel', 2)]), ['true,false,true,true', 'true,false,false,false', 'true,false,true,true', 'true,false,true,true', 'true,false,false,false'])
  assert.equal(pochtaVSpiske('*@*', 'kto-ugodno+x@mail.ru'), true)

  // два человека пишут одновременно: у каждого свой генератор от начала до конца
  const sled = (id: string, ms: number) => pisat(id, async () => { const a = g16(); await pauza(ms); const b = g16(); await pauza(ms); assert.equal(a, b); return b && g16() })
  assert.deepEqual(await Promise.all([sled('test', 12), sled('drugoy', 7), sled('test', 3), sled('drugoy', 15)]), [true, false, true, false])

  // почты есть, опытов нет: пусто и без запроса в auth
  const bylo = zaprosov; process.env.ZH13_OPYT = ''
  assert.equal(await opytyCheloveka(db, 'test'), ''); assert.equal(zaprosov, bylo)

  assert.ok(pochtaVSpiske(' A@b.ru , x+*@y.ru', 'a@B.ru') && pochtaVSpiske('x+*@y.ru', 'x+1@y.ru'))
  assert.ok(!pochtaVSpiske('x+*@y.ru', 'x@y.ru') && !pochtaVSpiske('a.b@c.ru', 'aXb@c.ru') && !pochtaVSpiske('', 'a@b.ru') && !pochtaVSpiske('*', ''))
  console.log('опыты по почте: все проверки прошли')
}
main().catch(e => { console.error(e); process.exit(1) })
