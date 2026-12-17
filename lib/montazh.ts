// «Как снять»: съемка и монтаж раздельно (17.12, Арина: «понятно как снимать и монтировать?»; проход агентом psiholog-novichok).
// Монтаж пишет код, а не модель: куда нажать, какую надпись вставить, когда она появляется. Названия кнопок русских CapCut и
// Instagram. Человек CapCut не открывал: одно действие в шаге, без слов «хук», «плашка», «маска».
// Чистые функции: экран рилса зовет их и для старых текстов, в базе ничего не меняется.
import type { Kadr } from './kadry'

export type Vid = 'odna' | 'po_hodu' | 'roli' | 'okna' | 'kadry_otdelno' | 'kadry_fon'
export type Montazh = { vid: Vid; snyat: string[]; gde: 'Instagram' | 'CapCut'; shagi: string[]; proshche?: string }
export type Nadpisi = { glavnaya: string; poHodu: string[] }

const ROLI = new Set(['scenka', 'golos', 'do_posle'])
const OTDELNO = new Set(['reakciya', 'ozhidanie', 'pov_scenka'])
const FILM = new Set(['film_bez', 'film_lico'])

// «Текст на экране» модель пишет по-разному: одна строка; «a»; «b»; «c»; «a», плашки: «b», «c»
export function razobratNadpisi(n: string): Nadpisi {
  const t = String(n || '').trim()
  const vKav = [...t.matchAll(/«((?:[^«»]|«[^«»]*»)+)»/gu)].map(m => m[1].trim())
  const neskolko = /[;\n]|\s\/\s|плашк|крючок|ниже|затем|по ходу/iu.test(t)
  if (neskolko && vKav.length) return { glavnaya: vKav[0], poHodu: vKav.slice(1) }
  if (neskolko) {
    const x = t.split(/[;\n]+|\s\/\s/u).map(s => s.replace(/^\s*(?:плашк[а-яё]*|крючок|хук|сверху весь ролик)\s*:\s*/iu, '').replace(/^\d+[.)]\s*/u, '').trim()).filter(Boolean)
    if (x.length > 1) return { glavnaya: x[0], poHodu: x.slice(1) }
  }
  return { glavnaya: t.replace(/^(?:сверху весь ролик|постоянная плашка сверху|крючок|хук)\s*:\s*/iu, ''), poHodu: [] }
}

// из шагов модели оставляем только съемку: монтаж она писала словами, на которых новичок бросает
const MONTAZH = /CapCut|редактор|плашк|(?<![а-яё])хук|надпис|субтитр|наложени|маск|смонтир|склей|собери|соедини|подпис[ьи]|заголов/iu
const SVOI_SEMKI = /(?:сними|запиши)\s+все\s+\S+\s+реплик|(?:сними|запиши|произнеси|озвучь)\s+(?:(?:все|каждую|сво[июей]+|свою|вторую)\s+)*(?:част|реплик)|повернись|пересядь|телефон\s+на\s+уровне\s+глаз/iu
export function shagiSemki(kakSnyat: string[], vid: Vid): string[] {
  const out = kakSnyat
    // «Сними за столом...; в CapCut добавь надписи»: съемка и монтаж в одной строке
    .map(s => s.split(/[;,.]\s*(?:а\s+)?(?=(?:потом\s+)?в\s+(?:CapCut|редактор))/iu)[0].trim().replace(/[;,.]+$/u, ''))
    .filter(s => s && !MONTAZH.test(s) && !/^(?:Экран|Кадр)\s*\d/iu.test(s))
  return vid === 'roli' || vid === 'okna' ? out.filter(s => !SVOI_SEMKI.test(s)) : out
}

