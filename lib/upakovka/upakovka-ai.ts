// Упаковка профиля: живые куски текста моделью (только сервер). Имени психолога модель не видит, цен и фактов о нем
// не пишет: их ставит код (sborka.ts). Все ответы проходят проверки кодом, как фраза «для кого» (osnova-ai.ts).
import { callJson } from '../generation/ai'
import { situaciiTemy, parseKlienty } from '../anketa'
import { estNeA } from '../generation/zh13/pometki'
import { chistit, zhestkayaReklama } from '../kontent-plan/osnova'
import { NE_A, ZATERTO, TERMINY, kavychkiParnye, SYSTEM } from '../kontent-plan/osnova-ai'
import { errTag } from '../safe-error'
import { PERVAYA_MAX, type TekstyModeli } from './sborka'

const ZATERTO_PERV = /знакомо\s*\?|узна[а-яё]+\s+себя|внутри\s+пуст|помогаю/iu
// в базе обращение хранится кодом: ty, vy, vy_devochki. Раньше код искали словами «на вы», и психологам на «вы» упаковка
// писалась на «ты» (17.12). Поле пустое: старый ответ «по имени-отчеству» значит «вы», как в settings.ts addressOf
export const naVy = (kod: unknown, appeal?: unknown): boolean => kod ? /^vy/.test(String(kod)) : /отчеств/i.test(String(appeal || '')) && !/«ты»|на ты/i.test(String(appeal || ''))
const strokiTemy = (tema: string) => situaciiTemy(tema).filter(s => s.trim() && !estNeA(s))
const plohaya = (s: string) => !s || NE_A(s) || ZATERTO.test(s) || zhestkayaReklama(s) || !kavychkiParnye(s)
const chist = (x: unknown, n: number) => chistit(String(x || '')).replace(/!+/g, '.').slice(0, n)
// фраза клиента в кавычках, до 8 слов
function vKavychkah(x: unknown): string {
  const s = chist(x, 70).replace(/^[«"„]+|[»"“]+$/g, '').replace(/[.]+$/, '')
  return s && s.split(' ').length <= 9 ? `«${s}»` : ''
}

