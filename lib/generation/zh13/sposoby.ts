// Опыт g19 (15.12): шесть способов, что текст делает с мыслью. По разбору 14.12 (6 рилсов, 19 роликов одного автора) и 67 живым
// «мыслям в камеру»: живые то объясняют, то снимают вину, то спорят, то рассказывают про другого; наша «мысль» в 20 случаях
// из 24 начиналась сценкой про «ты» и дальше перечисляла, что станет со сном и вниманием. Способ зависит от темы и чередуется
// (решение Арины 14.12 «это можно на разные темы разделить»). В задание идет одна строка, без живых фраз: примеры
// превращаются в шаблон. Своя мысль автора и тексты о смерти без способа: там главное уже задано.
import { seedIz } from '@/lib/seed'
import { GRUPPY, OBSHAYA } from '@/lib/anketa'

export type Sposob = 'obyasnit' | 'vina' | 'spor' | 'drugoy' | 'krug' | 'uznat'
// tretye: почти весь текст о человеке в третьем лице, «ты/вы» только там, где сказано
export const SPOSOBY: Record<Sposob, { imya: string; stroka: string; tretye?: boolean }> = {
  obyasnit: { imya: 'Объясняет, почему так', stroka: 'Этот текст объясняет человеку, почему с ним так. Выбери одну причину, до которой он сам не додумался, и скажи ее простыми словами, уверенно; с нее и начни. Жизненный пример один и короткий. После текста человек думает: так вот почему.' },
  vina: { imya: 'Снимает вину', stroka: 'Этот текст снимает с человека вину: он ругает себя за это, а ты как психолог объясняешь, почему зря. Начни сразу с того, чего он не обязан или что с ним на самом деле происходит. Твердо, без утешений и открыточных слов.' },
  spor: { imya: 'Спорит с тем, что все повторяют', stroka: 'Этот текст спорит с тем, что про это все повторяют. Возьми одну расхожую фразу или убеждение, которое человек слышал сто раз, скажи прямо, что в нем неправда и кому от него хуже, и что есть на самом деле. С самой фразы или с несогласия и начни.' },
  drugoy: { imya: 'Рассказывает про другого', tretye: true, stroka: 'Этот текст рассказывает про другого: про того, кто рядом со зрителем. Говори о нем в третьем лице: что он делает, что у него в это время внутри и чего он сам про себя не видит. Диагнозов не ставь. К зрителю обратись только в конце: что из этого следует для него.' },
  krug: { imya: 'Показывает круг', tretye: true, stroka: 'Этот текст показывает, как это ходит по кругу: с чего начинается, что человек делает, чем кончается и почему все начинается снова. Веди по шагам одного придуманного героя с именем, в третьем лице, и дай понять, что он придуман («допустим, есть...» или по-своему). Последняя фраза возвращает героя туда, откуда все началось; перед ней одной фразой видно место, где круг можно разорвать.' },
  uznat: { imya: 'Узнает в сценке', stroka: 'Этот текст узнает человека: одна ситуация из его жизни, рассказанная так точно, что он смеется или замирает, и одна мысль психолога о том, что в ней происходит.' },
}

// какие способы теме идут лучше всего (выбор «другого» способа) и какие ей нельзя совсем
const PO_GRUPPE: Record<string, Sposob[]> = {
  trevoga: ['obyasnit', 'krug', 'uznat'], samoocenka: ['vina', 'spor', 'obyasnit'], otnosheniya: ['drugoy', 'krug', 'obyasnit'],
  travma: ['drugoy', 'obyasnit', 'vina'], roditeli: ['obyasnit', 'spor', 'drugoy'], deti: ['drugoy', 'vina', 'obyasnit'],
  rabota: ['krug', 'spor', 'uznat'], telo: ['vina', 'krug', 'obyasnit'], obshie: ['obyasnit', 'vina', 'uznat'],
}
const PO_TEME: Record<string, Sposob[]> = {
  '«Сама притянула»': ['spor', 'vina'], 'Утрата и горе': ['vina', 'obyasnit'], 'Расставание и тоска по бывшему': ['obyasnit', 'vina', 'krug'],
  'Депрессия и апатия': ['obyasnit', 'vina'], 'Тяжелое детство во взрослой жизни': ['obyasnit', 'vina'], 'Стареющие родители и уход за ними': ['vina', 'obyasnit'],
  'Границы и «нет»': ['spor', 'uznat', 'drugoy'], 'Вина после «нет»': ['uznat', 'vina', 'krug'], 'Неумение отдыхать и вина за отдых': ['vina', 'spor', 'uznat'],
  'Как идет терапия': ['obyasnit', 'spor'], 'Что не заменит терапию': ['spor', 'obyasnit'], 'Первая встреча с психологом': ['obyasnit', 'vina'],
}
// тема важнее манеры: про горе не спорит и прямой психолог, насилие не рассказываем смешной сценкой, в темах о самой терапии
// некому быть «другим рядом» и нечему ходить по кругу
const NELZYA_GRUPPE: Record<string, Sposob[]> = { travma: ['uznat'] }
const TERAPIYA: Sposob[] = ['drugoy', 'krug']
const NELZYA_TEME: Record<string, Sposob[]> = {
  'Утрата и горе': ['spor', 'krug', 'uznat', 'drugoy'], 'Депрессия и апатия': ['spor', 'uznat'], 'Тяжелое детство во взрослой жизни': ['uznat'],
  'Стареющие родители и уход за ними': ['spor', 'uznat'], 'Как идет терапия': TERAPIYA, 'Что не заменит терапию': TERAPIYA,
  'Первая встреча с психологом': TERAPIYA, 'Знакомство с психологом': TERAPIYA, 'Юмор про терапию': TERAPIYA,
}
const VSE_GRUPPY = [...GRUPPY, OBSHAYA]
const gruppa = (tema: string) => VSE_GRUPPY.find(x => x.temy.some(t => t.tema === tema))?.kod || ''
export const sposobyTemy = (tema: string): Sposob[] => PO_TEME[tema] || PO_GRUPPE[gruppa(tema)] || PO_GRUPPE.obshie
export const nelzyaTeme = (tema: string): Sposob[] => NELZYA_TEME[tema] || NELZYA_GRUPPE[gruppa(tema)] || []

