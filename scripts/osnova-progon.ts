// Живой прогон «Основы блога» без базы: фразы «для кого» и строки приглашения для трех выдуманных психологов.
// npx tsx scripts/osnova-progon.ts --yes (ключ OPENAI_API_KEY в окружении; около 1 ₽)
import { GRUPPY } from '../lib/anketa'
import { predlozhitBol, napisatPriglasheniya } from '../lib/kontent-plan/osnova-ai'
import { strokaPriglasheniya } from '../lib/kontent-plan/osnova'

if (!process.argv.includes('--yes')) { console.log('три профиля, около 1 ₽; запуск с --yes'); process.exit(0) }
const temy = (kody: string[]) => GRUPPY.filter(g => kody.includes(g.kod)).flatMap(g => g.temy.map(t => t.tema))
const profili = [
  { imya: 'отношения и родители', klienty: { groups: ['otnosheniya', 'roditeli', 'samoocenka'], age: ['25-35', '35-45'], gender: 'В основном женщины', format: [] }, approaches: ['Гештальт'] },
  { imya: 'тревога', klienty: { groups: ['trevoga', 'rabota'], age: ['25-35'], gender: 'Все', format: [] }, approaches: ['КПТ'] },
  { imya: 'дети и подростки', klienty: { groups: ['deti'], age: ['35-45'], gender: 'В основном женщины', format: [] }, approaches: ['Системная семейная'] },
]
;(async () => {
  for (const p of profili) {
    const t = temy(p.klienty.groups)
    const t0 = Date.now()
    const v = await predlozhitBol({ profile: { klienty: p.klienty, approaches: p.approaches }, temy: t, userId: '', knownNames: [] })
    console.log(`\n== ${p.imya} (${t.length} тем, ${Date.now() - t0} мс)`)
    for (const x of v) console.log(`- [${x.shirina}] ${x.fraza}\n    грани (${x.grani.length}): ${x.grani.join("; ")}`)
    if (v[0]) {
      const s = await napisatPriglasheniya({ bol: v[0].fraza, vy: false, muzhskoy: false, userId: '', knownNames: [] })
      console.log('  приглашения:'); s.forEach((x, i) => console.log(`   ${strokaPriglasheniya({ priglasheniya: s, zapis: { kak: 'direct' } }, i)}`))
    }
  }
})()
