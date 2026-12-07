// Разбор блога по скану (07.12, решения Арины). Три шага, все только на сервере:
//  1) надписи: один вызов с картинками обложек (low detail): у рилсов первая строка и рубрика живут в надписи
//     («Упрощаю жизнь тревожников, день 4»), подпись у половины психологов шаблонная;
//  2) расшифровка героя своим Whisper (если у нее смысл в речи), не дольше бюджета;
//  3) разбор: один вызов, ответ JSON, все проверяет код.
// Главный блок по ситуации (fakty.ts): хит по ее теме, значит «вот что сработало, как устроено, такой же на другую
// тему» с готовым коротким черновиком; ровный блог, значит «почему собирает одинаково» и ее пост с новым началом;
// рубрика, значит «следующий выпуск». Числа пишет только код. Ее слова в черновике можно (это ее голос), целые
// куски героя нельзя. Сырые подписи и расшифровки живут только в памяти запроса.
import { callJson, callModel, parseJsonLoose } from '../generation/ai'
import { GRUPPY } from '../anketa'
import { estNeA } from '../generation/zh13/pometki'
import { SOVET_RE } from '../generation/zh13/redaktor'
import { frazy, slova } from '../generation/zh13/tekst'
import type { Post, Profil } from './apify'
import { bezShablonov, razStroka, type Fakty, type Hit } from './fakty'

export type Nachalo = 'golos' | 'scena' | 'yarlyk' | 'antihuk' | 'vopros' | 'spisok' | 'tema' | 'o_sebe' | 'drugoe'
export const NACHALO: Record<Nachalo, string> = {
  golos: 'слова клиента или читателя в кавычках, его мысль от первого лица',
  scena: 'сцена или бытовая ситуация',
  yarlyk: 'обращение по ярлыку («тревожникам», «взрослым из деструктивной семьи»)',
  antihuk: 'спор с привычным мнением, запрет, «нельзя», «хватит»',
  vopros: 'вопрос к читателю',
  spisok: 'список, признаки, «N вещей»',
  tema: 'объявление темы («поговорим о…», «травма отвержения это…», название явления)',
  o_sebe: 'про себя, свою жизнь или работу',
  drugoe: 'другое или нет текста',
}

export type PostRazbora = { kod: string; nadpis: string; nachalo: Nachalo; rubrika: string | null; poTeme: boolean }
export type Razbor = {
  situaciya: Fakty['situaciya']
  oChem: string
  gruppy: string[]
  obrashchenie: 'ty' | 'vy' | null
  mat: boolean
  manera: string
  // главный блок: герой (сработавший пост, если хит по теме, иначе самый живой, без слова «сработал»), иначе новое
  // начало, иначе рубрика; остальное экран показывает свернутым (критик 07.12: человеку в бессилии одно задание)
  glavnoe: 'geroy' | 'nachalo' | 'rubrika' | 'net'
  geroy?: { kod: string; tip: Post['tip']; srabotal: boolean; skolko?: string; nachalo: string; kakUstroen: string[]; pochemu: string; novayaTema: string; chernovik: string }
  hitNePoTeme?: { kod: string; chto: string; skolko: string }
  novoeNachalo?: { kod: string; bylo: string; stalo: string }
  rubrika?: { nazvanie: string; kody: string[]; sleduyushiy: string }
  nablyudeniya: { tekst: string; kody: string[] }[]
  shag: string
  nachala: Record<Nachalo, number>
  pometki: string[]          // что код выкинул или поправил: для калибровки
}

const SYSTEM = 'Ты опытный редактор блогов психологов в Instagram. Пишешь психологу о ее же блоге: на «ты», просто, тепло, конкретно, ее же примерами. Без диагнозов читателям, не выдумываешь случаи из практики и факты о ней, не хвалишь ради похвалы. Ответ только JSON.'

// хранилище Instagram с сервера сайта иногда не дает соединиться (ETIMEDOUT за доли секунды, 2 из 3 попыток 07.12):
// до трех попыток с паузой, и на сбое сети, и на ответе не 200
// Скачиваем только из хранилища Instagram и только https (ревью 07.12, SSRF: адреса приходят из ответа Apify,
// а на этом сервере слушают 127.0.0.1:8090 и 3001); переадресации не следуем
export function svoyHost(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && /(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$/i.test(u.hostname)
  } catch { return false }
}
export async function skachat(url: string, signal: AbortSignal, popytok = 3): Promise<Response | null> {
  if (!svoyHost(url)) return null
  for (let i = 0; i < popytok; i++) {
    try {
      const r = await fetch(url, { signal, redirect: 'manual' })
      if (r.ok) return r
      if (r.status === 403 || r.status === 404) return null
    } catch (e: any) {
      if (signal.aborted) return null
    }
    await new Promise(res => setTimeout(res, 800 * (i + 1)))
  }
  return null
}

