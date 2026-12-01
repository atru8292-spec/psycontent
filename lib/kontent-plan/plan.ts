// Контент-план v2 (01.12, решения Арины; документ _знания/zadaniya/KONTENT-PLAN-V2-PLAN.md, раздел 3а главнее).
// План собирает код, без модели: очередь слотов без дат. Слот это живая строка темы из знакомства (банк lib/anketa)
// и формат zh13. Очередь не хранится: каждый раз собирается заново из анкеты, написанных по плану текстов (их
// meta.slot) и пропусков; хранятся только пропуски и ритм (content_plans.plan = {versiya: 'v2', propuski, ritm}).
// Чистые функции: без базы и без модели (тесты scripts/test-kontent-plan.ts).
import { FORMATY, formatPo, KRUG_AUTO } from '../generation/zh13/formaty'
import { NE_DLYA_SMERTI, estSmertVhod } from '../mysli-o-smerti'
import { tyazhelayaTema } from '../generation/zh13/smes'
import { estNeA } from '../generation/zh13/pometki'
import { situaciiTemy, gruppaTemy } from '../anketa'
import { seedIz, peremeshat } from '../seed'

export type Metka = 'bez_lica' | 'golos' | 'v_kadre' | 'legkiy'
// zapret: форматы, которые к этой строке нельзя (мысли о смерти: юмор и спор), экран прячет их в «Другой формат»
export type Slot = { id: string; tema: string; stroka: string; kod: string; metka: Metka | null; zapret?: string[] }
const ZAPRET_SMERT = () => FORMATY.filter(f => NE_DLYA_SMERTI.has(f.kod) || f.cel === 'spor').map(f => f.kod)
const zapretDlya = (tema: string, stroka: string) => (estSmertVhod(stroka, tema) ? { zapret: ZAPRET_SMERT() } : {})
// написанный по плану текст (из generated_posts: check_result.zh13.slot, published_at, действия «скопировал»)
export type Napisan = { slot: string; tema: string; stroka: string; kod: string; postId: string; created: string; vzyat: boolean }
export type Ochered = { segodnya: Slot | null; nezabran: (Napisan & { metka: Metka | null }) | null; dalshe: Slot[]; vse: Slot[] }

// цифры плана в одном месте (раздел А документа)
export const PRAVILA = {
  // главная тема 6 из 10, соседние 3, вне группы 1 (G, S, O по позиции слота)
  uzor: ['G', 'G', 'S', 'G', 'O', 'G', 'S', 'G', 'G', 'S'] as const,
  // строка темы не повторяется 8 недель
  stroka_nedel: 8,
  // новичку 3-4 формата по кругу, пока не написано столько текстов
  novichok_do: 6,
  // легкий день без лица у тех, кто снимает в кадре: каждый четвертый слот
  legkiy_kazhdyy: 4,
  // невзятый текст по плану стоит в «Сегодня» первым столько дней
  nezabran_dney: 7,
  // слотов вперед
  vpered: 10,
  ritm_po_umolchaniyu: 2 as 1 | 2 | 4,
}

export { semkaIz, SEMKA_STROKI, BEZ_LICA_PLAN, dozvoleny, type Semka } from './semka'
import { BEZ_LICA_PLAN, POSTY, dozvoleny, type Semka } from './semka'

// id слота: короткий код темы и строки (в события и в meta.slot; только [a-z0-9])
export function slotId(tema: string, stroka: string): string {
  return 's' + seedIz(`${tema}|${stroka}`).toString(36)
}

// строки темы: банк знакомства без «не X, а Y» (вычитка 01.12; код страхует, строка видна психологу как есть)
export const strokiTemy = (tema: string) => situaciiTemy(tema).filter(s => s.trim() && !estNeA(s))

// темы плана: отмеченные в знакомстве, только те, у которых есть строки; главная первая из таких
export function temyPlana(niches: string[]): { glavnaya: string | null; sosedi: string[]; drugie: string[] } {
  const temy = [...new Set(niches.map(String).filter(t => strokiTemy(t).length))]
  const glavnaya = temy[0] || null
  if (!glavnaya) return { glavnaya: null, sosedi: [], drugie: [] }
  const g = gruppaTemy(glavnaya)
  const sosedi = temy.slice(1).filter(t => g && gruppaTemy(t) === g)
  const drugie = temy.slice(1).filter(t => !sosedi.includes(t))
  return { glavnaya, sosedi, drugie }
}

