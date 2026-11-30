// zh13: пометки только явного непонятного (ZH13-PRAVKI-ARINY.md, 19.11). Лучше пропустить, чем пометить живое:
// мат, метафоры, обрывки и неровный ритм не трогаем, слова не запрещаем. Пометка это фраза текста и ее код;
// перепись делает perepis.ts одним коротким вызовом на фразу.
import { frazy, slova, obshieCepochki, nGrams } from './tekst'
import { frazySposob } from '@/lib/mysli-o-smerti'

export type Pometka = { kod: string; fraza: string }
export const POMETKI: Record<string, string> = {
  anketa_geroya: 'Анкета героя (возраст и имущество подряд)',
  sud_dokumenty: 'Суд и документы про чувства',
  perevozhu: '«Перевожу.» или «прилетает» про сообщение',
  obryvki: 'Три одинаковых обрывка подряд',
  telo: 'Эмоция через тело (живот, плечи, челюсть, ком, кулаки, дыхание)',
  adresat: 'Неудобные вопросы не человеку',
  obrashchenie: '«Слушай», «Смотри», «Знаешь» в начале фразы повторяется',
  rvano: 'Рвано: три и больше фраз до 4 слов подряд',
  moral_konec: 'Мораль в конце текста',
  kopiya_zhizni: 'Почти дословно из живого примера темы (5 слов подряд)',
  tam_gde: 'Парная конструкция «не там, где..., а там, где...»',
  ne_a: 'Противопоставление «не X, а Y», «не потому, что..., а потому, что...»',
  detstvo: 'Схема «когда дома было так, вы научились»',
  rod: 'Род читателя не тот, что у аудитории',
  shtamp: 'Дежурная поддержка («это тоже важно», «тоже имеет значение»)',
  sposob: 'Способ или подробности в тексте о мыслях о смерти',
}

// Способ в тексте о мыслях о смерти (28.11, lib/mysli-o-smerti.ts): фраза переписывается первой, остаток вырезает pishi.ts
// smert: писателю дано правило (повод в строках, теме или мысли): ищем способ, даже если в тексте нет слов о смерти
export const pometitSposob = (text: string, smert = false): Pometka[] => frazySposob(frazy(text), text, smert).map(fraza => ({ kod: 'sposob', fraza }))

// Дежурная поддержка (28.11, Арина: «Твое «мне не хочется продолжать» тоже имеет значение» непонятно): «это тоже важно»,
// «тоже имеет значение», «тебе тоже нужны силы». У 209 живых текстов zh13/dannye.json ни разу, у наших 8 на 96.
const SHTAMP = /(?<!\p{L})тоже\s+(?:\p{L}+\s+){0,1}(?:важн\p{L}*|имеет\s+значение|имеют\s+значение|нужн\p{L}*\s+силы|заслуживает|заслуживаешь|имеешь\s+право)(?!\p{L})/iu
export function pometitShtamp(text: string): Pometka[] {
  // реплики ролей не трогаем: «Мама: мне тоже важно, во сколько ты придешь» в сценке живая (ревью 28.11)
  return [...new Set(frazy(bezRoley(text)).filter(f => SHTAMP.test(f)))].map(fraza => ({ kod: 'shtamp', fraza }))
}