// --- 1. надписи на обложках ---
async function kartinka(url: string, ms: number): Promise<string | null> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await skachat(url, ctrl.signal)
    if (!r || Number(r.headers.get('content-length') || 0) > 6_000_000) return null
    let buf: Buffer = Buffer.from(await r.arrayBuffer())
    if (buf.length > 6_000_000) return null
    try {
      const sharp = (await import('sharp')).default
      buf = await sharp(buf).resize({ width: 480, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer()
    } catch { /* нет sharp: шлем как есть */ }
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

export async function prochitatNadpisi(posty: Post[], o: { userId?: string; timeoutMs?: number; knownNames?: string[] } = {}): Promise<Record<string, string>> {
  // обложки до 24 и у первых четырех каруселей слайды 2-3: смысл карусели на слайдах (критик 07.12)
  const s: { kod: string; url: string }[] = posty.filter(p => p.oblozhka).slice(0, 24).map(p => ({ kod: p.kod, url: p.oblozhka! }))
  for (const p of posty.filter(p => p.tip === 'karusel' && (p.slaidy?.length || 0) > 1).slice(0, 4)) {
    p.slaidy!.slice(1, 3).forEach((url, i) => s.push({ kod: `${p.kod}~${i + 2}`, url }))
  }
  const img = await Promise.all(s.map(x => kartinka(x.url, 8000)))
  const est = s.map((x, i) => ({ kod: x.kod, img: img[i] })).filter(x => x.img)
  if (!est.length) return {}
  try {
    const raw = await callModel({
      system: 'Ты читаешь текст на картинках. Ответ только JSON.',
      user: `Картинок ${est.length}, по порядку: ${est.map((x, i) => `${i + 1}=${x.kod}`).join(', ')}. Для каждой выпиши крупный текст-надпись на картинке дословно, одной строкой, как читается (без субтитров внизу, без ников и логотипов). Нет надписи: пустая строка. Формат: {"${est[0].kod}":"..."}`,
      images: est.map(x => x.img!), imageDetail: 'low', json: true, effort: 'low', verbosity: 'low', maxTokens: 2500,
      timeoutMs: o.timeoutMs ?? 40_000, userId: o.userId, operation: 'skan_nadpisi', knownNames: o.knownNames,
    })
    const j = parseJsonLoose<Record<string, unknown>>(raw)
    const out: Record<string, string> = {}
    for (const x of est) {
      const t = String(j?.[x.kod] || '').replace(/\s+/g, ' ').trim().slice(0, 300)
      if (!t) continue
      const kod = x.kod.split('~')[0]
      out[kod] = out[kod] ? `${out[kod]} / ${t}` : t
    }
    return out
  } catch {
    return {}
  }
}

// --- 2. расшифровка героя ---
export async function rasshifrovat(audioUrl: string, o: { timeoutMs: number }): Promise<string | null> {
  const url = process.env.WHISPER_SERVICE_URL, token = process.env.WHISPER_SERVICE_TOKEN
  if (!url || !token) return null
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), o.timeoutMs)
  try {
    const a = await skachat(audioUrl, ctrl.signal)
    if (!a) { console.warn('skan rech: audio'); return null }
    if (Number(a.headers.get('content-length') || 0) > 20 * 1024 * 1024) return null
    const blob = await a.blob()
    if (!blob.size || blob.size > 20 * 1024 * 1024) return null
    const f = new FormData()
    f.append('file', blob, 'rils.m4a')
    const r = await fetch(`${url}/transcribe`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: f, signal: ctrl.signal })
    if (!r.ok) { console.warn('skan rech: whisper', r.status); return null }
    const j: any = await r.json().catch(() => null)
    const text = typeof j?.text === 'string' ? j.text.trim() : ''
    return text || null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

// расшифровка ролика без речи (музыка, тренд) дает слова песни: они не ее голос. Песня повторяется (припев), речи
// мало на длину ролика
export function pohozheNaRech(text: string, dlit: number | null): boolean {
  const w = slova(text)
  if (w.length < 15) return false
  if (dlit && w.length < dlit * 0.7) return false
  const g = w.slice(0, -3).map((_, i) => w.slice(i, i + 4).join(' '))
  const raz = new Set(g).size
  return raz / g.length > 0.8
}

// кого расшифровывать: при хите лучший хит с речью, при ровном блоге самый длинный ролик из пяти свежих
export function kandidatRechi(posty: Post[], f: Fakty): Post | null {
  if (f.istochnik !== 'rech') return null
  const s = f.hity.map(h => posty.find(p => p.kod === h.kod)).filter((p): p is Post => !!p && p.tip === 'rils' && !!p.audio)
  if (s.length) return s[0]
  return posty.filter(p => p.tip === 'rils' && p.audio).slice(0, 5).sort((a, b) => (b.dlit || 0) - (a.dlit || 0))[0] || null
}

// --- 3. разбор ---
const kratko = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s)
const TIP: Record<Post['tip'], string> = { rils: 'рилс', karusel: 'карусель', foto: 'пост' }

