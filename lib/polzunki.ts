// Ползунки экрана «Голос» (решение Арины 16.12): три шкалы по три положения вместо пяти плашек манеры.
// Сдвиг пишет tone_* своей шкалы и ее манеру: по манере подбираются живые образцы, а знакомство по-прежнему спрашивает манеру.
// Чужие шкалы не трогаем (ревью 16.12: один сдвиг стирал выбор из знакомства и превращал «скорее прямо» в «очень прямо»).
import { toneAxisState, toneStep, type ToneAxis } from './generation/tone'
import { MANERA_MAX, maneraIz } from './manera'

export type Os = 'rezko' | 'yumor' | 'spec'
export type Polozhenie = Record<Os, 0 | 1 | 2> // 0 левый край, 1 середина, 2 правый
export type Ton = Record<ToneAxis, number> & { manera: string[] }
// znach: что пишем в колонку для трех положений (высокое tone_cautious это бережно, tone_serious серьезно, tone_formal сдержанно)
const OSI: Record<Os, { kol: ToneAxis; znach: [number, number, number]; manera: [string | null, null, string | null] }> = {
  rezko: { kol: 'tone_cautious', znach: [79, 50, 7], manera: ['berezhno', null, 'pryamo'] },
  yumor: { kol: 'tone_serious', znach: [79, 50, 7], manera: [null, null, 'ironiya'] },
  spec: { kol: 'tone_formal', znach: [7, 50, 79], manera: ['posvoyski', null, 'obyasnyayu'] },
}
const VSE: Os[] = ['rezko', 'yumor', 'spec']

export const tonIz = (p: any): Ton => ({ tone_cautious: p?.tone_cautious ?? 50, tone_serious: p?.tone_serious ?? 50, tone_formal: p?.tone_formal ?? 50, manera: maneraIz(p?.manera) })

const storonaTona = (o: Os, p: any): 0 | 1 | 2 => { const s = toneStep(p?.[OSI[o].kol]); return s === 0 ? 1 : (s < 0) === (OSI[o].znach[0] < 50) ? 0 : 2 }
// где стоит ползунок: по своей колонке, а если она посередине, по манере из знакомства. Обе манеры одной шкалы сразу это середина
export function polozhenieIz(p: any): Polozhenie {
  const man = maneraIz(p?.manera)
  const odno = (o: Os): 0 | 1 | 2 => {
    const t = storonaTona(o, p), [l, , r] = OSI[o].manera, el = !!l && man.includes(l), er = !!r && man.includes(r)
    return t !== 1 ? t : el === er ? 1 : el ? 0 : 2
  }
  return { rezko: odno('rezko'), yumor: odno('yumor'), spec: odno('spec') }
}

// сдвиг одной шкалы: остальные колонки и манеры как были
export function sdvinut(p: Ton, o: Os, v: 0 | 1 | 2): Ton {
  const svoi = OSI[o].manera, nov = svoi[v]
  const next: Ton = { ...p, [OSI[o].kol]: OSI[o].znach[v], manera: [...p.manera.filter(m => !svoi.includes(m)), ...(nov ? [nov] : [])] }
  // в базе манер не больше двух: лишней уступает шкала «подруга / специалист», а ее выбор остается в своей колонке
  while (next.manera.length > MANERA_MAX) {
    const q = [...VSE].reverse().find(x => next.manera.some(m => OSI[x].manera.includes(m)))!
    const pol = polozhenieIz(next)[q]
    next.manera = next.manera.filter(m => !OSI[q].manera.includes(m))
    if (toneStep(next[OSI[q].kol]) === 0) next[OSI[q].kol] = OSI[q].znach[pol]
  }
  return next
}

// для задания: манеры без тех, что спорят со сдвинутым ползунком, и слова тона только там, где манера этого еще не сказала
export function tonDlyaZadaniya(p: any): { manera: string[]; ton: string } {
  const vse = maneraIz(p?.manera)
  const manera = vse.filter(m => !VSE.some(o => { const t = storonaTona(o, p), i = OSI[o].manera.indexOf(m); return t !== 1 && i >= 0 && i !== t }))
  const slova = (['spec', 'yumor', 'rezko'] as Os[]).flatMap(o => {
    const t = storonaTona(o, p), m = OSI[o].manera[t]
    if (t === 1 || (m && manera.includes(m))) return []
    const w = toneAxisState(OSI[o].kol, p).word
    // «Как специалист» это объяснять, мату оно не мешает: сдержанность мат гасит, а объяснение остается
    return [o === 'spec' && t === 2 ? 'объясняя простыми словами, почему так бывает' : '', w].filter(Boolean)
  })
  return { manera, ton: slova.join('; ') }
}
