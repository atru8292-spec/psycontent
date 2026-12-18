// zh13: перепись только помеченной фразы (ZH13-PRAVKI-ARINY.md, 19.11). Один короткий вызов на фразу: «Скажи эту
// фразу проще и живее, смысл не меняй», рядом живой кусок того же формата и соседние фразы для смысла. Остальной
// текст не трогаем. Новую фразу не берем, если она заметно длиннее (больше чем в полтора раза и на 6 слов), снова
// попадает под ту же пометку, пустая, с метками или «ё»/тире. «Неудобные вопросы» не человеку переписываются
// целиком один раз (это делает pishi.ts новым вызовом писателя). Все в общем бюджете: нет времени, текст как есть.
import { callModel } from '../ai'
import { pometit, pometitRod, pometitShtamp, nachinaetsyaObrashcheniem, estNeA, DETSTVO, TEHNIKA, type Pometka, KANCELYARIT, lekciya } from './pometki'
import { aforizm, estGlagol, obshieCepochki } from './tekst'
import { podpisPerevertysh, kontrast } from './proverka'
import { ochistit13, slova, frazy } from './tekst'
import { PEREPIS_PODSKAZKA } from './pravki'
import { g16 } from './g15'
import { GIPERBOLA_RE, SOVET_RE } from './redaktor'
import { estSmert, estSposob, estPomosh } from '@/lib/mysli-o-smerti'

export type Perepis = { kod: string; do: string; posle: string; vzyato: boolean; pochemu?: string }

const SYSTEM = 'Ты редактор блога психолога. Ответ: только одна новая фраза (или несколько коротких фраз вместо нее), без кавычек и пояснений.'

function sosedi(text: string, fraza: string): string {
  const F = frazy(text)
  const i = F.findIndex(x => x.includes(fraza.slice(0, 40)) || fraza.includes(x))
  return i < 0 ? '' : F.slice(Math.max(0, i - 2), i + 3).join(' ')
}

