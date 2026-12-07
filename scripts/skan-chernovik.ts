// Калибровка: голос из скана и черновик «такой же на другую тему» через zh13, без базы.
//   npx tsx --env-file=.env scripts/skan-chernovik.ts --dir=<папка сканов> --out=<папка с разборами> [--nik=a,b] --yes
// Берет <out>/<ник>.json (разбор, речь), собирает слепок голоса (buildVoiceCore) из ее речи и подписей, профиль из
// разбора, формат ближе к хиту и пишет zh13 с заглушкой базы (ничего не пишется). Результат <out>/<ник>.zh13.json.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { proverkaProfilya, sobrat } from '../lib/skan/apify'
import { fakty } from '../lib/skan/fakty'
import { obrazcyGolosa, profilIzRazbora, formatDlyaGeroya, strokaGeroya, imyaIzProfilya, rolikiDlyaGolosa, GOLOS_MIN } from '../lib/skan/chernovik'
import { rasshifrovat, pohozheNaRech } from '../lib/skan/razbor'
import { buildVoiceCore } from '../lib/generation/pipeline'
import { voiceBriefOf } from '../lib/generation/settings'
import { napisat } from '../lib/generation/zh13/pishi'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const DIR = arg('dir')!, OUT = arg('out')!
const NOW = Date.parse(arg('now') || '2026-12-07T12:00:00Z')
if (!process.argv.includes('--yes')) { console.log('без --yes ничего не вызываю'); process.exit(0) }

function stubDb(): any {
  const pusto = { data: [], count: 0, error: null }
  const q: any = new Proxy(function () {}, {
    get: (_t, k) => k === 'then' ? (ok: any) => ok(pusto) : k === 'maybeSingle' || k === 'single' ? async () => ({ data: null, error: null }) : () => q,
    apply: () => q,
  })
  return { from: () => q, rpc: () => q }
}

async function main() {
  const profili: any[] = JSON.parse(readFileSync(join(DIR, 'profili.json'), 'utf8'))
  const rilsy: any[] = readdirSync(DIR).filter(f => /^rilsy.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(join(DIR, f), 'utf8')))
  const tolko = arg('nik')?.split(',')
  for (const pr of profili) {
    const nik = pr.username
    if (tolko && !tolko.includes(nik)) continue
    const fp = join(OUT, `${nik}.json`)
    if (!existsSync(fp)) continue
    const d = JSON.parse(readFileSync(fp, 'utf8'))
    const g = d.razbor?.geroy
    if (!g) { console.log(nik, 'нет героя'); continue }
    const pp = proverkaProfilya([pr]); if ('oshibka' in pp) continue
    const s = sobrat(pp.p, rilsy.filter(x => String(x.ownerUsername || '').toLowerCase() === nik))
    const { fakty: f, posty } = fakty(s.posty, nik, NOW)
    const t0 = Date.now()
    let obr = obrazcyGolosa(posty, f, d.rech || {})
    // добор голоса: в продукте идет в фоне после показа разбора
    if (obr.length < GOLOS_MIN && process.argv.includes('--dobor')) {
      const dop: Record<string, string> = { ...(d.rech || {}) }
      for (const p of rolikiDlyaGolosa(posty, Object.keys(dop), GOLOS_MIN - obr.length + 1)) {
        const t = await rasshifrovat(p.audio!, { timeoutMs: 240_000 })
        if (t && pohozheNaRech(t, p.dlit)) dop[p.kod] = t
      }
      obr = obrazcyGolosa(posty, f, dop)
      console.log(nik, 'добор голоса: образцов стало', obr.length)
    }
    let voiceCore = ''
    try { if (obr.length) voiceCore = (await buildVoiceCore('', obr.map(x => x.text), [])).voiceCore } catch (e: any) { console.log('  слепок не собрался', e?.message) }
    const t1 = Date.now()
    const imya = imyaIzProfilya(pr.fullName || '')
    const profile = { ...profilIzRazbora(d.razbor, imya), voice_core: voiceCore || null }
    const fmt = await formatDlyaGeroya(g)
    try {
      const it = await napisat(stubDb(), '', profile, { formatKod: fmt.kod, mysl: null, tema: g.novayaTema.replace(/\.$/, ''), fromPostId: null, stroka: strokaGeroya(g) }, [], { bezUcheta: true })
      const t2 = Date.now()
      writeFileSync(join(OUT, `${nik}.zh13.json`), JSON.stringify({ format: fmt.kod, formatImya: fmt.imya, obrazcov: obr.length, obrazcyVidy: obr.map(x => x.kind), golos: voiceBriefOf(voiceCore), nadpis: it.rez.nadpis, glavnoe: it.rez.glavnoe, podpis: it.rez.podpis, kakSnyat: it.rez.kakSnyat, pometki: it.meta.pometki?.map((x: any) => x.kod), ms: { golos: t1 - t0, tekst: t2 - t1 } }, null, 2), { mode: 0o600 })
      console.log(nik, fmt.kod, 'образцов', obr.length, `голос ${Math.round((t1 - t0) / 1000)} с, текст ${Math.round((t2 - t1) / 1000)} с`)
    } catch (e: any) {
      console.log(nik, 'ошибка zh13', e?.code || e?.message)
    }
  }
}
main().catch(e => { console.error(e?.message || e); process.exit(1) })
