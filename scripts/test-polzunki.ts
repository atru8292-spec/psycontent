// Ползунки «Голоса» (16.12): туда и обратно, по манере из знакомства, до слов в задании. npx tsx scripts/test-polzunki.ts
import assert from 'node:assert/strict'
import { izPolozheniya, polozhenieIz, type Polozhenie } from '../lib/polzunki'
import { toneText } from '../lib/generation/tone'
import { tonSlovami, prompt19f } from '../lib/generation/zh13/prompt'
import { avtorIz } from '../lib/generation/zh13/pishi'
import { formatPo } from '../lib/generation/zh13/formaty'
import { GOLOS_T } from '../lib/golos-teksty'

const V = [0, 1, 2] as const
for (const rezko of V) for (const yumor of V) for (const spec of V) {
  const x: Polozhenie = { rezko, yumor, spec }, p = izPolozheniya(x)
  assert.ok(p.manera.length <= 2, 'в базе не больше двух манер')
  if (rezko !== 1 || yumor !== 1 || spec !== 1) assert.deepEqual(polozhenieIz(p), x, JSON.stringify(x))
  else assert.deepEqual([p.manera, toneText(p)], [[], ''])
}
// знакомство дало манеру, ползунки не трогали
assert.deepEqual(polozhenieIz({ tone_cautious: 50, tone_serious: 50, tone_formal: null, manera: ['berezhno', 'ironiya'] }), { rezko: 0, yumor: 2, spec: 1 })
assert.deepEqual(polozhenieIz({ manera: ['posvoyski'] }), { rezko: 1, yumor: 1, spec: 0 })
assert.deepEqual(polozhenieIz({}), { rezko: 1, yumor: 1, spec: 1 })
// доходит до коротких заданий, в том числе то, чего нет среди манер («Серьезно») и третья шкала
const z = { f: formatPo('karusel_mysl')!, tema: 'Обида', primery: [], obrazcy: [], smert: false } as any
const sl = (x: Polozhenie) => prompt19f(avtorIz({ ...izPolozheniya(x), reader_address: 'ty' }), z).user
assert.ok(/прямо/.test(sl({ rezko: 2, yumor: 1, spec: 1 })) && /бережно/.test(sl({ rezko: 0, yumor: 1, spec: 1 })) && /серьезно/.test(sl({ rezko: 1, yumor: 0, spec: 1 })))
assert.ok(/сдержанно/.test(sl({ rezko: 2, yumor: 2, spec: 2 })))
assert.equal(tonSlovami(avtorIz({})), 'живо, как в разговоре')
// у каждого положения есть объяснение и фраза
for (const o of GOLOS_T.v.osi) { assert.equal(o.primery.length, 3); for (const p of o.primery) assert.ok(p.znachit && p.fraza && !/[—ё]/.test(p.znachit + p.fraza)) }
console.log('ползунки: ок')
