// zh13: один текст. Код выбирает тему (по кругу из тем анкеты), 3 живые строки темы образцом (свою ситуацию писатель придумывает сам), формат
// («Подбери сам» по кругу, своя мысль: «Просто мысль в камеру»), опору подхода (подряд не повторяется), 2-3 живых
// образца формата не на ту же тему и живой кусок для ритма; дальше один вызов писателя (gpt-6.1-sol) с текстом,
// «Как снять» и «Подойдет еще» в одном ответе, разбор и проверка кодом. Бюджет времени: рассуждение medium до 75 с,
// при таймауте вторая попытка low на остаток общего бюджета (95 с от начала запроса), вместе меньше 120 с у nginx.
import type { SupabaseClient } from '@supabase/supabase-js'
import dannye from './dannye.json'
import { callModel } from '../ai'
import { g15, g15Obrazcy, g15KusokPosta, g15Privychka, g16, g16SMneniem, g16Ekspertom, g16Sfera, g16PodpisSVoprosom, g16Predstavlenie, g19Podpis, g17, g17Situacii, g18, G18_FORMATY, g18Chistka, g18Dosmotr } from './g15'
import { buildAuthorSettings, emotionText, istoriiOSebe } from '../settings'
import { toneStep } from '../tone'
import { tonDlyaZadaniya } from '../../polzunki'
import { GRUPPY, parseKlienty, situaciiTemy, temaAnkety, nishaProfilya } from '@/lib/anketa'
import { seedIz, peremeshat, sdvigIz } from '@/lib/seed'
import { FORMATY, KARUSELI_PAR, NE_NA_TYAZHELOM, HUKI_MYSLI, formatPo, formatVybor, vybratAuto, type Format13 } from './formaty'
import { oporyPsihologa, vybratOporu } from './opory'
import { prompt13, prompt18, prompt19, prompt19f, FORMATY19, ZHIVYE_PEREVODY, PRIMERY_SOVET, TYAZHELO, tyazhelo19, ktoGovorit19, manera, matStroka, podachaStroka, type Avtor13, type Obrazec13 } from './prompt'
import { razobrat, type Rezultat13 } from './razbor'
import { proverit, type Proverka } from './proverka'
import { taZheTema, pohozhe, shodstvo, slova, obshieCepochki, kirillica, ochistit13 } from './tekst'
import { pometit, pometitObrashcheniya, pometitKopiyuZhizni, pometitRod, pometitShtamp, pometitSposob, rubrikaVoprosov, type Pometka, pometitSovetShablon, pometitLekciyu, pometitRodVrazboy } from './pometki'
import { estSmert, estSmertVhod, estPomosh, estPrizyv, oSmerti, vyrezatSposob, pomoshVKonce, PRAVILO_SMERT, NE_DLYA_SMERTI } from '@/lib/mysli-o-smerti'
import { predstavlenie, imyaDlyaPodpisi } from './predstavlenie'
import { vybratHod, vybratRamku } from './hody'
import { ozvuchit, type Ozvuchka } from './ozvuchka'
import { opyt, spisokOpytov } from './opyt'
import { lichnyeSposoby, vybratSposob, type Sposob } from './sposoby'
import { opytyCheloveka, sOpytami, suzitOpyty } from './opyt-kontekst'
import { podpisZadanie, podpisBlok } from './podpis'
import { perepisatFrazy, perepisatPodpis, type Perepis } from './perepis'
import { podpisMoral, podpisVoprosPloho, podpisPerevertysh, podpisPereskaz, moralKonca } from './proverka'
import { HUK_TEKST, G16_HUK_TEKST, formatG16, type Cel, type Huk } from './formaty'
import { vybratFormat, vybratHuk, dostupen, dlyaAvto, lichnyeFormaty, POVOD, type Proshlyy, type Uslovie, type Vybor } from './smes'
import { ranzhirovat, type Rang } from './podbor'
import { scenaDlya, scenaBlok, svestiRepliki, replikiTochno, type SverkaScen } from './sceny'

// ошибка с кодом для экрана: формат требует фактов о себе или проверенной сцены, а их нет
export class KodOshibki extends Error { constructor(public kod: 'net_faktov' | 'net_sceny' | 'net_povoda') { super(kod) } }
import { PODPISI } from './prompt'
import { buildContext } from '../context'
import { zh6Write } from '../zh6/write'
import { redaktirovat, type Redaktura } from './redaktor'
import { SOBIR_LINE, SOBIR_RE } from '../zh6/text'
import { errTag } from '@/lib/safe-error'
import { kodIstorii, neBeruStroka, vybratIstoriyu, zovet } from '@/lib/o-tebe'
import { bezImenBlizkih } from './blizkie'
import { cleanAds } from '../group'
import type { GenRequest } from '../pipeline'

export const VERSIYA = 'zh13'
const D = dannye as unknown as {
  obrazcy: Obrazec13[]
  kuski: Record<'reels' | 'carousel' | 'post', { id: string; tekst: string }[]>
  nahodkiTem: Record<string, string[]>
}

// slot и stroka: текст по дню контент-плана v2 (lib/kontent-plan): живая строка темы идет примером жизни, id слота в meta
// rubrika: выпуск рубрики (контент-план v3), название в начале надписи; только для формата рубрики
export type Zapros13 = { formatKod: string | null; mysl: string | null; tema: string | null; fromPostId: string | null; slot?: string | null; stroka?: string | null; rubrika?: string | null; priglashenie?: boolean /* роут добавит в подпись приглашение: строку о себе под таким текстом не ставим (13.12) */ }
export type Meta13 = {
  kod: string; vid: string; rezhim: 'tema' | 'mysl'; tema: string | null; mysl: string | null
  // опыты генератора, которыми написан текст (opyt.ts); нет поля: обычный генератор
  opyty?: string
  // что текст делает с мыслью (опыт g19, sposoby.ts)
  sposob?: string
  // situaciya: одна готовая ситуация (до 27.11, старые записи); primery: живые строки темы образцом уровня
  situaciya?: string | null; primery?: string[]
  opora: string; huk: string | null; obrazcy: string[]; kusok: string; kakSnyat: string[]; podoydet: Rezultat13['podoydet']
  nadpis: string; podpis: string; glavnoe: string; ms: number; popytki: number
  pometki: Pometka[]; perepis: Perepis[]; perepisCelikom?: { do: string; posle: string; vzyato: boolean }
  dvizhok?: 'zh6'; zh4?: any; pary?: string[]
  cel?: Cel; hukVid?: Huk; rang?: Rang[]; vyborPochemu?: string; scena?: string | null
  scenaIspravleno?: SverkaScen['ispravleno']
  predstavlenie?: boolean
  istoriya?: string // код истории психолога, из которой написан текст (lib/o-tebe.ts kodIstorii)
  podpisVariant?: string; podpisTip?: string | null
  hod?: string | null     // устройство текста по кругу (hody.ts)
  ramka?: string | null   // рамка роли (hody.ts RAMKI)
  ozvuchka?: Omit<Ozvuchka, 'do' | 'posle'> // перевод сценария в живую речь (ozvuchka.ts, опыт)
  // мысли о смерти (28.11): писателю дано правило безопасности; фразы со способом, вырезанные кодом после переписи
  smert?: boolean; sposobVyrezano?: string[]
  slot?: string; slotStroka?: string | null // текст по дню контент-плана v2
  rubrika?: string; priglashenie?: string // v3: выпуск рубрики, строка приглашения в подписи (ставит роут)
  // выбранный психологом формат, замененный «Мыслью в камеру» из-за мыслей о смерти (экран объясняет замену, 01.12)
  zamenaS?: string
}
export type Itog13 = { f: Format13; rez: Rezultat13; meta: Meta13; proverka: Proverka; syroe: string; groupId: string | null; avtor: Avtor13 }

export const SOBIR_ZH13 = new Set(['kabinet', 'sessiya'])
// подпись с одной строкой «История собирательная»: прежние формы убираются (SOBIR_RE из zh6, ревью 11.11), строка
// в конце, а в тексте о мыслях о смерти первой (последней остается фраза о специалисте)
export function sobirVPodpis(podpis: string, smert: boolean): string {
  const chist = String(podpis || '').replace(SOBIR_RE, '').replace(/[ \t]+$/gmu, '').replace(/\n{3,}/gu, '\n\n').trim()
  return (smert ? [SOBIR_LINE, chist] : [chist, SOBIR_LINE]).filter(Boolean).join('\n')
}
export const KARUSELI_CHASTO = ['carousel_spisok_priznakov', 'carousel_odna_shema', 'carousel_yarlyk', 'carousel_istoriya_dialog']
export const KARUSELI_INOGDA = ['carousel_perevod', 'carousel_govoryu_slyshit', 'carousel_nabor_imena', 'carousel_lestnica', 'carousel_cepochka', 'carousel_spor', 'carousel_golos_iznutri']
// способ «мысли в камеру» (опыт g19): свои по манере и реакциям, остальные изредка. Скопированные тексты лежат в zh13_kachestvo;
// не прочитались за 3 с: выбираем без них
async function sposobDlya(db: SupabaseClient, userId: string, tema: string | null, rows: Proshloe[], man?: string[]): Promise<Sposob | null> {
  const ids = rows.filter(r => r.z.sposob).map(r => r.id)
  const kop = new Set<string>()
  if (ids.length) {
    const q = await db.from('zh13_kachestvo').select('post_id, deystviya').eq('user_id', userId).in('post_id', ids).abortSignal(AbortSignal.timeout(3000))
    for (const x of q.data || []) if (Number((x.deystviya as any)?.copy) > 0) kop.add(x.post_id)
  }
  const lichno = lichnyeSposoby(rows.map(r => ({ sposob: r.z.sposob, opublikovan: r.opublikovan, izbrannoe: r.izbrannoe, verdict: r.verdict, reasons: r.reasons, skopirovan: kop.has(r.id) })))
  return vybratSposob(tema, userId, rows.map(r => r.z), { manera: man, lichno })
}
type Proshloe = { id: string; created_at: string; topic: string | null; group_id: string | null; z: any; opublikovan?: boolean; izbrannoe?: boolean; verdict?: unknown; reasons?: unknown }

// Подписи этого месяца для предела приглашений: последних 30 текстов мало, при двух в день месяц в них не помещается (ревью
// 17.12). Спрашиваем, только когда в строке о себе есть приглашение. null: не нужно или не прочиталось
async function podpisiMesyaca(db: SupabaseClient, userId: string, profile: any): Promise<{ created_at: string; podpis: string | null; priglashenie: string | null }[] | null> {
  if (profile?.o_sebe_net === true || !zovet(profile?.o_sebe_stroka)) return null
  const msk = new Date(Date.now() + 3 * 3600000)
  const nachalo = new Date(Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), 1) - 3 * 3600000).toISOString()
  const r = await db.from('generated_posts').select('created_at, podpis:check_result->zh13->>podpis, priglashenie:check_result->zh13->>priglashenie')
    .eq('user_id', userId).eq('pipeline_version', VERSIYA).gte('created_at', nachalo).order('created_at', { ascending: false }).limit(500).abortSignal(AbortSignal.timeout(3000))
  if (r.error) { console.error('zh13 podpisi mesyaca:', errTag(r.error)); return null }
  return r.data as any
}

