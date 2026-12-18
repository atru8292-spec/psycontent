// «Как снять»: съемка и монтаж раздельно (17.12, Арина: «понятно как снимать и монтировать?»; проход агентом psiholog-novichok).
// Монтаж пишет код, а не модель: куда нажать, какую надпись вставить, когда она появляется. Названия кнопок русских CapCut и
// Instagram. Человек CapCut не открывал: одно действие в шаге, без слов «хук», «плашка», «маска».
// Чистые функции: экран рилса зовет их и для старых текстов, в базе ничего не меняется.
import type { Kadr } from './kadry'

export type Vid = 'odna' | 'po_hodu' | 'roli' | 'kadry_otdelno' | 'kadry_fon'
export type Montazh = { vid: Vid; snyat: string[]; gde: 'Instagram' | 'CapCut'; shagi: string[]; proshche?: string; okna?: { snyat: string[]; shagi: string[] } }
export type Nadpisi = { glavnaya: string; poHodu: string[] }

const ROLI = new Set(['scenka', 'golos', 'do_posle', 'sessiya'])
const OTDELNO = new Set(['reakciya', 'ozhidanie', 'pov_scenka'])
const FILM = new Set(['film_bez', 'film_lico'])
// без голоса: не разобрались на кадры, значит, наших шагов нет и остаются шаги модели (ревью 17.12)
const NEMYE = new Set(['ekran', 'pov_assoc', 'slyshit', 'kabinet', ...OTDELNO])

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
const SVOI_SEMKI = /(?:сними|запиши)\s+все\s+\S+\s+реплик|(?:сними|запиши|произнеси|озвучь)\s+(?:(?:все|каждую|сво[июей]+|свою|вторую)\s+)*(?:част|реплик)|помен[яй]\S*\s+(?:одну|что-то)|повернись|пересядь|телефон\s+на\s+уровне\s+глаз/iu
export function shagiSemki(kakSnyat: string[], vid: Vid): string[] {
  const out = kakSnyat
    // «Сними за столом...; в CapCut добавь надписи»: съемка и монтаж в одной строке
    .map(s => s.split(/[;,.]\s*(?:а\s+)?(?=(?:потом\s+)?в\s+(?:CapCut|редактор))/iu)[0].trim().replace(/[;,.]+$/u, ''))
    .filter(s => s && !MONTAZH.test(s) && !/^(?:Экран|Кадр)\s*\d/iu.test(s))
  return vid === 'roli' ? out.filter(s => !SVOI_SEMKI.test(s)) : out
}

