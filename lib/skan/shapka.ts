// Проверка шапки профиля по скану (07.12, Арина: «просмотреть шапку и что улучшить; если ок, сказать, что ок, чтобы
// не ломать работающее»). Чек-лист из _знания/разборы/shapki/00-SHAPKI-RAZBOR.md (36 шапок психологов): кто это,
// мне ли это (для кого и с какой бедой словами клиента), почему можно верить (одна строка), что сделать дальше
// (строка про запись и ссылка). Красные флаги: обещания результата, инфобизнес, «лучший». Если все четыре пункта
// есть, вердикт «ок» и ничего не предлагаем. Иначе одна главная правка и один вариант био до 150 знаков только из
// ее фактов. Числа (длина био) считает код.
import { callJson } from '../generation/ai'
import { estNeA } from '../generation/zh13/pometki'
import type { Profil } from './apify'

export type Punkt = 'kto' | 'mne_li' | 'verit' | 'dalshe'
export const PUNKT: Record<Punkt, string> = {
  kto: 'Кто это: имя и что это психолог (поле «Имя» и категория)',
  mne_li: 'Мне ли это: для кого и с какой бедой, словами клиента, без терминов и общих слов вроде «помогаю обрести опору»',
  verit: 'Почему можно верить: одна строка про метод, стаж или образование',
  dalshe: 'Что сделать дальше: строка, куда нажать и что там (запись, бот, канал), и ссылка туда',
}
export type Ocenka = 'est' | 'slabo' | 'net'
// ok: шапка работает, не трогаем; mozhno: работает, есть необязательная мелочь (нет стажа, тема общими словами);
// pravit: нет «для кого» или пути к записи, или есть обещание результата (Арина 07.12: работающее не ломать)
export type Vyvod = 'ok' | 'mozhno' | 'pravit'
export type Shapka = {
  vyvod: Vyvod
  ok: boolean
  punkty: { punkt: Punkt; ocenka: Ocenka; pochemu: string }[]
  flagi: string[]                 // обещания результата и прочее: дословно из шапки
  pravka?: string                 // одна главная правка, если не ок
  bio?: string                    // вариант био до 150 знаков, если не ок
  dlinaBio: number
  pometki: string[]
}

export const BIO_MAX = 150
const FLAG = /навсегда|гарант|результат\s+(?:уже\s+)?(?:после|за)\s|без\s+отката|лучш(?:ий|ая)\s+психолог|x\s?\d|\bх\d|доход|выход\s+даже/iu

