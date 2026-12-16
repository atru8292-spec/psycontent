// Ползунки «Голоса» (16.12): туда и обратно, по манере из знакомства, до слов в задании. npx tsx scripts/test-polzunki.ts
import assert from 'node:assert/strict'
import { polozhenieIz, sdvinut, tonDlyaZadaniya, tonIz, type Os } from '../lib/polzunki'
import { tonSlovami, prompt19f } from '../lib/generation/zh13/prompt'
import { avtorIz } from '../lib/generation/zh13/pishi'
import { formatPo } from '../lib/generation/zh13/formaty'
import { GOLOS_T } from '../lib/golos-teksty'

const V = [0, 1, 2] as const, pustoy = tonIz({})
const vse = (a: 0 | 1 | 2, b: 0 | 1 | 2, c: 0 | 1 | 2) => sdvinut(sdvinut(sdvinut(pustoy, 'rezko', a), 'yumor', b), 'spec', c)
for (const a of V) for (const b of V) for (const c of V) {
  const p = vse(a, b, c)
  assert.ok(p.manera.length <= 2, 'в базе не больше двух манер')
  assert.deepEqual(polozhenieIz(p), { rezko: a, yumor: b, spec: c })
  // порядок сдвигов не важен
  assert.deepEqual(polozhenieIz(sdvinut(sdvinut(sdvinut(pustoy, 'spec', c), 'yumor', b), 'rezko', a)), { rezko: a, yumor: b, spec: c })
}
// знакомство дало манеру, ползунки не трогали
assert.deepEqual(polozhenieIz({ tone_formal: null, manera: ['berezhno', 'ironiya'] }), { rezko: 0, yumor: 2, spec: 1 })
assert.deepEqual(polozhenieIz({ manera: ['pryamo', 'berezhno'] }), { rezko: 1, yumor: 1, spec: 1 })
// один сдвиг не трогает остальное (ревью 16.12)
const st1 = tonIz({ manera: ['pryamo', 'obyasnyayu'], tone_serious: 21 })
assert.deepEqual(polozhenieIz(st1), { rezko: 2, yumor: 2, spec: 2 })
assert.deepEqual(sdvinut(st1, 'yumor', 1), { ...st1, tone_serious: 50 })
assert.deepEqual(sdvinut(tonIz({ manera: ['posvoyski', 'obyasnyayu'] }), 'rezko', 1).manera, ['posvoyski', 'obyasnyayu'])
const st2 = sdvinut(tonIz({ tone_cautious: 36, tone_formal: 64 }), 'yumor', 2)
assert.deepEqual([st2.tone_cautious, st2.tone_formal, st2.manera], [36, 64, ['ironiya']])
// третья манера не теряется: уходит в свою колонку
const st3 = sdvinut(tonIz({ manera: ['pryamo', 'obyasnyayu'] }), 'yumor', 2)
assert.deepEqual(polozhenieIz(st3), { rezko: 2, yumor: 2, spec: 2 })
// в задание: без повтора манеры и тона, спорящая манера уходит, «специалист» доходит и с матом
assert.deepEqual(tonDlyaZadaniya(vse(0, 1, 1)), { manera: ['berezhno'], ton: '' })
assert.deepEqual(tonDlyaZadaniya({ manera: ['pryamo'], tone_cautious: 79 }), { manera: [], ton: 'бережно, мягкие формулировки' })
assert.ok(/почему так бывает/.test(tonDlyaZadaniya({ ...vse(2, 2, 2), profanity: 'light' }).ton))
assert.deepEqual(tonDlyaZadaniya({}), { manera: [], ton: '' })
const z = { f: formatPo('karusel_mysl')!, tema: 'Обида', primery: [], obrazcy: [], smert: false } as any
const sl = (os: Os, v: 0 | 1 | 2) => prompt19f(avtorIz({ ...sdvinut(pustoy, os, v), reader_address: 'ty' }), z).user
assert.ok(/прямо/.test(sl('rezko', 2)) && /бережно/.test(sl('rezko', 0)) && /серьезно/.test(sl('yumor', 0)) && /иронией/.test(sl('yumor', 2)))
assert.equal(tonSlovami(avtorIz({})), 'живо, как в разговоре')
for (const o of GOLOS_T.v.osi) { assert.equal(o.primery.length, 3); for (const p of o.primery) assert.ok(p.znachit && p.fraza && !/[—ё]/.test(p.znachit + p.fraza)) }
console.log('ползунки: ок')