const sekund = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'секунда' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'секунды' : 'секунд'}`
const vInstagram = (opisanie: boolean, zvuk = false) => [
  `${opisanie ? 'Скопируй здесь описание. ' : ''}Открой Instagram, нажми «+», выбери Reels и этот ролик`,
  ...(zvuk ? ['Нажми на значок ноты и выбери тихую музыку. Можно и без нее'] : []),
  opisanie ? 'Нажми «Далее», вставь описание и выложи' : 'Нажми «Далее» и выложи',
]
const EXPORT = 'Нажми «Экспорт» вверху справа. Готовый ролик сохранится в телефон'
const SDVIN = 'Сдвинь надпись пальцем повыше, чтобы не закрывала лицо'
const TEKST_RYADOM = 'Снимай обычной камерой, телефон вертикально. Текст положи рядом: подглядывать и менять слова можно'
// надпись внутри шага: без лишних кавычек и точки на конце
const cit = (s: string) => `«${s.replace(/\n/g, ' ').replace(/^«([^«»]+)»$/u, '$1').replace(/(?<!\.)\.$/u, '')}»`

// у «Неудобных вопросов» по ходу ролика идут сами вопросы, они уже стоят в тексте
export const nadpisiRilsa = (kod: string, nadpis: string): Nadpisi => { const n = razobratNadpisi(nadpis); return kod === 'voprosy' ? { ...n, poHodu: [] } : n }
// у модели бывает свое «Поставь телефон напротив стола»: тогда нашего первого шага не нужно
const sTelefonom = (svoi: string[], semka: string[]) => { const i = semka.findIndex(s => /^поставь\s+телефон/iu.test(s)); return i < 0 ? [...svoi, ...semka] : [semka[i], ...svoi.slice(1), ...semka.filter((_, j) => j !== i)] }
// в старых подсказках к роликам с фильмом шаги остаются от модели, но без слов блогеров
export const prostymiSlovami = (s: string) => s.replace(/(?<![а-яё])хук(?![а-яё])/giu, 'главную надпись').replace(/плашки/giu, 'надписи').replace(/плашку/giu, 'надпись')

export function montazh(o: { kod: string; nadpis: string; kadry: Kadr[] | null; opisanie: boolean; kakSnyat: string[] }): Montazh | null {
  if (FILM.has(o.kod) || (NEMYE.has(o.kod) && !o.kadry)) return null
  // «Текст на экране» одной надписью (18.12): ставится прямо в Instagram, как у живых, CapCut не нужен
  const odinKadr = o.kod === 'ekran' && o.kadry?.length === 1
  const n = odinKadr ? { glavnaya: o.kadry![0].nadpis, poHodu: [] as string[] } : nadpisiRilsa(o.kod, o.nadpis)
  const vid: Vid = odinKadr ? 'odna' : o.kadry ? (OTDELNO.has(o.kod) ? 'kadry_otdelno' : 'kadry_fon') : ROLI.has(o.kod) ? 'roli' : n.poHodu.length || o.kod === 'voprosy' ? 'po_hodu' : 'odna'
  const semka = shagiSemki(o.kakSnyat, vid)
  const nadpisNaVes = n.glavnaya ? [
    `Прокрути видео в самое начало. Нажми «Текст», потом «Добавить текст», вставь надпись ${cit(n.glavnaya)} и нажми галочку`,
    SDVIN,
    'Внизу под видео появилась полоска с надписью. Потяни ее правый край до конца ролика',
  ] : []
  // в сценке и сессии вторая надпись только украшение: говорим об этом прямо, чтобы на ней не застряли
  const mn = n.poHodu.length > 1
  const eshche = n.poHodu.length ? [`${mn ? 'Остальные надписи' : 'Вторая надпись'} по желанию. Прокрути видео до нужных слов и добавь ${mn ? 'их' : 'ее'} так же, ниже главной`] : []
  const VOYTI = (chto: string) => `Открой CapCut, нажми «Новый проект», отметь ${chto} и нажми «Добавить»`
  if (vid === 'odna') return {
    // ролик без речи: «текст положи рядом» тут неверно, а без шагов модели нужна хотя бы съемка (ревью 18.12)
    vid, snyat: odinKadr ? (semka.length ? semka : ['Сними спокойное видео на 8-10 секунд: окно, чашку, руки или себя молча. Лицо показывать не нужно']) : [...semka, TEKST_RYADOM], gde: 'Instagram', shagi: [
      `${o.opisanie ? 'Скопируй здесь описание. ' : ''}Открой Instagram, нажми «+», выбери Reels и свое видео`,
      ...(n.glavnaya ? [`Нажми «Аа» и вставь надпись ${cit(n.glavnaya)}. Она останется на весь ролик`, odinKadr ? 'Сдвинь надпись пальцем туда, где она лучше читается' : SDVIN] : []),
      o.opisanie ? 'Нажми «Далее», вставь описание и выложи' : 'Нажми «Далее» и выложи',
    ],
  }
  if (vid === 'po_hodu') return {
    vid, snyat: [...semka, TEKST_RYADOM], gde: 'CapCut', shagi: [
      VOYTI('свое видео'), ...nadpisNaVes,
      ...(o.kod === 'voprosy' ? ['Прокрути видео до первого вопроса и добавь его через «Текст», ниже главной надписи', 'Растяни полоску с вопросом до следующего вопроса. Остальные добавь так же']
        : [`Вторая надпись ${cit(n.poHodu[0])}. Прокрути видео до слов, к которым она подходит, и добавь ее так же, ниже главной`, ...(mn ? ['Остальные надписи из списка добавь так же. Каждую держи, пока говоришь об этом'] : [])]),
      EXPORT, ...vInstagram(o.opisanie),
    ], proshche: n.glavnaya ? 'Можно проще: оставь одну главную надпись и добавь ее прямо в Instagram, значок «Аа». CapCut тогда не нужен' : undefined,
  }
  if (vid === 'roli') {
    const raz = ['Посмотри реплику в тексте и сними ее отдельным коротким видео. Так по порядку все реплики', 'Обе роли играешь ты. Для второй поменяй что-то одно: кофту, очки или место']
    return {
      vid, snyat: sTelefonom(['Поставь телефон вертикально на уровне глаз', ...raz], semka), gde: 'CapCut', shagi: [
        'Открой CapCut, нажми «Новый проект». Отмечай видео по порядку реплик и нажми «Добавить»: они склеятся сами',
        'Если до или после реплики лишняя тишина, нажми на это видео внизу экрана и потяни его край к середине',
        ...nadpisNaVes, ...eshche, EXPORT, ...vInstagram(o.opisanie),
      ],
      // два окна новичку не по силам (проход 17.12), поэтому по умолчанию по очереди, а окна отдельно для тех, кто захочет
      ...(o.kod === 'sessiya' ? { okna: {
        snyat: ['Сними первое видео, ты психолог. Свои реплики говори вслух, реплики клиента читай про себя: останется пауза для ответа', 'Сними второе видео, теперь ты клиент. Реплики психолога читай про себя'],
        shagi: [
          VOYTI('видео психолога'), 'Нажми «Наложение», потом «Добавить наложение» и выбери видео клиента',
          'Нажми на видео психолога, сведи на нем два пальца и сдвинь в верхнюю половину экрана', 'Так же уменьши видео клиента и поставь в нижнюю половину',
          'Посмотри, что вышло. Если голоса накладываются, зажми полоску с видео клиента и сдвинь ее вбок', 'Надпись, экспорт и публикация такие же, как выше',
        ],
      } } : {}),
    }
  }
  const k = o.kadry!, sek = k.map(x => x.sekundy || 3), vsego = sek.reduce((a, b) => a + b, 0)
  const mesto = semka.map(x => x.split(/[:,]\s/u)[0]).find(x => /^(?:сними|сядь|поставь)/iu.test(x))
  const PERVAYA = 'Вернись сюда за первой надписью. В CapCut нажми «Текст», потом «Добавить текст», вставь ее и нажми галочку'
  if (vid === 'kadry_otdelno') return {
    vid, snyat: ['Поставь телефон вертикально на уровне глаз', ...(mesto && !/телефон/iu.test(mesto) ? [mesto] : []), ...k.map((x, i) => `Сними видео ${i + 1}, ${sekund(sek[i])}${x.deystvie ? `. В кадре: ${x.deystvie}` : i === 0 && o.kod === 'reakciya' ? '. Спокойно смотри в камеру' : ''}`)], gde: 'CapCut', shagi: [
      `${VOYTI('видео по порядку')}: они склеятся сами`,
      PERVAYA, SDVIN,
      'Внизу под видео появилась полоска с надписью. Потяни ее правый край до конца первого видео',
      k.length > 2 ? 'Прокрути до второго видео, вернись сюда за второй надписью и добавь ее так же. Потом остальные, каждую на свое видео' : 'Прокрути до второго видео, вернись сюда за второй надписью и добавь ее так же, до конца ролика',
      EXPORT, ...vInstagram(o.opisanie, true),
    ],
  }
  const raznye = new Set(sek).size > 1
  return {
    vid, snyat: [`Сними одно видео без слов, примерно ${sekund(vsego)}`, ...(mesto ? [mesto] : [o.kod === 'ekran' ? 'Подойдет то, что рядом: окно, чашка, руки или ты молча. Лицо показывать не нужно' : 'Подойдет то, что рядом: чашка чая, окно, дорога, твои руки. Лицо показывать не нужно'])], gde: 'CapCut', shagi: [
      VOYTI('видео'), PERVAYA,
      `Внизу под видео появилась полоска с надписью. Потяни ее правый край: ${raznye ? 'сколько секунд держать, написано под надписью в списке' : `каждая надпись держится ${sekund(sek[0])}`}`,
      'Прокрути туда, где первая надпись кончилась, и добавь вторую. Так же все остальные',
      EXPORT, ...vInstagram(o.opisanie, true),
    ],
  }
}
