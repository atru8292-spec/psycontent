// Озвучка (28.11, Арина: «нам надо тоже писать как расшифровка, но только сценарий, то есть как живые»): написанный
// и проверенный сценарий рилса одним вызовом переводится в то, как его правда скажет живой человек в камеру. Образец:
// сырые куски живых расшифровок (dannye.json kuski.reels). Смысл, порядок, примеры и реплики те же; новая речь не
// берется, если в ней новые мысли по длине, пропали роли сценки, появился мат, способ или «не X, а Y».
import { callModel } from '../ai'
import { ochistit13, slova } from './tekst'
import { estNeA } from './pometki'
import { estSmert, estSposob } from '@/lib/mysli-o-smerti'

const SYSTEM = 'Ты превращаешь написанный сценарий рилса в то, как живой человек правда скажет это в камеру. Ответ: только новый текст речи, без пояснений.'
const MAT = /(?<![а-яё])(?:ху[йеияю]|пизд|бля|еба|ебл|ёба|сук[аи](?![а-яё])|нахер|херн|хрен)/iu
const ROL = /^\s*[А-ЯЁ][а-яё]*(?:\s+[а-яё]+){0,3}(?:,\s*[^:\n]{1,40})?\s*:/u
const roli = (t: string) => t.split('\n').filter(l => ROL.test(l)).length

export type Ozvuchka = { do: string; posle: string; vzyato: boolean; pochemu?: string }

export async function ozvuchit(o: {
  glavnoe: string; kuski: string[]; scenka: boolean; matMozhno: boolean
  deadline: number; userId?: string; knownNames: string[]
}): Promise<Ozvuchka> {
  const base = { do: o.glavnoe }
  if (o.deadline - Date.now() < 15000) return { ...base, posle: '', vzyato: false, pochemu: 'нет времени' }
  try {
    const user = [
      `Так звучит живая речь психологов в камеру (это расшифровки, их слова и мысли не бери):\n<живая речь>\n${o.kuski.join('\n\n')}\n</живая речь>`,
      'Перескажи сценарий ниже так, как его правда скажет живой человек: те же мысли, тот же порядок, те же примеры и реплики. Можно и нужно: длинная фраза через запятые на одном дыхании, а следом два слова; повторить главное другими словами; «ну», «вот», «короче», «да?» там, где человек так скажет; начать фразу и поправиться; не договорить. Нельзя: добавлять новые мысли, факты и примеры, менять смысл. Красивую фразу в конце скажи проще, как в разговоре.',
      o.scenka ? 'Это сценка: метки ролей в начале строк оставь как есть («Я:», «Мама:»), реплик столько же, каждая с новой строки.' : '',
      `${o.matMozhno ? '' : 'Мата нет, не добавляй. '}Буква «е» вместо «ё», без длинных тире.`,
      `<сценарий>\n${o.glavnoe}\n</сценарий>`,
    ].filter(Boolean).join('\n\n')
    const raw = await callModel({ system: SYSTEM, user, effort: 'low', verbosity: 'medium', maxTokens: 2500, timeoutMs: Math.min(30000, o.deadline - Date.now()), writer: true, userId: o.userId, operation: 'generate_post_zh13_ozvuchka', knownNames: o.knownNames })
    const nov = ochistit13(raw).replace(/^\s*Речь\s*:\s*/iu, '').replace(/[ёЁ]/g, m => (m === 'ё' ? 'е' : 'Е')).replace(/[—–]/g, ',').trim()
    const a = slova(o.glavnoe).length, b = slova(nov).length
    let pochemu = ''
    if (!nov) pochemu = 'пусто'
    else if (b < a * 0.8 || b > a * 1.6) pochemu = 'длина'
    else if (o.scenka && roli(nov) !== roli(o.glavnoe)) pochemu = 'роли'
    else if (!o.matMozhno && MAT.test(nov) && !MAT.test(o.glavnoe)) pochemu = 'мат'
    else if ((estSmert(o.glavnoe) || estSmert(nov)) && estSposob(nov) && !estSposob(o.glavnoe)) pochemu = 'способ'
    else if (estNeA(nov) && !estNeA(o.glavnoe)) pochemu = 'противопоставление'
    else if (/<|>|^(Подпись|Текст на экране|В кадре)\s*:/imu.test(nov)) pochemu = 'метки'
    return { ...base, posle: nov, vzyato: !pochemu, ...(pochemu ? { pochemu } : {}) }
  } catch {
    return { ...base, posle: '', vzyato: false, pochemu: 'ошибка вызова' }
  }
}