const V_INSTAGRAM = (opisanie: boolean, zvuk = false) => `Открой Instagram, нажми «+», выбери Reels и этот ролик. ${zvuk ? 'Добавь тихую музыку, потом ' : ''}${zvuk ? (opisanie ? 'вставь описание и выложи' : 'выложи') : opisanie ? 'Вставь описание и выложи' : 'Можно выкладывать'}`
const EXPORT = 'Нажми «Экспорт» вверху справа. Готовый ролик сохранится в телефон'
const cit = (s: string) => `«${s.replace(/\n/g, ' ').replace(/^«([^«»]+)»$/u, '$1')}»`

// у «Неудобных вопросов» по ходу ролика идут сами вопросы, они уже стоят в тексте
export const nadpisiRilsa = (kod: string, nadpis: string): Nadpisi => { const n = razobratNadpisi(nadpis); return kod === 'voprosy' ? { ...n, poHodu: [] } : n }
// у модели бывает свое «Поставь телефон напротив стола»: тогда нашего первого шага не нужно
const sTelefonom = (svoi: string[], semka: string[]) => { const i = semka.findIndex(s => /^поставь\s+телефон/iu.test(s)); return i < 0 ? [...svoi, ...semka] : [semka[i], ...svoi.slice(1), ...semka.filter((_, j) => j !== i)] }
// в старых подсказках к роликам с фильмом шаги остаются от модели, но без слов блогеров
export const prostymiSlovami = (s: string) => s.replace(/(?<![а-яё])хук(?![а-яё])/giu, 'главную надпись').replace(/плашки/giu, 'надписи').replace(/плашку/giu, 'надпись')

