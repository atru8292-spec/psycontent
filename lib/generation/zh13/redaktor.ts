// Редактор-проверяльщик (07.12, сравнение с HeyTrendy и строки, которые отметила Арина: «хочется расплакаться» от
// обычной фразы, «стояла у двери кухни и слушала, как мама ставит чашку» непонятно зачем). Кодом такое не поймать,
// поэтому после текста один короткий вызов модели находит конкретные места: преувеличенное чувство, деталь, смысл
// которой знает только автор, шутку, которую надо перечитывать, совет или вывод в конце. Каждое место это фраза из
// текста дословно; дальше ее переписывает наш исправитель (perepis.ts), только ее. Отдельно оценка подписи: спорит
// с текстом или пересказывает его. Редактор ничего не пишет сам, он только показывает пальцем. Нет времени или ошибка
// вызова: текст как есть.
import { callModel, parseJsonLoose } from '../ai'
import { frazy, slova } from './tekst'
import type { Pometka } from './pometki'
import { SOVET_EST_TEKST } from './pravki'
import { g16 } from './g15'

export type VidRedaktora = 'giperbola' | 'neponyatno' | 'shutka' | 'sovet_konec' | 'knizhno' | 'nelogichno'
// knizhno и nelogichno (Арина 13.12, прогон G16c): «У привычки прятать одиночество есть знакомая детская сцена», «учит
// беречь себя молчанием» и «просьбу принести воды стираете», когда курьер уже едет. Пока только в опыте g16
const TOLKO_G16 = new Set<VidRedaktora>(['knizhno', 'nelogichno'])
export type Redaktura = { mesta: Pometka[]; podpis: 'ok' | 'spor' | 'pereskaz'; pochemu?: string; ms?: number }

// форматы, где шутка, абсурд или совет и есть устройство текста
const YUMOR = new Set(['rol', 'vrednye', 'p_antisovet', 'malysh', 'napaltsah', 'ozhidanie'])
const BEZ_SOVETA = new Set([...SOVET_EST_TEKST, 'rol', 'vrednye', 'p_antisovet', 'p_fraza'])

// служебные метки разметки; роли сценки («Мама:», «Я, обычная реакция:») только у сценок, иначе под роль попадает
// обычный внутренний голос («Ты думаешь: вдруг...»)
const METKA = /^\s*(?:Слайд\s*\d+|Речь|Подпись|Текст на экране|Кадр|В кадре|Надпись)\s*:/iu
const ROL = /^\s*[А-ЯЁ][а-яё]*(?:\s+[а-яё]+){0,3}(?: \d)?(?:,\s*[^:\n]{1,40})?\s*:/u

// карусель: обложку (слайд 1) и первую строку каждого слайда (заголовок) не трогаем: у них свои пределы длины
export function zagolovkiKaruseli(glavnoe: string): string[] {
  const out: string[] = []
  for (const blok of glavnoe.split(/(?=^\s*Слайд\s*\d+\s*:)/mu)) {
    const m = blok.match(/^\s*Слайд\s*(\d+)\s*:\s*([\s\S]*)$/u)
    if (!m) continue
    const telo = m[2].trim()
    if (m[1] === '1') { if (telo) out.push(telo); continue }
    const pervaya = telo.split('\n')[0].trim()
    if (pervaya) out.push(pervaya)
  }
  return out
}
const SYSTEM = 'Ты строгий редактор блога психолога в Instagram. Ищешь только явные места, где обычный читатель споткнется. Ответ: только JSON.'

const OPISANIE: Record<VidRedaktora, string> = {
  giperbola: 'giperbola: чувство сильнее повода: слезы, «хочется расплакаться», ужас, паника, «сердце сжимается» в ответ на обычную фразу или мелочь. Отмечай, даже если звучит трогательно.',
  neponyatno: 'neponyatno: деталь или сцена, смысл которой знает только автор: непонятно, зачем человек это делает, что это значит и при чем тут тема. Или редкая деталь, которой нет в жизни большинства (няня, свой водитель).',
  shutka: 'shutka: шутка или странный оборот, который надо перечитать, чтобы понять, или который звучит нелепо («чашка сама себя не помоет»).',
  sovet_konec: 'sovet_konec: совет, задание или вывод за читателя в последних двух фразах текста («Заметь...», «Попробуй...», «Ты имеешь право...»).',
  knizhno: 'knizhno: так вслух не скажут: книжный оборот, калька с английского, красивость или канцелярит вместо простых слов («у привычки есть знакомая сцена», «учит беречь себя молчанием», «сберегает себя от жалости», «в семье, где за просьбой следует...», «избежать ситуаций, где...», «является»). Отмечай, если психолог в рилсе сказал бы это проще.',
  nelogichno: 'nelogichno: так в жизни не делают: действие лишнее или без смысла в этой ситуации (просит принести то, что уже везет курьер), поговорка, понятая буквально (просьба «принести воды» из «некому стакан воды подать»), поступок, которого обычный человек не совершит.',
}

