// Контент-план v2 (01.12, решения Арины; документ _знания/zadaniya/KONTENT-PLAN-V2-PLAN.md, раздел 3а главнее).
// v3 (01.12, ленты 14 психологов за 8 недель и критик): у каждого слота задача (смесь PRAVILA.vidy), темы по кругу граней
// одной боли (osnova.ts, 8 из 10), приглашение строкой в подписи по правилу (PRAVILA.prigl), выпуск рубрики.
// План собирает код, без модели: очередь слотов без дат. Слот это живая строка темы из знакомства (банк lib/anketa)
// и формат zh13. Очередь не хранится: каждый раз собирается заново из анкеты, написанных по плану текстов (их
// meta.slot) и пропусков; хранятся только пропуски и ритм (content_plans.plan = {versiya: 'v2', propuski, ritm}).
// Чистые функции: без базы и без модели (тесты scripts/test-kontent-plan.ts).
import { skanIz, type SkanHran } from '../skan/hran-tip'
import { FORMATY, NE_NA_TYAZHELOM, formatPo, KRUG_AUTO } from '../generation/zh13/formaty'
import { NE_DLYA_SMERTI, estSmertVhod } from '../mysli-o-smerti'
import { tyazhelayaTema, neProrab, neSovet, NE_PEREVOD } from '../generation/zh13/smes'
import { tyazhelo19 } from '../generation/zh13/tyazhelo'
import { estNeA } from '../generation/zh13/pometki'
import { situaciiTemy, gruppaTemy, GRUPPY, parseKlienty, temyGruppy } from '../anketa'
import { seedIz, peremeshat } from '../seed'

export type Metka = 'bez_lica' | 'golos' | 'v_kadre' | 'legkiy'
// задача слота: узнать себя, польза, спор (жесткий тезис), как это бывает в терапии, выпуск рубрики
export type Vid = 'uznat' | 'polza' | 'spor' | 'terapiya' | 'rubrika'
// zapret: форматы, которые к этой строке нельзя (мысли о смерти: юмор и спор), экран прячет их в «Другой формат»
// prigl: в подписи этого текста будет строка приглашения; rubrika: название рубрики (выпуск)
export type Slot = { id: string; tema: string; stroka: string; kod: string; metka: Metka | null; zapret?: string[]; vid?: Vid; rubrika?: string; prigl?: boolean }
const ZAPRET_SMERT = () => FORMATY.filter(f => NE_DLYA_SMERTI.has(f.kod) || f.cel === 'spor').map(f => f.kod)
const zapretDlya = (tema: string, stroka: string) => (estSmertVhod(stroka, tema) ? { zapret: ZAPRET_SMERT() } : {})
// написанный по плану текст (из generated_posts: check_result.zh13.slot, published_at, действия «скопировал»)
export type Napisan = { slot: string; tema: string; stroka: string; kod: string; postId: string; created: string; vzyat: boolean; prigl?: boolean; rubrika?: boolean }
export type Ochered = { segodnya: Slot | null; nezabran: (Napisan & { metka: Metka | null }) | null; dalshe: Slot[]; vse: Slot[] }

