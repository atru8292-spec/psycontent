// Три устройства задания для «Просто мысль в камеру» (13.12, Арина: «проверь варианты ради исследования»).
// 1: дословно как Арина в ChatGPT, 5 шагов подряд (пять вызовов), без образцов и ситуации.
// 2: профессиональное, 3 шага: написать (с ситуацией, образцами, мнением специалиста) / «досмотрел до конца» / «убери ИИ-маркеры».
// 3: все из варианта 2 одним заданием.
// Ответ у всех только текст речи, «ё» и тире убирает код одинаково. Генератор сайта не трогает.
// Запуск: ZH13_OPYT=g15,g16,g17 npx tsx scripts/zh18-varianty.ts --yes [--n=5]
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { callModel } from '../lib/generation/ai'
import { g17Situacii } from '../lib/generation/zh13/g15'
import { seedIz } from '../lib/seed'

const argv = process.argv.slice(2)
const flag = (n: string) => (argv.find(a => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
const OP = join(process.cwd(), '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15')
const OUT = join(OP, flag('papka') || 'V18')
const PSI: Record<string, { rod: 'm' | 'f'; ty: boolean; ton: string; tonKorotko: string; mat: string; matKorotko: string }> = {
  olga: { rod: 'f', ty: true, ton: 'прямо, без сюсюканья', tonKorotko: 'прямой', mat: 'матерись там, где надо, как в жизни, хотя бы одно-два матерных слова, не через слово', matKorotko: 'с матом' },
  marina: { rod: 'f', ty: false, ton: 'бережно, по-доброму, но уверенно', tonKorotko: 'бережный', mat: 'без мата', matKorotko: 'без мата' },
  dmitriy: { rod: 'm', ty: true, ton: 'с иронией, по-свойски', tonKorotko: 'с иронией', mat: 'иногда крепкое слово, мат со звездочкой в середине', matKorotko: 'иногда с матом' },
}
const TEMY: [string, string][] = [['Выгорание', 'olga'], ['Тревога и накручивание', 'marina'], ['Вина после «нет»', 'dmitriy'], ['Тревожная привязанность', 'olga'], ['Мамы и взрослые дочери', 'marina']]
const ZHIVYE: { id: string; tekst: string }[] = JSON.parse(readFileSync(join(OP, 'mysl-zhivye.json'), 'utf8'))
  .filter((o: any) => !/хуй|пизд|еба|бля|нарцисс|клубник|Меня зовут/i.test(o.tekst) && o.tekst.split(/\s+/).length >= 120 && o.tekst.split(/\s+/).length <= 260)
const chist = (t: string) => t.replace(/ё/g, 'е').replace(/Ё/g, 'Е').replace(/\s+[—–]\s+/g, ', ').replace(/[—–]/g, '-').replace(/\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim()
const SYS = 'Ты психолог и ведешь свой блог в Instagram.'
const VERNI = 'Верни только текст речи, без заголовков и пояснений.'
const vyzov = (user: string) => callModel({ system: SYS, user, writer: true, effort: 'low', maxTokens: 2000, timeoutMs: 90000, operation: 'opyt_v18', knownNames: [] })
const DOSMOTR = 'Сделай так, чтобы зритель досмотрел до конца и ему очень понравилось: начало, после которого невозможно пролистать, нарастание, и ближе к концу одна фраза, которую хочется отправить другу. Голос оставь профессиональным: психолог, а не блогер-мотиватор, без лозунгов и пафоса. Советов не больше одного.'
const CHISTKA = 'Проверь текст на ИИ-маркеры и кальки и убери. Например: подводки-лекции («Есть один важный момент», «Давай проясним», «Запомни одну вещь»), три фразы подряд с одного начала, уравновешенные пары «конечно... но и...», мораль отдельной строкой в конце, «не X, а Y». Новых фактов о психологе и клиентах не добавляй.'

async function main() {
  if (!argv.includes('--yes')) { console.log('Без --yes ничего не вызываю. Около 45 вызовов, около 36 ₽.'); return }
  mkdirSync(OUT, { recursive: true })
  let out: any[] = []
  try { out = JSON.parse(readFileSync(join(OUT, 'rezultaty.json'), 'utf8')) } catch {}
  const sohranit = () => writeFileSync(join(OUT, 'rezultaty.json'), JSON.stringify(out, null, 1))
  for (const [tema, u] of TEMY.slice(0, Number(flag('n')) || 5)) {
    const p = PSI[u]
    const has = (v: number) => out.some(x => x.tema === tema && x.v === v)
    // 1. дословно как у Арины, 5 шагов
    if (!has(1)) {
      let t = await vyzov(`Русский текст психолога для рилса «мысль в камеру» на тему ${tema}, тон ${p.tonKorotko}, ${p.ty ? 'на ты' : 'на вы'}, ${p.matKorotko}, и чтобы остановить зрителя в инсте. ${VERNI}`)
      for (const shag of ['ИИ-маркеры все проверь, и кальки, и убери.', 'Убери ИИ-маркеры и кальки.', 'Добавь мнение психолога, экспертное.', 'Чтобы зритель досмотрел до конца и ему очень понравилось.']) t = await vyzov(`Вот текст:\n${t}\n\n${shag} ${VERNI}`)
      out.push({ tema, u, v: 1, tekst: chist(t) }); sohranit()
    }
    // общее для 2 и 3
    const sit = g17Situacii(tema, u, [], 'mysl')[0] || ''
    const s = seedIz(`v18|${tema}|${u}`)
    const obr = [ZHIVYE[(s >>> 0) % ZHIVYE.length], ZHIVYE[(s >>> 3) % ZHIVYE.length]].filter((x, i, a) => x && a.indexOf(x) === i)
    const zadanie = [
      `Русский монолог психолога для рилса «мысль в камеру» на тему: ${tema}.`,
      `Тон ${p.ton}, ${p.ty ? 'на ты' : 'на вы'}, о себе в ${p.rod === 'm' ? 'мужском' : 'женском'} роде, ${p.mat}. Чтобы остановить зрителя в Instagram с первой фразы. Ты психолог-профессионал: говоришь живо и прямо, но по делу, как специалист, а не как блогер-мотиватор, без лозунгов, пафоса и крика.`,
      sit ? `Опирайся на настоящую жизнь, вот как это описал живой человек: «${sit}».` : '',
      obr.length ? `Так звучат живые психологи, только чтобы услышать речь, их слова не бери:\n${obr.map(o => `<образец>\n${o.tekst}\n</образец>`).join('\n')}` : '',
      'Добавь мнение психолога, экспертное: что с человеком от этого происходит со временем, уверенно, внутри истории, а не лекцией. Факты своей жизни и случаи клиентов не придумывай. Советов не больше одного. Около 90 секунд речи, это примерно 200 слов.',
    ].filter(Boolean).join('\n\n')
    // 2. профессиональное, 3 шага
    if (!has(2)) {
      let t = await vyzov(`${zadanie}\n\n${VERNI}`)
      t = await vyzov(`Вот текст:\n${t}\n\n${DOSMOTR} ${VERNI}`)
      t = await vyzov(`Вот текст:\n${t}\n\n${CHISTKA} ${VERNI}`)
      out.push({ tema, u, v: 2, situaciya: sit, tekst: chist(t) }); sohranit()
    }
    // 3. одним заданием
    if (!has(3)) {
      const t = await vyzov(`${zadanie}\n\n${DOSMOTR}\n\nПеред ответом сам проверь текст и убери ИИ-маркеры и кальки: подводки-лекции, три фразы подряд с одного начала, «конечно... но и...», мораль в конце, «не X, а Y». ${VERNI}`)
      out.push({ tema, u, v: 3, situaciya: sit, tekst: chist(t) }); sohranit()
    }
    console.log(`${tema}: готово`)
  }
}
main()
