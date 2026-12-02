// «Основа блога»: вызовы модели (только сервер). Фразы «для кого» с гранями, грани к своей фразе, строки приглашения.
// Все, что вернула модель, проходит через код: термины, «не X, а Y», шаблоны-копии примеров, жесткая реклама.
import { callJson } from '../generation/ai'
import { GRUPPY, parseKlienty, situaciiTemy } from '../anketa'
import { estNeA } from '../generation/zh13/pometki'
import { hardAdPhrases } from '../generation/group'
import { chistit, OSNOVA, zhestkayaReklama, type Variant } from './osnova'
import { errTag } from '../safe-error'

const strokiTemy = (tema: string) => situaciiTemy(tema).filter(s => s.trim() && !estNeA(s))
const SHIRINY = ['uzko', 'sredne', 'shiroko'] as const
export const SYSTEM = 'Ты психолог-супервизор, который помогает коллегам вести блог так, чтобы его читали их будущие клиенты. Пишешь коротко и по-человечески, без канцелярита и без маркетинговых слов.'

// с чем человек пришел из знакомства: группы, темы, кто приходит, как живут его клиенты (живые строки банка по его
// темам и фразы клиентов из старой анкеты). Имен и текстов клиентов психолога тут нет
function znakomstvo(profile: any, temy: string[]): string {
  const k = parseKlienty(profile?.klienty)
  const gruppy = k.groups.map(c => GRUPPY.find(g => g.kod === c)?.imya).filter(Boolean)
  const zhizn = temy.slice(0, 8).flatMap(t => strokiTemy(t).slice(0, 2).map(s => `${t}: ${s}`))
  const frazy = String(profile?.client_pain_phrases || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6)
  return [
    gruppy.length ? `Направления: ${gruppy.join(', ')}.` : '',
    `Темы, которые психолог отметил: ${temy.map(t => `«${t}»`).join(', ')}.`,
    k.age.length ? `Возраст клиентов: ${k.age.join(', ')}.` : '',
    k.gender ? `Кто приходит: ${k.gender.toLowerCase()}.` : '',
    Array.isArray(profile?.approaches) && profile.approaches.length ? `Подход: ${profile.approaches.slice(0, 3).join(', ')}.` : '',
    zhizn.length ? `Как живут люди с этими темами (ситуации из жизни):\n${zhizn.map(x => `- ${x}`).join('\n')}` : '',
    frazy.length ? `Как клиенты сами говорят о себе:\n${frazy.map(x => `- «${x}»`).join('\n')}` : '',
  ].filter(Boolean).join('\n')
}

