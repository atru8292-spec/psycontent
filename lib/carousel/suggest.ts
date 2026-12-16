// Три стиля под тон текста карусели (задача karuseli-dvizhok, раздел 3): первым экраном не сетка из 14,
// а три подходящих, отрисованных на настоящей обложке. Без модели: по устройству текста и тону из профиля.
// Стили с разводами, мрамором и дымкой (NOT_SUGGESTED) сюда не попадают, они только в «Все стили» (17.11).

import { parseCarouselText } from './parse'
import { isDialogText } from './dialog'
import { PARA_RE } from './para-razbor'
import { isSuggestable, type TemplateStyle } from './styles'

export type ToneHints = { intensity?: string | null; profanity?: string | null }

export function suggestStyles(text: string, tone: ToneHints = {}): TemplateStyle[] {
  const { slides } = parseCarouselText(text)
  const body = slides.slice(1)
  const all = slides.join('\n')
  const out: TemplateStyle[] = []
  const add = (...xs: TemplateStyle[]) => { for (const x of xs) if (isSuggestable(x) && !out.includes(x)) out.push(x) }

  const dialog = body.some(isDialogText)
  const lists = body.filter(s => (s.match(/^\s*(\d+[.)]|[-•])\s+/gm) || []).length >= 2).length
  const pairs = body.filter(s => PARA_RE.test(s)).length
  const quoteCover = /^\s*[«"„]/.test(slides[0] || '')
  const hot = tone.intensity === 'hot' || tone.profanity === 'free' || (all.match(/!/g) || []).length >= 4
  const calm = tone.intensity === 'calm'
  const longText = body.some(s => s.length > 300)

  // устройство текста важнее тона: разговор просится в переписку, фразы с переводом в словарь, пункты в заметки
  if (dialog) add('t_perepiska', 't_stikery')
  // две колонки: половины показывают разницу сильнее всего
  if (body.some(b => /^(?:Простой|Как говорю):/m.test(b))) add('t_poloviny', 't_soobshchenie', 't_kartochka')
  if (body.some(b => /^Это [^:\n]{2,40}:/.test(b))) add('t_poloviny', 't_volna', 't_kartochka')
  // «Переводчик» только там, где ответ и правда перевод: у совета и ответа подпись «Перевод» была бы неправдой
  if (pairs >= 2 && /перев(?:ож|од|ест)|на самом деле|что (?:это |он[аи]? )?(?:значит|имел)/iu.test(slides[0] || '')) add('t_perevod')
  if (body.filter(b => /^(?:О чем|Зачем читать|Как делать):/m.test(b)).length >= 2) add('t_podborka')
  if (body.some(b => /(?:^|\s)Круг:[^→]+→[^→]+→/u.test(b))) add('t_volna', 't_bloknot', 't_festony')
  if (pairs >= 2) add('t_galochka', 't_poloviny', 't_soobshchenie')
  if (quoteCover) add('t_perepiska')
  if (lists >= 1) add('t_zametki')
  // тон: громко и прямо, или тихо и бережно, или по-свойски тепло
  if (hot) add('t_yarlyk', 't_festony', 't_plakat')
  else if (calm) add('t_pyatna', 't_ramka', 't_volna')
  // длинный разбор лучше держит строгий журнал, чем рукописный шрифт
  if (longText) add('t_kartochka', 't_zametki')
  add('t_volna', 't_pyatna', 't_yarlyk', 't_zametki')
  return out.slice(0, 3)
}
