// Опыт «как у Арины» для «Просто мысль в камеру» (13.12). Арина написала в ChatGPT коротко и прямо: тема, тон, мат,
// «чтобы остановить зрителя в инсте», потом две просьбы «проверь ИИ-маркеры и кальки и убери» и «убери ИИ-маркеры и
// кальки». Вышло живее нашего длинного задания. Здесь то же: короткое задание (тон, ты/вы, род, мат, настоящая
// ситуация из g17, 2 живых образца «мысли» только для слуха) и две правки целиком. Отдельный скрипт, генератор не трогает.
// Запуск: ZH13_OPYT=g15,g16,g17 npx tsx scripts/zh18-korotko.ts --yes [--n=5]
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { callModel } from '../lib/generation/ai'
import { g17Situacii } from '../lib/generation/zh13/g15'
import { seedIz } from '../lib/seed'

const argv = process.argv.slice(2)
const flag = (n: string) => (argv.find(a => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
const OUT = join(process.cwd(), '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15', flag('papka') || 'K18a')
const PSI: Record<string, { imya: string; rod: 'm' | 'f'; ty: boolean; ton: string; mat: string }> = {
  olga: { imya: 'Ольга', rod: 'f', ty: true, ton: 'прямо, без сюсюканья', mat: 'с матом: матерись там, где надо, как в жизни' },
  marina: { imya: 'Марина', rod: 'f', ty: false, ton: 'бережно, по-доброму, но уверенно', mat: 'без мата' },
  dmitriy: { imya: 'Дмитрий', rod: 'm', ty: true, ton: 'с иронией, по-свойски', mat: 'иногда крепкое слово, мат со звездочкой в середине' },
}
const TEMY: [string, string][] = [['Выгорание', 'olga'], ['Тревога и накручивание', 'marina'], ['Вина после «нет»', 'dmitriy'], ['Тревожная привязанность', 'olga'], ['Мамы и взрослые дочери', 'marina'], ['Перфекционизм', 'dmitriy'], ['Неумение отдыхать и вина за отдых', 'olga'], ['Ревность', 'marina'], ['Одиночество без пары', 'dmitriy'], ['Свекровь и родня', 'olga']]
const ZHIVYE: { id: string; tekst: string }[] = JSON.parse(readFileSync(join(process.argv[1], '..', '..', '_знания', 'мозг-генератора', 'zh13-prod', 'opyt15', 'mysl-zhivye.json'), 'utf8'))
  .filter((o: any) => !/хуй|пизд|еба|бля|нарцисс|клубник|Меня зовут/i.test(o.tekst) && o.tekst.split(/\s+/).length >= 120 && o.tekst.split(/\s+/).length <= 260)

async function main() {
  if (!argv.includes('--yes')) { console.log('Без --yes ничего не вызываю. На текст три вызова, около 2-3 ₽.'); return }
  mkdirSync(OUT, { recursive: true })
  const n = Number(flag('n')) || 5
  // продолжение: уже готовые темы не пишем заново (деньги)
  let out: any[] = []
  try { out = JSON.parse(readFileSync(join(OUT, 'rezultaty.json'), 'utf8')) } catch {}
  for (const [tema, u] of TEMY.slice(0, n)) {
    if (out.some(x => x.key === `mysl:${tema}:${u}`)) continue
    const p = PSI[u]
    const sit = g17Situacii(tema, u, [], 'mysl')[0] || ''
    const s = seedIz(`k18|${tema}|${u}`)
    const obr = [ZHIVYE[(s >>> 0) % ZHIVYE.length], ZHIVYE[(s >>> 3) % ZHIVYE.length]].filter((x, i, a) => a.indexOf(x) === i)
    const system = 'Ты психолог и ведешь свой блог в Instagram.'
    const user = [
      `Русский монолог психолога для рилса «мысль в камеру» на тему: ${tema}.`,
      `Тон ${p.ton}, ${p.ty ? 'на ты' : 'на вы'}, о себе в ${p.rod === 'm' ? 'мужском' : 'женском'} роде, ${p.mat}. Чтобы остановить зрителя в Instagram с первой фразы.`,
      sit ? `Опирайся на настоящую жизнь, вот как это описал живой человек: «${sit}».` : '',
      `Так звучат живые психологи, только чтобы услышать речь, их слова не бери:\n${obr.map(o => `<образец>\n${o.tekst}\n</образец>`).join('\n')}`,
      'Около 90 секунд речи. Только текст речи, без заголовков и пометок. Без длинных тире.',
    ].filter(Boolean).join('\n\n')
    const v1 = await callModel({ system, user, writer: true, effort: 'low', maxTokens: 1500, timeoutMs: 90000, operation: 'opyt_k18', knownNames: [] })
    const v2 = await callModel({ system, user: `${user}\n\nТвой текст:\n${v1}\n\nПроверь текст на ИИ-маркеры и кальки и убери. Верни только исправленный текст.`, writer: true, effort: 'low', maxTokens: 1500, timeoutMs: 90000, operation: 'opyt_k18', knownNames: [] })
    const v3 = await callModel({ system, user: `Вот текст:\n${v2}\n\nУбери ИИ-маркеры и кальки. Верни только исправленный текст.`, writer: true, effort: 'low', maxTokens: 1500, timeoutMs: 90000, operation: 'opyt_k18', knownNames: [] })
    out.push({ key: `mysl:${tema}:${u}`, tema, u, situaciya: sit, obrazcy: obr.map(o => o.id), v1, v2, glavnoe: v3 })
    writeFileSync(join(OUT, 'rezultaty.json'), JSON.stringify(out, null, 1))
    console.log(`${tema}:${u}: готово`)
  }
}
main()