export function spisokPostov(posty: Post[], f: Fakty, nadpisi: Record<string, string>, rech: Record<string, string>): string {
  const shab = new Set(f.shablony)
  return posty.slice(0, 30).map(p => {
    const h = f.hity.find(x => x.kod === p.kod)
    const podpis = kratko(bezShablonov(p.podpis, shab).replace(/\n+/g, ' / '), 450)
    return [
      `[${p.kod}] ${TIP[p.tip]}, ${p.data.slice(8, 10)}.${p.data.slice(5, 7)}${h ? `, ХИТ (${razStroka(h)})` : ''}`,
      nadpisi[p.kod] ? `  надпись: ${nadpisi[p.kod]}` : '',
      podpis ? `  подпись: ${podpis}` : '  подпись: нет',
      rech[p.kod] ? `  речь ролика: ${kratko(rech[p.kod], 2500)}` : '',
    ].filter(Boolean).join('\n')
  }).join('\n')
}

function zadanie(f: Fakty, kandidaty: Hit[]): string {
  const obshee = [
    'Ты пишешь ей самой, на «ты» (даже если читателям она пишет на «вы»). Ее род неизвестен: не пиши о ней в прошедшем времени («ты написала»), пиши «в этом посте», «у тебя». Никогда не упоминай разбор, подборку, данные, поля, null, чего не видно или чего не хватает: если о чем-то не знаешь, просто не пиши об этом.',
    'Правила языка: простые слова, как сказала бы подруга-редактор. Без «не X, а Y» в любой форме, без тире, без английских слов, без терминов вроде «хук», «вовлечение», «охват», «контент», «триггер». Никаких чисел и сравнений с другими блогами. Не ругай за частоту и паузы. Не хвали общими словами.',
    'Если «речь ролика» похожа на слова песни, считай, что речи в ролике нет.',
    'Подпись под постом на то, сколько его посмотрят, почти не влияет (у одного автора хиты и обычные ролики стоят с одной и той же подписью): причины, наблюдения и шаг ищи в самом ролике или карусели (надпись, первые секунды речи, тема, формат, первый слайд), а не в подписи. Подпись бери только как ее слова, если других нет. Советов про подпись, хэштеги и вопросы в конце подписи не давай.',
    `Для каждого поста определи, чем он начинается (надпись, иначе первая строка подписи, иначе начало речи): ${Object.entries(NACHALO).map(([k, v]) => `${k} = ${v}`).join('; ')}. И po_teme: true, если пост про ее работу психолога (а не тренд, развлечение, разбор знаменитости, личная жизнь без связи с темой).`,
    `Группы тем, только эти коды: ${GRUPPY.map(g => `${g.kod} (${g.imya})`).join(', ')}. Выбери 1-3, о которых она пишет чаще всего.`,
    'obrashchenie: "ty", если она пишет читателю на «ты», "vy" на «вы», null если непонятно. mat: true, если в ее текстах есть мат или крепкие слова.',
    'o_chem: одна фраза, о чем ее блог, ее словами. manera: одна фраза, как она звучит, своими словами под нее.',
    'rubrika: если у нее есть повторяющаяся рубрика или серия (одинаковое начало надписи или подписи с разным продолжением, «день 4»), ее название, коды постов и тема следующего выпуска одной строкой. Иначе null.',
    'nablyudeniya: 2-3 наблюдения о ее блоге, каждое одной-двумя фразами с ее примером (в кавычках дословно из надписи, подписи или речи) и коды постов. Первое про то, что у нее уже получается. Остальные как «попробуй», без слов «мешает», «ошибка», «проблема» и без утверждений, почему посты собирают меньше. shag: один шаг на ближайшие тексты, привязанный к ее конкретному посту (код в скобках в конце), без общих советов вроде «начинай со сцены».',
    'novoe_nachalo: только если у нее правда есть пост с сильным смыслом и началом, которое объявляет тему: {"kod","bylo": начало дословно, "stalo": еще одно начало тем же смыслом, мыслью читателя от первого лица или бытовой сценой, до 15 слов}. Реплики клиентов не выдумывай. Если такого поста нет, null.',
  ]
  const geroy = 'geroy: {"kod","nachalo": с чего начинается герой дословно (надпись, если есть; иначе первая строка подписи; иначе первые слова речи), "kak_ustroen": 2-3 шага, как устроен этот пост, простыми словами (чем начинается, что дальше, чем кончается), "pochemu": одна фраза, почему он цепляет, со словами «скорее всего», "novaya_tema": другая тема из ее же постов или ее групп, где этот же прием сработает, "chernovik": короткий черновик на новую тему тем же приемом}. Черновик: тот же формат, что у героя. Рилс: строка «Надпись: ...», потом «Речь:» и 4-7 коротких фраз, как она говорит вслух. Карусель: «Слайд 1: ...» до 5 слайдов. Пост: 60-110 слов. Ее голосом и ее словечками, но новыми фразами; целые предложения героя не повторяй. Новых фактов о ней и случаев с клиентами не добавляй. Говори уверенно, как она: «может», «возможно», «иногда» не больше одного раза на весь черновик. Без совета и морали в конце. Если читателям она пишет на «вы», черновик тоже на «вы».'
  const glavnoe = kandidaty.length
    ? [
        `Главный блок geroy. Кандидаты (сработавшие посты, от самого сильного): ${kandidaty.map(h => h.kod).join(', ')}. Возьми первый, который po_teme. Если ни один не po_teme, возьми ее самый живой пост по теме. Если первый кандидат не po_teme, запиши его в hit_ne_po_teme: {"kod","chto"}, где chto одной фразой без оценок, что это за пост («разбор известного человека», «ролик под тренд»).`,
        geroy,
      ]
    : [
        `Главный блок geroy: ее самый живой пост по теме (самое понятное начало, сцена, ее голос), даже если он собрал не больше других. Не называй его сработавшим и не говори, что он собрал больше. hit_ne_po_teme: null.${f.situaciya === 'rovno' && !f.malenkiy ? ' Одно из наблюдений можно про то, что общего у ее начал, примерами, как «попробуй».' : ' Почему посты собирают столько, сколько собирают, не объясняй.'}`,
        geroy,
      ]
  return [...glavnoe, ...obshee,
    'Формат: {"posty":[{"kod","nachalo","po_teme","rubrika"}],"o_chem","gruppy":[],"obrashchenie","mat","manera","geroy","hit_ne_po_teme","novoe_nachalo","rubrika","nablyudeniya":[{"tekst","kody":[]}],"shag"}',
  ].join('\n\n')
}