// цифры плана в одном месте (раздел А документа; v3 по лентам 01.12)
export const PRAVILA = {
  // задачи на 10 слотов (критик 01.12 по лентам: у залетевших 61% узнать себя, 26% польза): узнать 5 (одна из них
  // рубрика), польза 3, спор 1, как в терапии 1. Без выбранной рубрики ее слот обычное «узнать себя»
  vidy: ['uznat', 'polza', 'uznat', 'rubrika', 'polza', 'uznat', 'spor', 'uznat', 'terapiya', 'polza'] as Vid[],
  // темы: грани одной боли 8 из 10 (G), другие темы психолога 2 (O)
  temy: ['G', 'G', 'G', 'G', 'O', 'G', 'G', 'G', 'O', 'G'] as const,
  // строка темы не повторяется 8 недель
  stroka_nedel: 8,
  // новичку 3-4 формата по кругу, пока не написано столько текстов; спора у новичка нет
  novichok_do: 6,
  // легкий день без лица у тех, кто снимает в кадре: каждый четвертый слот
  legkiy_kazhdyy: 4,
  // невзятый текст по плану стоит в «Сегодня» первым столько дней
  nezabran_dney: 7,
  // слотов вперед
  vpered: 10,
  ritm_po_umolchaniyu: 2 as 1 | 2 | 4,
  // приглашение (критик 01.12): не раньше 6-го текста, 7+ дней с прошлого, с тех пор 2+ текста на боль, не больше
  // 3 в календарный месяц (лендинг обещает «до трех»), только на «узнать себя», не на тяжелой теме и не о смерти
  prigl: { sTeksta: 6, dneyMezhdu: 7, tekstovNaBol: 2, vMesyac: 3 },
  // рубрику предлагаем после стольких текстов на боль
  rubrika_posle: 3,
}
// «как это бывает в терапии»: форматы без личных фактов о психологе
export const TERAPIYA = ['sessiya', 'kabinet', 'do_posle', 'slyshit', 'p_otvet']
const CEL: Record<Vid, string> = { uznat: 'uznavanie', polza: 'polza', spor: 'spor', terapiya: '', rubrika: 'uznavanie' }

export { semkaIz, SEMKA_STROKI, BEZ_LICA_PLAN, dozvoleny, type Semka } from './semka'
import { BEZ_LICA_PLAN, POSTY, dozvoleny, type Semka } from './semka'
import { osnovaIz, type Osnova, type Rubrika } from './osnova'
import { upakovkaIz, type Upakovka } from '../upakovka/sborka'

// id слота: короткий код темы и строки (в события и в meta.slot; только [a-z0-9])
export function slotId(tema: string, stroka: string): string {
  return 's' + seedIz(`${tema}|${stroka}`).toString(36)
}

// строки темы: банк знакомства без «не X, а Y» (вычитка 01.12; код страхует, строка видна психологу как есть)
export const strokiTemy = (tema: string) => situaciiTemy(tema).filter(s => s.trim() && !estNeA(s))

// темы для плана из профиля (02.12: у старых анкет темы свободным текстом, план был пустым и писал «отметь темы»):
// отмеченные темы новой анкеты; иначе похожие темы анкеты по словам старых тем (первые 5 букв слова от 5 букв);
// иначе все темы групп «С чем работаешь»
export function temyIzProfilya(profile: any): string[] {
  const svoi = [...(Array.isArray(profile?.niches) ? profile.niches : []), profile?.one_niche].filter(Boolean).map((x: unknown) => String(x).trim())
  const pryamo = [...new Set(svoi.filter(t => strokiTemy(t).length))]
  if (pryamo.length) return pryamo
  const vse = GRUPPY.flatMap(g => g.temy.map(t => t.tema)).filter(t => strokiTemy(t).length)
  const osnovy = [...new Set(svoi.flatMap(t => t.toLowerCase().replace(/ё/g, 'е').match(/[а-я]{5,}/g) || []).map(w => w.slice(0, 5)))]
  const pohozhie = vse.filter(t => osnovy.some(o => t.toLowerCase().replace(/ё/g, 'е').includes(o)))
  if (pohozhie.length) return pohozhie.slice(0, 20)
  return [...new Set(parseKlienty(profile?.klienty).groups.flatMap(temyGruppy))].filter(t => strokiTemy(t).length)
}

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

// грани одной боли и остальные темы: из «Основы блога», если выбрана, иначе главная тема и ее группа (как v2)
export function graniPlana(niches: string[], grani?: string[]): { grani: string[]; drugie: string[] } {
  const temy = [...new Set(niches.map(String).filter(t => strokiTemy(t).length))]
  const g = (grani || []).filter(t => strokiTemy(t).length)
  if (g.length) return { grani: [...new Set(g)], drugie: temy.filter(t => !g.includes(t)) }
  const { glavnaya, sosedi, drugie } = temyPlana(niches)
  return { grani: glavnaya ? [glavnaya, ...sosedi] : [], drugie }
}