// примеры устройства фразы в промпте; их слова в ответе не берем (критик 01.12: иначе у всех одна фраза)
const PRIMERY = ['для взрослых из деструктивных семей', 'для хороших девочек, которые устали быть удобными', 'для тех, у кого было холодное детство', 'для женщин, уставших бороться с жизнью, телом, едой']
// копия примера: фраза на 70% и больше из слов одной фразы PRIMERY. Ниша из примера своими словами проходит
// («для взрослых из деструктивных семей, которые боятся крика»): это настоящие ниши (живые шапки 02.12, ярлык из жизни)
const slovaF = (t: string) => t.toLowerCase().replace(/[^а-я\s]/g, ' ').split(/\s+/).filter(w => w.length > 2)
export function kopiyaPrimera(fraza: string): boolean {
  const f = slovaF(fraza)
  return !!f.length && PRIMERY.some(p => { const w = new Set(slovaF(p)); return f.filter(x => w.has(x)).length / f.length >= 0.7 })
}
// «не X, а Y» в короткой фразе строже, чем estNeA для текстов (там узко, чтобы не ловить живую речь)
export const NE_A = (s: string) => estNeA(s) || /(?<!\p{L})не\s+(?:\p{L}+\s+){0,3}?\p{L}+,?\s+а\s+\p{L}/iu.test(s)
// оборванная фраза («злятся на любое «мам»): кавычки без пары
export const kavychkiParnye = (s: string) => (s.match(/«/g) || []).length === (s.match(/»/g) || []).length && (s.match(/"/g) || []).length % 2 === 0
// затертые формулы из шапок (разбор 50 шапок 22.10: «головой понимаю, но ничего не меняется» у 4 из 36) и общие слова
export const ZATERTO = /(головой\s+(?:все\s+|всё\s+)?понима|все\s+понима\p{L}*\s+головой|устал\p{L}*\s+быть\s+сильн|счастлив\p{L}*\s+(?:версии|версию|себя|тебе|тебя)|путь\s+к\s+(?:счастлив|себе)|лучш\p{L}*\s+верси)/iu
export const TERMINY = /(?<!\p{L})(расстройств\p{L}*|созависим\p{L}*|нарцисс\p{L}*|травм\p{L}*|ПТСР|КПТСР|гармони\p{L}*|ресурс\p{L}*|путь к себе|внутренн\p{L}* опор\p{L}*|потенциал\p{L}*|проработ\p{L}*|исцел\p{L}*)(?!\p{L})/iu

// варианты модели через код: фраза с «для», без «не X, а Y», терминов и копий примеров, грани только из ее тем
export function proverenyeVarianty(raw: unknown, temy: string[]): Variant[] {
  const est = new Set(temy)
  const out: Variant[] = []
  for (const v of Array.isArray(raw) ? raw : []) {
    let fraza = chistit(String((v as any)?.fraza || '')).replace(/[.!]+$/, '').replace(/^[«"]|[»"]$/g, '')
    if (!/^для\s/iu.test(fraza)) continue
    fraza = fraza[0].toUpperCase() + fraza.slice(1)
    if (fraza.split(' ').length > 16 || fraza.length > OSNOVA.frazaMax || NE_A(fraza) || TERMINY.test(fraza) || kopiyaPrimera(fraza) || ZATERTO.test(fraza) || !kavychkiParnye(fraza)) continue
    if (out.some(x => x.fraza.toLowerCase() === fraza.toLowerCase())) continue
    const g = [...new Set((Array.isArray((v as any)?.grani) ? (v as any).grani : []).map((t: unknown) => String(t).trim()).filter((t: string) => est.has(t)))].slice(0, OSNOVA.granMax) as string[]
    const grani = g.length >= OSNOVA.granMin ? g : temy.slice(0, OSNOVA.granMax)
    const sh = (v as any)?.shirina
    out.push({ fraza, grani, shirina: SHIRINY.includes(sh) ? sh : grani.length <= 6 ? 'uzko' : grani.length <= 8 ? 'sredne' : 'shiroko' })
  }
  // от узкого к широкому (живые шапки 02.12: растут и узкие, и широкие, узость выбирает психолог)
  return out.sort((a, b) => SHIRINY.indexOf(a.shirina!) - SHIRINY.indexOf(b.shirina!)).slice(0, 3)
}

// 3 фразы «для кого» и к каждой грани из тем психолога. Сбой модели: пустой список (экран предложит «Своими словами»)
export async function predlozhitBol(o: { profile: any; temy: string[]; userId: string; knownNames: string[]; timeoutMs?: number }): Promise<Variant[]> {
  const temy = [...new Set(o.temy.filter(t => strokiTemy(t).length))]
  if (!temy.length) return []
  const user = [
    znakomstvo(o.profile, temy),
    `Сформулируй 3 варианта, для кого блог этого психолога, разной ширины. Блог растет, когда в каждом тексте один узнаваемый человек и его боль, а не перечень тем. Так устроены фразы у живых психологов (бери только устройство, их слова не повторяй): ${PRIMERY.map(x => `«${x}»`).join(', ')}.`,
    [
      'Фраза начинается со слова «для»: кто человек и что с ним происходит.',
      `Ширина (shirina):
- uzko: ярлык из жизни, кто человек по роли или опыту, как он сам себя назовет («для взрослых дочерей тревожных мам», «для невесток», «для тех, кто вырос с пьющим отцом»). К нему ${OSNOVA.granMin + 2}-6 тем.
- sredne: поведение или мысль, что человек делает и думает («для тех, кто ночью перечитывает переписку и ищет, где ошибся»). К нему 6-8 тем.
- shiroko: одна боль, под которую ложится большая часть тем психолога, но все равно про человека и его поведение, а не перечень («для тех, кто все время себя в чем-то винит»). К нему 8-${OSNOVA.granMax} тем.
Диагнозом и термином не говорит никто.`,
      'Что происходит, говори поведением и словами самого человека, как он сказал бы о себе подруге. Опирайся на ситуации и фразы выше, чтобы фраза была про клиентов именно этого психолога.',
      'Нельзя: диагнозы и термины («расстройство», «созависимость», «травма», «нарцисс»), «гармония», «ресурс», «путь к себе», «внутренняя опора», «проработка», обещания результата. Нельзя затертое, что стоит в шапках у многих: «головой все понимают, но ничего не меняется», «устали быть сильными», «счастливая версия себя».',
      'Без конструкции «не X, а Y». До 14 слов. Без тире и без буквы ё.',
    ].join('\n'),
    'К каждой фразе выбери темы психолога, которые прямо относятся к этой боли, столько, сколько сказано для ее ширины. Пиши темы точно как в списке.',
    'Ответ только JSON: {"varianty":[{"shirina":"uzko","fraza":"...","grani":["тема"]}]}',
  ].join('\n\n')
  try {
    const r = await callJson<{ varianty?: unknown[] }>({ system: SYSTEM, user, effort: 'low', verbosity: 'low', maxTokens: 1600, timeoutMs: o.timeoutMs ?? 25000, userId: o.userId, operation: 'osnova_bol', knownNames: o.knownNames })
    return proverenyeVarianty(r?.varianty, temy)
  } catch (e) {
    console.error('osnova_bol:', errTag(e))
    return []
  }
}

// своя фраза психолога: подобрать к ней грани из ее тем (сбой: все ее темы с живыми строками)
export async function podobratGrani(o: { fraza: string; temy: string[]; userId: string; knownNames: string[] }): Promise<string[]> {
  const temy = [...new Set(o.temy.filter(t => strokiTemy(t).length))]
  if (!temy.length) return []
  const zapas = temy.slice(0, OSNOVA.granMax)
  try {
    const r = await callJson<{ grani?: string[] }>({
      system: SYSTEM,
      user: `Блог психолога: «${o.fraza}».\nТемы психолога: ${temy.map(t => `«${t}»`).join(', ')}.\n\nВыбери от ${OSNOVA.granMin + 2} до ${OSNOVA.granMax} тем, которые прямо относятся к этому блогу. Пиши темы точно как в списке.\nОтвет только JSON: {"grani":["тема"]}`,
      effort: 'low', verbosity: 'low', maxTokens: 600, timeoutMs: 20000, userId: o.userId, operation: 'osnova_grani', knownNames: o.knownNames,
    })
    const est = new Set(temy)
    const g = [...new Set((r?.grani || []).map(t => String(t).trim()).filter(t => est.has(t)))].slice(0, OSNOVA.granMax)
    return g.length >= OSNOVA.granMin ? g : zapas
  } catch (e) {
    console.error('osnova_grani:', errTag(e))
    return zapas
  }
}

// строки приглашения голосом психолога, без канала (его добавляет код). Проверка кодом: без цены, гарантий, срочности,
// «лучший», отзывов (кодекс РПО), без «не X, а Y», короткие. Сбой: пусто, план берет спокойные запасные строки
// auditoriya: «кто приходит» из знакомства (02.12: без него модель писала «если ты устал» при аудитории из женщин)
export async function napisatPriglasheniya(o: { bol: string; vy: boolean; muzhskoy: boolean; userId: string; knownNames: string[]; auditoriya?: string | null }): Promise<string[]> {
  const rodChitatelya = /женщин/i.test(o.auditoriya || '') ? 'Читатели в основном женщины: к читателю в женском роде.' : /мужчин/i.test(o.auditoriya || '') ? 'Читатели в основном мужчины: к читателю в мужском роде.' : 'Читатели и мужчины, и женщины: к читателю без рода (без «устал», «устала», «готов»).'
  try {
    const r = await callJson<{ stroki?: string[] }>({
      system: SYSTEM,
      user: [
        `Психолог ведет блог «${o.bol}». Раз в 7-10 дней в конце подписи к тексту одна короткая строка: что с этим можно прийти на консультацию. Куда записываться, код допишет сам, в строке этого не пиши.`,
        `Напиши 4 разные строки от первого лица психолога (${o.muzhskoy ? 'мужчина' : 'женщина'}), к читателю на «${o.vy ? 'вы' : 'ты'}». ${rodChitatelya} Спокойно, без давления, как говорят знакомому: «С таким ко мне приходят часто, и с этим можно работать».`,
        'Нельзя: цена, скидка, «успей», «осталось мест», гарантии и обещания («избавлю», «вылечу», «навсегда»), «лучший», отзывы, восклицательные знаки, «не X, а Y», тире, буква ё. До 14 слов.',
        'Ответ только JSON: {"stroki":["..."]}',
      ].join('\n\n'),
      effort: 'low', verbosity: 'low', maxTokens: 500, timeoutMs: 20000, userId: o.userId, operation: 'osnova_prigl', knownNames: o.knownNames,
    })
    return [...new Set((r?.stroki || []).map(x => chistit(String(x)).replace(/[!]+/g, '.').replace(/[.\s]+$/, '')))]
      .filter(x => x && x.split(' ').length <= 16 && !zhestkayaReklama(x) && !hardAdPhrases(x).length && !NE_A(x))
      .slice(0, 4)
  } catch (e) {
    console.error('osnova_prigl:', errTag(e))
    return []
  }
}
