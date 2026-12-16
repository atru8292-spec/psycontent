// Ползунки экрана «Голос» (решение Арины 16.12): три шкалы по три положения вместо пяти плашек манеры.
// Пишут сразу в две стороны: tone_* (их читают все задания словами, lib/generation/tone.ts) и manera (по ней подбираются
// живые образцы и короткие задания). Так у человека один ответ на один вопрос, а знакомство по-прежнему спрашивает манеру.
import { toneStep } from './generation/tone'
import { MANERA_MAX, maneraIz } from './manera'

export type Os = 'rezko' | 'yumor' | 'spec'
export type Polozhenie = Record<Os, 0 | 1 | 2> // 0 левый край, 1 середина, 2 правый
// kol: колонка и значения для трех положений (высокое tone_cautious это бережно, tone_serious серьезно, tone_formal сдержанно)
const OSI: Record<Os, { kol: 'tone_cautious' | 'tone_serious' | 'tone_formal'; znach: [number, number, number]; manera: [string | null, null, string | null] }> = {
  rezko: { kol: 'tone_cautious', znach: [79, 50, 7], manera: ['berezhno', null, 'pryamo'] },
  yumor: { kol: 'tone_serious', znach: [79, 50, 7], manera: [null, null, 'ironiya'] },
  spec: { kol: 'tone_formal', znach: [7, 50, 79], manera: ['posvoyski', null, 'obyasnyayu'] },
}
const VSE: Os[] = ['rezko', 'yumor', 'spec']

// где стоят ползунки: по tone_*; если их не трогали (все посередине), по манере из знакомства
export function polozhenieIz(p: { tone_cautious?: unknown; tone_serious?: unknown; tone_formal?: unknown; manera?: unknown }): Polozhenie {
  const trogali = VSE.some(o => toneStep(p[OSI[o].kol]) !== 0)
  const man = maneraIz(p.manera)
  const odno = (o: Os): 0 | 1 | 2 => {
    const { kol, znach, manera } = OSI[o]
    if (trogali) { const s = toneStep(p[kol]); return s === 0 ? 1 : (s < 0) === (znach[0] < 50) ? 0 : 2 }
    return manera[0] && man.includes(manera[0]) ? 0 : manera[2] && man.includes(manera[2]) ? 2 : 1
  }
  return { rezko: odno('rezko'), yumor: odno('yumor'), spec: odno('spec') }
}

// что записать в профиль. Манеры в базе не больше двух, третья шкала все равно дойдет словами из tone_*.
// «Эмоции» (intensity) с экрана убраны: старый выбор сбрасываем, иначе невидимая настройка спорила бы с ползунком
export function izPolozheniya(x: Polozhenie) {
  return {
    tone_cautious: OSI.rezko.znach[x.rezko], tone_serious: OSI.yumor.znach[x.yumor], tone_formal: OSI.spec.znach[x.spec],
    manera: VSE.map(o => OSI[o].manera[x[o]]).filter((m): m is string => !!m).slice(0, MANERA_MAX),
    intensity: null,
  }
}