export async function perepisatFrazy(o: {
  text: string; kod: string; nadpis: string; pometki: Pometka[]; kusok: string; mat: boolean; matPravilo?: string
  deadline: number; userId?: string; knownNames: string[]
  primery?: string[]   // живые строки темы: новая фраза на месте копии не должна снова совпадать с ними (27.11)
  auditoriya?: string  // пол аудитории из анкеты: новая фраза на месте пометки рода не должна снова быть с родом
  smert?: boolean      // писателю дано правило о мыслях о смерти: новая фраза без способа даже без слов о смерти
  rodAvtora?: 'm' | 'f' | ''  // для повторной проверки рода, как в pishi.ts (ревью 07.12)
  strogoDlina?: boolean       // карусель: новая фраза не длиннее старой больше чем на 2 слова, слайд должен влезть
  chuzhoy?: boolean; golos?: string              // кто говорит (тон, «ты» или «вы», род): раньше перепись этого не знала и сглаживала (15.12)
  zapasMs?: number            // сколько оставить после переписи (на подпись), по умолчанию 0
}): Promise<{ text: string; perepis: Perepis[] }> {
  const zadachi = o.pometki.filter((p, i, a) => p.kod !== 'adresat' && o.text.includes(p.fraza) && a.findIndex(q => q.fraza === p.fraza) === i).slice(0, 5)
  const perepis: Perepis[] = []
  const zapas = o.zapasMs || 0
  const ostatok = o.deadline - Date.now() - zapas
  if (!zadachi.length || ostatok < 8000) {
    for (const p of zadachi) perepis.push({ kod: p.kod, do: p.fraza, posle: '', vzyato: false, pochemu: 'нет времени' })
    return { text: o.text, perepis }
  }
  const res = await Promise.all(zadachi.map(async p => {
    // одна фраза бывает помечена несколькими кодами (редактор и код): новая проверяется по всем (ревью 07.12)
    const kody = [...new Set(o.pometki.filter(q => q.fraza === p.fraza).map(q => q.kod))]
    const est = (k: string) => kody.includes(k)
    try {
      const podskazki = kody.map(k => PEREPIS_PODSKAZKA[k]).filter(Boolean)
      const user = [
        // способ: смысл как раз меняем, убираем «как и чем» (ревью 28.11: «смысл не меняй» спорило с подсказкой)
        est('sposob') ? 'Перепиши эту фразу без способа и подробностей, мысль и чувство оставь.' : 'Скажи эту фразу проще и живее, смысл не меняй.',
        `<фраза>\n${p.fraza}\n</фраза>`,
        podskazki.map(pd => `${pd.chto}${pd.para ? ` Например, было: «${pd.para.bylo}», живо: «${pd.para.zhivo}». Слова примера не бери.` : ''}`).join(' '),
        `Рядом в тексте (для смысла, это не трогай):\n${sosedi(o.text, p.fraza)}`,
        o.golos ? `Это говорит психолог: ${o.golos}.` : '',
        o.chuzhoy ? 'Это рубрика «Перевожу на человеческий». После «Переводится как» говорит не психолог, а тот, чью фразу переводят: муж, мама, начальник. Он проболтался, зачем так сказал, своими словами, как дома на кухне, от своего «я». Начало «Переводится как» оставь.' : '',
        `Так звучит живая речь (ее слова не бери):\n${o.kusok}`,
        `Как сказал бы живой человек другу, понятно с первого раза. ${o.matPravilo ? `${o.matPravilo} ` : o.mat ? '' : 'Без мата. '}Буква «е» вместо «ё», без длинных тире.`,
      ].filter(Boolean).join('\n\n')
      const raw = await callModel({ system: SYSTEM, user, effort: 'low', verbosity: 'low', maxTokens: 600, timeoutMs: Math.min(20000, o.deadline - Date.now() - zapas), writer: true, userId: o.userId, operation: 'generate_post_zh13_fraza', knownNames: o.knownNames })
      let nov = ochistit13(raw).replace(/^[«"]|[»"]$/g, '').replace(/\n+/g, ' ').trim()
      // открытая кавычка без закрытой (модель обрывает реплику): закрываем
      if ((nov.match(/«/g) || []).length > (nov.match(/»/g) || []).length) nov += '»'
      // фраза кончала длинную реплику («...что я не справилась».), а новая потеряла закрывающую кавычку: реплика слипалась
      // с текстом автора (прогон S10a, 15.12). Возвращаем ее, если в старой закрывающих было больше, чем открывающих
      const lishnie = (x: string) => (x.match(/»/g) || []).length - (x.match(/«/g) || []).length
      if (lishnie(p.fraza) > 0 && lishnie(nov) < lishnie(p.fraza)) nov = nov.replace(/([.!?…]*)$/u, '»$1')
      const a = slova(p.fraza).length, b = slova(nov).length
      let pochemu = ''
      if (!nov) pochemu = 'пусто'
      // «Переводится как ...» и «Перевожу с ...» держат рубрику: без них вышло «То есть: меня же все устраивает» (F2, 15.12)
      else if (/^[«"\s]*(?:Переводится|Перевожу\s+с)/u.test(p.fraza) && !new RegExp(`^[«"\\s]*${/Перевожу/u.test(p.fraza.slice(0, 12)) ? 'Перевожу\\s+с' : 'Переводится'}`, 'u').test(nov)) pochemu = 'пропало начало'
      else if (b > a * 1.5 && b > a + 6) pochemu = 'длиннее'
      else if (o.strogoDlina && b > a + 2) pochemu = 'длиннее'
      else if (pometit(nov, o.kod).some(x => est(x.kod))) pochemu = 'та же пометка'
      else if (pometit(nov, o.kod).length) pochemu = 'новая пометка'
      // обрывки: вместо трех коротких фраз нужна одна мысль, а не те же обрывки другими словами
      else if ((est('obryvki') || est('rvano')) && frazy(nov).length >= 3) pochemu = 'опять обрывки'
      else if (est('obrashchenie') && frazy(nov).some(nachinaetsyaObrashcheniem)) pochemu = 'та же пометка'
      else if (est('moral_konec') && (frazy(nov).some(aforizm) || /не\s+в\s+том/iu.test(nov))) pochemu = 'снова мораль'
      else if (est('lekciya') && lekciya(nov)) pochemu = 'снова лекция'
      else if (estNeA(nov)) pochemu = 'снова противопоставление'
      else if (g16() && KANCELYARIT.test(nov) && !KANCELYARIT.test(p.fraza)) pochemu = 'канцелярит'
      else if (est('detstvo') && DETSTVO.test(nov)) pochemu = 'снова схема детства'
      else if (est('kopiya_zhizni') && (o.primery || []).some(x => obshieCepochki(nov, x, 5).length)) pochemu = 'снова копия'
      else if (est('rod') && pometitRod(nov, o.auditoriya || '', o.kod, o.rodAvtora || '').length) pochemu = 'снова род'
      else if (est('tehnika') && TEHNIKA.test(nov)) pochemu = 'снова техника'
      // новая фраза без глагола там, где он был, висит обрывком (07.12: «Хоть ненадолго дать кому-то позаботиться о тебе.»)
      else if (estGlagol(p.fraza) && !frazy(nov).some(estGlagol) && !(o.chuzhoy && YA_DELAYU.test(nov))) pochemu = 'обрывок без глагола'
      else if (est('giperbola') && GIPERBOLA_RE.test(nov)) pochemu = 'снова преувеличение'
      else if (est('sovet_konec') && frazy(nov).some(x => SOVET_RE.test(x))) pochemu = 'снова совет'
      else if (pometitShtamp(nov, o.kod).length) pochemu = 'снова дежурная поддержка'
      // в тексте о мыслях о смерти новая фраза без способа (у любой пометки, и если о смерти заговорила сама новая фраза)
      else if ((o.smert || estSmert(o.text) || estSmert(nov)) && estSposob(nov)) pochemu = 'снова способ'
      // фраза о том, что с такими мыслями идут к специалисту, при переписи не теряется
      else if (estPomosh(p.fraza) && !estPomosh(nov)) pochemu = 'пропал специалист'
      else if (/<|>|^(Речь|Подпись|Текст на экране)\s*:/i.test(nov)) pochemu = 'метки'
      return { kod: p.kod, do: p.fraza, posle: nov, vzyato: !pochemu, ...(pochemu ? { pochemu } : {}) }
    } catch {
      return { kod: p.kod, do: p.fraza, posle: '', vzyato: false, pochemu: 'ошибка вызова' }
    }
  }))
  let text = o.text
  for (const r of res) {
    perepis.push(r)
    // заменяем только первое вхождение помеченной фразы, остальной текст как был
    if (r.vzyato) text = text.replace(r.do, () => r.posle)
  }
  return { text, perepis }
}

// подпись с моралью (или у карусели zh6 с вопросом подписчикам): переписываем только подпись одним коротким вызовом
// по живым подписям-образцам. Новая тоже с моралью, с вопросом, длинная или с пометкой: оставляем старую.
// «Я сделаю вид, что вы плохой человек»: estGlagol не знает «сделаю», и хорошую замену отклоняли (F8, 15.12)
export const YA_DELAYU = /(?<![а-яё])я\s+(?:(?:не|тебе|тебя|вам|вас|это|уже|еще|просто|потом|сам|сама|все)\s+){0,2}(?!(?:такую|одну|свою|твою|вашу|эту|самую|всю|кому|чему|сразу)(?![а-яё]))[а-яё]{2,}[ую](?:сь)?(?![а-яё])/iu
export async function perepisatPodpis(o: {
  podpis: string; glavnoe: string; prichina: 'moral' | 'vopros' | 'perevertysh' | 'pereskaz' | 'spor'; obrazcy: string[]; mat: boolean; matPravilo?: string
  pereskaz?: (p: string) => boolean
  blok?: string        // задание подписи того же варианта, что у писателя (podpis.ts podpisBlok), вместо образцов
  gluboko?: boolean    // глубокое описание у роликов без речи (podpis.ts GLUBOKO): свой хвост и больше токенов (ревью 18.12)
  auditoriya?: string  // пол аудитории: новая подпись тоже без чужого рода (28.11, «чего хочешь сама» при аудитории «Все»)
  deadline: number; userId?: string; knownNames: string[]; moral: (p: string) => boolean; vopros: (p: string) => boolean
}): Promise<Perepis> {
  const base = { kod: `podpis_${o.prichina}`, do: o.podpis }
  if (o.deadline - Date.now() < 8000) return { ...base, posle: '', vzyato: false, pochemu: 'нет времени' }
  try {
    const user = [
      `Перепиши подпись под публикацией. Сейчас она ${o.prichina === 'spor' ? 'спорит с текстом: говорит о человеке то, что противоречит тексту. Новая подпись не противоречит ни одной детали текста' : o.prichina === 'pereskaz' ? 'пересказывает то, что зритель уже увидел' : o.prichina === 'moral' ? 'кончается выводом, как мораль' : o.prichina === 'perevertysh' ? 'из коротких фраз с противопоставлением, как афоризм-перевертыш, это режет глаз' : 'кончается дежурным вопросом подписчикам'}.`,
      o.blok ? o.blok : `Так звучат живые подписи (их слова не бери):\n${o.obrazcy.map(x => `- ${x}`).join('\n')}`,
      `Текст, под которым подпись:\n<текст>\n${o.glavnoe.slice(0, 1500)}\n</текст>`,
      `<подпись>\n${o.podpis}\n</подпись>`,
      o.gluboko ? 'Без морали в конце, без игры слов, которую надо разгадывать, и без вопроса зрителю: последняя фраза из жизни человека.' : `${o.blok ? '' : '3-5 коротких фраз обычной речью, прямо к зрителю, героев не пересказывай. Дай то, чего в ролике нет: назови, что с человеком происходит и почему, или один маленький шаг, или поддержку. Конкретно и без абстрактных слов, как сказал бы подруге. '}Без морали в конце, без противопоставления, без игры слов и иронии, которую надо разгадывать. В конце можно один конкретный вопрос зрителю про его жизнь. Не начинай с «Можно» и «Иногда». ${o.matPravilo ? `${o.matPravilo} ` : o.mat ? '' : 'Без мата. '}Буква «е» вместо «ё», без длинных тире. Ответ: только новая подпись.`,
    ].join('\n\n')
    const raw = await callModel({ system: SYSTEM, user, effort: 'low', verbosity: 'low', maxTokens: o.gluboko ? 1500 : 600, timeoutMs: Math.min(20000, o.deadline - Date.now()), writer: true, userId: o.userId, operation: 'generate_post_zh13_podpis', knownNames: o.knownNames })
    const nov = ochistit13(raw).replace(/^Подпись\s*:\s*/i, '').replace(/^[«"]|[»"]$/g, '').trim()
    let pochemu = ''
    if (!nov) pochemu = 'пусто'
    // ответ мог оборваться на пределе токенов (ai.ts не смотрит finish_reason): без знака в конце не берем (ревью 18.12)
    else if (!/[.!?…»)\p{Extended_Pictographic}]\s*$/u.test(nov)) pochemu = 'оборвано'
    else if (o.moral(nov)) pochemu = 'снова мораль'
    else if (podpisPerevertysh(nov)) {
      // новая тоже перевертыш: оставляем одну спокойную фразу из нее (с глаголом, без противопоставления)
      const odna = frazy(nov).find(f => slova(f).length >= 5 && estGlagol(f) && !kontrast(f) && !o.moral(f) && !o.vopros(f))
      if (odna) return { ...base, posle: odna, vzyato: true, pochemu: 'одна фраза из перевертыша' }
      pochemu = 'снова перевертыш'
    }
    else if (o.vopros(nov)) pochemu = 'снова вопрос'
    else if (o.pereskaz && o.pereskaz(nov)) pochemu = 'снова пересказ'
    else if (o.auditoriya !== undefined && pometitRod(nov, o.auditoriya).length) pochemu = 'род'
    else if (slova(nov).length > Math.max(90, slova(o.podpis).length * 1.5)) pochemu = 'длиннее'
    else if (/^(можно|иногда)(?![а-яё])/i.test(nov)) pochemu = 'шаблон начала'
    // фраза о специалисте в подписи текста о мыслях о смерти не теряется; способ не появляется
    else if (estPomosh(o.podpis) && !estPomosh(nov)) pochemu = 'пропал специалист'
    else if ((estSmert(o.glavnoe) || estSmert(nov)) && estSposob(nov)) pochemu = 'способ'
    return { ...base, posle: nov, vzyato: !pochemu, ...(pochemu ? { pochemu } : {}) }
  } catch {
    return { ...base, posle: '', vzyato: false, pochemu: 'ошибка вызова' }
  }
}