const norm = (s: string) => slova(s).join(' ')
// цитата из ответа модели должна стоять в ее текстах (надпись, подпись, речь) с поправкой на кавычки и регистр
export function estVTekstah(citata: string, teksty: string[]): boolean {
  const c = norm(citata)
  if (!c) return false
  return teksty.some(t => norm(t).includes(c))
}
// целый кусок героя в черновике: 7 слов подряд
export function kusokIz(chernovik: string, original: string, n = 7): string | null {
  const o = slova(original), c = slova(chernovik)
  const set = new Set<string>()
  for (let i = 0; i + n <= o.length; i++) set.add(o.slice(i, i + n).join(' '))
  for (let i = 0; i + n <= c.length; i++) { const k = c.slice(i, i + n).join(' '); if (set.has(k)) return k }
  return null
}
const TERMINY = /(?<![а-яё])(?:хук|вовлеч|охват|контент|триггер|алгоритм|сторителлинг|инсайт)/iu
const CITATY = /«([^»]{3,200})»/gu

export async function razobrat(o: {
  profil: Profil; posty: Post[]; fakty: Fakty
  nadpisi?: Record<string, string>; rech?: Record<string, string>
  userId?: string; timeoutMs?: number
  otladka?: (syroe: unknown) => void   // калибровка: сырой ответ модели
}): Promise<Razbor> {
  const f = o.fakty, nadpisi = o.nadpisi || {}, rech = o.rech || {}
  const kandidaty = f.situaciya === 'hit' ? f.hity.slice(0, 4) : []
  const imya = o.profil.imya.split(/[\s|,]+/).filter(w => /^[А-ЯЁA-Z][а-яёa-z]+$/.test(w)).slice(0, 2)
  const user = [
    `Блог психолога в Instagram. Шапка профиля: ${o.profil.shapka.replace(/\n+/g, ' / ') || 'нет'}`,
    `Посты за последние 10 недель, свежие сверху (служебные строки подписей уже убраны):\n${spisokPostov(o.posty, f, nadpisi, rech)}`,
    zadanie(f, kandidaty),
  ].join('\n\n')
  const j = await callJson<any>({ system: SYSTEM, user, effort: 'medium', verbosity: 'low', maxTokens: 6000, timeoutMs: o.timeoutMs ?? 90_000, userId: o.userId, operation: 'skan_razbor', knownNames: imya, writer: true })
  o.otladka?.(j)
  const pometki: string[] = []
  const kody = new Set(o.posty.map(p => p.kod))
  const post = (k: unknown) => o.posty.find(p => p.kod === String(k || ''))
  const shab = new Set(f.shablony)
  // служебные строки подписи («Что думаете? Пишите в комментариях») ее текстом не считаем: ни начало героя, ни цитата
  const tekstyPosta = (p: Post) => [nadpisi[p.kod] || '', bezShablonov(p.podpis, shab), rech[p.kod] || ''].filter(Boolean)
  const vseTeksty = o.posty.flatMap(tekstyPosta)
  const str = (x: unknown, n = 300) => String(x ?? '').replace(/\s+/g, ' ').replace(/ [—–] /g, ', ').trim().slice(0, n)
  const chistaya = (s: string, gde: string) => {
    if (!s) return ''
    if (estNeA(s)) pometki.push(`${gde}: «не X, а Y»`)
    if (TERMINY.test(s)) pometki.push(`${gde}: термин`)
    return s
  }

  // разметка начал: считает код
  const nachala = Object.fromEntries(Object.keys(NACHALO).map(k => [k, 0])) as Record<Nachalo, number>
  const poTeme = new Map<string, boolean>()
  for (const x of Array.isArray(j?.posty) ? j.posty : []) {
    if (!kody.has(String(x?.kod))) continue
    const n = (String(x?.nachalo) in NACHALO ? String(x.nachalo) : 'drugoe') as Nachalo
    nachala[n]++
    poTeme.set(String(x.kod), x?.po_teme !== false)
  }

  const r: Razbor = {
    situaciya: f.situaciya,
    oChem: chistaya(str(j?.o_chem, 200), 'о чем'),
    gruppy: (Array.isArray(j?.gruppy) ? j.gruppy : []).map(String).filter((k: string) => GRUPPY.some(g => g.kod === k)).slice(0, 3),
    obrashchenie: j?.obrashchenie === 'ty' || j?.obrashchenie === 'vy' ? j.obrashchenie : null,
    mat: j?.mat === true,
    manera: chistaya(str(j?.manera, 200), 'манера'),
    glavnoe: 'net',
    nablyudeniya: [],
    shag: chistaya(str(j?.shag, 250), 'шаг'),
    nachala,
    pometki,
  }

  // наблюдения: цитаты в кавычках должны быть ее, иначе наблюдение не показываем
  for (const n of Array.isArray(j?.nablyudeniya) ? j.nablyudeniya : []) {
    const tekst = str(n?.tekst, 400)
    if (!tekst) continue
    const citaty = [...tekst.matchAll(CITATY)].map(m => m[1])
    const chuzhaya = citaty.find(c => !estVTekstah(c, vseTeksty))
    if (chuzhaya) { pometki.push(`наблюдение без ее цитаты: «${kratko(chuzhaya, 60)}»`); continue }
    r.nablyudeniya.push({ tekst: chistaya(tekst, 'наблюдение'), kody: (Array.isArray(n?.kody) ? n.kody : String(n?.kody || '').split(/[\s,]+/)).map(String).filter((k: string) => kody.has(k)) })
    if (r.nablyudeniya.length >= 3) break
  }

  // герой: сработавший, только если это хит по теме; иначе самый живой, без «сработал»
  const g = j?.geroy
  const gp = g ? post(g.kod) : undefined
  const gh = gp && kandidaty.find(h => h.kod === gp.kod)
  if (gp && poTeme.get(gp.kod) === false) pometki.push('герой не по теме')
  if (gp) {
    // начало героя: если модель взяла не то (служебную строку подписи), ставит код: надпись, первая строка подписи
    // без служебных, первые слова речи
    // начало в 1-2 слова («ПАРТНЕРА,», «👇👇👇») это обрывок, берем следующий источник
    const polnoe = (x: string) => slova(x).length >= 3
    const svoe = [nadpisi[gp.kod] || '', ...bezShablonov(gp.podpis, shab).split('\n').map(x => x.trim()), slova(rech[gp.kod] || '').slice(0, 12).join(' ')].find(polnoe) || ''
    const nachaloM = str(g.nachalo, 200)
    const nachalo = nachaloM && polnoe(nachaloM) && estVTekstah(nachaloM, tekstyPosta(gp)) ? nachaloM : str(svoe, 200)
    let chernovik = (Array.isArray(g.chernovik) ? g.chernovik.map(String).join('\n') : String(g.chernovik || '')).replace(/ [—–] /g, ', ').trim().slice(0, 1500)
    // совет в конце черновика («Попробуйте заметить…») срезаем, если строк остается хотя бы четыре
    const stroki = chernovik.split('\n')
    while (stroki.length > 4 && SOVET_RE.test(stroki[stroki.length - 1].replace(/^(?:Речь|Слайд\s*\d+)\s*:\s*/u, ''))) { stroki.pop(); pometki.push('срезан совет в конце черновика') }
    chernovik = stroki.join('\n')
    const kusok = kusokIz(chernovik, tekstyPosta(gp).join(' '))
    if (kusok) pometki.push(`черновик повторяет героя: «${kusok}»`)
    if (nachalo !== nachaloM) pometki.push('начало героя поставил код')
    if (frazy(chernovik).some(estNeA)) pometki.push('черновик: «не X, а Y»')
    if (/\d+\s*(?:раз|просмотр|лайк)/iu.test(chernovik)) pometki.push('черновик: числа')
    // модель иногда пишет шаги одной строкой: делим на фразы
    const kakSyroe = Array.isArray(g.kak_ustroen) ? g.kak_ustroen : typeof g.kak_ustroen === 'string' ? frazy(g.kak_ustroen) : []
    const kak = kakSyroe.map((x: unknown) => str(x, 200)).filter(Boolean).slice(0, 3)
    if (chernovik && kak.length && !kusok) {
      const srabotal = !!gh && poTeme.get(gp.kod) !== false
      r.geroy = {
        kod: gp.kod, tip: gp.tip, srabotal, ...(srabotal ? { skolko: razStroka(gh!) } : {}), nachalo, kakUstroen: kak.map((x: string) => chistaya(x, 'как устроен')),
        pochemu: chistaya(str(g.pochemu, 250), 'почему'), novayaTema: str(g.novaya_tema, 150), chernovik,
      }
    } else pometki.push('герой выкинут')
  }
  const hn = j?.hit_ne_po_teme
  const hnh = hn && kandidaty.find(h => h.kod === String(hn.kod || ''))
  if (hnh && hnh.kod !== r.geroy?.kod) r.hitNePoTeme = { kod: hnh.kod, chto: str(hn.chto, 150), skolko: razStroka(hnh) }
  // хит есть, а героем взят другой пост: про хит говорим одной строкой, даже если модель его не описала
  else if (kandidaty.length && r.geroy && !r.geroy.srabotal) r.hitNePoTeme = { kod: kandidaty[0].kod, chto: '', skolko: razStroka(kandidaty[0]) }

  const nn = j?.novoe_nachalo
  const np = nn && post(nn.kod)
  if (np) {
    const bylo = str(nn.bylo, 250), stalo = chistaya(str(nn.stalo, 200), 'новое начало')
    if (!estVTekstah(bylo, tekstyPosta(np))) pometki.push('новое начало: «было» не дословно')
    else if (stalo && norm(stalo) !== norm(bylo)) r.novoeNachalo = { kod: np.kod, bylo, stalo }
  }

  const rb = j?.rubrika
  if (rb && str(rb.nazvanie)) {
    const rk = (Array.isArray(rb.kody) ? rb.kody : []).map(String).filter((k: string) => kody.has(k))
    if (rk.length >= 2) r.rubrika = { nazvanie: str(rb.nazvanie, 100), kody: rk, sleduyushiy: str(rb.sleduyushiy, 150) }
    else pometki.push('рубрика без постов')
  }
  r.glavnoe = r.geroy ? 'geroy' : r.novoeNachalo ? 'nachalo' : r.rubrika ? 'rubrika' : 'net'
  return r
}

