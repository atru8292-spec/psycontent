// opyt15 (10.12, Арина: «нам не робот нужен, а нормальный генератор»): новые писатели рядом со старым, без базы и без
// изменений на сайте. А: прод zh13 (scripts/zh13-progon.ts --nabor=opyt15). Б: короткое задание, одно правило про живой
// разговорный язык, те же живые образцы, что получил А, без строк ситуаций, без пар «было / живо», без запретов на слова
// и без переписи после текста. В: то же, что Б, плюс одна настоящая привычка людей из банка (--banka=файл.json) как
// подсказка, откуда взять жизнь. Сравнение вслепую потом (scripts/zh15-stranica.py).
//   OPENAI_API_KEY=... npx tsx scripts/zh15-opyt.ts --pisatel=B --stop=20 --yes
//   ... --pisatel=V --banka=путь.json
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { callModel } from '../lib/generation/ai'
import { formatPo } from '../lib/generation/zh13/formaty'
import { VYVOD, matStroka, podachaStroka } from '../lib/generation/zh13/prompt'
import { avtorIz } from '../lib/generation/zh13/pishi'
import { razobrat } from '../lib/generation/zh13/razbor'
import { kirillica } from '../lib/generation/zh13/tekst'
import { MODEL_PRICES, USD_TO_RUB_DRAFT } from '../lib/energy'
import D from '../lib/generation/zh13/dannye.json'