export async function proveritShapku(p: Profil, o: { userId?: string; timeoutMs?: number } = {}): Promise<Shapka> {
  const dlinaBio = [...p.shapka].length
  const pometki: string[] = []
  const user = [
    'Шапка профиля психолога в Instagram:',
    `Поле «Имя»: ${p.imya || 'пусто'}`,
    `Категория: ${p.biznesKategoriya || 'нет'}`,
    `Био:\n${p.shapka || 'пусто'}`,
    `Ссылки: ${p.ssylki.length ? p.ssylki.map(x => `${x.podpis ? x.podpis + ': ' : ''}${x.url}`).join('; ') : 'нет'}`,
    `Оцени по четырем пунктам, для каждого "est" (есть и понятно), "slabo" (есть, но общими словами или непонятно) или "net", и одна короткая фраза почему, ей на «ты», без прошедшего времени о ней:\n${Object.entries(PUNKT).map(([k, v]) => `- ${k}: ${v}`).join('\n')}`,
    'flagi: обещания, которые психологу давать нельзя (навсегда, гарантированный результат, рост дохода, «лучший»), дословно из шапки; иначе пустой список.',
    'Ее собственные сильные слова и ярлыки («для взрослых из деструктивных семей», «холодное детство», «хорошим девочкам, которые устали быть удобными») не заменяй и не смягчай: на них она узнаваема. Ник, эмодзи и порядок строк не трогай без причины.',
    'pravka: одна главная правка одной фразой для самого слабого пункта (что добавить, а не что убрать). bio: вариант био до 150 знаков, только если он добавляет то, чего не хватает; ее строки сохрани как есть, факты только из этой шапки, без обещаний результата, без «не X, а Y», без тире. Если все пункты "est" и флагов нет, pravka и bio null.',
    'Формат: {"punkty":[{"punkt":"kto","ocenka":"est","pochemu":"..."}],"flagi":[],"pravka":null,"bio":null}',
  ].join('\n\n')
  const j = await callJson<any>({
    system: 'Ты редактор профилей психологов в Instagram. Пишешь психологу о ее же шапке: просто, бережно, конкретно. Ответ только JSON.',
    user, effort: 'low', verbosity: 'low', maxTokens: 1500, timeoutMs: o.timeoutMs ?? 30_000, userId: o.userId, operation: 'skan_shapka',
    knownNames: p.imya.split(/[\s|,•]+/).filter(w => /^[А-ЯЁA-Z][а-яёa-z]+$/.test(w)).slice(0, 2),
  })
  const punkty: Shapka['punkty'] = []
  for (const k of Object.keys(PUNKT) as Punkt[]) {
    const x = (Array.isArray(j?.punkty) ? j.punkty : []).find((y: any) => y?.punkt === k)
    const ocenka: Ocenka = x?.ocenka === 'est' || x?.ocenka === 'slabo' ? x.ocenka : 'net'
    punkty.push({ punkt: k, ocenka, pochemu: String(x?.pochemu || '').replace(/ [—–] /g, ', ').trim().slice(0, 200) })
  }
  // профессия в поле «Имя» видна коду, модель иногда ее не замечает
  const kto = punkty.find(x => x.punkt === 'kto')!
  if (kto.ocenka !== 'est' && /психолог|психотерапевт|терапевт|психоаналитик|врач|коуч/iu.test(`${p.imya} ${p.biznesKategoriya || ''}`) && /[А-ЯЁA-Z][а-яёa-z]{2,}/u.test(p.imya)) { kto.ocenka = 'est'; pometki.push('кто: профессия в имени') }
  // ссылка: если ссылок нет совсем, «что дальше» не может быть «есть»
  const dalshe = punkty.find(x => x.punkt === 'dalshe')!
  if (!p.ssylki.length && dalshe.ocenka === 'est' && !/директ|личн|напиш|telegram|телеграм|тг/iu.test(p.shapka)) { dalshe.ocenka = 'slabo'; pometki.push('нет ссылки') }
  const shapkaN = p.shapka.toLowerCase().replace(/\s+/g, ' ')
  // флаг только настоящий: обещание результата, доход, «лучший»; и дословно из шапки
  const flagi = (Array.isArray(j?.flagi) ? j.flagi : []).map((x: unknown) => String(x).trim())
    .filter((x: string) => x && FLAG.test(x) && shapkaN.includes(x.toLowerCase().replace(/\s+/g, ' ')))
  if (FLAG.test(p.shapka) && !flagi.length) { const m = p.shapka.match(FLAG); if (m) flagi.push(m[0]); pometki.push('флаг нашел код') }
  const oc = (k: Punkt) => punkty.find(x => x.punkt === k)!.ocenka
  const vyvod: Vyvod = flagi.length || oc('mne_li') === 'net' || oc('dalshe') === 'net' || oc('kto') === 'net' ? 'pravit'
    : punkty.every(x => x.ocenka === 'est') ? 'ok' : 'mozhno'
  const r: Shapka = { vyvod, ok: vyvod === 'ok', punkty, flagi, dlinaBio, pometki }
  if (vyvod !== 'ok') {
    r.pravka = String(j?.pravka || '').replace(/ [—–] /g, ', ').trim().slice(0, 250) || undefined
    const bio = String(j?.bio || '').replace(/ [—–] /g, ', ').trim()
    if (bio && [...bio].length <= BIO_MAX && !FLAG.test(bio) && !estNeA(bio)) r.bio = bio
    else if (bio) pometki.push(`вариант био отброшен (${[...bio].length} знаков)`)
  }
  return r
}