// сам план этих не ставит (в «Другой формат» они есть): место в круге считается по длине списка, и с новым форматом у всех
// поменялся бы уже показанный план (ревью 17.12)
const NE_V_PLANE = new Set(['reakciya'])

// круг форматов: новичку 4 формата по кругу (сначала то, что заходит), потом «часто» с «иногда» через два на третий
export function krugFormatov(semka: Semka, lichno: Record<string, number>, nTekstov: number): string[] {
  const mozhno = dozvoleny(semka).filter(k => !NE_V_PLANE.has(k) && (lichno[k] || 0) > -4)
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

// формат под задачу слота: из круга (там вкус психолога и новичок), по задаче; нет такого в круге: из разрешенных
// по съемке; нет и там: любой из круга. Не подряд, мысли о смерти без юмора и спора, спор не на тяжелой теме
function podobratKod(o: { krug: string[]; mozhno: string[]; vid: Vid; k: number; tema: string; stroka: string; prev: string | null; legkiy: boolean; pervyy: boolean; rubrika?: Rubrika | null }): { kod: string; vid: Vid } {
  const smert = estSmertVhod(o.stroka, o.tema)
  const ok = (kod: string) => {
    const f = formatPo(kod)
    if (!f || kod === o.prev) return false
    if (smert && (NE_DLYA_SMERTI.has(kod) || f.cel === 'spor')) return false
    if (f.cel === 'spor' && tyazhelayaTema(`${o.tema} ${o.stroka}`)) return false
    if ((kod === 'perevod' || kod === 'karusel_perevod') && NE_PEREVOD.has(o.tema)) return false
    if (neProrab(kod, `${o.tema} ${o.stroka}`)) return false
    if (NE_NA_TYAZHELOM.has(kod) && (smert || neSovet(o.tema, false, tyazhelo19({ tema: o.tema, primery: [o.stroka] })))) return false
    return true
  }
  // самый первый текст человека постом (как в zh13: сценарий рилса надо снимать, пост можно взять сразу)
  // первый пост только «узнать себя» (02.12: брался первый из списка, это был спор «Разбор расхожей фразы»)
  if (o.pervyy) return { kod: POSTY.find(k => ok(k) && formatPo(k)?.cel === 'uznavanie') || 'p_portret', vid: 'uznat' }
  if (o.vid === 'rubrika' && o.rubrika && o.mozhno.includes(o.rubrika.kod) && ok(o.rubrika.kod)) return { kod: o.rubrika.kod, vid: 'rubrika' }
  const vid: Vid = o.vid === 'rubrika' ? 'uznat' : o.vid
  if (o.legkiy && vid !== 'terapiya') {
    const l = BEZ_LICA_PLAN.filter(ok)
    if (l.length) return { kod: l[o.k % l.length], vid }
  }
  const podhodit = (kod: string) => (vid === 'terapiya' ? TERAPIYA.includes(kod) : formatPo(kod)?.cel === CEL[vid])
  for (const spisok of [o.krug.filter(podhodit), o.mozhno.filter(podhodit)]) {
    for (let i = 0; i < spisok.length; i++) { const kod = spisok[(o.k + i) % spisok.length]; if (ok(kod)) return { kod, vid } }
  }
  // спора не нашлось (тяжелая тема, смерть): слот становится «узнать себя»
  for (let i = 0; i < o.krug.length; i++) { const kod = o.krug[(o.k + i) % o.krug.length]; if (ok(kod)) return { kod, vid: formatPo(kod)?.cel === 'polza' ? 'polza' : 'uznat' } }
  return { kod: 'p_portret', vid: 'uznat' }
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
  // v3: «Основа блога» (грани одной боли, рубрика, приглашения), ритм для расчета дат приглашений
  grani?: string[]
  rubrika?: Rubrika | null
  priglashat?: boolean        // включено и есть куда записываться
  ritm?: 1 | 2 | 4
  // приглашения, которые уже стоят в текстах мимо плана нет: учитываются только тексты по плану (napisany.prigl)
}

const mesyac = (ms: number) => { const d = new Date(ms + 3 * 3600000); return `${d.getUTCFullYear()}-${d.getUTCMonth()}` }

// Очередь: невзятый текст по плану (до 7 дней) первым, дальше ждущие слоты; пропущенные в конце
export function sobrat(v: Vhod): Ochered {
  const { grani, drugie } = graniPlana(v.niches, v.grani)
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
  if (!grani.length) return { segodnya: null, nezabran, dalshe: [], vse: [] }

  const zanyato = new Set([...v.zanyatye, ...v.napisany.map(x => x.stroka)])
  const ochered = (t: string) => peremeshat(strokiTemy(t), seedIz(`${v.userId}|${t}`)).filter(s => !zanyato.has(s))
  const ostatok = new Map<string, string[]>()
  const vzyat = (t: string): string | null => {
    if (!ostatok.has(t)) ostatok.set(t, ochered(t))
    return ostatok.get(t)!.shift() || null
  }
  // кончились строки грани: следующая грань, потом остальные темы
  const zapas = [...grani, ...drugie]
  const krugG = { i: 0 }, krugO = { i: 0 }
  const iz = (spisok: string[], krugX: { i: number }) => (spisok.length ? spisok[krugX.i++ % spisok.length] : null)
  // грань начинается с той, что дольше не писали (не две подряд одну)
  krugG.i = v.napisany.length

  const krug = krugFormatov(v.semka, v.lichno, v.nTekstov)
  const mozhno = dozvoleny(v.semka).filter(k => !NE_V_PLANE.has(k) && (v.lichno[k] || 0) > -4)
  const baza = v.napisany.length
  const slots: Slot[] = []
  let prev: string | null = v.napisany[0]?.kod || null

  // приглашения: прошлое по плану (дата, сколько текстов на боль после него, сколько в месяце)
  const naBol = (t: string) => grani.includes(t)
  const bylPrigl = v.napisany.filter(x => x.prigl)
  let poslPrigl = bylPrigl.length ? Math.max(...bylPrigl.map(x => Date.parse(x.created))) : -Infinity
  let posleNaBol = v.napisany.filter(x => Date.parse(x.created) > poslPrigl && naBol(x.tema)).length
  const vMesyac = new Map<string, number>()
  for (const x of bylPrigl) vMesyac.set(mesyac(Date.parse(x.created)), (vMesyac.get(mesyac(Date.parse(x.created))) || 0) + 1)
  const shag = (7 / (v.ritm || PRAVILA.ritm_po_umolchaniyu)) * 86400000

  for (let j = 0; slots.length < PRAVILA.vpered && j < PRAVILA.vpered * 3; j++) {
    const poz = baza + j
    const t = PRAVILA.temy[poz % PRAVILA.temy.length]
    const nado = t === 'G' ? iz(grani, krugG)! : (iz(drugie, krugO) || iz(grani, krugG)!)
    const pervyy = v.nTekstov === 0 && slots.length === 0 && !nezabran
    let tema = nado, stroka = vzyat(nado)
    for (const z of zapas) { if (stroka) break; tema = z; stroka = vzyat(z) }
    // пока у человека нет ни одного текста, строк о мыслях о смерти в плане нет (ревью 01.12: генератор в первом тексте
    // такую строку выкидывает, и на карточке была бы одна ситуация, а текст про другую; любой слот новичка может стать
    // первым через «Пропустить» или «Весь план»). После первого текста они вернутся
    for (let k = 0; v.nTekstov === 0 && stroka && estSmertVhod(stroka, tema) && k < 20; k++) stroka = vzyat(tema)
    if (!stroka) break
    const nomer = v.nTekstov + slots.length // номер этого текста у человека с нуля
    let vid = PRAVILA.vidy[poz % PRAVILA.vidy.length]
    if (vid === 'spor' && nomer < PRAVILA.novichok_do) vid = 'uznat'
    const legkiy = v.semka === 'v_kadre' && vid !== 'rubrika' && poz % PRAVILA.legkiy_kazhdyy === PRAVILA.legkiy_kazhdyy - 1
    const pk = podobratKod({ krug, mozhno, vid, k: poz, tema, stroka, prev, legkiy, pervyy, rubrika: v.rubrika })
    const id = slotId(tema, stroka)
    // приглашение: дата слота примерно по ритму от сегодня
    const data = now + slots.length * shag
    const tyazhelo = tyazhelayaTema(`${tema} ${stroka}`) || estSmertVhod(stroka, tema)
    const prigl = !!v.priglashat && pk.vid === 'uznat' && !tyazhelo && naBol(tema)
      && nomer + 1 >= PRAVILA.prigl.sTeksta && data - poslPrigl >= PRAVILA.prigl.dneyMezhdu * 86400000
      && posleNaBol >= PRAVILA.prigl.tekstovNaBol && (vMesyac.get(mesyac(data)) || 0) < PRAVILA.prigl.vMesyac
    if (prigl) { poslPrigl = data; posleNaBol = 0; vMesyac.set(mesyac(data), (vMesyac.get(mesyac(data)) || 0) + 1) }
    else if (naBol(tema)) posleNaBol++
    slots.push({
      id, tema, stroka, kod: pk.kod, metka: metkaDlya(pk.kod, legkiy), ...zapretDlya(tema, stroka), vid: pk.vid,
      ...(pk.vid === 'rubrika' && v.rubrika ? { rubrika: v.rubrika.imya } : {}), ...(prigl ? { prigl: true } : {}),
    })
    prev = pk.kod
  }
  const prop = new Set(v.propuski)
  const vse = [...slots.filter(s => !prop.has(s.id)), ...v.propuski.map(id => slots.find(s => s.id === id)).filter((s): s is Slot => !!s)]
  return { segodnya: vse[0] || null, nezabran, dalshe: vse.slice(1, 3), vse }
}

// «Другая тема»: следующая строка той же темы, потом соседней (без записи, до генерации)
export function drugayaStroka(v: Vhod, slot: Slot, uzhePokazany: string[]): Slot | null {
  const { grani, drugie } = graniPlana(v.niches, v.grani)
  const zanyato = new Set([...v.zanyatye, ...v.napisany.map(x => x.stroka), ...uzhePokazany, slot.stroka])
  // строка должна подходить к формату слота: мысли о смерти не в юмор и спор, спор не на тяжелой теме (ревью 01.12)
  const f = formatPo(slot.kod)
  const podhodit = (t: string, x: string) => !(f && estSmertVhod(x, t) && (v.nTekstov === 0 || NE_DLYA_SMERTI.has(f.kod) || f.cel === 'spor')) && !(f?.cel === 'spor' && tyazhelayaTema(`${t} ${x}`))
    && !(f && NE_NA_TYAZHELOM.has(f.kod) && (estSmertVhod(x, t) || neSovet(t, false, tyazhelo19({ tema: t, primery: [x] }))))
  for (const t of [slot.tema, ...grani, ...drugie].filter((x): x is string => !!x)) {
    const s = peremeshat(strokiTemy(t), seedIz(`${v.userId}|${t}`)).find(x => !zanyato.has(x) && podhodit(t, x))
    if (s) return { id: slotId(t, s), tema: t, stroka: s, kod: slot.kod, metka: slot.metka, ...zapretDlya(t, s), ...(slot.vid ? { vid: slot.vid } : {}), ...(slot.rubrika ? { rubrika: slot.rubrika } : {}) }
  }
  return null
}

// неделя с понедельника по московскому времени
export function nachaloNedeli(now = Date.now()): number {
  const msk = new Date(now + 3 * 3600000)
  const den = (msk.getUTCDay() + 6) % 7
  return Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() - den) - 3 * 3600000
}