// Свои способы психолога (Арина 15.12: «у всех всегда разное тоже может не зайти психологу»): живые авторы держатся одного-двух
// способов, по ним их и узнают. Начало по манере из знакомства, дальше по его реакциям. Соответствие составлено по смыслу
const PO_MANERE: Record<string, Sposob[]> = {
  pryamo: ['spor', 'drugoy'], berezhno: ['vina', 'obyasnit'], ironiya: ['uznat', 'spor'], obyasnyayu: ['obyasnit', 'krug'], posvoyski: ['uznat', 'vina'],
}
const BEZ_MANERY: Sposob[] = ['obyasnit', 'uznat']
const VSE = Object.keys(SPOSOBY) as Sposob[]

// что заходит (как lichnyeFormaty в smes.ts): опубликовал, в избранном, «Да, это я» по 2, скопировал 1, «Не совсем» минус 2
export type SignalSposoba = { sposob?: string | null; opublikovan?: boolean; izbrannoe?: boolean; skopirovan?: boolean; verdict?: unknown; reasons?: unknown }
export function lichnyeSposoby(rows: SignalSposoba[]): Partial<Record<Sposob, number>> {
  const o: Partial<Record<Sposob, number>> = {}
  for (const r of rows) {
    const k = r.sposob as Sposob
    if (!k || !SPOSOBY[k]) continue
    const neTema = Array.isArray(r.reasons) && r.reasons.includes('не та тема')
    const b = (r.opublikovan ? 2 : r.skopirovan ? 1 : 0) + (r.izbrannoe ? 2 : 0) + (r.verdict === 'mine' ? 2 : 0) + (r.verdict === 'not_like' && !neTema ? -2 : 0)
    if (b) o[k] = (o[k] || 0) + b
  }
  return o
}
// «Не совсем» дважды без единого плюса: способ этому психологу не даем (тот же порог, что у форматов)
const NE_ZAHODIT = -4
export function svoiSposoby(manera: string[] = [], lichno: Partial<Record<Sposob, number>> = {}): Sposob[] {
  const spiski = manera.map(m => PO_MANERE[m]).filter(Boolean)
  // две манеры: первые способы обеих впереди
  const nachalo = spiski.length ? [...new Set([...spiski.map(x => x[0]), ...spiski.map(x => x[1])])].slice(0, 2) : BEZ_MANERY
  // способ из знакомства весит как две удачных публикации: одна чужая удача его не сдвигает, а устойчивая сдвигает
  const ves = (k: Sposob) => (nachalo.includes(k) ? 4 - nachalo.indexOf(k) * 0.5 : 0) + (lichno[k] || 0)
  return VSE.filter(k => (lichno[k] || 0) > NE_ZAHODIT).sort((a, b) => ves(b) - ves(a)).slice(0, 2)
}

// Какой способ сейчас: два или три текста подряд своими способами, потом один другой (примерно 7 из 10 свои). Нельзя теме:
// не берем никогда. Внутри группы берем тот, которым эта тема давно не писалась, и по возможности не как в прошлом тексте
export function vybratSposob(tema: string | null, userId: string, proshlye: { tema?: string | null; sposob?: string | null }[],
  o: { manera?: string[]; lichno?: Partial<Record<Sposob, number>> } = {}): Sposob | null {
  if (!tema) return null
  const lichno = o.lichno || {}
  const nelzya = nelzyaTeme(tema)
  const mozhno = VSE.filter(k => !nelzya.includes(k))
  const godny = mozhno.filter(k => (lichno[k] || 0) > NE_ZAHODIT)
  const svoi = svoiSposoby(o.manera, lichno)
  const byli = proshlye.filter(p => p.sposob).map(p => ({ tema: p.tema, sposob: p.sposob as Sposob }))
  const k = byli.findIndex(p => !svoi.includes(p.sposob))
  const podryad = k < 0 ? byli.length : k
  const predel = seedIz(`dr|${userId}|${k < 0 ? '' : byli[k].tema}`) % 3 ? 2 : 3
  const moi = godny.filter(x => svoi.includes(x)), drugie = godny.filter(x => !svoi.includes(x))
  const luchshie = sposobyTemy(tema)
  // «другой» сначала из тех, что теме идут; нет таких, любой разрешенный
  const drugieTeme = drugie.filter(x => luchshie.includes(x))
  const nabor = podryad >= predel ? [drugieTeme, drugie, moi] : [moi, drugieTeme, drugie]
  const iz = nabor.find(x => x.length) || mozhno
  const naTeme = byli.filter(p => p.tema === tema).map(p => p.sposob)
  const davno = (x: Sposob) => { const i = naTeme.indexOf(x); return i < 0 ? 999 : i }
  const s = seedIz(`sp|${userId}|${tema}`) % iz.length
  return [...iz.slice(s), ...iz.slice(0, s)].sort((a, b) => Number(a === byli[0]?.sposob) - Number(b === byli[0]?.sposob) || davno(b) - davno(a))[0] || null
}
