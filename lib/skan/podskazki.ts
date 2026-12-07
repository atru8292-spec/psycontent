// Подсказки для анкеты из скана (07.12, Арина: «некоторое человек должен отметить сам: что ждет от блога, личные
// консультации, группы, свой продукт»). Цель блога, формат работы и род человек ВСЕГДА выбирает сам: скан ничего не
// отмечает за него, только подсвечивает вариант строкой «в шапке у тебя запись на консультацию». Темы, «ты/вы» и мат
// отмечены заранее (их видно по текстам), их человек только подтверждает.
import type { Post, Profil } from './apify'

export type Cel = 'konsultacii' | 'gruppy' | 'produkt' | 'besplatnoe' | 'delitsya'
export const CEL: Record<Cel, string> = {
  konsultacii: 'Клиенты на личные консультации',
  gruppy: 'Набор в группы',
  produkt: 'Свой продукт: курс, программа, книга, клуб',
  besplatnoe: 'Подписчики на бесплатное: гайд, канал, бот',
  delitsya: 'Делиться и быть заметной, без продаж',
}
export type ZapisKak = 'direct' | 'tg' | 'link'
export type Podskazki = {
  cel: { cel: Cel; gde: string }[]        // что видно в шапке и подписях, с коротким «где»
  zapis: ZapisKak | null                  // куда, похоже, записываются
  format: ('Индивидуально' | 'Пары' | 'Семьи' | 'Группы')[]
}

const RE: Record<Exclude<Cel, 'delitsya'>, RegExp> = {
  konsultacii: /консультац|сесси[июя]|терапи[юя]\s|запис[ьаи]\s+(?:на|в)|запись\b/iu,
  gruppy: /групп[аыуе]|групповая|набор\s+в/iu,
  produkt: /курс|программ[аеуы]|книг|клуб|марафон|интенсив|практикум|вебинар|лекци/iu,
  besplatnoe: /гайд|чек-?лист|методичк|бесплатн|кодов/iu,
}
// кодовое слово капсом: «пишите слово ГАЙД», «напиши «ТРЕВОГА» в директ» (регистр важен, поэтому отдельно)
const KOD_SLOVO = /(?:[Сс]лово|[Пп]иши(?:те)?)\s+(?:слово\s+)?[«"]?[А-ЯЁ]{3,}(?![а-яё])/u
const est = (k: Exclude<Cel, 'delitsya'>, t: string) => RE[k].test(t) || (k === 'besplatnoe' && KOD_SLOVO.test(t))
export function podskazkiAnkety(p: Profil, posty: Post[]): Podskazki {
  const shapka = `${p.shapka}\n${p.ssylki.map(x => x.podpis).join('\n')}`
  const podpisi = posty.map(x => x.podpis).join('\n')
  const cel: Podskazki['cel'] = []
  for (const k of Object.keys(RE) as Exclude<Cel, 'delitsya'>[]) {
    if (est(k, shapka)) cel.push({ cel: k, gde: 'в шапке' })
    else {
      const n = posty.filter(x => est(k, x.podpis)).length
      if (n >= 2) cel.push({ cel: k, gde: 'в подписях' })
    }
  }
  const vse = `${shapka}\n${p.ssylki.map(x => x.url).join(' ')}`
  const zapis: ZapisKak | null = /t\.me\/|telegram|телеграм|\bтг\b/iu.test(vse) && /запис/iu.test(vse) ? 'tg'
    : /директ|direct|в\s+лс|личн\w*\s+сообщ/iu.test(vse) ? 'direct'
    : p.ssylki.length && /запис/iu.test(shapka) ? 'link' : null
  const format: Podskazki['format'] = []
  const t = `${shapka}\n${podpisi}`
  if (/пар[аыу]\b|семейн\w*\s+пар|для\s+пар/iu.test(t)) format.push('Пары')
  if (/семейн\w+\s+терапи|семь[ия]\s+целиком/iu.test(t)) format.push('Семьи')
  if (cel.some(x => x.cel === 'gruppy')) format.push('Группы')
  if (cel.some(x => x.cel === 'konsultacii')) format.unshift('Индивидуально')
  return { cel, zapis, format: [...new Set(format)] }
}
