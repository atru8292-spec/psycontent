// Проверка расстановки тем календаря плана (lib/kontent-plan/kalendar.ts). Запуск: npx tsx scripts/test-kalendar.ts
import assert from 'node:assert/strict'
import { razlozhitPoDnyam, zaKalendarem, DEN_MS } from '../lib/kontent-plan/kalendar'

const pn = Date.UTC(2026, 10, 30) - 3 * 3600000 // понедельник 30.11 00:00 по Москве
const s = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}` }))
const gde = (k: ReturnType<typeof razlozhitPoDnyam<{ id: string }, any, any>>) => k.flatMap((w, wi) => w.flatMap(c => c.temy.map(t => `${t.id}:${wi}.${c.den}`)))

// среда, ритм 2, ничего не взято: две темы на неделю, первая на сегодня (ср), вторая на пт
{
  const k = razlozhitPoDnyam({ nachalo: pn, now: pn + 2 * DEN_MS + 3600000, ritm: 2, vse: s(10), pishu: [], eta: 2, vzyato: [], gotovo: [] })
  const g = gde(k)
  assert.deepEqual(g.slice(0, 2), ['s0:0.2', 's1:0.4'])
  assert.deepEqual(g.slice(2, 4), ['s2:1.1', 's3:1.4'], 'следующая неделя: вт и пт')
  assert.equal(k[0][1].proshel, true); assert.equal(k[0][2].segodnya, true)
}
// суббота, ритм 2, остались две темы: на сегодня и на воскресенье
{
  const g = gde(razlozhitPoDnyam({ nachalo: pn, now: pn + 5 * DEN_MS, ritm: 2, vse: s(10), pishu: [], eta: 2, vzyato: [], gotovo: [] }))
  assert.deepEqual(g.slice(0, 2), ['s0:0.5', 's1:0.6'])
}
// воскресенье, ритм 4, три темы: все на сегодня (дней не осталось)
{
  const g = gde(razlozhitPoDnyam({ nachalo: pn, now: pn + 6 * DEN_MS, ritm: 4, vse: s(10), pishu: [], eta: 3, vzyato: [], gotovo: [] }))
  assert.deepEqual(g.slice(0, 3), ['s0:0.6', 's1:0.6', 's2:0.6'])
}
// неделя набрана: на этой неделе тем нет, следующая с понедельника по ритму 4 (пн, ср, пт)
{
  const g = gde(razlozhitPoDnyam({ nachalo: pn, now: pn + DEN_MS, ritm: 4, vse: s(10), pishu: [], eta: 0, vzyato: [], gotovo: [] }))
  assert.deepEqual(g.slice(0, 3), ['s0:1.0', 's1:1.2', 's2:1.4'])
}
// взятое встает в свой день, готовое тоже; что вне календаря, не встает; пишущиеся на сегодня
{
  const k = razlozhitPoDnyam({ nachalo: pn, now: pn + 3 * DEN_MS, ritm: 1, vse: s(5), pishu: [{ id: 'p' }], eta: 0,
    vzyato: [{ kogda: pn + DEN_MS + 5000 }, { kogda: pn - DEN_MS }], gotovo: [{ kogda: pn + 2 * DEN_MS }] })
  assert.equal(k[0][1].vzyato.length, 1)
  assert.equal(k.flat().reduce((a, c) => a + c.vzyato.length, 0), 1, 'прошлая неделя за пределами')
  assert.equal(k[0][2].gotovo.length, 1)
  assert.equal(k[0][3].pishu.length, 1)
}
// среда, ритм 4, три темы: ср, чт, пт по порядку (как в списке)
{
  const g = gde(razlozhitPoDnyam({ nachalo: pn, now: pn + 2 * DEN_MS, ritm: 4, vse: s(10), pishu: [], eta: 3, vzyato: [], gotovo: [] }))
  assert.deepEqual(g.slice(0, 3), ['s0:0.2', 's1:0.3', 's2:0.4'])
}
assert.equal(zaKalendarem(10, 2, 2), 2)
assert.equal(zaKalendarem(10, 0, 4), 1)
console.log('все проверки календаря прошли')