export async function napisatUpakovku(o: { bol: string; grani: string[]; metod?: string; profile: any; userId: string; knownNames: string[] }): Promise<TekstyModeli | null> {
  const k = parseKlienty(o.profile?.klienty)
  const zhizn = o.grani.slice(0, 6).flatMap(t => strokiTemy(t).slice(0, 2).map(s => `${t}: ${s}`))
  const vy = naVy(o.profile?.reader_address, o.profile?.appeal)
  const rod = o.profile?.author_gender === 'male' ? 'мужчина' : 'женщина'
  const user = [
    `Психолог (${rod}) ведет блог «${o.bol}». Темы: ${o.grani.map(t => `«${t}»`).join(', ')}.${k.gender ? ` Кто приходит: ${k.gender.toLowerCase()}.` : ''}${k.age.length ? ` Возраст: ${k.age.join(', ')}.` : ''}`,
    zhizn.length ? `Как живут люди с этими темами:\n${zhizn.map(x => `- ${x}`).join('\n')}` : '',
    o.metod ? `Как психолог описал свою работу своими словами: «${o.metod}».` : '',
    'Нужны тексты для профиля в Instagram: круг сторис «Терапия со мной», «Обо мне» и шапка. Факты (цену, стаж, образование) не пиши, их поставят отдельно. Ничего о психологе не выдумывай.',
    `Верни JSON:
- tema: 2-3 слова для поиска в Instagram, с чем работает, как ищут люди («тревога, отношения»), без терминов.
- bolKoroche: фраза «для кого» короче, до 60 знаков, с того же смысла, начинается с «для» или «Психолог для».
- pervye: две первые строки описания профиля, до 60 знаков каждая. Человек должен узнать в них свой вчерашний вечер. Обе строки про то же, что фраза «для кого»: человек, который ее прочитал, сразу понимает связь. Если ситуация из списка про другое (другие люди, другая беда), придумай свою под эту фразу. Возьми две разные ситуации, другие, чем во фразе «для кого» и в bolKoroche. Первая: вопрос к читателю на «${vy ? 'вы' : 'ты'}» про одно действие, которое видно со стороны. Вторая: без вопроса, одна сцена, в которой человек узнает себя; не начинай ее с «для» и «психолог для». К читателю без рода (без «устал», «устала»). Так говорят вслух знакомому. Нельзя: «знакомо?», «узнаешь себя?», «устали от», «чувствуешь, что», «помогаю», «быть сильной», «внутри пусто» и название чувства вместо действия.
- sChem: 4 фразы, как клиенты сами говорят о себе на первой встрече, от первого лица, до 7 слов каждая, разные ситуации своими словами, все про то же, что фраза «для кого» («Прокручиваю разговор весь вечер»).
- vstrecha: 3 коротких шага первой встречи, к читателю на «${vy ? 'вы' : 'ты'}», до 6 слов каждый, без обещаний («Знакомимся и говорим, что беспокоит»).
- sKem: 3 строки, с кем психолог работает, по поведению, до 8 слов каждая, без диагнозов. Каждая начинается со слова «С» («С теми, кто ...», «С мамами, которые ...»).`,
    'Нельзя: «не X, а Y», диагнозы и термины, обещания результата, «навсегда», «гарантия», «лучший», тире, буква ё, восклицательные знаки.',
    'Ответ только JSON: {"tema":"","bolKoroche":"","pervye":[],"sChem":[],"vstrecha":[],"sKem":[]}',
  ].filter(Boolean).join('\n\n')
  try {
    const r = await callJson<any>({ system: SYSTEM, user, effort: 'low', verbosity: 'low', maxTokens: 1500, timeoutMs: 30000, userId: o.userId, operation: 'upakovka', knownNames: o.knownNames })
    return proverenyeTeksty(r)
  } catch (e) {
    console.error('upakovka:', errTag(e))
    return null
  }
}

// ответ модели через код: длины, кавычки, запреты; что не прошло, выкидываем (лучше пусто, чем выдумка)
export function proverenyeTeksty(r: any): TekstyModeli | null {
  if (!r || typeof r !== 'object') return null
  const spisok = (x: unknown, n: number, m: number, fn = (v: unknown) => chist(v, n).replace(/[.]+$/, '')) =>
    (Array.isArray(x) ? x : []).map(fn).filter(s => s && !plohaya(s) && !TERMINY.test(s)).slice(0, m)
  const tema = chist(r.tema, 40).replace(/[.«»"]/g, '').toLowerCase()
  let bol = chist(r.bolKoroche, 70).replace(/[.]+$/, '')
  if (plohaya(bol) || bol.length > 70) bol = ''
  if (bol) bol = bol[0].toUpperCase() + bol.slice(1)
  const kak = chist(r.kakRabotayu, 260)
  const t: TekstyModeli = {
    tema: tema && !TERMINY.test(tema) && !ZATERTO.test(tema) ? tema : '',
    bolKoroche: bol,
    sChem: spisok(r.sChem, 70, 4, vKavychkah),
    kakRabotayu: kak && !plohaya(kak) && !TERMINY.test(kak) ? kak : '',
    vstrecha: spisok(r.vstrecha, 60, 3),
    // длиннее предела выкидываем целиком: обрубок посреди слова нельзя предлагать в шапку
    pervye: spisok(r.pervye, 300, 9).filter(s => s.length <= PERVAYA_MAX && !ZATERTO_PERV.test(s)).slice(0, 2),
    // под заголовком «С кем я работаю»: строка «Берешь на себя чужую работу» там не читается (прогон 17.12)
    sKem: spisok(r.sKem, 70, 9).filter(s => /^со? /i.test(s)).slice(0, 3),
  }
  return t.sChem.length || t.vstrecha.length || t.kakRabotayu ? t : null
}