// фраза из ответа модели должна стоять в тексте дословно; модель иногда меняет кавычки и пробелы, поэтому ищем
// с поправкой на них и возвращаем фразу так, как она стоит в тексте
export function najti(text: string, fraza: string): string | null {
  const f = fraza.trim().replace(/^[«"]|[»"]$/g, '').trim()
  if (!f) return null
  // всегда целая фраза из текста (ревью 07.12): обрывок встал бы целым предложением в середину чужого
  const norm = (s: string) => s.replace(/[«»"„“]/g, '"').replace(/\s+/g, ' ').trim()
  const tn = norm(f)
  const F = frazy(text)
  return F.find(x => x === f || norm(x) === tn) || (tn.length >= 15 ? F.find(x => norm(x).includes(tn)) : undefined) || null
}

export async function redaktirovat(o: {
  glavnoe: string; podpis: string; nadpis?: string; kod: string; vid: string
  roli?: boolean           // сценка: строки с ролью не трогаем
  tolkoPodpis?: boolean    // реплики сцены по записи: места в тексте не ищем, только подпись
  deadline: number; userId?: string; knownNames: string[]
}): Promise<Redaktura> {
  const t0 = Date.now()
  const pusto = (pochemu: string): Redaktura => ({ mesta: [], podpis: 'ok', pochemu })
  // на сам вызов и на перепись после него нужно время
  const ms = Math.min(12000, o.deadline - Date.now() - 20000)
  if (ms < 6000) return pusto('нет времени')
  if (!o.glavnoe.trim()) return pusto('пусто')
  if (o.tolkoPodpis && !o.podpis.trim()) return pusto('нечего проверять')
  const vidy = o.tolkoPodpis ? [] : (Object.keys(OPISANIE) as VidRedaktora[]).filter(v => !(TOLKO_G16.has(v) && !g16()) && !(v === 'shutka' && YUMOR.has(o.kod)) && !(v === 'sovet_konec' && BEZ_SOVETA.has(o.kod)))
  const zapret = o.vid === 'carousel' ? zagolovkiKaruseli(o.glavnoe) : []
  try {
    const user = [
      vidy.length ? `Найди в тексте места, где читатель споткнется. Только такие виды:\n${vidy.map(v => `- ${OPISANIE[v]}`).join('\n')}` : 'Места в тексте не ищи, поле mesta всегда пустое.',
      vidy.length ? 'Для каждого места выпиши одну фразу из текста целиком, дословно, символ в символ. Не больше трех мест и только явные; если все понятно с первого прочтения, пустой список. Живые разговорные обороты, резкость, мат, простые слова и термин с объяснением это не ошибка. Подпись в места не бери.' : '',
      o.podpis.trim() ? 'Отдельно подпись. Сверь каждую ее деталь с текстом, включая то, чем текст кончается. "spor", если в подписи сказано то, чего по тексту не было или что текст опровергает (в тексте она уже поговорила с мамой, а в подписи «так и не решилась позвонить»); "pereskaz", если подпись пересказывает текст и ничего своего не добавляет; иначе "ok".' : 'Подписи нет, поле podpis всегда "ok".',
      'Формат: {"mesta":[{"vid":"giperbola","fraza":"..."}],"podpis":"ok"}',
      o.nadpis ? `<надпись на видео>\n${o.nadpis}\n</надпись на видео>` : '',
      `<текст>\n${o.glavnoe}\n</текст>`,
      o.podpis.trim() ? `<подпись>\n${o.podpis}\n</подпись>` : '',
    ].filter(Boolean).join('\n\n')
    const raw = await callModel({ system: SYSTEM, user, effort: 'low', verbosity: 'low', maxTokens: 1500, timeoutMs: ms, json: true, userId: o.userId, operation: 'generate_post_zh13_redaktor', knownNames: o.knownNames })
    const j = parseJsonLoose<any>(raw)
    const mesta: Pometka[] = []
    for (const m of Array.isArray(j?.mesta) ? j.mesta : []) {
      const vid = String(m?.vid || '') as VidRedaktora
      if (!vidy.includes(vid)) continue
      const fraza = najti(o.glavnoe, String(m?.fraza || ''))
      // короткий обрывок или вся простыня целиком переписывать нельзя; фразу с меткой («Слайд 3:», «Мама:», «Речь:»)
      // тоже: новая фраза потеряла бы метку и сломала разметку
      if (!fraza || slova(fraza).length < 3 || slova(fraza).length > 45 || /\n/.test(fraza) || METKA.test(fraza) || (o.roli && ROL.test(fraza))) continue
      if (zapret.some(z => z.includes(fraza) || fraza.includes(z))) continue
      if (mesta.some(x => x.fraza === fraza)) continue
      mesta.push({ kod: vid, fraza })
      if (mesta.length >= 3) break
    }
    const p = String(j?.podpis || 'ok')
    return { mesta, podpis: o.podpis.trim() && (p === 'spor' || p === 'pereskaz') ? p : 'ok', ms: Date.now() - t0 }
  } catch {
    return { ...pusto('ошибка вызова'), ms: Date.now() - t0 }
  }
}

// для переписи: новая фраза на месте гиперболы снова с раздутым чувством, на месте совета снова совет
export const GIPERBOLA_RE = /(?<![а-яё])(?:сл[её]з(?!(?:а|ть|ла|ли|ешь|ет|ают|ай|ь)(?![а-яё]))|расплак|разрыда|рыда|ужас(?!н)|кошмар|паник|истерик|сердце\s+(?:сжима|разрыва|обрыва|уходит)|мир\s+рушит|земля\s+уходит)/iu
export const SOVET_RE = /^\s*(?:и\s+)?(?:заметь|замечай|попробуй|спроси|скажи\s+себе|позволь|разреши\s+себе|дай\s+себе|начни|остановись|сделай|подумай|запиши|просто\s+(?:скажи|сделай|позволь)|ты\s+имеешь\s+право)(?![а-яё])/iu