// --- 4. похвала (Арина 07.12: «похвалить человека, если заслужил») ---
// Отдельный короткий вызов по готовому разбору: за что ее правда можно похвалить, ее же примером. Хвалим только то,
// что видно в фактах и текстах; цитата в кавычках должна стоять в ее текстах, иначе похвалы нет. Не за что: null.
// Плитки с числами считает код (plitki), показываются только хорошие.
export type Plitka = { kod: 'hity' | 'ritm' | 'rubrika'; chislo: string; podpis: string }
export function plitki(f: Fakty, r: Razbor): Plitka[] {
  const out: Plitka[] = []
  const hity = f.hity.filter(h => h.tip === 'rils').length
  if (hity) out.push({ kod: 'hity', chislo: String(hity), podpis: hity === 1 ? 'ролик собрал втрое больше твоего обычного и выше' : `${hity < 5 ? 'ролика' : 'роликов'} собрали втрое больше твоего обычного и выше` })
  if (f.situaciya !== 'molchit' && f.vNedelyu >= 3) out.push({ kod: 'ritm', chislo: String(Math.round(f.vNedelyu)), podpis: 'публикации в неделю' })
  if (r.rubrika) out.push({ kod: 'rubrika', chislo: '', podpis: `своя рубрика «${r.rubrika.nazvanie}»` })
  return out
}