// Род читателя (27.11, прогон 2: «сам видишь», «ты не обязан быть сильным», «как ты доехал» при аудитории «Все»).
// Смешанная аудитория: метим и женский, и мужской род в обращении к читателю; «в основном женщины»: мужской;
// «в основном мужчины»: женский. Только с «ты/вы» рядом (без них это сам автор: его род известен и верен) и
// не в репликах ролей (мама, клиентка по смыслу бывают с родом). В «Неудобных вопросах» «ты» это тот, кого спрашивают
// (партнер, мама), а не читатель: формат не проверяем.
// прошедшее время только сразу после «ты/вы» (через частицу): иначе «ты смотришь сериал», «ты идешь на вокзал»
// метились родом (ревью 28.11); краткие формы и «сама/один» можно через одно-два слова («ты ведь не обязан»)
const CHASTICY = '(?:(?:не|же|уже|тоже|опять|снова|ведь|и|все|просто|так|сразу)\\s+){0,2}'
const ROD_Z = new RegExp(`(?<!\\p{L})(?:ты|вы)\\s+(?:${CHASTICY}\\p{L}{2,}(?:ла|лась)|(?:\\p{L}+\\s+){0,2}(?:сама|одна|должна|готова|рада|виновата|уверена|обязана|сильной))(?!\\p{L})`, 'iu')
const ROD_M = new RegExp(`(?<!\\p{L})(?:(?:ты|вы)\\s+(?:${CHASTICY}(?:\\p{L}{1,}(?:ал|ял|ел|ил|ыл|ул|ол|ался|ялся|елся|ился)|(?:с|по|за)?мог|(?:при|от)?вык|лег|сел|(?:у|при|на|во|вы|за|подо|по)шел|(?:вы)?рос)|(?:\\p{L}+\\s+){0,2}(?:сам|один|должен|готов|рад|виноват|уверен|обязан|сильным))|сам\\s+(?:видишь|знаешь|понимаешь|решаешь|выбираешь))(?!\\p{L})`, 'iu')
const ROD_SR = new RegExp(`(?<!\\p{L})(?:ты|вы)\\s+${CHASTICY}(?:обязано|должно|готово|само|одно|виновато|уверено|устало|смогло|сделало|захотело)(?!\\p{L})`, 'iu')
const NE_A_ODNA = /(?<![а-яё])(?:не\s+потому,?\s+что[^.!?]{1,120},\s*а\s+потому|дело\s+не\s+в\s+[^.!?]{1,80},\s*а\s+в(?![а-яё])|не\s+(?:в|про|о|об)\s+[^.,!?]{1,50},\s*а\s+(?:в|про|о|об)\s|не\s+просто\s+[^.,!?]{1,40},\s*а\s)/iu
const NE_A_NACH = /^[«"\s]*(?:(?:и|но)\s+)?(?:не\s+потому,?\s+что|дело\s+не\s+в|не\s+то,?\s+(?:что|почему)|это\s+не\s+про)(?![а-яё])/iu
const ROLEVYE = new Set(['scenka', 'golos', 'sessiya', 'pov_scenka', 'dve_zhizni', 'film_bez', 'film_lico', 'do_posle', 'kabinet'])
export const DETSTVO = /(?<![а-яё])(?:когда|если)\s+(?:(?:дома|в\s+детстве|в\s+семье|в\s+\d+\s+лет|в\s+(?:три|четыре|пять|шесть|семь|восемь)\s+(?:года|лет))[^.!?]{0,160}?|(?:мама|родители|раньше)[^.!?]{0,60}?(?:(?!(?:или|если|мало|тепло|зло|пока)(?!\p{L}))\p{L}+(?:ли|ла|ло|л)|было)(?!\p{L})[^.!?]{0,100}?)(?:вы|ты)\s+(?:научил\p{L}*|привык\p{L}*|усвоил\p{L}*|выучил\p{L}*)/iu
const ROL = /^\s*[А-ЯЁ][а-яё]*(?:\s+[а-яё]+){0,3}(?:,\s*[^:\n]{1,40})?\s*:/u
export const estNeA = (s: string) => NE_A_ODNA.test(s) || frazy(s).some((f, i, F) => (NE_A_NACH.test(f) && /^[«"\s]*А\s/u.test(F[i + 1] || '')) || (() => { const a = f.match(/^[«"\s]*(ты|вы)\s+не\s+(\p{L}+)/iu), b = (F[i + 1] || '').match(/^[«"\s]*(ты|вы)\s+(\p{L}+)/iu); return !!a && !!b && a[1].toLowerCase() === b[1].toLowerCase() && a[2].toLowerCase() === b[2].toLowerCase() })())
// строка с ролью («Мама:», «Я:», «Сестра с ключами:»): до четырех слов перед двоеточием в начале строки
export const bezRoley = (text: string) => text.split('\n').filter(l => !/^\s*[А-ЯЁ][а-яё]*(?:\s+[а-яё]+){0,3}(?: \d)?(?:,\s*[^:\n]{1,40})?\s*:/u.test(l)).join('\n')
export function pometitRod(text: string, auditoriya: string, kod = ''): Pometka[] {
  if (kod === 'voprosy') return []
  const zh = /женщин/i.test(auditoriya), m = /мужчин/i.test(auditoriya)
  // средний род к читателю («ты не обязано») не по-русски при любой аудитории (28.11, прогон zhivoy: так модель обходила род)
  const ploho = (f: string) => ROD_SR.test(f) || (!zh && ROD_Z.test(f)) || (!m && ROD_M.test(f))
  return [...new Set(frazy(bezRoley(text)).filter(ploho))].map(fraza => ({ kod: 'rod', fraza }))
}

// Фраза почти дословно из живых строк темы (27.11): строки даются писателю образцом уровня, брать их нельзя,
// иначе у разных психологов выходят одинаковые фразы. 5 слов подряд с примером: перепись этой фразы своими словами.
// svoe: мысль автора и факты из его историй; цепочки, которые есть в них, копией не считаются (это слова автора)
export function pometitKopiyuZhizni(text: string, primery: string[], svoe: string[] = []): Pometka[] {
  if (!primery.length) return []
  const avtor = nGrams(svoe.join('\n'), 5)
  const kopiya = (f: string) => primery.some(p => obshieCepochki(f, p, 5).some(c => !avtor.has(c)))
  return [...new Set(frazy(text).filter(kopiya))].map(fraza => ({ kod: 'kopiya_zhizni', fraza }))
}

const VOZRAST = /(?<!\p{L})(?:\d{2}|двадцат\p{L}*|тридцат\p{L}*|сорок\p{L}*|пятьдесят\p{L}*|шестьдесят\p{L}*)(?:\s+с\s+лишним|\s+лет|\s+год\p{L}*)?(?!\p{L})/iu
const IMUSHCHESTVO = /(?<!\p{L})(машин\p{L}*|ипотек\p{L}*|квартир\p{L}*|дач\p{L}*|кредит\p{L}*|бизнес\p{L}*|двое детей|трое детей|муж и|жена и|должност\p{L}*|своя компания|загородн\p{L}* дом)(?!\p{L})/giu
// суд и бумаги в значении чувств (решение Арины 19.11). Две группы: суд и иск метим, если рядом нет юридического
// дела; «презентация», «доклад», «согласовать», «должность», «протокол» метим, если в этой или соседней фразе нет работы
// (настоящая презентация на работе живая). «Вынести приговор» не метим: живой оборот.
const SUD = /(?<!\p{L})(суд|суда|суде|судом|судить|судишь|судит|иск|иска|иском|встречн\p{L}* иск)(?!\p{L})/iu
const BUMAGI = /(?<!\p{L})(должност\p{L}*|согласова\p{L}*|доклад\p{L}*|презентаци\p{L}*|протокол\p{L}*)(?!\p{L})/iu
const YUR = /(?<!\p{L})(юрист\p{L}*|адвокат\p{L}*|алимент\p{L}*|судь[яиеюй]\p{L}*|заявлени\p{L}*|исков\p{L}*)(?!\p{L})/iu
const RABOTA = /(?<!\p{L})(начальни\p{L}*|руководител\p{L}*|коллег\p{L}*|офис\p{L}*|совещани\p{L}*|планерк\p{L}*|конференци\p{L}*|работ\p{L}*|заказчик\p{L}*|клиент\p{L}*|проект\p{L}*|отчет\p{L}*|договор\p{L}*|вакансi?\p{L}*|собеседовани\p{L}*)(?!\p{L})/iu
const PRILETAET = /(?<!\p{L})прилета\p{L}*|(?<!\p{L})прилетел\p{L}*/iu
const SOOBSHCHENIE = /(?<!\p{L})(сообщени\p{L}*|в ответ|в чат\p{L}*|смс|голосов\p{L}*|переписк\p{L}*|пишет|написал\p{L}*|ответ\p{L}*|коммент\p{L}*)(?!\p{L})/iu
const TELO_STARO = /(перестал\p{L}*\s+дышать|дышать\s+перестал\p{L}*|сжат\p{L}*\s+(?:\p{L}+\s+)?кулак\p{L}*|сжима\p{L}*\s+(?:\p{L}+\s+)?кулак\p{L}*|кулаки\s+сжат\p{L}*|задерж\p{L}*\s+(?:\p{L}+\s+)?дыхани\p{L}*|затаи\p{L}*\s+дыхани\p{L}*|(?:ком|комок)\s+в\s+(?:горле|груди))/iu
// часть тела и ее состояние рядом (до двух слов между, в любом порядке): «живот сжимается», «плечи уже напряжены»,
// «сжимаю челюсть», «дыхание сбивается» (правка Арины 19.11). Совет «сделай вдох» не метим: нужен глагол состояния.
const CHAST = String.raw`(?:живот\p{L}*|плеч\p{L}*|челюст\p{L}*|кулак\p{L}*|кулаки|дыхани\p{L}*|комок|ком)`
const SOST = String.raw`(?:сжима\p{L}*|сжал\p{L}*|сжат\p{L}*|сжа\p{L}*|скруч\p{L}*|свод\p{L}*|свел\p{L}*|крут\p{L}*|холоде\p{L}*|похолод\p{L}*|напряж\p{L}*|напряг\p{L}*|подним\p{L}*|поднял\p{L}*|подняты|зажат\p{L}*|зажим\p{L}*|камене\p{L}*|окамен\p{L}*|стис\p{L}*|сбива\p{L}*|сбил\p{L}*|сбит\p{L}*|перехват\p{L}*|учаща\p{L}*|замира\p{L}*|замер\p{L}*|подступа\p{L}*|встал\p{L}*|стоит|болят|болит|ноют|ноет|заныл\p{L}*)`
const TELO_RYADOM = new RegExp(String.raw`(?<!\p{L})(?:${CHAST}\s+(?:\p{L}+\s+){0,2}${SOST}|${SOST}\s+(?:\p{L}+\s+){0,2}${CHAST})(?!\p{L})`, 'iu')
const TELO = { test: (f: string) => TELO_STARO.test(f) || TELO_RYADOM.test(f) }
// адресат «неудобных вопросов»: человек (кто-то из жизни зрителя)
const CHELOVEK = /(?<!\p{L})(мам\p{L}*|пап\p{L}*|отц\p{L}*|отец|матер\p{L}*|мать|муж\p{L}*|жен\p{L}*|партнер\p{L}*|бывш\p{L}*|начальни\p{L}*|руководител\p{L}*|босс\p{L}*|свекров\p{L}*|тещ\p{L}*|свекр\p{L}*|подруг\p{L}*|друг\p{L}*|сестр\p{L}*|брат\p{L}*|родител\p{L}*|родн\p{L}*|родственни\p{L}*|коллег\p{L}*|советчик\p{L}*|бабушк\p{L}*|дедушк\p{L}*|сын\p{L}*|дочер\p{L}*|дочк\p{L}*|ребенк\p{L}*|детям|психолог\p{L}*|терапевт\p{L}*|врач\p{L}*|учител\p{L}*|соседк\p{L}*|сосед\p{L}*|парн\p{L}*|девушк\p{L}*|человек\p{L}*|людям|тем,\s+кто|тому,\s+кто|той,\s+кто|знаком\p{L}*|заказчик\p{L}*|клиент\p{L}*|блогер\p{L}*|тренер\p{L}*|себе)(?!\p{L})/iu

// форматы из надписей и кадров: короткие строки там и есть формат
const BEZ_RVANO = ['ekran', 'pov_assoc', 'pov_scenka', 'slyshit', 'film_bez', 'kabinet', 'ozhidanie']

export function rubrikaVoprosov(t: string): string | null {
  const m = String(t).match(/неудобные\s+вопросы\s+(.{2,80}?)\s+за\s+(?:вас|тебя)/iu)
  return m ? m[1].replace(/[«»"]/g, '').trim() : null
}

const TAM_GDE = /там,\s+где/giu

// пометки на основе текста (без подписи у рилса: подпись проверяется своими правилами)
export function pometit(glavnoe: string, kod: string, nadpis = ''): Pometka[] {
  const out: Pometka[] = []
  const F = frazy(glavnoe)
  const add = (k: string, f: string) => { if (!out.some(x => x.fraza === f)) out.push({ kod: k, fraza: f }) }
  F.forEach((f, i) => {
    // метки «Слайд N:» карусели в окно не идут: это не про работу
    const okno = F.slice(Math.max(0, i - 1), i + 2).join(' ').replace(/(?:^|\s)Слайд\s*\d+\s*:/gu, ' ')
    // анкета героя: возраст и два пункта имущества или статуса в одной фразе
    if (VOZRAST.test(f) && new Set((f.match(IMUSHCHESTVO) || []).map(x => x.toLowerCase())).size >= 2) add('anketa_geroya', f)
    if ((SUD.test(f) && !YUR.test(okno)) || (BUMAGI.test(f) && !RABOTA.test(okno))) add('sud_dokumenty', f)
    if (/^[«"]?\s*Перевожу[.!]?\s*[»"]?$/iu.test(f) || (PRILETAET.test(f) && SOOBSHCHENIE.test(f))) add('perevozhu', f)
    if (TELO.test(f)) add('telo', f)
  })
  // три и больше коротких обрывка подряд с одним первым словом («Не разбивать. Не спорить. Не попадаться»)
  for (let i = 0; i + 2 < F.length; i++) {
    const w = F.slice(i, i + 3)
    // метки ролей («Клиент:») не считаем словами обрывка
    const sl = w.map(x => slova(x.replace(/^\s*[А-ЯЁ][а-яё]+(?: \d)?\s*:\s*/u, '')))
    // одна реплика (без переноса строки между обрывками), без вопросов: в диалоге «На кого? / На него» это живой обмен
    const i0x = glavnoe.indexOf(w[0]), i2x = glavnoe.indexOf(w[2], i0x)
    const odnaStroka = i0x >= 0 && i2x >= 0 && !glavnoe.slice(i0x, i2x).includes('\n')
    if (odnaStroka && !w.some(x => /\?/.test(x)) && sl.every(x => x.length >= 1 && x.length <= 4) && sl.every(x => x[0] === sl[0][0])) { const i0 = glavnoe.indexOf(w[0]), i2 = glavnoe.indexOf(w[2], i0); add('obryvki', i0 >= 0 && i2 >= 0 ? glavnoe.slice(i0, i2 + w[2].length) : w.join(' ')); i += 2 }
  }
  // рвано: три и больше фраз до 4 слов подряд в одной реплике, без вопросов (правка Арины 19.11: «В тридцать два.
  // Пошла учиться. Не в двадцать, да. Но пошла.»). Место, уже помеченное как одинаковые обрывки, второй раз не метим.
  // Ищем внутри одной строки; строки с ролью («Клиентка:», «Кадр 2:») не трогаем: в диалоге и в кадрах короткие
  // реплики живые. Ремарки в звездочках не считаем фразами.
  const obr = out.filter(x => x.kod === 'obryvki').map(x => x.fraza)
  if (!BEZ_RVANO.includes(kod)) for (const line of glavnoe.split('\n')) {
    if (/^\s*[А-ЯЁA-Z][^:«»\n]{0,30}:/u.test(line)) continue
    const L = frazy(line.replace(/\*[^*]*\*/g, ' '))
    // заголовок раздела в начале строки («Первая работа.», «Все.»: до двух слов в начале строки) и хвост цитаты
    // («...мешать». И замолчи.) в счет не идут
    if (L.length && slova(L[0]).length <= 2 && !/[,]/.test(L[0])) L.shift()
    for (let i = 0; i < L.length; i++) {
      const korotk = (x: string) => !/\?/.test(x) && !/^[^«]*»/.test(x) && slova(x).length <= 4
      if (!korotk(L[i])) continue
      let j = i
      while (j + 1 < L.length && korotk(L[j + 1])) j++
      if (j - i + 1 >= 3) {
        const i0 = line.indexOf(L[i]), i2 = line.indexOf(L[j], i0)
        const kusok = i0 >= 0 && i2 >= 0 ? line.slice(i0, i2 + L[j].length) : ''
        if (kusok && !obr.some(o => o.includes(L[i]) || kusok.includes(o))) add('rvano', kusok)
      }
      i = j
    }
  }
  // парная конструкция «не всегда там, где..., иногда там, где...» (оценка Арины 27.11: «ИИ-конструкции»): в двух соседних
  // фразах два «там, где» и противопоставление. У 209 живых текстов zh13/dannye.json ни разу, поэтому метим кодом.
  // Метим обе фразы куском текста как есть: перепись дает одну обычную фразу вместо пары.
  for (let i = 0; i + 1 < F.length; i++) {
    const para = `${F[i]} ${F[i + 1]}`
    if ((para.match(TAM_GDE) || []).length >= 2 && /(?<![а-яё])(не|иногда|а)(?![а-яё])/iu.test(para)) {
      const i0 = glavnoe.indexOf(F[i]), i1 = glavnoe.indexOf(F[i + 1], i0)
      if (i0 >= 0 && i1 >= 0) { add('tam_gde', glavnoe.slice(i0, i1 + F[i + 1].length)); i++ }
    }
  }
  // «не X, а Y» (28.11: запрет номер один из CLAUDE.md; после правила «находки» вырос с 0 до 4 на 9 текстов, у живых в 7 из 180):
  // одной фразой («дело не в X, а в Y») или парой соседних («Не потому, что X. А потому, что Y.»); реплики ролей не трогаем
  // роли отбрасываем только у форматов с репликами: иначе «Скажу честно: ...» пропадало бы из проверки (ревью 28.11)
  const FN = frazy(ROLEVYE.has(kod) ? bezRoley(glavnoe) : glavnoe)
  // «Когда дома на желания отвечали «обойдешься», вы научились...» (30.11: у живых 0 из 180, у наших 3 из 48); у ролей это прием персонажа
  if (!['rol', 'vrednye', 'p_antisovet'].includes(kod)) for (const f of FN) if (DETSTVO.test(f)) add('detstvo', f)
  for (let i = 0; i < FN.length; i++) {
    if (NE_A_ODNA.test(FN[i])) { add('ne_a', FN[i]); continue }
    // «Ты не ищешь выгодную цену. Ты ищешь покупку...»: тот же глагол с «не» и без (слепой судья 28.11)
    const tn = FN[i].match(/^[«"\s]*(ты|вы)\s+не\s+(\p{L}+)/iu), ty = FN[i + 1]?.match(/^[«"\s]*(ты|вы)\s+(\p{L}+)/iu)
    const tyNeTy = !!tn && !!ty && tn[1].toLowerCase() === ty[1].toLowerCase() && tn[2].toLowerCase() === ty[2].toLowerCase()
    if (i + 1 < FN.length && ((NE_A_NACH.test(FN[i]) && /^[«"\s]*А\s/u.test(FN[i + 1])) || tyNeTy)) {
      const i0 = glavnoe.indexOf(FN[i]), i1 = glavnoe.indexOf(FN[i + 1], i0)
      if (i0 >= 0 && i1 >= 0) { add('ne_a', glavnoe.slice(i0, i1 + FN[i + 1].length)); i++ }
    }
  }
  if (kod === 'voprosy') {
    const r = rubrikaVoprosov(`${nadpis}\n${glavnoe}`)
    if (r && !CHELOVEK.test(r)) add('adresat', r)
  }
  return out
}

// обращение в начале фразы («Слушай,», «Смотри,», «Знаешь,», правка Арины 19.11): слово живое, плохо только когда
// повторяется. Метим каждое место после первого в этом тексте (основной текст и подпись вместе), а если то же
// обращение было в прошлом тексте психолога, то и первое. Фраза для переписи из основного текста или из подписи.
const OBRASHCHENIE = /(?:^|[.!?…]\s+|:\s+|\n\s*|[«"]\s*|\s[-–]\s)(слушай(?:те)?|смотри(?:те)?|знаешь|знаете)(?=[\s,.!])/giu
const lemma = (w: string) => w.toLowerCase().replace(/те$/, '').replace(/знает$/, 'знаешь')
export function obrashcheniyaV(t: string): string[] {
  return [...String(t || '').matchAll(OBRASHCHENIE)].map(m => lemma(m[1]))
}
export const nachinaetsyaObrashcheniem = (f: string) => /^[«"\s]*(слушай(?:те)?|смотри(?:те)?|знаешь|знаете)(?=[\s,.!])/iu.test(f)

export function pometitObrashcheniya(glavnoe: string, podpis: string, proshlyy = ''): Pometka[] {
  const bylo = new Set(obrashcheniyaV(proshlyy))
  const seen: Record<string, number> = {}
  const out: Pometka[] = []
  for (const chast of [glavnoe, podpis]) {
    for (const f of frazy(chast)) {
      for (const w of obrashcheniyaV(f)) {
        seen[w] = (seen[w] || 0) + 1
        if ((seen[w] > 1 || bylo.has(w)) && !out.some(x => x.fraza === f)) out.push({ kod: 'obrashchenie', fraza: f })
      }
    }
  }
  return out
}
