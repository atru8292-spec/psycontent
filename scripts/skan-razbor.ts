// Разбор блога по скану: калибровка на сохраненных сканах или живой скан по нику.
//   npx tsx --env-file=.env scripts/skan-razbor.ts --dir=<папка со сканами> --out=<папка> [--nik=a,b] [--bez-rechi] [--yes]
//   npx tsx --env-file=.env scripts/skan-razbor.ts --live=<ник> --out=<папка> --yes
// В папке сканов profili.json (ответ профильного актора на несколько ников) и rilsy*.json (ответы актора рилсов).
// Без --yes только факты кодом, без вызовов модели и расшифровки. Результаты содержат куски чужих подписей:
// папку --out держать вне git и удалить после проверки.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { proverkaProfilya, sobrat, skanirovat, type Skan } from '../lib/skan/apify'
import { fakty, razStroka } from '../lib/skan/fakty'
import { proveritShapku } from '../lib/skan/shapka'
import { prochitatNadpisi, rasshifrovat, kandidatRechi, razobrat, pohozheNaRech } from '../lib/skan/razbor'

const arg = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const flag = (k: string) => process.argv.includes(`--${k}`)
const OUT = arg('out')
if (!OUT) throw new Error('нужен --out вне репозитория: там чужие подписи и расшифровки')
const YES = flag('yes')
mkdirSync(OUT!, { recursive: true, mode: 0o700 })

async function skany(): Promise<{ nik: string; skan?: Skan; oshibka?: string }[]> {
  const live = arg('live')
  if (live) {
    const r = await skanirovat(live)
    return [r.ok ? { nik: r.skan.profil.nik, skan: r.skan } : { nik: live, oshibka: r.oshibka }]
  }
  const dir = arg('dir')
  if (!dir) throw new Error('нужен --dir или --live')
  const profili: any[] = JSON.parse(readFileSync(join(dir, 'profili.json'), 'utf8'))
  const rilsy: any[] = readdirSync(dir).filter(f => /^rilsy.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(join(dir, f), 'utf8')))
  const tolko = arg('nik')?.split(',')
  return profili.filter(p => !tolko || tolko.includes(p.username)).map(p => {
    const pp = proverkaProfilya([p])
    if ('oshibka' in pp) return { nik: p.username, oshibka: pp.oshibka }
    return { nik: p.username, skan: sobrat(pp.p, rilsy.filter(x => String(x.ownerUsername || '').toLowerCase() === p.username)) }
  })
}

async function main() {
  const now = arg('now') ? Date.parse(arg('now')!) : Date.now()
  const svodka: string[] = []
  for (const s of await skany()) {
    if (!s.skan) { svodka.push(`## @${s.nik}\nскан: ${s.oshibka}\n`); console.log(s.nik, s.oshibka); continue }
    const { fakty: f, posty } = fakty(s.skan.posty, s.skan.profil.nik, now)
    console.log(s.nik, f.situaciya, f.postov, f.istochnik, f.hity.slice(0, 2).map(razStroka).join(' | '))
    if (!YES) { svodka.push(`## @${s.nik}\n${JSON.stringify(f)}\n`); continue }
    if (flag('tolko-shapka')) {
      const sh = await proveritShapku(s.skan.profil)
      writeFileSync(join(OUT!, `${s.nik}.shapka.json`), JSON.stringify({ profil: s.skan.profil, shapka: sh }, null, 2), { mode: 0o600 })
      console.log('  шапка', sh.vyvod, sh.punkty.map(x => `${x.punkt}:${x.ocenka}`).join(' '), sh.pometki.join('; '))
      continue
    }
    const t0 = Date.now()
    const nadpisi = await prochitatNadpisi(posty)
    const t1 = Date.now()
    const rech: Record<string, string> = {}
    const kand = flag('bez-rechi') ? null : kandidatRechi(posty, f)
    if (kand && (kand.dlit || 0) <= 200) {
      const t = await rasshifrovat(kand.audio!, { timeoutMs: 320_000 })
      if (t && pohozheNaRech(t, kand.dlit)) rech[kand.kod] = t
      else if (t) console.log('  расшифровка не похожа на речь')
    }
    const t2 = Date.now()
    let r
    let syroe: unknown = null
    try { r = await razobrat({ profil: s.skan.profil, posty, fakty: f, nadpisi, rech, otladka: x => { syroe = x } }) } catch (e: any) { console.log('  ошибка разбора', e?.code || e?.message); continue }
    const t3 = Date.now()
    writeFileSync(join(OUT!, `${s.nik}.json`), JSON.stringify({ fakty: f, nadpisi, rech, razbor: r, syroe, ms: { nadpisi: t1 - t0, rech: t2 - t1, razbor: t3 - t2 } }, null, 2), { mode: 0o600 })
    const L: string[] = [`## @${s.nik}`, `ситуация ${f.situaciya}, постов ${f.postov}, источник ${f.istochnik}, надписей ${Object.keys(nadpisi).length}, речь ${Object.keys(rech).length ? 'да' : 'нет'}; время: надписи ${Math.round((t1 - t0) / 1000)} с, речь ${Math.round((t2 - t1) / 1000)} с, разбор ${Math.round((t3 - t2) / 1000)} с`]
    L.push(`**О чем:** ${r.oChem}`, `**Группы:** ${r.gruppy.join(', ')} · **обращение** ${r.obrashchenie} · **мат** ${r.mat}`, `**Манера:** ${r.manera}`)
    L.push(`**Начала:** ${Object.entries(r.nachala).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ')}`)
    L.push(`**Главный блок:** ${r.glavnoe}`)
    if (r.geroy) L.push(r.geroy.srabotal ? `### Сработало (${r.geroy.skolko}) [${r.geroy.kod}]` : `### Самый живой пост [${r.geroy.kod}]`, `Начало: «${r.geroy.nachalo}»`, ...r.geroy.kakUstroen.map(x => `- ${x}`), `Почему: ${r.geroy.pochemu}`, `**Такой же на тему «${r.geroy.novayaTema}»:**`, '```', r.geroy.chernovik, '```')
    if (r.hitNePoTeme) L.push(`Хит не по теме [${r.hitNePoTeme.kod}]: ${r.hitNePoTeme.chto} (${r.hitNePoTeme.skolko})`)
    if (r.novoeNachalo) L.push(`### Новое начало [${r.novoeNachalo.kod}]`, `было: ${r.novoeNachalo.bylo}`, `стало: ${r.novoeNachalo.stalo}`)
    if (r.rubrika) L.push(`### Рубрика «${r.rubrika.nazvanie}» (${r.rubrika.kody.length}): следующий выпуск: ${r.rubrika.sleduyushiy}`)
    L.push('### Наблюдения', ...r.nablyudeniya.map(n => `- ${n.tekst} [${n.kody.join(', ')}]`), `**Шаг:** ${r.shag}`)
    if (r.pometki.length) L.push(`_пометки кода: ${r.pometki.join('; ')}_`)
    svodka.push(L.join('\n') + '\n')
    writeFileSync(join(OUT!, 'SVODKA.md'), svodka.join('\n'), { mode: 0o600 })
  }
  writeFileSync(join(OUT!, 'SVODKA.md'), svodka.join('\n'), { mode: 0o600 })
}
main().catch(e => { console.error(e?.code || e?.message || e); process.exit(1) })