// круг форматов: новичку 4 формата по кругу (сначала то, что заходит), потом «часто» с «иногда» через два на третий
export function krugFormatov(semka: Semka, lichno: Record<string, number>, nTekstov: number): string[] {
  const mozhno = dozvoleny(semka).filter(k => (lichno[k] || 0) > -4)
  const poryadok = [...KRUG_AUTO, ...FORMATY.map(f => f.kod)]
  const ves = (k: string) => (lichno[k] || 0) * 10 - poryadok.indexOf(k)
  const sort = (xs: string[]) => [...new Set(xs)].sort((a, b) => ves(b) - ves(a))
  const chasto = sort(mozhno.filter(k => formatPo(k)?.chastota === 'chasto'))
  const inogda = sort(mozhno.filter(k => formatPo(k)?.chastota !== 'chasto'))
  if (nTekstov < PRAVILA.novichok_do) {
    // новичку один рилс, карусель и посты так, чтобы были и рилс, и пост (не четыре рилса подряд)
    const rils = [...chasto, ...inogda].filter(k => formatPo(k)?.vid === 'reels')
    const post = [...chasto, ...inogda].filter(k => formatPo(k)?.vid === 'post')
    const nabor = [rils[0], post[0], rils[1] || 'karusel', post[1]].filter((k): k is string => !!k)
    return [...new Set(nabor.length ? nabor : chasto)]
  }
  const out: string[] = []
  let i = 0, j = 0
  while (i < chasto.length || j < inogda.length) {
    if (i < chasto.length) out.push(chasto[i++])
    if (i < chasto.length) out.push(chasto[i++])
    if (j < inogda.length) out.push(inogda[j++])
  }
  return out
}

function podobratKod(krug: string[], k: number, tema: string, stroka: string, prev: string | null, legkiy: boolean, pervyy: boolean): string {
  const smert = estSmertVhod(stroka, tema)
  const ok = (kod: string) => {
    const f = formatPo(kod)
    if (!f || kod === prev) return false
    if (smert && (NE_DLYA_SMERTI.has(kod) || f.cel === 'spor')) return false
    if (f.cel === 'spor' && tyazhelayaTema(`${tema} ${stroka}`)) return false
    return true
  }
  // самый первый текст человека постом (как в zh13: сценарий рилса надо снимать, пост можно взять сразу)
  if (pervyy) return POSTY.find(ok) || 'p_portret'
  if (legkiy) {
    const l = BEZ_LICA_PLAN.filter(ok)
    if (l.length) return l[k % l.length]
  }
  for (let i = 0; i < krug.length; i++) { const kod = krug[(k + i) % krug.length]; if (ok(kod)) return kod }
  return 'p_portret'
}

export type Vhod = {
  userId: string
  niches: string[]
  semka: Semka
  lichno: Record<string, number>
  nTekstov: number            // сколько текстов zh13 у человека всего (новичок, первый пост)
  napisany: Napisan[]         // написанные по плану, новые первыми
  zanyatye: string[]          // строки, которые уже были в текстах за 8 недель (по плану и мимо)
  propuski: string[]          // id пропущенных слотов, в порядке пропуска
  now?: number
}

