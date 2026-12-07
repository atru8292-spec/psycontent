// Калибровка похвалы на готовых разборах: npx tsx --env-file=.env scripts/skan-pohvala.ts --out=<папка> --yes
import { readFileSync, readdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { pohvalit, plitki } from '../lib/skan/razbor'
const OUT = process.argv.find(a => a.startsWith('--out='))!.slice(6)
if (!process.argv.includes('--yes')) process.exit(0)
async function main() {
  await Promise.all(readdirSync(OUT).filter(f => /^[^.].*\.json$/.test(f) && !/\.(zh13|pohvala|shapka)\.json$/.test(f)).map(async f => {
    const d = JSON.parse(readFileSync(join(OUT, f), 'utf8'))
    if (!d.razbor) return
    const teksty = [...Object.values(d.nadpisi || {}), ...Object.values(d.rech || {})].map(String)
    const p = await pohvalit({ r: d.razbor, f: d.fakty, teksty })
    writeFileSync(join(OUT, f.replace(/\.json$/, '.pohvala.json')), JSON.stringify({ pohvala: p, plitki: plitki(d.fakty, d.razbor) }, null, 2), { mode: 0o600 })
    console.log(f.replace(/\.json$/, ''), '|', p)
  }))
}
main()