const argv = process.argv.slice(2)
const flag = (n: string) => (argv.find(a => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
const PIS = (flag('pisatel') || 'B').toUpperCase()
const ROOT = join(process.cwd(), '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15')
const DIR = join(ROOT, PIS)
const USAGE = join(DIR, 'usage.jsonl')
const STOP = Number(flag('stop')) || 20

// те же профили, что в scripts/zh13-progon.ts (PROFILI): три психолога разного тона
const PROFILI: Record<string, any> = {
  pryamo: { full_name: 'Ольга', author_gender: 'female', reader_address: 'ty', profanity: 'free', manera: ['pryamo'], approaches: ['КПТ'],
    klienty: { groups: ['otnosheniya', 'rabota', 'trevoga'], age: ['25-45'], gender: 'В основном женщины', format: ['Онлайн'] },
    tone_verbal: 'Смотри, давай честно. Ты опять тащишь все на себе и ждешь, что кто-то заметит. Никто не заметит, пока сама не скажешь.' },
  berezhno: { full_name: 'Марина', author_gender: 'female', reader_address: 'vy', profanity: 'no', manera: ['berezhno'], approaches: ['Гештальт'],
    klienty: { groups: ['roditeli', 'samoocenka'], age: ['25-45', '45+'], gender: 'Все', format: ['Онлайн'] },
    tone_verbal: 'Я слышу, как вам сейчас тяжело. Давайте не будем торопиться. Расскажите, что для вас сейчас самое трудное.' },
  ironiya: { full_name: 'Дмитрий', author_gender: 'male', reader_address: 'ty', profanity: 'light', manera: ['ironiya', 'posvoyski'], approaches: ['КПТ', 'Схема-терапия'],
    klienty: { groups: ['otnosheniya', 'samoocenka'], age: ['25-45'], gender: 'Все', format: ['Онлайн'] },
    tone_verbal: 'Ну классика. Сначала всех спас, потом лежишь и ненавидишь мир. Я сам так умею, кстати.' },
}
const PROF_U: Record<string, string> = { olga: 'pryamo', marina: 'berezhno', dmitriy: 'ironiya' }

const obrazec = (id: string) => (D as any).obrazcy.find((x: any) => x.id === id)
const kusokPo = (vid: string, id: string) => ((D as any).kuski[vid] || []).find((x: any) => x.id === id)?.tekst || ''

// одно правило про язык (Арина 10.12: «правилом написать, чтобы писал живой разговорный язык»), без списков запретов
const KAK_PISAT = (rod: 'm' | 'f', vy: boolean) => [
  // Арина 10.12: «пиши русским языком без кальки, как говорят настоящие люди» («Я совсем пустая пришла»)
  `Пиши живым русским языком, как говорят настоящие люди в России, без калек с английского: человек приходит не «пустой», а «никакой», и не «проживает эмоции», а злится, ревет, психует. Пиши так, как ${rod === 'm' ? 'сказал' : 'сказала'} бы это вслух знакомому человеку: обычными словами, полными фразами. Длинная фраза через запятые, рядом короткая, как в живой речи. Если в тексте говорит человек, он говорит как в жизни, а не как в книге, и не выдает красивых выводов. Не украшай: без метафор ради красоты, без остроумной фразы под конец, без афоризмов и морали. Если фразу никто не скажет вслух, скажи проще.`,
  `Возьми одну обычную ситуацию, которую узнает почти каждый твой зритель, с конкретными деталями: что человек делает, что говорит, что думает. Она может быть из любой части жизни: дом, близкие, друзья, телефон, деньги, тело, работа.`,
  `Главное: зритель должен подумать «блин, это же я» и понять про себя то, чего раньше не понимал.`,
].join('\n')

function zadanie(a: ReturnType<typeof avtorIz>, kod: string, tema: string, obrazcyIds: string[], kusokId: string, privychka: string | null) {
  const f = formatPo(kod)!
  const mn = f.vid === 'reels' ? 'рилсы' : f.vid === 'carousel' ? 'карусели' : 'посты'
  const odin = f.vid === 'reels' ? 'рилс' : f.vid === 'carousel' ? 'карусель' : 'пост'
  const obr = obrazcyIds.map(obrazec).filter(Boolean).map((x: any, i: number) => `<Образец ${i + 1}>\n${x.tekst}\n</Образец ${i + 1}>`).join('\n\n')
  const kusok = kusokPo(f.vid, kusokId)
  const sek = f.dlina
  const dlina = f.vid === 'reels' && sek ? ` Длина: около ${sek} секунд, это примерно ${Math.round(sek * 2.2)} слов речи.` : f.vid === 'post' ? ' Длина: 80-150 слов.' : ''
  const kto = [a.gruppy.length ? `с чем работаешь: ${a.gruppy.join(', ')}` : '', a.gender ? `клиенты: ${a.gender.toLowerCase()}` : ''].filter(Boolean).join('; ')
  const podpis = f.vid === 'reels' ? 'Подпись под роликом: 2-5 фраз, говорит со зрителем и дает то, чего в ролике нет.' : ''
  const user = [
    `Вот как такие ${mn} делают живые психологи. Посмотри, как они звучат.`,
    obr,
    kusok ? `И еще кусок живой речи, просто послушать, как звучит:\n<кусок>\n${kusok}\n</кусок>` : '',
    `Сделай свой ${odin}. Вид: «${f.imya}»: ${f.korotko}. Тема: ${tema.replace(/[«»]/g, '')}.${dlina}`,
    privychka ? `Подсказка из жизни. Вот что люди сами пишут о себе в интернете: «${privychka}». Можешь взять это как ситуацию или найти свою такую же точную. Слова не копируй.` : '',
    `Кто ты: психолог, ${a.rod === 'm' ? 'мужчина' : 'женщина'}${kto ? `; ${kto}` : ''}. Как ты говоришь: ${a.golos}. ${podachaStroka(a.manera)} К зрителю ${a.vy ? 'на «вы»' : 'на «ты»'}. ${matStroka(a)}`,
    `Как писать.\n${KAK_PISAT(a.rod, a.vy)}`,
    podpis,
    'Нельзя: ставить диагнозы, обещать вылечить, выдумывать исследования и цифры, выдумывать факты своей жизни. Фразы и истории из образцов не бери, все свое. Буква «е» вместо «ё», без длинных тире.',
    VYVOD[f.vyvod],
    // роли сценки (10.12, «Хозяйка» в сценке двух подруг): как подписывают живые
    f.vyvod === 'scenka' ? 'Роли называй так, как в живых сценках: «Я», «Подруга», «Мама», «Муж», «Внутренний голос».' : '',
  ].filter(Boolean).join('\n\n')
  const system = 'Ты психолог и ведешь блог в Инстаграме. Пишешь по-русски так, как говоришь вслух. Ответ: только сам текст в нужном виде, без пояснений.'
  return { f, system, user }
}

const rub = () => !existsSync(USAGE) ? 0 : readFileSync(USAGE, 'utf8').split('\n').filter(Boolean).reduce((s, l) => {
  try {
    const x = JSON.parse(l); const [i, c, o] = (MODEL_PRICES as any)[x.model] || [2, 0.1, 10]
    const cached = x.usage?.prompt_tokens_details?.cached_tokens || 0
    return s + (((x.usage?.prompt_tokens || 0) - cached) * i + cached * c + (x.usage?.completion_tokens || 0) * o) / 1e6 * USD_TO_RUB_DRAFT
  } catch { return s }
}, 0)

async function main() {
  const A = JSON.parse(readFileSync(join(ROOT, 'A', 'rezultaty.json'), 'utf8'))
  const banka: Record<string, string> = PIS === 'V' ? JSON.parse(readFileSync(flag('banka'), 'utf8')) : {}
  mkdirSync(DIR, { recursive: true })
  if (!argv.includes('--yes')) {
    const x = A[0]; const a = avtorIz({ ...PROFILI[PROF_U[x.key.split(':')[2]]], niches: [x.meta.tema] })
    const z = zadanie(a, x.kod, x.meta.tema, x.meta.obrazcy || [], x.meta.kusok || '', banka[x.key] || null)
    console.log(`Без --yes ничего не вызываю. Задание для первого текста:\n\nSYSTEM: ${z.system}\n\n${z.user}`); return
  }
  if (!process.env.OPENAI_API_KEY) throw new Error('нужен ключ')
  process.env.USAGE_LOG_FILE = USAGE
  delete process.env.GENERATION_MODEL; delete process.env.GENERATION_WRITER_MODEL
  const fR = join(DIR, 'rezultaty.json')
  const out: any[] = existsSync(fR) ? JSON.parse(readFileSync(fR, 'utf8')) : []
  for (const x of A) {
    if (!x.meta || out.some(o => o.key === x.key)) continue
    if (rub() >= STOP - 1.5) { console.log(`стоп по лимиту: ${rub().toFixed(2)} ₽`); break }
    const u = x.key.split(':')[2]
    const prof = { ...PROFILI[PROF_U[u]], niches: A.filter((y: any) => y.key.endsWith(`:${u}`)).map((y: any) => y.meta.tema) }
    const a = avtorIz(prof)
    const privychka = PIS === 'V' ? banka[x.key] || null : null
    const z = zadanie(a, x.kod, x.meta.tema, x.meta.obrazcy || [], x.meta.kusok || '', privychka)
    const t0 = Date.now()
    try {
      const syroe = kirillica(await callModel({ system: z.system, user: z.user, effort: 'medium', verbosity: 'medium', maxTokens: 8000, timeoutMs: 150000, writer: true, operation: `opyt15_${PIS}`, knownNames: [prof.full_name] }))
        .replace(/ё/g, 'е').replace(/Ё/g, 'Е').replace(/\s[—–]\s/g, ', ')
      const r = razobrat(syroe, z.f)
      out.push({ key: x.key, kod: x.kod, imya: z.f.imya, vid: z.f.vid, tema: x.meta.tema, privychka, ms: Date.now() - t0, tekst: r.tekst, glavnoe: r.glavnoe, podpis: r.podpis, nadpis: r.nadpis, syroe, prompt: { system: z.system, user: z.user } })
      console.log(`${x.key}: ${Math.round((Date.now() - t0) / 1000)} с; всего ${rub().toFixed(2)} ₽`)
    } catch (e: any) {
      console.log(`${x.key}: ошибка ${String(e?.message || e).slice(0, 160)}`)
    }
    writeFileSync(fR, JSON.stringify(out, null, 1))
  }
  console.log(`готово: ${out.length} текстов; всего ${rub().toFixed(2)} ₽`)
}
main().catch(e => { console.error('ошибка:', String(e?.message || e).slice(0, 300)); process.exit(1) })