// Очередь: невзятый текст по плану (до 7 дней) первым, дальше ждущие слоты; пропущенные в конце
export function sobrat(v: Vhod): Ochered {
  const { glavnaya, sosedi, drugie } = temyPlana(v.niches)
  const now = v.now ?? Date.now()
  const metkaDlya = (kod: string, legkiy: boolean): Metka | null => {
    const f = formatPo(kod)
    if (!f || f.vid !== 'reels') return null
    if (legkiy) return 'legkiy'
    // у «без лица» и «голосом» план дает только ролики без лица (ревью 01.12: метка «голос» не появлялась)
    return BEZ_LICA_PLAN.includes(kod) ? 'bez_lica' : 'v_kadre'
  }
  const svezhiy = v.napisany.find(x => !x.vzyat && now - Date.parse(x.created) < PRAVILA.nezabran_dney * 86400000)
  const nezabran = svezhiy ? { ...svezhiy, metka: metkaDlya(svezhiy.kod, false) } : null
  if (!glavnaya) return { segodnya: null, nezabran, dalshe: [], vse: [] }

  const zanyato = new Set([...v.zanyatye, ...v.napisany.map(x => x.stroka)])
  const ochered = (t: string) => peremeshat(strokiTemy(t), seedIz(`${v.userId}|${t}`)).filter(s => !zanyato.has(s))
  const ostatok = new Map<string, string[]>()
  const vzyat = (t: string): string | null => {
    if (!ostatok.has(t)) ostatok.set(t, ochered(t))
    return ostatok.get(t)!.shift() || null
  }
  // кончились строки темы: соседняя тема той же группы, потом остальные, потом главная
  const zapas = [glavnaya, ...sosedi, ...drugie]
  const krugS = { i: 0 }, krugO = { i: 0 }
  const iz = (spisok: string[], krugX: { i: number }) => (spisok.length ? spisok[krugX.i++ % spisok.length] : null)

  const krug = krugFormatov(v.semka, v.lichno, v.nTekstov)
  const baza = v.napisany.length
  const slots: Slot[] = []
  let prev: string | null = v.napisany[0]?.kod || null
  for (let j = 0; slots.length < PRAVILA.vpered && j < PRAVILA.vpered * 3; j++) {
    const poz = baza + j
    const u = PRAVILA.uzor[poz % PRAVILA.uzor.length]
    const nado = u === 'G' ? glavnaya : u === 'S' ? (iz(sosedi, krugS) || glavnaya) : (iz(drugie, krugO) || iz(sosedi, krugS) || glavnaya)
    const pervyy = v.nTekstov === 0 && slots.length === 0 && !nezabran
    let tema = nado, stroka = vzyat(nado)
    for (const t of zapas) { if (stroka) break; tema = t; stroka = vzyat(t) }
    // пока у человека нет ни одного текста, строк о мыслях о смерти в плане нет (ревью 01.12: генератор в первом тексте
    // такую строку выкидывает, и на карточке была бы одна ситуация, а текст про другую; любой слот новичка может стать
    // первым через «Пропустить» или «Весь план»). После первого текста они вернутся
    for (let k = 0; v.nTekstov === 0 && stroka && estSmertVhod(stroka, tema) && k < 20; k++) stroka = vzyat(tema)
    if (!stroka) break
    const legkiy = v.semka === 'v_kadre' && poz % PRAVILA.legkiy_kazhdyy === PRAVILA.legkiy_kazhdyy - 1
    const kod = podobratKod(krug, poz, tema, stroka, prev, legkiy, pervyy)
    slots.push({ id: slotId(tema, stroka), tema, stroka, kod, metka: metkaDlya(kod, legkiy), ...zapretDlya(tema, stroka) })
    prev = kod
  }
  const prop = new Set(v.propuski)
  const vse = [...slots.filter(s => !prop.has(s.id)), ...v.propuski.map(id => slots.find(s => s.id === id)).filter((s): s is Slot => !!s)]
  return { segodnya: vse[0] || null, nezabran, dalshe: vse.slice(1, 3), vse }
}

// «Другая тема»: следующая строка той же темы, потом соседней (без записи, до генерации)
export function drugayaStroka(v: Vhod, slot: Slot, uzhePokazany: string[]): Slot | null {
  const { glavnaya, sosedi, drugie } = temyPlana(v.niches)
  const zanyato = new Set([...v.zanyatye, ...v.napisany.map(x => x.stroka), ...uzhePokazany, slot.stroka])
  // строка должна подходить к формату слота: мысли о смерти не в юмор и спор, спор не на тяжелой теме (ревью 01.12)
  const f = formatPo(slot.kod)
  const podhodit = (t: string, x: string) => !(f && estSmertVhod(x, t) && (v.nTekstov === 0 || NE_DLYA_SMERTI.has(f.kod) || f.cel === 'spor')) && !(f?.cel === 'spor' && tyazhelayaTema(`${t} ${x}`))
  for (const t of [slot.tema, ...sosedi, glavnaya, ...drugie].filter((x): x is string => !!x)) {
    const s = peremeshat(strokiTemy(t), seedIz(`${v.userId}|${t}`)).find(x => !zanyato.has(x) && podhodit(t, x))
    if (s) return { id: slotId(t, s), tema: t, stroka: s, kod: slot.kod, metka: slot.metka, ...zapretDlya(t, s) }
  }
  return null
}

// неделя с понедельника по московскому времени
export function nachaloNedeli(now = Date.now()): number {
  const msk = new Date(now + 3 * 3600000)
  const den = (msk.getUTCDay() + 6) % 7
  return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() - den) - 3 * 3600000
}

// хранимое: {versiya: 'v2', propuski, ritm, staryy}; старый план (массив 30 дней) кладется в staryy, чтобы откат флага
// его вернул (ревью 01.12: без этого старый экран падал на объекте, а план и отметки пропадали)
export type Hranimoe = { versiya: 'v2'; propuski: string[]; ritm: 1 | 2 | 4; staryy?: unknown[] }
export function hranimoeIz(raw: unknown): Hranimoe {
  const o = raw && !Array.isArray(raw) && typeof raw === 'object' ? (raw as any) : {}
  const ritm = [1, 2, 4].includes(o.ritm) ? o.ritm : PRAVILA.ritm_po_umolchaniyu
  const propuski = Array.isArray(o.propuski) ? o.propuski.filter((x: unknown) => typeof x === 'string' && /^s[a-z0-9]{1,14}$/.test(x)).slice(-50) : []
  const staryy = Array.isArray(raw) ? raw : Array.isArray(o.staryy) ? o.staryy : undefined
  return { versiya: 'v2', propuski, ritm, ...(staryy && staryy.length ? { staryy } : {}) }
}
export { staryyPlan } from './staryy'