export async function istoriya(db: SupabaseClient, userId: string): Promise<{ n: number; rows: Proshloe[] }> {
  const [cnt, last] = await Promise.all([
    db.from('generated_posts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('pipeline_version', VERSIYA),
    db.from('generated_posts').select('id, created_at, topic, group_id, check_result, published_at, is_favorite, feedback').eq('user_id', userId).eq('pipeline_version', VERSIYA).order('created_at', { ascending: false }).limit(30),
  ])
  // published_at, is_favorite, feedback: что психологу заходит (smes.ts lichnyeFormaty, 30.11)
  const rows = (last.data || []).map((r: any) => ({ id: r.id, created_at: r.created_at, topic: r.topic, group_id: r.group_id, z: r.check_result?.zh13 || {},
    opublikovan: !!r.published_at, izbrannoe: !!r.is_favorite, verdict: r.feedback?.verdict, reasons: r.feedback?.reasons }))
  // сбой чтения истории не роняет генерацию (как раньше), но теперь виден в журнале: без истории ломаются круг тем и смесь
  if (last.error) console.error('zh13 istoriya:', errTag(last.error))
  if (cnt.error) console.error('zh13 istoriya count:', errTag(cnt.error))
  return { n: cnt.count || rows.length, rows }
}

// Ответы «Не совсем» на прошлые тексты (26.11, решение Арины: генератор учится на реакциях). Берем вердикты not_like
// за 30 дней (generated_posts.feedback, пишет /api/voice-events), считаем причины и даем писателю одну строку.
// Только известные коды причин: свои слова человека в промпт не идут. «не та тема» про выбор темы, писателю не нужна.
const POPRAVKA: Record<string, { bylo: string; nado: string }> = {
  'слишком умно': { bylo: 'слишком заумно', nado: 'проще, бытовыми словами, без терминов' },
  'слишком сладко': { bylo: 'слишком сладко', nado: 'суше и прямее, без утешений и нежностей' },
  'не мои слова': { bylo: 'не мои слова', nado: 'ближе к тому, как автор говорит сам, без книжных оборотов' },
  'длинно': { bylo: 'слишком длинно', nado: 'короче' },
}
const razy = (n: number) => (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} раза` : `${n} раз`)
// feedback от новых к старым. Берем только not_like новее последнего «Да, это я» (ревью 26.11: иначе одно «длинно»
// месяц подряд пережимало бы длину). kak: ты (промпт zh13 на «ты», род автора) или автор (блок автора карусели zh6).
export function popravkiIz(feedback: { verdict?: unknown; reasons?: unknown }[], kak: 'ty-f' | 'ty-m' | 'avtor' = 'ty-f'): string {
  const n = new Map<string, number>()
  for (const f of feedback) {
    if (f?.verdict === 'mine') break
    if (f?.verdict !== 'not_like' || !Array.isArray(f.reasons)) continue
    for (const r of new Set(f.reasons)) if (typeof r === 'string' && POPRAVKA[r]) n.set(r, (n.get(r) || 0) + 1)
  }
  if (!n.size) return ''
  const kody = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  const bylo = kody.map(k => `${POPRAVKA[k].bylo}${n.get(k)! > 1 ? ` (${razy(n.get(k)!)})` : ''}`).join(', ')
  const kto = kak === 'avtor' ? 'автор отметил' : kak === 'ty-m' ? 'ты отметил' : 'ты отметила'
  return `В прошлых текстах ${kto}: ${bylo}. Поэтому пиши ${kody.map(k => POPRAVKA[k].nado).join('; ')}.`
}
type Feedback = { verdict?: unknown; reasons?: unknown }
async function feedbackAvtora(db: SupabaseClient, userId: string): Promise<Feedback[]> {
  try {
    const r = await db.from('generated_posts').select('feedback').eq('user_id', userId).not('feedback', 'is', null)
      .gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString()).order('created_at', { ascending: false }).limit(10)
    return r.error ? [] : (r.data || []).map((x: any) => x.feedback || {})
  } catch { return [] } // поправки не главное: без них текст пишется как раньше
}

// Тема по кругу из анкеты, не две последние подряд (общая для napisat и подсказки на экране, 26.11)
export const TEMA_ZAPASNAYA = 'то, с чем ко мне приходят чаще всего'
export function temaPoKrugu(temy: string[], n: number, rows: Proshloe[]): string {
  const nedavnie = rows.slice(0, 2).map(r => r.z.tema)
  for (let i = 0; i < temy.length; i++) { const t = temy[(n + i) % temy.length]; if (!nedavnie.includes(t) || temy.length <= 2) return t }
  return TEMA_ZAPASNAYA
}
// Три темы на выбор под пустым полем (02.12, Арина: «почему не темы на выбор, если не знает»): со следующей по кругу
export async function triTemy(db: SupabaseClient, userId: string, profile: any): Promise<string[]> {
  const temy = temyAnkety(profile)
  if (!temy.length) return []
  const { n, rows } = await istoriya(db, userId)
  const t = temaPoKrugu(temy, n, rows)
  const i0 = Math.max(0, temy.indexOf(t))
  return [...new Set(Array.from({ length: Math.min(3, temy.length) }, (_, k) => temy[(i0 + k) % temy.length]))].filter(x => x !== TEMA_ZAPASNAYA)
}
// Какую тему возьмет napisat при пустом поле (экран «Написать» показывает ее в подсказке)
export async function sleduyushchayaTema(db: SupabaseClient, userId: string, profile: any): Promise<string | null> {
  const temy = temyAnkety(profile)
  if (!temy.length) return null
  const { n, rows } = await istoriya(db, userId)
  const t = temaPoKrugu(temy, n, rows)
  return t === TEMA_ZAPASNAYA ? null : t
}

export function avtorIz(profile: any): Avtor13 {
  const s = buildAuthorSettings(profile), tz = tonDlyaZadaniya(profile)
  const k = parseKlienty(profile?.klienty)
  const gruppy = k.groups.map(c => GRUPPY.find(g => g.kod === c)?.imya.replace(/\s*\(.*\)$/, '')).filter((x): x is string => !!x)
  // поправка автора к описанию голоса («Не совсем» на экране «Голос», voice_corrections): к описанию (09.12)
  const golosBez = s.voiceBrief ? s.voiceBrief.replace(/\n+/g, '; ')
    // голос из знакомства это речь на сессии (28.11: «Давайте не будем торопиться» и «Слушай, давай без паники» уходили
    // в тексты дословно, а тон сессии делал из блога утешение): берем манеру и словечки, фразы целиком нет
    : s.toneVerbal ? `так ты говоришь с клиентами на сессии: «${s.toneVerbal}». Для блога бери отсюда манеру и свои словечки, фразы целиком не повторяй` : manera(profile?.manera).length ? 'разговорный' : 'спокойный, разговорный'
  const golos = s.voiceCorrections ? `${golosBez}; автор поправил это описание так: ${s.voiceCorrections.replace(/\n+/g, ' ')}` : golosBez
  return {
    ...(emotionText(profile) ? { emocii: emotionText(profile) } : {}),
    ...(tz.ton ? { ton: tz.ton } : {}),
    rod: profile?.author_gender === 'male' ? 'm' : 'f',
    vy: /на вы/.test(s.address),
    golos,
    mat: profile?.profanity === 'free' ? 'mozhno' : profile?.profanity === 'light' ? 'tochechno' : profile?.profanity === 'no' ? 'strogo' : 'net',
    zvezdy: typeof profile?.mat_zvezdy === 'boolean' ? profile.mat_zvezdy : typeof profile?.habits?.mat_zvezdy === 'boolean' ? profile.habits.mat_zvezdy : undefined,
    manera: manera(tz.manera),
    oSebe: ({ 1: 'lichnoe', 2: 'rabota', 3: 'nichego' } as const)[Number(profile?.disclosure) as 1 | 2 | 3] ?? null,
    gruppy: gruppy.length ? gruppy : (nishaProfilya(profile) ? [nishaProfilya(profile)] : []),
    age: k.age, gender: k.gender, format: k.format,
  }
}

// Как пишет сам психолог: короткий слепок речи и кусок его текста, каждый раз другой. Рекламу и анонсы не берем: у них чужой тон
const REKLAMA = /https?:|t\.me\/|регистрац|вебинар|конференц|скидк|(?<![а-яё])акци[яию](?![а-яё])|промокод|₽|\d\s*руб/iu
export function svoeIz(profile: any, n: number): { kratko: string; kusok: string; bezPriveta?: boolean } | null {
  const s = buildAuthorSettings(profile)
  const vse = (Array.isArray(profile?.voice_samples) ? profile.voice_samples : []).filter((x: any) => x?.text && x.fit !== false && x.source !== 'edited').map((x: any) => String(x.text))
  const chistye = vse.filter((t: string) => !REKLAMA.test(t) && t.length >= 120)
  const t = chistye.length ? chistye[n % chistye.length].replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\uFE0F\u200D\u20E3]/gu, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim() : ''
  // до 700 знаков, по концу фразы
  const fraza = t.slice(0, 700).replace(/([.!?…)»])[^.!?…]*$/u, '$1')
  const kusok = t.length <= 700 ? t : fraza.length >= 120 && fraza.length < 700 ? fraza : t.slice(0, 700).replace(/\s+\S*$/u, '')
  // описание, которое психолог видит на экране «Голос» («Ты пишешь так»), написано по-человечески; нет его, берем манеру и словечки из слепка
  const opisanie = String(profile?.voice_summary || '').replace(/\s+/g, ' ').trim().slice(0, 500) || s.voiceBrief.split('\n').filter(x => /^- (?:Манера|Речь|Свои обороты):/.test(x)).join('\n')
  const kratko = [opisanie, s.voiceCorrections ? `${profile?.author_gender === 'male' ? 'Сам' : 'Сама'} просишь: ${s.voiceCorrections.replace(/\n+/g, ' ')}` : ''].filter(Boolean).join('\n')
  // «Милая моя» и «Обнимаю вас» в каждом тексте приедаются: примерно в каждом третьем
  // одни поправки без описания и текстов это еще не голос: пусть все остается как раньше
  return opisanie || kusok ? { kratko, kusok, ...(n % 3 ? { bezPriveta: true } : {}) } : null
}

const temyAnkety = (profile: any): string[] => {
  const n = Array.isArray(profile?.niches) ? profile.niches.map(String).map((x: string) => x.trim()).filter(Boolean) : []
  if (n.length) return n
  const one = String(profile?.one_niche || '').trim()
  return one ? [one] : []
}

// образцы (zh11 podobrat): подачи формата по порядку, тот же вид выше, у поста образцы не из каруселей; не та же тема,
// не находки, из которых собрана тема; не похожие друг на друга; недавние у психолога реже
const RODNYE: Record<string, string[]> = {
  pov_scenka: ['ekran'], slyshit: ['ekran'], sebe20: ['istoriya', 'mysl'], dve_zhizni: ['mysl', 'spor'],
  film_bez: ['film_lico'], film_lico: ['film_bez', 'mysl'], golos: ['scenka'], vrednye: ['scenka'], rol: ['vrednye', 'scenka'], napaltsah: ['mysl'], istoriya: ['sebe20'], pov_assoc: ['ekran'],
  // 30.11: новые и возвращенные форматы
  kabinet: ['ekran', 'sessiya'], do_posle: ['scenka', 'golos'], doska: ['napaltsah', 'mysl'], yarlyk: ['spor', 'mysl'], ugadayka: ['spisok', 'mysl'],
  ozhidanie: ['ekran', 'pov_scenka'], reakciya: ['ekran', 'kabinet'], p_povod: ['p_razoblachenie', 'spor'], p_otvet: ['kommentariy', 'mysl'], p_portret: ['mysl'], p_udar: ['mysl'],
  p_fraza: ['pravila', 'mysl'], p_razlichenie: ['mysl'], p_istoriya: ['istoriya', 'sebe20'],
}
// тон живых образцов под манеру психолога (28.11, Арина: «и с матом, и без, и бережные, но живые»): раньше образцы шли
// только по формату, и бережному психологу могли выпасть жесткие, а прямому спокойные. Прибавка внутри своего уровня
// (формат по-прежнему важнее тона): образец того же формата, но чужого тона, не уступает образцу чужого формата
const TON_MANERY: Record<string, RegExp> = {
  pryamo: /жестк|дерз|прям|злой|резк|язвит|провокац/,
  ironiya: /ирон|юмор|абсурд|игрив|подкол|самоирон/,
  berezhno: /спокой|тепл|береж|груст|глубок|тих|нежн|мягк|понима/,
  posvoyski: /тепл|ирон|жизнен|юмор|самоирон|искрен/,
  obyasnyayu: /спокой|экспертн|объясн|серьезн/,
}
export const tonPodhodit = (ton: string | undefined, manera: string[] = []) => manera.some(m => TON_MANERY[m]?.test((ton || '').toLowerCase()))
export function podobrat(f: Format13, tema: string, situacii: string[], mat: boolean, seed: number, nedavnie: Set<string>, manera: string[] = []): Obrazec13[] {
  // разброс по психологу 0-6 (было 0-2): иначе у всех психологов одного тона одни и те же три образца
  // рилсу карусели образцом только если рилсов не хватает (ревью 28.11: «Список» получал 4 карусели из 5)
  const ton = (x: Obrazec13) => (tonPodhodit(x.ton, manera) ? 8 : 0) + (mat && x.mat ? 3 : 0) - (f.vid === 'reels' && x.format === 'carousel' ? 40 : 0)
  const svoi = new Set(D.nahodkiTem[tema] || [])
  const ok = (x: Obrazec13) => !x.metod && (mat || !x.mat) && !(f.vid === 'post' && x.format === 'carousel') && !svoi.has(x.id)
    && !taZheTema(tema, x.tekst) && !situacii.some(s => taZheTema(s, x.tekst))
  const kand: { x: Obrazec13; o: number }[] = []
  // находки Инстаграма 19.11 размечены форматами (kody): им первое место; у форматов с одной находкой добираем
  // из родственных (RODNYE), чтобы образцов было 2-3
  // своя карусель рилсу при своих рилсах меньше двух штрафуется на 20, а не на 40: иначе она уступала родственным
  // (30.11, «Грубо на пальцах»: единственный свой образец, карусель, выпадал в половине случаев)
  const svoihReels = D.obrazcy.filter(x => x.kody?.includes(f.kod) && x.format !== 'carousel' && ok(x)).length
  const myagche = (x: Obrazec13) => (f.vid === 'reels' && x.format === 'carousel' && svoihReels < 2 ? 20 : 0)
  for (const x of D.obrazcy) if (x.kody?.includes(f.kod) && ok(x)) kand.push({ x, o: 100 + ton(x) + myagche(x) + (seedIz(`${seed}|${x.id}`) % 7) - (nedavnie.has(x.id) ? 6 : 0) })
  ;(RODNYE[f.kod] || []).forEach((k, i) => {
    for (const x of D.obrazcy) if (x.kody?.includes(k) && ok(x) && !kand.some(c => c.x.id === x.id)) kand.push({ x, o: 60 - i * 5 + ton(x) + (seedIz(`${seed}|${x.id}`) % 7) - (nedavnie.has(x.id) ? 6 : 0) })
  })
  f.podachi.forEach((p, i) => {
    for (const x of D.obrazcy) if (x.podacha === p && ok(x) && !kand.some(k => k.x.id === x.id))
      kand.push({ x, o: (f.podachi.length - i) * 10 + (x.format === (f.vid === 'post' ? 'reels' : f.vid) ? 5 : 0) + ton(x) + (seedIz(`${seed}|${x.id}`) % 7) - (nedavnie.has(x.id) ? 6 : 0) })
  })
  kand.sort((a, b) => b.o - a.o || a.x.id.localeCompare(b.x.id))
  const out: Obrazec13[] = []
  for (const c of kand) {
    // пять образцов (опыт 28.11: «переслал бы» 3 из 5 и ни одного «пролистал»; было три)
    if (out.length >= 5) break
    if (out.some(o => shodstvo(o.tekst, c.x.tekst) > 0.25 || shodstvo(c.x.tekst, o.tekst) > 0.25)) continue
    out.push(c.x)
  }
  return out
}

// Примеры жизни темы (27.11, Арина: «он сам придумывает, а не берет с шаблона»). Раньше писатель получал одну
// готовую ситуацию по кругу от числа текстов психолога, и у всех новых психологов первый текст темы выходил про одно
// и то же. Теперь живая строка темы идет образцом, свою сцену писатель придумывает от нее. Порядок строк свой у
// каждого психолога (семя от userId и темы), строки из его последних текстов уходят в конец.
// 27.11, прогон 2: с тремя строками и «оттолкнись от одной» модель у двух психологов выбирала одну и ту же, самую
// яркую (паника: оба «в туалете на работе звонит маме»). Теперь одна ситуация на текст (k = 2: ситуация и, если есть,
// одна фраза «что говорят вокруг»), у каждого психолога своя по кругу: выбирать «самую яркую» не из чего.
// bezSmerti: строки о мыслях о смерти не берем (первый текст человека, юмор, спор), тогда идет следующая ситуация
export function primeryZhizni(tema: string, userId: string, bylo: string[], k = 2, krome: string[] = [], bezSmerti = false): string[] {
  const t = temaAnkety(tema)
  if (!t || !t.situacii.length) return []
  // своя мысль: строки, у которых общая цепочка 5 слов с мыслью автора, не даем (иначе слова автора метились бы копией)
  const chuzhie = (xs: string[]) => xs.filter(x => !krome.some(m => obshieCepochki(x, m, 5).length) && !(bezSmerti && estSmertVhod(x)))
  const svezhie = (xs: string[]) => [...xs.filter(x => !bylo.includes(x)), ...xs.filter(x => bylo.includes(x))]
  const s = svezhie(peremeshat(chuzhie(t.situacii), seedIz(`${userId}|${t.tema}`)))
  const v = svezhie(peremeshat(chuzhie(t.vokrug || []), seedIz(`${userId}|vokrug|${t.tema}`)))
  return v.length && k > 1 ? [...s.slice(0, k - 1), v[0]] : s.slice(0, Math.max(1, k - 1))
}

// своя мысль: примеры только из темы анкеты, похожей на мысль (по названию темы или ее ситуациям)
function primeryDlyaMysli(mysl: string, temy: string[], userId: string, bylo: string[], bezSmerti = false): string[] {
  for (const t of temy) {
    if (pohozhe(mysl, t) || situaciiTemy(t).some(x => pohozhe(mysl, x))) return primeryZhizni(t, userId, bylo, 2, [mysl], bezSmerti)
  }
  return []
}

// примеры жизни прошлого текста: новые записи (primery) или старые с одной ситуацией (situaciya)
const primeryIz = (z: any): string[] => (Array.isArray(z?.primery) ? z.primery.filter((x: unknown) => typeof x === 'string') : z?.situaciya ? [String(z.situaciya)] : [])

// строки о себе в профиле еще нет (раздел «О тебе»): имя и кто, без перечня тем (Арина: живые темы не перечисляют)
export const prostayaPodpis = (profile: any): string => { const i = imyaDlyaPodpisi(profile?.full_name); return i ? `Я ${i}, психолог.` : '' }

// лекция и совет в конце, кальки и книжное, ИИ-маркеры; копия живого и способ в теме смерти нужны всегда
export const PEREVOD_PRAVIM = new Set(['lekciya', 'sovet_konec', 'moral_konec', 'yarlyk', 'knizhno', 'ne_a', 'tam_gde', 'shtamp', 'tehnika', 'detstvo', 'sovet_shablon', 'kopiya_zhizni', 'sposob'])
// «Совет и как на деле»: ответ модели в слайды-пары. Пустая строка между советом и ответом держит раскладку пары (lib/carousel/layout.ts)
const METKI: Record<string, [string, string]> = { karusel_prorab: ['Простой', 'Проработанный'], karusel_chuvstvo: ['Как говорю', 'Что чувствую'] }
// Что за карусель, человек должен понять с обложки (Арина 15.12: «сути не понятно»): тему называет модель, вторую строку ставит код
const O_CHEM: Record<string, string> = { Простой: 'Что думает простой человек, а что проработанный', 'Как говорю': 'Что говорю вслух и что на самом деле чувствую' }
// metki: две колонки, на слайде «Простой: ...» и через пустую строку «Проработанный: ...» (lib/carousel/para-razbor.ts)
// «Описание: ...» после слайдов. Нет метки, значит и описания нет
export function otdelitOpisanie(t: string): { slaydy: string; opisanie: string } {
  // метку модель пишет по-разному: «**Описание**:», «## Описание», «Описание к карусели:»; берем последнюю, после которой слайдов уже нет
  const l = String(t).split('\n'), bez = (x: string) => x.replace(/[*_#]+/g, '').trim()
  const est = /^(?:Описание|Подпись)(?:\s+(?:под|к)\s+[а-яё]+)?(?:\s*\([^)\n]*\))?\s*(?:[:—–-]\s*|$)/iu
  let i = l.length - 1
  while (i > 0 && !est.test(bez(l[i]))) { if (/^\s*[*#_]*\s*(?:Слайд\s*\d|Последний\s+слайд)/iu.test(l[i])) return { slaydy: String(t), opisanie: '' }; i-- }
  if (i <= 0) return { slaydy: String(t), opisanie: '' }
  const o = [bez(l[i]).replace(est, ''), ...l.slice(i + 1)].join('\n').trim()
  return { slaydy: l.slice(0, i).join('\n').trimEnd(), opisanie: ochistit13(o.replace(/\*\*/g, '')).replace(/\s*\n+\s*/g, ' ').replace(/^«([^«»]*)»$/u, '$1').trim() }
}
// мораль, пересказ слайдов, простыня и мат описанием не станут: останется строка о себе, как раньше
const MAT_OPIS = /(?<![а-яё])(?:бля|хуй|хуе|хуя|пизд|еб[аёеу]|заеб|наху[йяю]|поху[йяю]|охуе)/iu
export const opisanieGoditsya = (o: string, slaydy: string): boolean => o.length >= 40 && o.length <= 480 && !MAT_OPIS.test(o) && !/Слайд\s*\d|#/u.test(o) && !podpisMoral(o) && !podpisPereskaz(o, slaydy) && !podpisPerevertysh(o)
export function paryNaSlaydy(t: string, metki?: [string, string], kod = ''): string {
  const bloki: string[][] = []
  for (const l of String(t).replace(/\r/g, '').replace(/\*\*/g, '').split('\n')) {
    const m = l.match(/^\s*#*\s*(?:Слайд\s*\d+(?:\s*\/\s*\d+)?|Последний\s+слайд)(?:\s*\([^)\n]*\)|\s*[,—–-]\s*последний)?\s*(?:[:.]\s*|\s|$)(.*)$/iu)
    if (m) bloki.push([m[1]])
    else if (bloki.length) bloki[bloki.length - 1].push(l)
  }
  const gotovo = bloki.map(b => b.join('\n').trim()).filter(Boolean)
  // модель забыла последнюю фразу: три куска через «/» в конце это еще одна ситуация, финалом она непонятна. Остаются целые слайды
  if (metki && gotovo.length > 4 && gotovo[gotovo.length - 1].split(/\s+\/\s+/).length > 2) gotovo[gotovo.length - 1] = 'Узнаешь себя?'
  if (gotovo.length < 3) return String(t) // меток не нашли: пусть разбирает обычный путь, текст не теряем
  // «одно начало»: на слайде одна фраза, как есть; «это и это тоже»: две строки с живыми метками через пустую
  if (kod === 'karusel_krug') {
    const rovno = (x: string) => x.replace(/\s+\/(?=\s|$)|\s*\n\s*/gu, ' ').replace(/\s+/g, ' ').trim()
    return gotovo.map((b, i) => {
      const t0 = rovno(b).replace(/\s*(?:->|=>|➝|➔|⟶)\s*/g, ' → ')
      // шаги через тире после «Круг:» тоже круг; со стрелками метку могли забыть, тогда заголовок это кусок до «/» или до двоеточия
      const t1 = !t0.includes('→') && /Круг\s*[:.]/iu.test(t0) && (t0.split(/Круг\s*[:.]/iu)[1] || '').split(/\s+[—–-]\s+/).length > 2 ? t0.replace(/(Круг\s*[:.])([\s\S]*)$/iu, (_, m, x) => m + x.replace(/\s+[—–-]\s+/g, ' → ')) : t0
      const bezMetki = i === 1 && !/Круг\s*[:.]/iu.test(t1) && t1.split('→').length > 3 ? b.trim().match(/^([^→\n/:]{3,80}?)\s*(?:\n|\/|:)\s*([\s\S]*)$/u) : null
      const k = (bezMetki ? `${bezMetki[1]} Круг: ${rovno(bezMetki[2]).replace(/\s*(?:->|=>|➝|➔|⟶)\s*/g, ' → ')}` : i === 1 && !/Круг\s*[:.]/iu.test(t1) && t1.split('→').length > 3 ? `Круг: ${t1}` : t1).match(/^(.*?)\s*Круг\s*[:.]\s*(.+→.+→.+)$/iu)
      // «Да.» и «Да —» вместо «Да:» принимаем только на слайде развилки, в обычном рассказе это просто слова
      const d = t1.match(/^(.+\?)\s*Да:\s*(.+?)\s*Нет:\s*(.+)$/iu) || (i === 4 ? t1.match(/^(.+?[?.!]?)\s+Да\s*[:.—–-]\s*(.+?)\s+Нет\s*[:.—–-]\s*(.+)$/iu) : null)
      const shag = (x: string) => x.trim().replace(/[.,;]$/u, '')
      return `Слайд ${i + 1}: ${k ? `${k[1] ? `${shag(k[1]).replace(/:$/u, '')}\n` : ''}Круг: ${k[2].split('→').map(shag).filter(Boolean).slice(0, 5).join(' → ')}` : d && i > 0 ? `${/\?$/.test(d[1]) ? d[1] : `${d[1].replace(/[.!]$/u, '')}?`}\nДа: ${d[2]}\nНет: ${d[3]}` : i === 0 ? t1.replace(/[.]$/u, '') : t1}`
    }).join('\n')
  }
  if (kod === 'karusel_mysl') return gotovo.map((b, i) => `Слайд ${i + 1}: ${b.replace(/\s+\/(?=\s|$)|\s*\n\s*/gu, ' ').replace(/\s+/g, ' ').trim().replace(i ? /$^/ : /[.]$/u, '')}`).join('\n')
  if (kod === 'karusel_tipy') {
    const rovno = (x: string) => x.replace(/\s+\/(?=\s|$)|\s*\n\s*/gu, ' ').replace(/\s+/g, ' ').trim()
    // имя типа отдельной строкой и с точкой: после правки слайда раскладка снова найдет его первой фразой
    return gotovo.map((b, i) => {
      const t = b.replace(/^\s*\d{1,2}[.)]\s+/, '')
      // сначала «/» или новая строка, и только без них конец фразы: в имени бывают кавычки («Королева «я сама» с сумками»)
      const m = i > 0 && i < gotovo.length - 1 ? t.match(/^([^\n]{2,80}?)\s*(?:\s\/(?=\s|$)|\n)\s*([\s\S]+)$/u) || t.match(/^([^\n]{2,60}?[.!?…]»?)\s+([\s\S]+)$/u) : null
      const imya = m ? rovno(m[1]).replace(/[:,;]$/u, '') : ''
      return `Слайд ${i + 1}: ${m ? `${/[.!?…]»?$/u.test(imya) ? imya : `${imya}.`}\n${rovno(m[2])}` : i === 0 ? rovno(b).replace(/[.]$/u, '') : rovno(b)}`
    }).join('\n')
  }
  if (kod === 'karusel_nachalo' || kod === 'karusel_tozhe') {
    const rovno = (x: string) => x.replace(/\s*\n\s*/g, ' ').trim()
    return gotovo.map((b, i) => {
      const m = kod === 'karusel_tozhe' ? b.match(/^\s*(это [^:\n]{2,40}?)\s*:\s*([\s\S]+?)\s*(?:\/\s*)?(и это тоже [^:\n]{2,40}?)\s*:\s*([\s\S]+)$/iu) : null
      const b1 = (x: string) => x[0].toUpperCase() + x.slice(1)
      return `Слайд ${i + 1}: ${m ? `${b1(m[1])}: ${rovno(m[2])}\n\n${b1(m[3])}: ${rovno(m[4])}` : i === 0 ? rovno(b).replace(/[.]$/u, '') : rovno(b)}`
    }).join('\n')
  }
  const odnoy = (b: string) => b.replace(/\s+\/(?=\s|$)|\s*\n\s*/gu, ' ').replace(/\s+/g, ' ').trim()
  // обложка одной строкой; если модель сама дописала вторую, берем только первую
  const oblozhka = (b: string) => { const v = odnoy(b), p = b.split(/\s+\/(?=\s|$)|\n/u)[0].trim(); return `${(v.split(' ').length > 9 && p ? p : v).replace(/[.]$/u, '')}\n${O_CHEM[metki![0]]}` }
  const slayd = (b: string, i: number) => {
    // у «Перевожу» первый слайд заголовок, а последний вопрос: в две строки их нельзя принять за фразу и перевод
    if (kod === 'karusel_perevod' && i === 0) {
      const m = odnoy(b).match(/^(.*\S)\s+[«"]?(Перевожу со? .+?)[»".]*$/iu)
      if (m) return `${m[1].replace(/[.,:]$/u, '')}\n${m[2]}`
    }
    if (kod === 'karusel_perevod' && (i === 0 || i === gotovo.length - 1)) return odnoy(b).replace(/^«([^»]*)»$/u, '$1').replace(i ? /$^/ : /[.]$/u, '')
    if (!metki) return para(b) || b
    const kray = i === 0 || i === gotovo.length - 1
    return kolonki(b, metki, kray) || (i === 0 ? oblozhka(b) : kray ? odnoy(b) : b)
  }
  return gotovo.map((b, i) => `Слайд ${i + 1}: ${slayd(b, i)}`).join('\n')
}
function kolonki(b: string, [l, r]: [string, string], kray = false): string | null {
  const chisto = (x: string, m: string) => x.replace(new RegExp(`^\\s*${m}\\s*[:.—–-]\\s*`, 'iu'), '').replace(/\s*\n\s*/g, ' ').trim()
  // метки на месте: делим по ним, слэши и переносы вокруг не важны
  const chistSit = (x: string) => chisto(x, 'Ситуация').replace(/\s*\/\s*$/u, '').replace(/[.]$/u, '')
  const m = b.match(new RegExp(`^([\\s\\S]*?)(?<![а-яё])${l}\\s*:([\\s\\S]+?)(?<![а-яё])${r}\\s*:([\\s\\S]+)$`, 'iu'))
  // меток нет: «/» с пробелом или новая строка. Крайние слайды (обложка и последний) без меток колонками не бывают
  const kuski = m ? [m[1], m[2], m[3]] : kray ? [] : b.split(/\s+\/(?=\s|$)|\n+/u).map(x => x.trim()).filter(Boolean)
  if (kuski.length < 2) return null
  const bezSlesha = (x: string) => x.replace(/^\s*\/\s+|\s+\/\s*$/gu, '')
  // два куска: без ситуации; больше трех: первый ситуация, последний справа, середина слева
  const sit = kuski.length > 2 ? chistSit(kuski[0]) : '', y = kuski[kuski.length - 1], x = kuski.slice(kuski.length > 2 ? 1 : 0, -1).join(' ')
  const a = chisto(bezSlesha(x), l), c = chisto(bezSlesha(y), r)
  return a && c ? `${sit ? `${sit}\n` : ''}${l}: ${a}\n\n${r}: ${c}` : null
}
// «совет» и ответ: разделитель бывает «/», тире, перенос строки или просто пробел после закрывающей кавычки
function para(b: string): string | null {
  const x = b.replace(/^["“„]([^"“”„\n]+)["”“]/u, '«$1»')
  const rovno = (o: string) => o.replace(/^\s*(?:\/|[—–-](?=\s)|\n)?\s*/u, '').replace(/\s*\n\s*/g, ' ').trim()
  const sovet = (s: string) => `«${s.trim().replace(/[.,]$/u, '')}»`
  if (x.startsWith('«')) {
    let g = 0, k = -1
    for (let i = 0; i < x.length; i++) { if (x[i] === '«') g++; else if (x[i] === '»' && --g === 0) { k = i; break } }
    if (k < 0) k = x.search(/»\s*(?:\/|\n)/u)
    if (k > 0) { const o = rovno(x.slice(k + 1).replace(/^[.,!?…]/u, '')); return o ? `${sovet(x.slice(1, k))}\n\n${o}` : null }
    return null
  }
  const m = x.match(/^([^\/\n]{3,120}?)\s+\/\s+([\s\S]+)$/u)
  return m ? `${sovet(m[1])}\n\n${rovno(m[2])}` : null
}
const PRAVIM_ESHCHE = new Set(['neponyatno', 'obraz', 'telo', 'rod', 'obrashchenie'])

// сценки по виду вывода: у них роли в строках
const SO_SCEN = new Set(['scenka', 'sessiya'])

// bezUcheta: прогон без базы (scripts/zh13-progon.ts), расход не пишется в usage_log боевой базы
// Опыты по почте (14.12): все точки сайта (роут, «Написать неделю», разбор блога) идут сюда, поэтому решаем тут один раз
export async function napisat(db: SupabaseClient, userId: string, profile: any, z: Zapros13, knownNames: string[], opts?: { bezUcheta?: boolean; t0?: number; sposob?: Sposob }): Promise<Itog13> {
  const t0 = opts?.t0 || Date.now()
  const opyty = await opytyCheloveka(db, userId) ?? spisokOpytov()
  return sOpytami(opyty, async () => {
    const it = await napisatTekst(db, userId, profile, z, knownNames, { ...opts, t0 })
    const bylo = spisokOpytov() // каким генератором написан именно этот текст
    if (bylo) it.meta.opyty = bylo
    return it
  })
}
async function napisatTekst(db: SupabaseClient, userId: string, profile: any, z: Zapros13, knownNames: string[], opts?: { bezUcheta?: boolean; t0?: number; sposob?: Sposob }): Promise<Itog13> {
  const t0 = opts?.t0 || Date.now()
  const deadline = t0 + 95000
  const [{ n, rows }, feedback] = await Promise.all([istoriya(db, userId), feedbackAvtora(db, userId)])
  let origin: Proshloe | null = null
  if (z.fromPostId) {
    const r = await db.from('generated_posts').select('id, created_at, topic, group_id, check_result').eq('id', z.fromPostId).eq('user_id', userId).maybeSingle()
    if (r.data) origin = { id: r.data.id, created_at: r.data.created_at, topic: r.data.topic, group_id: r.data.group_id, z: r.data.check_result?.zh13 || {} }
  }
  const temy = temyAnkety(profile)
  const bylyeSit = rows.slice(0, 10).flatMap(r => primeryIz(r.z))
  const sdvig = sdvigIz(userId)
  const mysl = (z.mysl || origin?.z?.mysl || '').trim() || null
  const rezhim: 'tema' | 'mysl' = mysl ? 'mysl' : 'tema'

  // тема: из запроса, из исходного текста («другой формат» на ту же тему), иначе по кругу, не две последние подряд
  let tema: string | null = null
  if (!mysl) {
    tema = (z.tema || origin?.z?.tema || '').trim() || null
    if (!tema) tema = temaPoKrugu(temy, n, rows)
  }
  const uchet = opts?.bezUcheta ? undefined : userId
  // факты о себе: своя мысль или банк историй профиля; сцена: проверенная под тему (sceny.json)
  // только истории «Личное» и «Про работу» (12.12): «Из практики» это случаи клиентов, а «Факты о тебе» писатель
  // пишет от первого лица как свою жизнь; история без уровня в настройках считается практикой, сюда тоже не идет
  // 17.12: одна история на текст и по очереди (раньше в каждый текст шли первые три), имена близких убраны
  const istoriiAvtora = istoriiOSebe(buildAuthorSettings(profile).stories).map(x => x.text).filter(Boolean)
  // «заново» и «другой формат» у текста из истории берут ту же историю
  const taZhe = istoriiAvtora.find(t => kodIstorii(t) === origin?.z?.istoriya)
  const ist = mysl ? null : taZhe ? { tekst: taZhe, kod: kodIstorii(taZhe), novaya: false } : vybratIstoriyu(istoriiAvtora, rows.map(r => r.z.istoriya))
  // история ушла в «Написать» своей мыслью («О тебе», «Написать текст»): тоже считаем ее рассказанной
  const istMysl = mysl ? istoriiAvtora.find(t => bezImenBlizkih(t).replace(/\s+/g, ' ').trim() === mysl.replace(/\s+/g, ' ')) : undefined
  const fakty = mysl || (ist ? bezImenBlizkih(ist.tekst) : null)
  const scena = scenaDlya(tema, mysl, rows.slice(0, 5).map(r => r.z.scena).filter(Boolean))
  // «Подбери сам» берет каждую историю один раз, выбранный руками формат пишет и по второму кругу
  const usl: Uslovie = { fakty: !!mysl || !!ist && (ist.novaya || formatPo(z.formatKod || '')?.trebuet === 'fakty'), scena: !!scena, tema: tema || mysl || '', svoya: mysl || '', smert: estSmertVhod(mysl, tema, z.stroka || ''), tyazhelo: tyazhelo19({ tema, mysl, primery: [[z.stroka || '', ...primeryIz(origin?.z)].join(' ')] }), mysl: !!mysl,
    video: buildAuthorSettings(profile).snimaetVideo !== false, povod: !!mysl && POVOD.test(mysl) }
  const lichno = lichnyeFormaty(rows.map(r => ({ kod: r.z.kod, opublikovan: r.opublikovan, izbrannoe: r.izbrannoe, verdict: r.verdict, reasons: r.reasons })))
  // свои слова автора: совпадение с ними копией живой строки не считается (ревью 27.11)
  const svoe = [mysl, fakty].filter((x): x is string => !!x)
  const istoriyaSmesi: Proshlyy[] = rows.map(r => ({ kod: r.z.kod, cel: r.z.cel, huk: r.z.hukVid }))
  // прошлый текст психолога: повтор обращения в начале фразы и совета с числом в двух текстах подряд
  const proshlyy = rows[0] ? `${rows[0].z.glavnoe || ''}\n${rows[0].z.podpis || ''}`.trim() : ''

  // формат: выбран психологом (смесь не мешает) или «Подбери сам»: ранжирование моделью + смесь целей (smes.ts)
  let rang: Rang[] = []
  let vybor: Vybor
  let zamenaS: string | null = null
  const vybran = formatVybor(z.formatKod || '')
  if (vybran) {
    if (vybran.trebuet === 'fakty' && !fakty) throw new KodOshibki('net_faktov')
    if (vybran.trebuet === 'scena' && !scena) throw new KodOshibki('net_sceny')
    if (vybran.trebuet === 'mysl' && !mysl) throw new KodOshibki('net_povoda')
    // мысль о смерти в комической роли, вредном совете или споре: пишем мыслью в камеру (ревью 28.11)
    // тому, кто не снимает, замена постом, а не мыслью в камеру (ревью 01.12)
    const f0 = dostupen(vybran, usl) ? vybran : KARUSELI_PAR.has(vybran.kod) ? formatPo('karusel')! : formatPo(usl.video === false ? 'p_portret' : 'mysl')!
    vybor = { kod: f0.kod, cel: f0.cel, huk: vybratHuk(f0, istoriyaSmesi[0]?.huk, n) || f0.huki[0], pochemu: f0 === vybran ? 'выбран психологом' : 'тяжелая тема или мысль о смерти: формат юмора или спора заменен' }
    if (f0 !== vybran) zamenaS = vybran.kod
  } else if (n === 0) {
    // самый первый текст человека всегда пост (26.11, разбор пути нового психолога): лендинг обещает «первый пост»,
    // а из 26 форматов 19 это рилсы; сценарий рилса нельзя просто взять, его надо снимать. Рилсы и карусель
    // со второго текста и в «Эта же мысль в другом формате»
    // ранжируем все форматы: первым берем лучший пост, а «Подойдет еще» покажет и рилсы с каруселью (ревью 26.11)
    const posty = FORMATY.filter(x => x.vid === 'post' && dlyaAvto(x, usl))
    rang = await ranzhirovat({ tema, mysl, situaciya: null, formaty: FORMATY.filter(x => dlyaAvto(x, usl)), timeoutMs: Math.min(15000, deadline - Date.now() - 50000), userId: uchet, knownNames })
    const pervyy = rang.map(x => formatPo(x.kod)).find((x): x is Format13 => !!x && x.vid === 'post' && dlyaAvto(x, usl)) || posty[n % Math.max(1, posty.length)]
    vybor = pervyy
      ? { kod: pervyy.kod, cel: pervyy.cel, huk: vybratHuk(pervyy, undefined, n) || pervyy.huki[0], pochemu: 'первый текст постом' }
      : vybratFormat([], istoriyaSmesi, n, usl)
  } else {
    rang = await ranzhirovat({ tema, mysl, situaciya: null, formaty: FORMATY.filter(x => dlyaAvto(x, usl)), timeoutMs: Math.min(15000, deadline - Date.now() - 50000), userId: uchet, knownNames, lichno })
    vybor = vybratFormat(rang.map(x => x.kod), istoriyaSmesi, n, usl, lichno)
  }
  const novyyPerevod = opyt('g19') // до сужения: у прочих форматов опытов дальше нет, а «Подойдет еще» это помнит
  suzitOpyty(vybor.kod)
  const f = g16() ? formatG16(formatPo(vybor.kod)!) : formatPo(vybor.kod)!
  // «другой формат» на ту же мысль: примеры жизни те же, что у исходного текста (если у него они были).
  // Строки о мыслях о смерти (28.11): не в самом первом тексте человека, не в черном юморе и вредном совете и не
  // в форматах спора (спорный тезис, парадокс, разоблачение); выбор идет внутри, поэтому берется следующая ситуация.
  // Если они остались (или они в теме и мысли автора), писатель получает правило безопасности (lib/mysli-o-smerti.ts)
  const bezSmerti = n === 0 || f.cel === 'spor' || NE_DLYA_SMERTI.has(f.kod) || KARUSELI_PAR.has(f.kod) || (f.kod === 'perevod' && opyt('g19'))
  const strokaSlota = z.stroka && !(bezSmerti && estSmertVhod(z.stroka)) ? z.stroka : null
  const primery = strokaSlota ? [strokaSlota] : origin && primeryIz(origin.z).length ? primeryIz(origin.z).filter(x => !(bezSmerti && estSmertVhod(x)))
    : mysl ? primeryDlyaMysli(mysl, temy, userId, bylyeSit, bezSmerti) : g17() ? g17Situacii(tema!, userId, bylyeSit, f.kod, opyt('g19') && (f.kod === 'mysl' || FORMATY19.has(f.kod))).filter(x => !(bezSmerti && estSmertVhod(x))) : primeryZhizni(tema!, userId, bylyeSit, 2, [], bezSmerti)
  // «Совет и как на деле»: строки про рак и утрату бывают и в легких темах («Тревога о здоровье»), в шутку их не берем
  if (NE_NA_TYAZHELOM.has(f.kod)) for (let i = primery.length - 1; i >= 0; i--) if (TYAZHELO.test(primery[i])) primery.splice(i, 1)
  const smert = estSmertVhod(mysl, tema, ...primery)
  const hod = vybratHod(f.kod, n, sdvig, rows.map(r => r.z.hod))
  const ramka = f.kod === 'rol' ? vybratRamku(n + seedIz(tema || mysl || ''), sdvig, rows.map(r => r.z.ramka)) : null
  const opory = oporyPsihologa(profile?.approaches)
  const posledOpory = rows.map(r => r.z.opora).filter(Boolean)
  const opora = vybratOporu(opory, n, posledOpory)
  const huk = (g16() && G16_HUK_TEKST[vybor.huk]) || HUK_TEKST[vybor.huk] || ''
  const avtor0 = avtorIz(profile)
  const popravki = popravkiIz(feedback, avtor0.rod === 'm' ? 'ty-m' : 'ty-f')
  // свои фразы клиентам только из «Что ты чаще всего повторяешь клиентам» (repeat_phrases; не словечки из слепка), примерно
  // в каждом третьем тексте. В текстах о мыслях о смерти эмоции, тон и фразы не подаем: спорят с PRAVILO_SMERT (ревью 09.12)
  let frazy: string[] = []
  if ((n + sdvig) % 3 === 0 && !smert) {
    const rp = await db.from('voice_events').select('after_text').eq('user_id', userId).eq('kind', 'repeat_phrases').order('created_at', { ascending: false }).limit(3).abortSignal(AbortSignal.timeout(3000))
    frazy = [...new Set((rp.data || []).flatMap((r: any) => String(r.after_text || '').split(/[\n;]+/)).map((x: string) => x.replace(/[«»"]/g, '').trim()).filter((x: string) => x.split(/\s+/).length >= 2 && x.length <= 120))].slice(0, 3)
  }
  const { emocii: _e, ton: _t, ...bezTona } = avtor0
  // на тяжелом: без эмоций, юмора и резкости из ползунков, иронию из манеры тоже убираем, а бережность оставляем
  const avtorBezTona: Avtor13 = { ...bezTona, manera: (bezTona.manera || []).filter(m => m !== 'ironiya'), ...(toneStep(profile?.tone_cautious) > 0 && !bezTona.manera?.includes('berezhno') ? { ton: 'бережно, мягкие формулировки' } : {}) }
  // тяжелая тема (утрата, насилие, болезнь): шутки и мат психолога сюда не несем (ревью 16.12)
  const tyazhko = smert || tyazhelo19({ tema, mysl, primery, smert })
  const rech = tyazhko || opyt('bezgolosa') ? null : svoeIz(profile, n + sdvig)
  const neBeru = neBeruStroka(profile)
  const avtor: Avtor13 = { ...(tyazhko ? avtorBezTona : avtor0), ...(popravki || neBeru ? { popravki: [popravki, neBeru].filter(Boolean).join(' ') } : {}), ...(frazy.length ? { frazy } : {}), ...(rech ? { svoe: rech } : {}) }
  const nedavnieObr = new Set<string>(rows.slice(0, 3).flatMap(r => r.z.obrazcy || []))
  // образцы и живой кусок по кругу со своим сдвигом у каждого психолога (27.11): от одного n у всех новых выходили одни и те же
  const g15Klyuch = `${userId}|${tema || mysl || ''}|${f.kod}`
  const obrazcy = (g15() && g15Obrazcy(f, g15Klyuch, !(g18() && opyt('g19')) || avtor.mat === 'tochechno' || avtor.mat === 'mozhno')) || podobrat(f, tema || mysl || '', tema ? situaciiTemy(tema) : [], (avtor.mat === 'tochechno' || avtor.mat === 'mozhno'), n + sdvig, nedavnieObr, avtor.manera)
  const kuski = D.kuski[f.vid]
  const kusok0 = kuski[(n + sdvig) % kuski.length]
  // опыт g15: у поста кусок ритма из живого поста (wolica 3/5 и evidence 5 сами похожи на нейросеть)
  const kusok = g15() && f.vid === 'post' ? { ...kusok0, id: 'g15-post', tekst: g15KusokPosta(g15Klyuch) || kusok0.tekst } : kusok0
  const privychka = g15() && !smert ? g15Privychka(tema || mysl || '', g15Klyuch) : null

  // при «Подбери сам» тройка «Подойдет еще» это следующие за выбранным форматы из ранжирования (с причиной модели)
  const podoydetIzRanga = (rez: Rezultat13) => {
    // «Подойдет еще» от модели тоже через dostupen: при мысли о смерти без роли и спора (ревью 28.11)
    // «Реакция на повод» подсказкой только при поводе в мысли (ревью 30.11: иначе подсказка толкала к выдуманному поводу)
    const mozhno = (ff: Format13) => dostupen(ff, usl) && !(novyyPerevod && ff.kod === 'perevod' && (usl.smert || smert)) && (ff.trebuet !== 'mysl' || !!usl.povod)
    rez.podoydet = rez.podoydet.filter(x => { const ff = formatPo(x.kod); return !ff || mozhno(ff) })
    const iz = rang.filter(x => x.kod !== f.kod && mozhno(formatPo(x.kod) || f)).slice(0, 3)
    if (!iz.length) return
    rez.podoydet = [...iz, ...rez.podoydet.filter(x => !iz.some(y => y.kod === x.kod) && x.kod !== f.kod)].slice(0, 3)
  }
  // подпись: мораль переписываем всегда; вопрос подписчикам у карусели zh6 (vopros=true) и как запасной повод у остальных
  // подпись: вариант и тип (podpis.ts), один на текст, тот же в промпте писателя и в переписи
  const podpisZ = podpisZadanie(f.kod, n + sdvig, userId)
  const podpisBezMorali = async (rez: Rezultat13, a: Avtor13, _mysl: string | null, _povod: string | null, voprosToje: boolean, red?: Redaktura['podpis']): Promise<Perepis | null> => {
    if (!rez.podpis) return null
    // подпись с фразой о специалисте в тексте о мыслях о смерти моралью не переписываем: фраза могла бы пропасть
    const moral = podpisMoral(rez.podpis) && !estPomosh(rez.podpis), perev = podpisPerevertysh(rez.podpis), vopros = voprosToje && podpisVoprosPloho(rez.podpis)
    const rolik = `${rez.nadpis || ''}\n${rez.glavnoe}`
    // спор с текстом и пересказ видит еще редактор (redaktor.ts): кодом пересказ ловится не всегда, спор никогда
    const spor = red === 'spor' && !estPomosh(rez.podpis)
    const peresk = f.vid !== 'post' && (podpisPereskaz(rez.podpis, rolik) || red === 'pereskaz')
    if (!moral && !perev && !vopros && !peresk && !spor) return null
    const x = await perepisatPodpis({ podpis: rez.podpis, glavnoe: rez.glavnoe, prichina: spor ? 'spor' : peresk ? 'pereskaz' : moral ? 'moral' : perev ? 'perevertysh' : 'vopros', pereskaz: (p: string) => podpisPereskaz(p, rolik), auditoriya: a.gender || '', blok: podpisBlok(podpisZ, a.vy, f.vid), gluboko: !!podpisZ.tip?.startsWith('gluboko'), obrazcy: PODPISI, mat: a.mat === 'tochechno' || a.mat === 'mozhno', matPravilo: a.mat === 'strogo' ? matStroka(a) : undefined, deadline, userId: uchet, knownNames, moral: podpisMoral, vopros: podpisVoprosPloho })
    if (x.vzyato) { rez.tekst = rez.tekst.replace(rez.podpis, () => x.posle); rez.podpis = x.posle }
    return x
  }

  // «История собирательная» у форматов с клиентом (ревью 30.11: в zh6 reels_kabinet получал строку всегда, решение
  // Арины 11.11; в zh13 ее не было, и ролик выглядел настоящей сессией). Кодом, одна строка, в подписи; прежние формы
  // строки убираются, чтобы не задвоилась. В тексте о мыслях о смерти последней остается фраза о специалисте:
  // тогда строка идет первой в подписи
  const dobavitSobir = (r: Rezultat13) => {
    if (!SOBIR_ZH13.has(f.kod)) return
    const bylo = r.podpis
    r.podpis = sobirVPodpis(bylo, oSmerti(`${r.glavnoe}\n${bylo}`, smert))
    // пустая подпись (ревью 30.11): строка все равно нужна, иначе ролик снова выглядит настоящей сессией
    if (!bylo.trim()) r.tekst = `${r.tekst.replace(/\n*\s*Подпись\s*:\s*$/u, '').trimEnd()}\n\nПодпись: ${r.podpis}`
    else if (r.tekst.includes(bylo)) r.tekst = r.tekst.replace(bylo, () => r.podpis)
  }
  // представление в конце подписи (28.11): кодом, в каждой третьей, имя в модель не уходит
  const svoyaStroka = !!String(profile?.o_sebe_stroka || '').trim()
  const proshlyePodpisi = await podpisiMesyaca(db, userId, profile) ?? rows.map(r => ({ created_at: r.created_at, podpis: r.z.podpis, priglashenie: r.z.priglashenie }))
  const dobavitPredstavlenie = (r: Rezultat13) => {
    // в тексте о мыслях о смерти представление не ставим: последней остается фраза о специалисте (ревью 28.11)
    if (oSmerti(`${r.glavnoe}\n${r.podpis}`, smert)) return false
    // под ролью представление всегда (Арина 28.11: «...и потом подпись: я Анна, психолог, КПТ, тут говорим»)
    // опыт g16: только строка, которую психолог написал сам, в каждой третьей подписи (сочиненный каталог тем звучал мертво)
    // своя строка из «О тебе» (17.12): в любом формате, слово в слово, не под приглашением; нет ее: как раньше
    const nomer = f.kod === 'rol' ? (n + sdvig) - ((n + sdvig) % 3) : n + sdvig
    const pred = !r.podpis || profile?.o_sebe_net === true ? null
      : svoyaStroka ? (z.priglashenie || zovet(r.podpis) ? null : g16Predstavlenie(profile, nomer, proshlyePodpisi))
      : g16() ? null : predstavlenie(profile, avtor.vy, nomer)
    if (!pred) return false
    const bylo = r.podpis
    r.podpis = `${bylo}\n\n${pred}`
    if (r.tekst.includes(bylo)) r.tekst = r.tekst.replace(bylo, () => r.podpis)
    return true
  }

  // способ в тексте о мыслях о смерти, который перепись не убрала (нет времени, ошибка вызова, снова способ):
  // вырезаем целой фразой, безопасность важнее гладкости
  // все вхождения во всех полях, надпись тоже; решение «текст о смерти» одно на весь текст (подпись сама может быть без слов о смерти)
  const vyrezatSposobIz = (r: Rezultat13, smertDano: boolean): string[] => {
    const vse: string[] = []
    const est = smertDano || estSmert(`${r.tekst}\n${r.nadpis || ''}`)
    for (const k of ['tekst', 'glavnoe', 'podpis', 'nadpis'] as const) {
      const v = vyrezatSposob(r[k] || '', est)
      if (v.vyrezano.length) { r[k] = v.tekst; vse.push(...v.vyrezano) }
    }
    return [...new Set(vse)]
  }
  // текст о мыслях о смерти кончается фразой о специалисте (Арина 28.11: «всегда в конец»)
  // в сценке, тексте на экране и карусели строка без роли или кадра ломала бы вид: туда она идет в конец подписи (ревью 28.11)
  const pomoshVKonceIz = (r: Rezultat13): boolean => {
    const est = oSmerti(`${r.glavnoe}\n${r.podpis}`, smert)
    if (!est) return false
    const vPodpis = SO_SCEN.has(f.vyvod) || f.vyvod === 'ekran' || f.vid === 'carousel' || ['golos', 'scenka', 'pov_scenka'].includes(f.kod)
    if (vPodpis) {
      // призыв уже в тексте ролика: в подпись второй не пишем (ревью 28.11)
      if (r.glavnoe.split(/(?<=[.!?…])\s+|\n+/u).some(estPrizyv)) return false // призыв уже в тексте ролика
      const nov = pomoshVKonce(r.podpis || '', avtor.vy, true)
      if (!nov) return false
      if (r.podpis && r.tekst.includes(r.podpis)) r.tekst = r.tekst.replace(r.podpis, () => nov)
      else r.tekst = `${r.tekst.trimEnd()}\n\nПодпись: ${nov}`
      r.podpis = nov
      return true
    }
    const nov = pomoshVKonce(r.glavnoe, avtor.vy, true)
    if (!nov || !r.tekst.includes(r.glavnoe)) return false
    r.tekst = r.tekst.replace(r.glavnoe, () => nov); r.glavnoe = nov
    return true
  }

  // редактор-проверяльщик (redaktor.ts); выключается ZH13_REDAKTOR=0. Реплики сцен из фильма не трогаем: они по записи
  const redaktor = async (r: Rezultat13): Promise<Redaktura> => {
    if (process.env.ZH13_REDAKTOR === '0') return { mesta: [], podpis: 'ok', pochemu: 'выключен' }
    return redaktirovat({ glavnoe: r.glavnoe, podpis: r.podpis, nadpis: r.nadpis, kod: f.kod, vid: f.vid, roli: SO_SCEN.has(f.vyvod), tolkoPodpis: f.trebuet === 'scena', deadline, userId: uchet, knownNames })
  }
  // замена переписанной фразы (ревью 07.12): внутри основного текста или подписи, потом весь блок в материале. Иначе
  // replace по первому вхождению мог поменять надпись на видео, если она повторяет фразу речи; функция вместо строки,
  // чтобы «$&» в ответе модели не испортил текст
  const zamenitFrazu = (r: Rezultat13, d: string, p: string) => {
    if (r.glavnoe.includes(d)) {
      const g = r.glavnoe.replace(d, () => p)
      r.tekst = r.tekst.includes(r.glavnoe) ? r.tekst.replace(r.glavnoe, () => g) : r.tekst.replace(d, () => p)
      r.glavnoe = g
    } else if (r.podpis && r.podpis.includes(d)) {
      const n = r.podpis.replace(d, () => p)
      r.tekst = r.tekst.includes(r.podpis) ? r.tekst.replace(r.podpis, () => n) : r.tekst.replace(d, () => p)
      r.podpis = n
    }
  }

  // карусель: рецепт zh6, как на проде (оценки Арины 19.11: карусели zh13 слабые во всех вариантах)
  if (f.zh6) {
    const ctx = await buildContext(db, userId, profile)
    if (opts?.bezUcheta) ctx.userId = ''
    // истории и тут только свои и без имен близких; случаи «Из практики» экран обещает не брать (17.12)
    ctx.settings.stories = istoriiOSebe(ctx.settings.stories).map(x => ({ ...x, text: bezImenBlizkih(x.text) }))
    // род читателя как у остальных форматов zh13: без рода, если аудитория не «в основном женщины» (только в этом
    // вызове, настройки прода zh6 не меняются)
    if (/мужчин/i.test(avtor.gender || '')) ctx.settings.readerGenderRule = 'о читателе в мужском роде'
    else if (!/женщин/i.test(avtor.gender || '')) ctx.settings.readerGenderRule = 'без родовых окончаний'
    // поправки по «Не совсем» и в карусели (ревью 26.11: иначе «учтем» было бы неправдой для каруселей)
    // строки жизни в карусель zh6 не передаются, поэтому повод для правила только тема и мысль автора (ревью 28.11)
    const smertK = estSmertVhod(mysl, tema, z.stroka || '')
    const pz = [podachaStroka(avtor.manera, 'avtor'), popravkiIz(feedback, 'avtor'), neBeruStroka(profile, 'avtor'), smertK ? PRAVILO_SMERT : ''].filter(Boolean).join(' ')
    if (pz) ctx.settings.popravki = pz
    if (smertK) ctx.settings.baseSettings = ctx.settings.baseSettings.split('\n').filter(l => !/^(Эмоции|Тон):/.test(l)).join('\n') // спорят с PRAVILO_SMERT (ревью 13.12)
    // вид карусели (30.11, разбор каруселей): два раза из трех из тех, что залетают сильнее, третий из остальных рабочих;
    // одна мысль на фото и обзор не даем (слабые). Повтор трех последних видов zh6 убирает сам (mem.ustr)
    const formatKody = n % 3 === 2 ? KARUSELI_INOGDA : KARUSELI_CHASTO
    // по плану: тема и живая строка вместе, строка как ситуация из жизни читателя (не факт об авторе, поэтому не в userDetail)
    const req: GenRequest = { topic: z.stroka && tema ? `${tema}. ${z.stroka}` : tema || (mysl || '').slice(0, 300), format: 'carousel', intent: null, intentChoices: null, userDetail: mysl, formatKody }
    const r = await zh6Write(ctx, req)
    const syroe = await cleanAds(ctx, 'carousel', r.text)
    const rez = razobrat(kirillica(syroe), f)
    podoydetIzRanga(rez)
    // редактор (07.12): места, где читатель споткнется, переписываются по одной фразе; подпись, которая спорит со
    // слайдами, пишется заново
    const red = await redaktor(rez)
    // места редактора только в слайдах, подпись отдельно: переписываются одновременно
    const [prK, pp] = await Promise.all([
      (red.mesta.length ? perepisatFrazy({ text: `${rez.glavnoe}\n\n${rez.podpis}`, kod: f.kod, nadpis: rez.nadpis, pometki: red.mesta, kusok: kusok.tekst, mat: (avtor.mat === 'tochechno' || avtor.mat === 'mozhno'), matPravilo: avtor.mat === 'strogo' ? matStroka(avtor) : undefined, deadline, userId: uchet, knownNames, auditoriya: avtor.gender || '', smert: smertK, rodAvtora: avtor.rod, strogoDlina: true }) : Promise.resolve({ text: '', perepis: [] as Perepis[] }))
        .then(r => { for (const x of r.perepis) if (x.vzyato) zamenitFrazu(rez, x.do, x.posle); return r }),
      podpisBezMorali(rez, avtor, mysl, null, true, red.podpis),
    ])
    const sposobVyrezano = vyrezatSposobIz(rez, smertK)
    pomoshVKonceIz(rez)
    const podpisDoPred = rez.podpis
    const predK = dobavitPredstavlenie(rez)
    const proverka = proverit({ f, syroe, tekst: rez.tekst, glavnoe: rez.glavnoe, podpis: podpisDoPred, nadpis: rez.nadpis, obrazcy: [], kusok: '', opora: '', poslednyayaOpora: null, auditoriyaZhenshiny: /женщин/i.test(avtor.gender || ''), mysl, proshlyy, smert: smertK })
    if (pp || prK.perepis.length) proverka.detali.perepis = [...prK.perepis, ...(pp ? [pp] : [])]
    proverka.detali.redaktor = red
    const meta: Meta13 = {
      ...(z.slot ? { slot: z.slot, slotStroka: z.stroka || null } : {}), kod: f.kod, vid: f.vid, rezhim, tema, mysl, primery: z.stroka ? [z.stroka] : [], opora: '', huk: null, hukVid: 'net', cel: vybor.cel, rang, vyborPochemu: vybor.pochemu, obrazcy: [], kusok: '', dvizhok: 'zh6', zh4: (r as any).zh4 || null, predstavlenie: predK,
      kakSnyat: [], podoydet: rez.podoydet, nadpis: '', podpis: rez.podpis, glavnoe: rez.glavnoe, ms: Date.now() - t0, popytki: 1, pometki: red.mesta, perepis: [...prK.perepis, ...(pp ? [pp] : [])],
      ...(zamenaS ? { zamenaS } : {}), ...(smertK ? { smert: smertK } : {}), ...(sposobVyrezano.length ? { sposobVyrezano } : {}),
    }
    return { f, rez, meta, proverka, syroe, groupId: origin?.group_id || null, avtor }
  }

  const p = prompt13(avtor, { podpis: podpisZ, f, tema, mysl, primery, opora, huk, obrazcy, kusok: kusok.tekst, fakty: f.trebuet === 'fakty' ? fakty : null, scena: f.trebuet === 'scena' && scena ? scenaBlok(scena) : null, smert, hod, ramka, rubrika: z.rubrika && z.formatKod === f.kod ? z.rubrika : null, privychka, mnenie: g16() ? g16SMneniem(g15Klyuch) : true, ekspert: g16() ? g16Ekspertom(g15Klyuch, f.kod) : false, sfera: g16() && !g17() ? g16Sfera(g15Klyuch, tema || mysl || '') : null, podpisVopros: g16() ? g16PodpisSVoprosom(g15Klyuch) : undefined })
  // g18: «мысль в камеру» коротким заданием (prompt18) и одной чисткой «убери ИИ-маркеры и кальки»
  // g19: что текст делает с мыслью, по теме и по кругу (sposoby.ts); opts.sposob только у прогонов
  const g19 = g18() && opyt('g19') && f.kod === 'mysl'
  const sposob = g19 && !mysl && !smert ? opts?.sposob || await sposobDlya(db, userId, tema, rows, avtor.manera) : null
  // та же короткая основа для «Сценки» и «Перевожу» (пробуем 15.12)
  const g19f = g18() && opyt('g19') && FORMATY19.has(f.kod)
  const rubrika19 = z.rubrika && z.formatKod === f.kod ? z.rubrika : null
  const p18 = g19f ? prompt19f(avtor, { ...({} as any), f, tema, mysl, primery, obrazcy, smert, rubrika: rubrika19 }) : g19 ? prompt19(avtor, { ...({} as any), sposob, rubrika: rubrika19, f, tema, mysl, primery, obrazcy, smert, mnenie: g16SMneniem(g15Klyuch) })
    : g18() && G18_FORMATY.has(f.kod) ? prompt18(avtor, { podpis: podpisZ, f, tema, mysl, primery, opora, huk, obrazcy, kusok: kusok.tekst, fakty: null, scena: null, smert } as any) : null
  const pisat = async (user: string, sroki: readonly (readonly ['medium' | 'low', number])[]) => {
    for (const [effort, max] of sroki) {
      const ms = Math.min(max, deadline - Date.now())
      if (ms < 10000) throw new Error('zh13_timeout')
      popytki++
      try {
        return await callModel({ system: p18 ? p18.system : p.system, user, effort, verbosity: 'medium', maxTokens: 8000, timeoutMs: ms, writer: true, userId: uchet, operation: 'generate_post_zh13', knownNames })
      } catch (e: any) {
        const msg = String(e?.message || e?.code || e)
        // таймаут: еще раз быстрее; деньги, ключ и прочее: дальше не пробуем
        if (!/timeout|abort/i.test(msg) || effort === 'low') throw e
      }
    }
    throw new Error('zh13_timeout')
  }
  let popytki = 0
  // опыт low (28.11): писатель без долгого рассуждения, проверка «выверенность от глубины»
  let syroe = await pisat(p18 ? p18.user : p.user, opyt('low') ? [['low', 60000]] : [['medium', 60000], ['low', 30000]])
  // g18: два шага как у Арины («досмотрел до конца», «убери ИИ-маркеры и кальки»), каждый если хватает времени;
  // результат без метки «Речь:» (была в исходном) или пустой не берется
  // 13.12: шаги выключены, одно задание выиграло вслепую (V18); код шагов оставлен для опытов (G18_SHAGI)
  if (p18 && opyt('g18shagi')) for (const [shag, op] of [[g18Dosmotr, 'generate_post_zh13_dosmotr'], [g18Chistka, 'generate_post_zh13_chistka']] as const) {
    if (deadline - Date.now() < 40000) break
    try {
      const ch = await callModel({ system: p18.system, user: shag(syroe), effort: 'low', verbosity: 'medium', maxTokens: 6000, timeoutMs: Math.min(30000, deadline - Date.now() - 25000), writer: true, userId: uchet, operation: op, knownNames })
      if (ch.trim() && /Речь\s*:/i.test(ch) === /Речь\s*:/i.test(syroe)) syroe = ch
    } catch (e) { console.warn('zh13 g18:', op, errTag(e)) }
  }
  syroe = kirillica(syroe)
  // короткие карусели: описание отдельно от слайдов, дальше код решает, годится ли оно
  let opisKar = ''
  if (g19f && KARUSELI_PAR.has(f.kod)) { const o = otdelitOpisanie(syroe); opisKar = o.opisanie; syroe = paryNaSlaydy(o.slaydy, METKI[f.kod], f.kod) }
  let rez = razobrat(syroe, f)
  // g19: описание не сочиняем (у живых пусто или строка о себе); если модель все же написала, убираем
  if ((g19 || g19f) && rez.podpis) { rez.tekst = rez.tekst.replace(/\n+\s*Подпись\s*:[\s\S]*$/u, '').trimEnd(); rez.podpis = '' }
  podoydetIzRanga(rez)
  // реплики сцены строго по записи: склеенные раскладываются по строкам с тем, кто говорит, чужие убираются
  const scenaF = f.trebuet === 'scena' && scena ? scena : null
  const svesti = (r: Rezultat13) => {
    if (!scenaF) return [] as SverkaScen['ispravleno']
    const g = svestiRepliki(r.glavnoe, scenaF)
    if (g.ispravleno.length) { r.tekst = svestiRepliki(r.tekst, scenaF).text; r.glavnoe = g.text }
    return g.ispravleno
  }
  let scenaIspravleno = svesti(rez)

  // пометки только явного (pometki.ts); «неудобные вопросы» не человеку переписываем целиком один раз, если есть время
  // g19: короткие фразы подряд не склеиваем: «Опухшей. Ненужной. Еще и навязчивой.» живее того, что выходило после переписи (S11a)
  const pometki = pometit(rez.glavnoe, f.kod, rez.nadpis).filter(x => !(g19 && x.kod === 'rvano'))
  let perepisCelikom: { do: string; posle: string; vzyato: boolean } | null = null
  const adresat = pometki.find(x => x.kod === 'adresat')
  if (adresat && deadline - Date.now() > 40000) {
    try {
      const raw2 = await pisat(`${p.user}\n\nВ прошлый раз адресатом рубрики было «${adresat.fraza}», а это не человек. Возьми конкретного человека из жизни зрителя, которому зритель правда хотел бы задать эти вопросы.`, [['low', 35000]])
      const rez2 = razobrat(raw2, f)
      const novyy = rubrikaVoprosov(`${rez2.nadpis}\n${rez2.glavnoe}`)
      const ok = !!rez2.glavnoe.trim() && !pometit(rez2.glavnoe, f.kod, rez2.nadpis).some(x => x.kod === 'adresat')
      perepisCelikom = { do: adresat.fraza, posle: novyy || '', vzyato: ok }
      if (ok) { syroe = raw2; rez = rez2; podoydetIzRanga(rez); scenaIspravleno = svesti(rez) }
    } catch { perepisCelikom = { do: adresat.fraza, posle: '', vzyato: false } }
  }
  // остальные пометки: перепись только помеченной фразы, текст вокруг не трогаем
  // плюс повтор обращения («Слушай,») в тексте или подряд с прошлым текстом (место может быть в подписи) и мораль
  // в конце текста: переписываются так же, одной фразой; копия живой строки темы первой (переписей не больше пяти)
  const red = await redaktor(rez)
  // g19: ходят и женщины, и мужчины: слушатель один, кто он, решает писатель по теме; следим только, чтобы не вразбой
  const rodPoTeme = g19 && !/женщин|мужчин/i.test(avtor.gender || '')
  const pometki2 = [...(opyt('g19') ? pometitLekciyu(rez.glavnoe) : []), ...(g16() ? pometitSovetShablon(`${rez.glavnoe}\n${rez.podpis}`) : []), ...pometitKopiyuZhizni(`${rez.glavnoe}\n${rez.podpis}`, primery, svoe), ...(rodPoTeme ? pometitRodVrazboy(rez.glavnoe) : pometitRod(`${rez.glavnoe}\n${rez.podpis}`, avtor.gender || '', f.kod, avtor.rod)), ...pometitShtamp(`${rez.glavnoe}\n${rez.podpis}`, f.kod), ...pometitSposob(`${rez.nadpis || ''}\n${rez.glavnoe}\n${rez.podpis}`, smert), ...(perepisCelikom?.vzyato ? pometit(rez.glavnoe, f.kod, rez.nadpis) : pometki), ...pometitObrashcheniya(rez.glavnoe, rez.podpis, proshlyy)]
  // фраза о том, что с такими мыслями идут к специалисту, моралью не считается: перепись могла бы ее убрать
  const mk0 = moralKonca(f, rez.tekst, rez.glavnoe, mysl)
  // g19: мораль не переписываем, только просим без нее: перепись ломала хорошую последнюю фразу («Вы услышали «прости»,
  // а уверенности пока не появилось» стала «Я пока не знаю, могу ли на вас рассчитывать», прогон S7a)
  const mk = !g19 && !g19f && mk0 && !estPomosh(mk0) ? mk0 : null
  if (mk) pometki2.push({ kod: 'moral_konec', fraza: mk })
  pometki2.push(...red.mesta)
  // очередь переписи (не больше пяти): копия и мораль в конце раньше рода и дежурной поддержки (ревью 28.11);
  // места редактора после пометок кода, но раньше рода и дежурной поддержки (ревью 07.12)
  // способ в тексте о мыслях о смерти раньше всего
  const VAZHNOST: Record<string, number> = { sposob: -1, kopiya_zhizni: 0, moral_konec: 1, ne_a: 1, giperbola: 2.5, neponyatno: 2.5, sovet_konec: 2.5, shutka: 2.5 }
  pometki2.sort((x, y) => (VAZHNOST[x.kod] ?? (x.kod === 'rod' || x.kod === 'shtamp' ? 3 : 2)) - (VAZHNOST[y.kod] ?? (y.kod === 'rod' || y.kod === 'shtamp' ? 3 : 2)))
  for (const x of pometki2) if (!pometki.some(y => y.kod === x.kod && y.fraza === x.fraza)) pometki.push(x)
  // фразы и подпись переписываются одновременно, если ни одна помеченная фраза не стоит в подписи; иначе по очереди,
  // и фразам оставляем запас времени на подпись (ревью 07.12: после редактора подпись чаще оставалась без времени)
  // «Перевожу» (Арина 15.12: «главное чтобы правил то, что плохо: лекция, калька, ии-маркер»): переписываем только это, остальное
  // лишь видно в проверке качества. Род и образы чужой речи перепись портила: «уговаривать будут цены на аренду» стало скучным (F11)
  // «Мысль» и «Сценка» так же (Арина: «так везде надо»): еще непонятное, странные образы, тело и род вразбой; рваные фразы и прочее
  // код склеивал в гладкое («Опухшей. Ненужной. Еще и навязчивой.» → «Опухшей, ненужной и вдобавок навязчивой», S11a)
  const naPerepis = g19 || g19f ? pometki2.filter(x => PEREVOD_PRAVIM.has(x.kod) || (f.kod !== 'perevod' && !KARUSELI_PAR.has(f.kod) && PRAVIM_ESHCHE.has(x.kod)))
    // метку «Слайд 4:» из фразы срезаем (перепись ее теряла, и слайд прилипал к прошлому), сам совет в кавычках не переписываем
    .map(x => (KARUSELI_PAR.has(f.kod) ? { ...x, fraza: x.fraza.replace(/^Слайд\s*\d+\s*:\s*/u, '').replace(/^(?:Простой|Проработанный|Как говорю|Что чувствую|Круг|Да|Нет|Это [^:]{2,40}|И это тоже [^:]{2,40})\s*:\s*/u, '') } : x)).filter(x => !x.fraza.includes('→')).filter(x => !KARUSELI_PAR.has(f.kod) || !/^«|»$/u.test(x.fraza)) : pometki2
  const vPodpisi = !!rez.podpis && naPerepis.some(x => rez.podpis.includes(x.fraza))
  const frazyP = perepisatFrazy({ ...(g19 ? { golos: ktoGovorit19(avtor) } : {}), text: `${rez.glavnoe}\n\n${rez.podpis}`, kod: f.kod, nadpis: rez.nadpis, pometki: naPerepis, ...(g19f && f.kod === 'perevod' ? { chuzhoy: true } : {}), kusok: kusok.tekst, mat: (avtor.mat === 'tochechno' || avtor.mat === 'mozhno') && !((g19 || g19f) && tyazhelo19({ tema, mysl, primery, smert })), matPravilo: avtor.mat === 'strogo' ? matStroka(avtor) : undefined, deadline, userId: uchet, knownNames, primery, auditoriya: avtor.gender || '', smert, rodAvtora: avtor.rod, zapasMs: vPodpisi ? 9000 : 0 })
    .then(r => { for (const x of r.perepis) if (x.vzyato) zamenitFrazu(rez, x.do, x.posle); return r })
  const podpisP = () => podpisBezMorali(rez, avtor, mysl, f.kod === 'voprosy' ? null : 'vopros', false, red.podpis)
  const [pr, pp] = vPodpisi ? [await frazyP, await podpisP()] : await Promise.all([frazyP, podpisP()])
  // подпись с моралью: переписываем только подпись (своя мысль в конце текста моралью не считается, подпись проверяем всегда)
  if (pp) pr.perepis.push(pp)
  const sposobVyrezano = vyrezatSposobIz(rez, smert)
  pomoshVKonceIz(rez)
  // озвучка (опыт 28.11): рилс с речью переводится в то, как его скажет живой человек; надписи и подпись не трогаем
  let ozv: Ozvuchka | null = null
  if (opyt('ozvuchka') && f.vid === 'reels' && f.vyvod !== 'ekran' && rez.glavnoe && rez.tekst.includes(rez.glavnoe)) {
    const k = D.kuski.reels
    ozv = await ozvuchit({ glavnoe: rez.glavnoe, kuski: [k[(n + sdvig) % k.length].tekst, k[(n + sdvig + 3) % k.length].tekst], scenka: SO_SCEN.has(f.vyvod), matMozhno: avtor.mat === 'tochechno' || avtor.mat === 'mozhno', deadline, userId: uchet, knownNames })
    if (ozv.vzyato) { rez.tekst = rez.tekst.replace(rez.glavnoe, () => ozv!.posle); rez.glavnoe = ozv.posle; pomoshVKonceIz(rez) }
  }
  // проверка качества смотрит подпись без представления: иначе «Знакомо?» в конце пряталось бы за ним (ревью 28.11)
  // проверка качества смотрит подпись без строки «История собирательная» (ревью 30.11: иначе мораль, «Знакомо?»
  // в конце и пересказ прятались за ней, а начало подписи у таких текстов было бы всегда одинаковым)
  const podpisDoPred = rez.podpis
  dobavitSobir(rez)
  // опыт g15: без шаблонного представления (Арина 10.12: «живые темы не перечисляют»)
  const oSebe19 = (g19 || g19f) && (n + sdvig) % 3 === 0 && !rez.podpis && !(z.priglashenie && svoyaStroka) && profile?.o_sebe_net !== true && !oSmerti(rez.glavnoe, smert) ? g19Podpis(profile, proshlyePodpisi) || prostayaPodpis(profile) : ''
  // рубрика у пар не на слайде (сломала бы пару), а в подписи
  const rubrikaPodpis = rubrika19 && KARUSELI_PAR.has(f.kod) && !oSmerti(rez.glavnoe, smert) ? `Рубрика «${rubrika19}».` : ''
  const opis19 = opisKar && !oSmerti(rez.glavnoe, smert) && opisanieGoditsya(opisKar, rez.glavnoe) ? opisKar : ''
  const podpis19 = [[rubrikaPodpis, opis19].filter(Boolean).join(' '), oSebe19].filter(Boolean).join(opis19 ? '\n\n' : ' ')
  if (podpis19) { rez.podpis = podpis19; rez.tekst = `${rez.tekst.trimEnd()}\n\nПодпись: ${podpis19}` }
  const pred = g19 || g19f ? !!oSebe19 : g15() && !g16() && !svoyaStroka ? false : dobavitPredstavlenie(rez)

  const proverka = proverit({
    f, syroe, tekst: rez.tekst, glavnoe: rez.glavnoe, podpis: podpisDoPred, nadpis: rez.nadpis, obrazcy: [...obrazcy.map(x => x.tekst), ...(avtor.svoe?.kusok ? [avtor.svoe.kusok] : []), ...(g19f && (f.kod === 'perevod' || f.kod === 'karusel_perevod') ? ZHIVYE_PEREVODY : g19f && f.kod === 'karusel_sovet' ? PRIMERY_SOVET : [])], kusok: kusok.tekst,
    opora, poslednyayaOpora: posledOpory[0] || null, auditoriyaZhenshiny: /женщин/i.test(avtor.gender || '') || rodPoTeme, mysl, proshlyy, smert,
  })
  if (scenaF) {
    if (scenaIspravleno.length) proverka.detali.scena = scenaIspravleno
    if (!replikiTochno(rez.glavnoe, scenaF)) proverka.problemy.push('scena_repliki')
  }
  // пометки до переписи и сама перепись видны в проверке качества
  proverka.detali.pometki = pometki
  if (pr.perepis.length) proverka.detali.perepis = pr.perepis
  if (perepisCelikom) proverka.detali.perepisCelikom = perepisCelikom
  proverka.detali.redaktor = red
  for (const x of [...pometit(rez.glavnoe, f.kod, rez.nadpis), ...pometitObrashcheniya(rez.glavnoe, rez.podpis, proshlyy), ...pometitKopiyuZhizni(`${rez.glavnoe}\n${rez.podpis}`, primery, svoe), ...(rodPoTeme ? pometitRodVrazboy(rez.glavnoe) : pometitRod(`${rez.glavnoe}\n${rez.podpis}`, avtor.gender || '', f.kod, avtor.rod)), ...pometitShtamp(`${rez.glavnoe}\n${rez.podpis}`, f.kod)]) if (!proverka.problemy.includes(`pometka_${x.kod}`)) proverka.problemy.push(`pometka_${x.kod}`)
  const meta: Meta13 = {
    ...(z.slot ? { slot: z.slot, slotStroka: z.stroka || null } : {}), ...(sposob ? { sposob } : {}), ...(z.rubrika && z.formatKod === f.kod ? { rubrika: z.rubrika } : {}), kod: f.kod, vid: f.vid, rezhim, tema, mysl, primery, opora, huk: huk || null, predstavlenie: pred, podpisVariant: podpisZ.variant, podpisTip: podpisZ.tip, obrazcy: obrazcy.map(x => x.id), kusok: kusok.id,
    kakSnyat: rez.kakSnyat, podoydet: rez.podoydet, nadpis: rez.nadpis, podpis: rez.podpis, glavnoe: rez.glavnoe, ms: Date.now() - t0, popytki,
    pometki, perepis: pr.perepis, ...(perepisCelikom ? { perepisCelikom } : {}), pary: p.pary, hod: hod?.kod || null, ramka,
    ...(ozv ? { ozvuchka: { vzyato: ozv.vzyato, ...(ozv.pochemu ? { pochemu: ozv.pochemu } : {}) } } : {}),
    ...(smert ? { smert } : {}), ...(sposobVyrezano.length ? { sposobVyrezano } : {}),
    cel: vybor.cel, hukVid: vybor.huk, rang, vyborPochemu: vybor.pochemu, scena: f.trebuet === 'scena' ? scena?.id || null : null,
    ...(ist && f.trebuet === 'fakty' ? { istoriya: ist.kod } : istMysl ? { istoriya: kodIstorii(istMysl) } : {}),
    ...(scenaIspravleno.length ? { scenaIspravleno } : {}), ...(zamenaS ? { zamenaS } : {}),
  }
  return { f, rez, meta, proverka, syroe, groupId: origin?.group_id || null, avtor }
}

export const formatyDlyaEkrana = () => FORMATY.map(f => ({ kod: f.kod, vid: f.vid, imya: f.imya, korotko: f.korotko }))
export const slovVTekste = (t: string) => slova(t).length