// хранимое: {versiya: 'v2', propuski, ritm, staryy, osnova}; старый план (массив 30 дней) кладется в staryy, чтобы
// откат флага его вернул (ревью 01.12: без этого старый экран падал на объекте, а план и отметки пропадали)
// upakovka: упаковка профиля (шапка, круги «Актуального»; lib/upakovka/sborka.ts)
// «Написать всю неделю» (02.12): какие слоты пишутся в фоне, когда начали, когда кончили и какие не получились
export type NedelyaPishu = { slots: string[]; nachalo: number; konec?: number; oshibki: string[] }
export const NEDELYA_PISHU_MAX_MS = 20 * 60000 // дольше фон не живет (pm2 перезапустился): метку считаем мертвой
// тема в работе (03.12, ревью окна темы): пока текст по слоту пишется, второй раз его не берут ни «Написать», ни окно,
// ни «Написать всю неделю». Живет V_RABOTE_MS (роут генерации укладывается в 2 минуты), потом считается мертвой
export type VRabote = { id: string; t: number }
export const V_RABOTE_MS = 4 * 60000
export type Hranimoe = { versiya: 'v2'; propuski: string[]; ritm: 1 | 2 | 4; staryy?: unknown[]; osnova?: Osnova; upakovka?: Upakovka; nedelyaPishu?: NedelyaPishu; vRabote?: VRabote[]; skan?: SkanHran }
export const slotyVRabote = (h: Hranimoe, now = Date.now()) => (h.vRabote || []).filter(x => now - x.t < V_RABOTE_MS).map(x => x.id)
export function nedelyaPishuIz(x: any): NedelyaPishu | null {
  if (!x || typeof x !== 'object' || !Array.isArray(x.slots) || !Number.isFinite(x.nachalo)) return null
  const id = (v: unknown) => typeof v === 'string' && /^s[a-z0-9]{1,14}$/.test(v)
  return { slots: x.slots.filter(id).slice(0, 4), nachalo: x.nachalo, ...(Number.isFinite(x.konec) ? { konec: x.konec } : {}), oshibki: Array.isArray(x.oshibki) ? x.oshibki.filter(id).slice(0, 4) : [] }
}
// сколько тем этой недели осталось написать: ритм (набрано с трех у «3 или 4») минус взятое и уже написанное
export const ostalosNaNedelyu = (ritm: 1 | 2 | 4, vzyato: number, napisano: number) => Math.max((ritm === 4 ? 3 : ritm) - vzyato - napisano, 0)
// идет ли сейчас: не кончилось и не старше предела
export const nedelyaPishetsya = (n: NedelyaPishu | null | undefined, now = Date.now()) => !!n && !n.konec && now - n.nachalo < NEDELYA_PISHU_MAX_MS
export function hranimoeIz(raw: unknown): Hranimoe {
  const o = raw && !Array.isArray(raw) && typeof raw === 'object' ? (raw as any) : {}
  const ritm = [1, 2, 4].includes(o.ritm) ? o.ritm : PRAVILA.ritm_po_umolchaniyu
  const id = (x: unknown) => typeof x === 'string' && /^s[a-z0-9]{1,14}$/.test(x)
  const propuski = Array.isArray(o.propuski) ? o.propuski.filter(id).slice(-50) : []
  const staryy = Array.isArray(raw) ? raw : Array.isArray(o.staryy) ? o.staryy : undefined
  const osnova = o.osnova && typeof o.osnova === 'object' ? osnovaIz(o.osnova) : null
  const upakovka = o.upakovka && typeof o.upakovka === 'object' ? upakovkaIz(o.upakovka) : null
  const nedelyaPishu = nedelyaPishuIz(o.nedelyaPishu)
  const vRabote: VRabote[] = Array.isArray(o.vRabote)
    ? o.vRabote.filter((x: any) => x && id(x.id) && Number.isFinite(x.t) && Date.now() - x.t < V_RABOTE_MS).slice(-8).map((x: any) => ({ id: x.id, t: x.t })) : []
  // разбор блога по нику (lib/skan/hranenie.ts, 07.12)
  const skan = skanIz(o.skan)
  return { versiya: 'v2', propuski, ritm, ...(staryy && staryy.length ? { staryy } : {}), ...(osnova && Object.keys(osnova).length ? { osnova } : {}), ...(upakovka && Object.keys(upakovka).length ? { upakovka } : {}), ...(nedelyaPishu ? { nedelyaPishu } : {}), ...(vRabote.length ? { vRabote } : {}), ...(skan ? { skan } : {}) }
}

export { staryyPlan } from './staryy'
