// Раздел «О тебе» (17.12, решения Арины 13.12, _знания/golos/O-TEBE-SPEC-2026-12-12.md раздел 7): чистые правила для экрана
// (components/golos/OTebe.tsx) и генератора (zh13). Словарь имен сюда не тащим: файл идет в браузер.

export const STROKA_MAX = 120
export const NE_BERU_MAX = 200
export const ISTORIYA_MAX = 1500 // столько принимает роут «Написать»; в базе истории не режем

// фраза с приглашением («места есть», «пиши в директ»): не больше трех раз в календарный месяц вместе с другими приглашениями
// «место, где можно не быть сильной» и «не находишь себе места» не приглашение (ревью 17.12)
const ZOVET = new RegExp('(?<![а-яё])(?:' + [
  '(?:есть|остал[а-яё]+|свободн[а-яё]+|открыт[а-яё]+)\\s+(?:[а-яё0-9]+\\s+)?(?:места|мест|окн[а-яё]+)', 'места\\s+(?:[а-яё]+\\s+){0,3}(?:есть|остал[а-яё]+|свободн[а-яё]+)', '(?:одно|свободное)\\s+место',
  'запись', 'записаться', 'записыва[а-яё]+', 'директ[а-я]?', 'в\\s+личк[а-яё]+', 'консультаци[а-яё]+', 'приходи(?:те)?\\s+(?:ко\\s+мне|на)', 'жду\\s+(?:тебя|вас)\\s+на',
  'бер[уе][а-яё]*\\s+(?:[а-яё]+\\s+){0,2}клиент[а-яё]+', '(?:на)?пиши(?:те)?\\s+(?:мне|в\\s+(?:телеграм[а-я]*|telegram|тг|лс|вотсап|whatsapp))', 'ссылка\\s+(?:на\\s+запись|для\\s+записи|в\\s+(?:профиле|шапке|описании))',
].join('|') + ')(?![а-яё])', 'iu')
export const zovet = (t: string | null | undefined): boolean => ZOVET.test(String(t || ''))

const mesyacMsk = (d: string | number) => new Date(new Date(d).getTime() + 3 * 3600000).toISOString().slice(0, 7)
type Proshlaya = { created_at: string; podpis?: string | null; priglashenie?: unknown }
// Строка о себе для подписи: слово в слово. «Не добавлять» или пусто: ''. После трех приглашений за месяц фраза, которая
// зовет, убирается, остальное остается
export function strokaOSebe(profile: any, proshlye: Proshlaya[] = [], seychas = Date.now()): string {
  if (profile?.o_sebe_net === true) return ''
  const s = String(profile?.o_sebe_stroka || '').trim()
  if (!s || !zovet(s)) return s
  const bylo = proshlye.filter(p => mesyacMsk(p.created_at) === mesyacMsk(seychas) && (!!p.priglashenie || zovet(p.podpis))).length
  return bylo < 3 ? s : s.split(/(?<=[.!?…])\s+/u).filter(f => !zovet(f)).join(' ').trim()
}

// «С кем не работаешь» одной строкой для задания писателю; пусто: строки нет
export function neBeruStroka(profile: any, kak: 'ty' | 'avtor' = 'ty'): string {
  const s = String(profile?.ne_beru || '').replace(/[«»"\s]+/gu, ' ').trim().replace(/[\s.!]+$/u, '').slice(0, NE_BERU_MAX)
  if (!s) return ''
  return kak === 'avtor' ? `Автор не работает с такими людьми и запросами: ${s}. Не обращайся к ним как к его будущим клиентам и не обещай им помощь. В тексте об этом не говори.`
    : `Ты не работаешь с такими людьми и запросами: ${s}. Не обращайся к ним как к своим будущим клиентам и не обещай им помощь. Вслух об этом не говори.`
}

// История похожа на случай клиента: предупреждаем, но не запрещаем (ошибается в обе стороны)
const KLIENT = /(?<![а-яё])(?:клиент[а-яё]*|пациент[а-яё]*|на (?:сессии|сессию|приеме|приём[а-яё]*|прием|консультации|консультацию)|ко мне (?:приш[а-яё]+|приход[а-яё]+|обрат[а-яё]+)|обратил(?:ась|ся|ись) ко мне)(?![а-яё])/iu
// «я сама была клиенткой», «мой психолог на сессии сказал»: это про нее, не про клиента
const PRO_SEBYA = /(?<![а-яё])(?:была? клиент[а-яё]*|мо(?:й|я|его|ей|ему) (?:психолог|терапевт)[а-яё]*|мо(?:я|ей|ю) терапи[а-яё]+|в своей терапии|(?:своему|своей|свой) (?:психолог|терапевт)[а-яё]*)/iu
export const pohozheNaKlienta = (t: string): boolean => KLIENT.test(t) && !PRO_SEBYA.test(t)

// короткий код истории для отметки «уже была» в тексте: сам текст истории туда не пишем
export function kodIstorii(t: string): string {
  let h = 5381
  for (const c of t.trim()) h = ((h * 33) ^ (c.codePointAt(0) || 0)) >>> 0
  return h.toString(36)
}
// Одна история на текст, по очереди: сначала та, что еще не была, потом самая давняя. bylo: коды от новых текстов к старым
export function vybratIstoriyu(istorii: string[], bylo: (string | null | undefined)[]): { tekst: string; kod: string; novaya: boolean } | null {
  const v = istorii.map(t => t.trim()).filter(Boolean).map(tekst => { const kod = kodIstorii(tekst); return { tekst, kod, kogda: bylo.indexOf(kod) } })
  if (!v.length) return null
  const nov = v.find(x => x.kogda < 0)
  const x = nov || v.reduce((a, b) => (b.kogda > a.kogda ? b : a))
  return { tekst: x.tekst, kod: x.kod, novaya: !!nov }
}

// снимает ли психолог видео (video_attitude строкой): нет, значит история пойдет постом
export const snimaetVideo = (profile: any): boolean => !/без\s+видео|без\s+лица|за\s+кадром|не\s+снима|категорически\s+нет/iu.test(String(profile?.video_attitude || ''))