export async function pohvalit(o: { r: Razbor; f: Fakty; teksty: string[]; userId?: string; knownNames?: string[] }): Promise<string | null> {
  const { r, f } = o
  const dannye = [
    `О чем блог: ${r.oChem}`, `Как звучит: ${r.manera}`,
    r.geroy ? `${r.geroy.srabotal ? 'Сработавший' : 'Самый живой'} пост начинается: «${r.geroy.nachalo}». Как устроен: ${r.geroy.kakUstroen.join(' ')}` : '',
    r.rubrika ? `Рубрика: «${r.rubrika.nazvanie}»` : '',
    f.hity.length ? `Роликов, собравших втрое больше ее обычного: ${f.hity.length}` : '',
    f.vNedelyu >= 3 && f.situaciya !== 'molchit' ? `Публикует ${Math.round(f.vNedelyu)} раз в неделю` : '',
    ...r.nablyudeniya.slice(0, 1).map(n => `Наблюдение: ${n.tekst}`),
  ].filter(Boolean).join('\n')
  try {
    const j = await callJson<any>({
      system: 'Ты редактор, который бережно и честно хвалит психолога за ее блог. Ответ только JSON.',
      user: `${dannye}\n\nНапиши ей на «ты» 1-2 фразы похвалы: за конкретную вещь, которая у нее правда получается, с ее примером в кавычках (дословно из данных выше). Без общих слов («классный блог», «ты молодец», «уникальный»), без лести, без чисел, без «не X, а Y», без тире, без прошедшего времени о ней. Если хвалить честно не за что, null. Формат: {"pohvala":"..."}`,
      effort: 'low', verbosity: 'low', maxTokens: 600, timeoutMs: 25_000, userId: o.userId, operation: 'skan_pohvala', knownNames: o.knownNames,
    })
    const t = String(j?.pohvala || '').replace(/ [—–] /g, ', ').replace(/\s+/g, ' ').trim()
    if (!t || t === 'null') return null
    if (estNeA(t)) return null
    const citaty = [...t.matchAll(/«([^»]{3,200})»/gu)].map(m => m[1])
    const vse = [...o.teksty, dannye]
    if (citaty.some(c => !estVTekstah(c, vse))) return null
    return t.slice(0, 400)
  } catch {
    return null
  }
}