export function montazh(o: { kod: string; nadpis: string; kadry: Kadr[] | null; opisanie: boolean; kakSnyat: string[] }): Montazh | null {
  if (FILM.has(o.kod)) return null
  const n = nadpisiRilsa(o.kod, o.nadpis)
  const vid: Vid = o.kadry ? (OTDELNO.has(o.kod) ? 'kadry_otdelno' : 'kadry_fon') : o.kod === 'sessiya' ? 'okna' : ROLI.has(o.kod) ? 'roli' : n.poHodu.length || o.kod === 'voprosy' ? 'po_hodu' : 'odna'
  const semka = shagiSemki(o.kakSnyat, vid)
  const nadpisNaVes = n.glavnaya ? [
    `Поставь видео на начало. Нажми «Текст», потом «Добавить текст» и вставь надпись ${cit(n.glavnaya)}`,
    'Под видео появилась полоска с надписью. Потяни ее правый край до конца ролика, чтобы надпись не пропадала',
  ] : []
  // в сценке и сессии вторая надпись только украшение: говорим об этом прямо, чтобы на ней не застряли
  const eshche = n.poHodu.length ? [`${n.poHodu.length > 1 ? 'Остальные надписи' : 'Вторая надпись'} по желанию. Прокрути видео до нужных слов и добавь ${n.poHodu.length > 1 ? 'их' : 'ее'} так же, через «Текст»`] : []
  if (vid === 'odna') return {
    vid, snyat: semka, gde: 'Instagram', shagi: [
      'Открой Instagram, нажми «+», выбери Reels и свое видео',
      ...(n.glavnaya ? [`Нажми «Аа» и вставь надпись ${cit(n.glavnaya)}. Сдвинь ее пальцем так, чтобы не закрывала лицо. Она останется на весь ролик`] : []),
      o.opisanie ? 'Нажми «Далее», вставь описание и выложи' : 'Нажми «Далее» и выложи',
    ],
  }
  if (vid === 'po_hodu') return {
    vid, snyat: semka, gde: 'CapCut', shagi: [
      'Открой CapCut, нажми «Новый проект», отметь свое видео и нажми «Добавить»',
      ...nadpisNaVes,
      o.kod === 'voprosy' ? 'Прокрути видео до первого вопроса и так же добавь его текстом под главной надписью. Полоску растяни до следующего вопроса. Повтори с остальными'
        : 'Остальные надписи ставь там, где об этом говоришь: прокрути видео до нужных слов, снова «Текст», «Добавить текст»',
      EXPORT, V_INSTAGRAM(o.opisanie),
    ], proshche: n.glavnaya ? 'Проще: оставь одну главную надпись и добавь ее прямо в Instagram значком «Аа»' : undefined,
  }
  if (vid === 'roli') return {
    vid, snyat: sTelefonom(['Поставь телефон на уровне глаз', 'Снимай каждую реплику отдельным коротким видео, по порядку, как в тексте', 'Для второй роли поменяй что-то одно: кофту, очки или место'], semka), gde: 'CapCut', shagi: [
      'Открой CapCut, нажми «Новый проект». Отмечай видео по порядку реплик и нажми «Добавить»: они склеятся сами',
      'Если в начале или в конце реплики пауза, нажми на этот кусок и сдвинь его край',
      ...nadpisNaVes, ...eshche, EXPORT, V_INSTAGRAM(o.opisanie),
    ],
  }
  if (vid === 'okna') return {
    vid, snyat: sTelefonom(['Поставь телефон на уровне глаз, над головой оставь место', 'Сними первое видео: говоришь за психолога, а реплики клиента молча читаешь про себя. Так пауза выйдет нужной длины', 'Сними второе видео: говоришь за клиента, а реплики психолога читаешь про себя'], semka), gde: 'CapCut', shagi: [
      'Открой CapCut, нажми «Новый проект», отметь видео психолога и нажми «Добавить»',
      'Нажми «Наложение», потом «Добавить наложение» и выбери видео клиента',
      'Сведи два пальца на видео, чтобы оно стало меньше. Психолога поставь в верхнюю половину, клиента в нижнюю',
      'Включи просмотр. Если говорят одновременно, нажми на полоску клиента внизу и сдвинь ее вправо или влево',
      ...nadpisNaVes, ...eshche, EXPORT, V_INSTAGRAM(o.opisanie),
    ], proshche: 'Проще: сними каждую реплику отдельным видео и отметь их в CapCut по порядку. Будет обычный разговор без двух окон',
  }
  const k = o.kadry!, sek = k.map(x => x.sekundy || 3), vsego = sek.reduce((a, b) => a + b, 0)
  if (vid === 'kadry_otdelno') return {
    vid, snyat: [...semka.map(s => s.split(/[:,]\s/u)[0]).filter(s => /^сними/iu.test(s)).slice(0, 1), ...k.map((x, i) => `Видео ${i + 1}, ${sek[i]}-${sek[i] + 1} секунд${x.deystvie ? `: ${x.deystvie}` : i === 0 && o.kod === 'reakciya' ? ': спокойно смотришь в камеру' : ''}`)], gde: 'CapCut', shagi: [
      'Открой CapCut, нажми «Новый проект», отметь видео по порядку и нажми «Добавить»: они склеятся сами',
      'Скопируй первую надпись из списка. Нажми «Текст», потом «Добавить текст» и вставь ее',
      'Под видео появилась полоска с надписью. Потяни ее правый край до конца первого видео',
      `Прокрути до следующего видео и так же добавь ${k.length > 2 ? 'остальные надписи, каждую на свое видео' : 'вторую надпись'}`,
      EXPORT, V_INSTAGRAM(o.opisanie, true),
    ],
  }
  return {
    vid, snyat: [`Одно видео без слов, примерно ${vsego} секунд. Двигаться не обязательно`, ...semka], gde: 'CapCut', shagi: [
      'Открой CapCut, нажми «Новый проект», отметь видео и нажми «Добавить»',
      'Скопируй первую надпись из списка. Нажми «Текст», потом «Добавить текст» и вставь ее',
      `Под видео появилась полоска с надписью. Потяни ее край так, чтобы она длилась ${new Set(sek).size > 1 ? 'столько секунд, сколько указано у кадра' : `${sek[0]} секунды`.replace(/^(5|6|7|8|9|10) секунды/u, '$1 секунд')}`,
      'Прокрути туда, где первая надпись кончилась, и добавь вторую. Так же все остальные',
      EXPORT, V_INSTAGRAM(o.opisanie, true),
    ],
  }
}
