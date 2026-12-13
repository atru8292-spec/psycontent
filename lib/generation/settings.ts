// Настройки психолога для новой цепочки: из профиля (onboarding_profiles) в плейсхолдеры промптов.
// Новые поля профиля (миграция 20260930120000_generation_brain.sql) необязательны: пока их нет,
// работают разумные умолчания из старых полей.

import { nishaProfilya, parseKlienty } from '../anketa'
import { toneText } from './tone'
import { getArchetypeContextFromProfile } from '../archetypes'
import { buildBaseSettings } from './prompts'

export type StoryLevel = 'personal' | 'work' | 'practice'
export type Story = { text: string; level: StoryLevel }
// истории, которые можно рассказывать как свои (12.12): «Личное» и «Про работу». «Из практики» это случаи клиентов,
// история без уровня считается практикой. Как «о себе» писателю идут только эти
export const istoriiOSebe = <T extends { level?: StoryLevel | string | null }>(st: T[]): T[] => st.filter(x => x.level === 'personal' || x.level === 'work')
export type VoiceSample = { text: string; fit?: boolean | null; note?: string; source?: string }

// «Эмоции» с экрана «Голос» (onboarding_profiles.intensity) одной строкой; общая для старого мозга и zh13 (09.12)
export const emotionText = (profile: any): string => ({
  calm: 'спокойно и ровно: без восклицаний и резких слов',
  live: 'живо, как в разговоре: разговорные словечки, изредка восклицание',
  hot: 'на эмоциях: можно резко, с иронией, одно слово капсом на материал',
} as Record<string, string>)[String(profile?.intensity || '')] || ''

export type AuthorSettings = {
  baseSettings: string
  genderForms: string
  address: string
  profanityRule: string
  readerGenderRule: string
  // поправки по «Не совсем» (26.11): ставит только zh13 для своей карусели zh6, прод zh6 их не задает
  popravki?: string
  disclosure: 1 | 2 | 3
  voiceCore: string
  voiceCoreShort: string
  hasVoiceCore: boolean
  samples: string[]           // годные образцы, из них П2 берет до трех
  signatures: string[]
  position: string
  stories: Story[]
  clientPhrases: string
  knownNames: string[]
  // для конца описания под рилсом и каруселью: кто я и как ко мне попасть
  name: string
  niche: string
  booking: string
  // поправка «Не совсем» с экрана голоса: ее собственные слова о голосе (в слепке она уже есть, простому пути нужна отдельно)
  voiceCorrections: string
  // короткий слепок для простого пути: до 5 строк (манера, словечки, чего избегать), пусто, пока слепка нет
  voiceBrief: string
  // для простого пути: явный выбор «Эмоции» (calm/live/hot), как автор сама описала манеру в экспрессе,
  // и факты практики для «как на консультации» и приглашения
  intensity: string
  toneVerbal: string
  practiceFacts: string
  // zh6 (10.11): поля только для PROMPT_HYP=zh6, старый генератор их не читает
  approach?: string                 // метод (approaches) для представления «Я Захар, гештальт-терапевт»
  blogAbout?: string                // про что блог (поля в базе нет, есть у тестовых авторов)
  temyAnkety?: string[]             // анкета 2 (19.11): отмеченные темы (niches при группах в klienty), план берет из них по кругу
  snimaetVideo?: boolean            // false при «Пока без видео» (edit-profile пишет video_attitude строкой)
  matZvezdyVybor?: boolean | null   // явный выбор «ставить звездочки в мате» (onboarding_profiles.mat_zvezdy или habits)
  kodovoeSlovo?: string             // кодовое слово для приглашения (onboarding_profiles.kodovoe_slovo или habits)
}

const arr = (v: unknown): string => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v ? String(v) : '')
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s)

// Род автора: поле author_gender (вопрос в знакомстве и в Профиле практики, 16.11), иначе женский.
// По имени больше не угадываем (решение Арины 16.11): «Любовь», «Адель», «Тест» выходили мужчинами.
export function genderOf(profile: any): 'female' | 'male' {
  return profile?.author_gender === 'male' ? 'male' : 'female'
}

// Род читателя (16.11): по умолчанию читательница в женском роде (аудитория психологов в основном женщины).
// Без рода, только если в «Кто тебя читает» или портрете клиента явно есть мужчины или пары; в мужском, если только мужчины.
export function readerRuleOf(audience: string): string {
  const women = /женщин|девушк|мам/i.test(audience)
  const men = /мужчин|парн|отц|пап/i.test(audience)
  // \b с кириллицей не работает (CLAUDE.md, грабли каруселей), граница слова через (?![а-яё])
  const couples = /пар(?:[аыу]|ам|ами)?(?![а-яё])|супруг|семь/i.test(audience)
  if (men && !women && !couples) return 'о читателе в мужском роде'
  if ((men && women) || couples) return 'без родовых окончаний'
  return 'о читательнице в женском роде'
}

// Обращение к читателю: новое поле reader_address, иначе по старому полю appeal.
// appeal в онбординге это «как к вам обращаются клиенты»: «На «ты» по имени» / «По имени-отчеству» / «По имени».
function addressOf(profile: any): string {
  switch (profile.reader_address) {
    case 'ty': return 'на ты'
    case 'vy': return 'на вы'
    case 'vy_devochki': return 'на вы, иногда девочки'
  }
  const a = String(profile.appeal || '')
  if (/«ты»|на ты/i.test(a)) return 'на ты'
  if (/отчеств/i.test(a)) return 'на вы'
  return 'как в образцах автора; если по образцам не видно, на ты'
}

function disclosureOf(profile: any): 1 | 2 | 3 {
  const d = Number(profile.disclosure)
  return d === 1 || d === 3 ? d : 2
}

const DISCLOSURE_TEXT: Record<1 | 2 | 3, string> = {
  1: 'открыто: можно писать о своей жизни, семье, прошлом, но только из банка историй',
  2: 'о работе и профессии: обучение, закулисье, почему в профессии; о семье и личном нет',
  3: 'только практика: о себе почти ничего, опора на опыт работы без подробностей',
}

const ALLOWED_LEVELS: Record<1 | 2 | 3, StoryLevel[]> = {
  1: ['personal', 'work', 'practice'],
  2: ['work', 'practice'],
  3: ['practice'],
}

// Пункты 3, 4, 7 и 11 слепка, до 800 символов (для П1 и П6).
export function voiceCoreShortOf(core: string): string {
  if (!core) return ''
  const lines = core.split('\n')
  const keep = new Set(['3', '4', '7', '11'])
  const out: string[] = []
  let on = false
  for (const l of lines) {
    const m = l.match(/^\s*(\d{1,2})[.)]\s/)
    if (m) on = keep.has(m[1])
    if (on) out.push(l)
  }
  const text = out.join('\n').trim() || core
  return clip(text, 800)
}

// Короткий слепок для простого пути (решение Арины 04.10): длинный слепок туда не идет (короткий промпт выиграл
// слепое сравнение 01.10), но манеру держать надо. Берем пункты слепка: 1 ритм, 7 температура (манера),
// 4 лексика (подпись «Речь»: слово «Слова» анонимайзер принимает за фамилию на -ова), 11 обороты (свои словечки), 10 чего нет (чего избегать). Первая фраза пункта, до 180 знаков,
// не больше 5 строк. Пункты «не видно по образцам» пропускаем.
// заголовки пунктов слепка, как их пишет модель по промпту П0 (docs/prompts/03-PROMPTY.md), с вариантами «Чего нет во всех образцах»
const ZAGOLOVKI_P0 = /^(?:Длина фраз и ритм|Как начинает тексты и абзацы|Как заканчивает(?: \(без анонсов\))?|Лексика|Обращение к читателю|Отношение к себе в тексте|Эмоция и температура|Температура|Образность|Оформление|Чего нет(?: ни в одном (?:из )?образц(?:е|ов)| во всех образцах)?|Фирменные обороты|Что продукт повторять не будет(?:, даже если [^.]{0,60})?)$/iu
const BRIEF_POINTS: [string, string][] = [['1', 'Ритм'], ['7', 'Манера'], ['4', 'Речь'], ['11', 'Свои обороты'], ['10', 'Чего у нее нет']]
export function voiceBriefOf(core: string): string {
  if (!core) return ''
  const out: string[] = []
  for (const [num, label] of BRIEF_POINTS) {
    // markdown-звездочки и заголовок отдельной строкой (без точки) тоже бывают: снимаем ** и ставим точку после строки-заголовка
    const block = pointBlock(core, num).replace(/^\s*\d{1,2}[.)]\s*/, '').replace(/\*\*/g, '').replace(/^([^\n.:]{2,60})\n/u, '$1. ').replace(/\s+/g, ' ').trim()
    if (!block || /не видно по образцам/iu.test(block.slice(0, 60))) continue
    // заголовок пункта: «Лексика: ...» или «Лексика. ...» (07.12: модель пишет заголовок с точкой, как в промпте П0,
    // и в короткий слепок уходили одни заголовки «Длина фраз и ритм.»): короткую первую фразу без кавычек срезаем
    // срезаем только заголовки пунктов из промпта П0 (ZAGOLOVKI_P0), а не любую короткую первую фразу
    let body = block.replace(/^[^:.]{0,40}:\s*/u, '')
    const zag = body === block ? body.match(/^([^.!?«":]{2,60})\.\s+(?=\S)/u) : null
    if (zag && ZAGOLOVKI_P0.test(zag[1].trim())) body = body.slice(zag[0].length)
    const first = num === '11' ? body : (body.match(/^.+?[.!?](?=\s|$)/u)?.[0] || body)
    out.push(`- ${label}: ${clip(first, 180)}`)
    if (out.length >= 5) break
  }
  return out.join('\n')
}

// Фирменные обороты из пункта 11 слепка: всё, что в кавычках.
export function parseSignatures(core: string): string[] {
  const block = pointBlock(core, '11')
  const found = [...block.matchAll(/[«"“]([^»"”]{3,60})[»"”]/g)].map(m => m[1].trim())
  return Array.from(new Set(found)).filter(s => s.split(/\s+/).length >= 2).slice(0, 6)
}

// Годность образцов из пункта 13: «Образец N: годится / не годится ...».
export function parseSampleFit(core: string, n: number): (boolean | null)[] {
  const res: (boolean | null)[] = Array.from({ length: n }, () => null)
  const block = pointBlock(core, '13') || core
  for (const m of block.matchAll(/Образец\s+(\d+)\s*:\s*(не\s+годится|годится)/gi)) {
    const i = Number(m[1]) - 1
    if (i >= 0 && i < n) res[i] = !/^не/i.test(m[2])
  }
  return res
}

function pointBlock(core: string, num: string): string {
  const lines = core.split('\n')
  const out: string[] = []
  let on = false
  for (const l of lines) {
    const m = l.match(/^\s*(\d{1,2})[.)]\s/)
    if (m) on = m[1] === num
    if (on) out.push(l)
  }
  return out.join('\n')
}

// Три самых разных образца: короткий, длинный и средний; сдвиг по счетчику, чтобы чередовать.
export function pickSamples(samples: string[], rotation = 0): string[] {
  if (samples.length <= 3) return samples
  const sorted = [...samples].sort((a, b) => a.length - b.length)
  const n = sorted.length
  const idx = [0, Math.floor(n / 2), n - 1].map(i => (i + rotation) % n)
  return Array.from(new Set(idx)).map(i => sorted[i])
}

export function buildAuthorSettings(profile: any, opts?: { rotation?: number }): AuthorSettings {
  const gender = genderOf(profile)
  const disclosure = disclosureOf(profile)
  // «Кто тебя читает» (экран голоса), иначе «Кто твой клиент» и «чем занимается» из профиля практики
  const audience = String(profile.audience || '').trim()
    || clip([String(profile.client_avatar || '').trim(), String(profile.client_job || '').trim()].filter(Boolean).join(', '), 200)
  const profanity = profile.profanity === 'free'
    ? 'свободно, как автор говорит в жизни; в Instagram со звездочкой в середине слова, в Telegram как у автора в образцах'
    : profile.profanity === 'light' ? 'иногда, точечно, со звездочкой в середине слова' : 'нет' // light в интерфейсе «Иногда, со звездочкой»
  const emotion = emotionText(profile)
  const address = addressOf(profile)
  const genderForms = gender === 'female' ? 'женском роде' : 'мужском роде'

  const approach = arr(profile.approaches)
  // анкета 2 (19.11): с группами «с чем работает» это названия групп, а не первая из десятков отмеченных тем
  // (иначе «главная тема блога» у всех текстов была бы первой темой списка); без групп как было
  const niche = clip(nishaProfilya(profile), 200)

  const baseSettings = buildBaseSettings({
    gender_word: gender === 'female' ? 'психолог-женщина' : 'психолог-мужчина',
    gender_forms: genderForms,
    address,
    audience,
    profanity,
    emotion,
    tone: toneText(profile),
    archetype: archetypeLine(profile),
    disclosure_text: DISCLOSURE_TEXT[disclosure],
    approach: approach || 'не указан',
    niche: niche || 'не указана',
    booking: profile.booking_info,
    first_session: profile.first_session_info,
    character: profile.character_text,
  })

  // Слепок: если еще не собран, честно говорим об этом и даем то, что автор сказал о себе.
  const core = String(profile.voice_core || '').trim()
  const fallbackCore = [
    'Слепок голоса еще не собран, образцов мало. Что известно о манере автора:',
    profile.tone_verbal ? `Как автор сам описывает свою манеру: ${clip(String(profile.tone_verbal), 600)}` : '',
    profile.idols ? `На кого похож по манере, по словам автора: ${clip(String(profile.idols), 200)}` : '',
  ].filter(Boolean).join('\n')
  // поправки дописываются в конец: берем последние 600 знаков по границе строки (ревью 09.12: свежая отрезалась)
  const corrAll = String(profile.voice_corrections || '').trim()
  const corrections = corrAll.length > 600 ? corrAll.slice(corrAll.indexOf('\n', corrAll.length - 600) + 1 || corrAll.length - 600) : corrAll
  const voiceCore = (core || fallbackCore) + (corrections ? `\n\nАвтор сама уточнила про свой голос: ${corrections}` : '')

  // Образцы: годные из voice_samples; если их нет, live_voice как один образец.
  const stored: VoiceSample[] = Array.isArray(profile.voice_samples) ? profile.voice_samples : []
  // Ее собственные тексты вперед; правленый пост (смесь ее и нашего) не больше одного из трех.
  const good = stored.filter(s => s && s.text && s.fit !== false)
  const own = good.filter(s => s.source !== 'edited').map(s => String(s.text))
  const edited = good.filter(s => s.source === 'edited').map(s => String(s.text)).slice(0, 1)
  let samples = pickSamples(own.map(s => clip(s, 900)), opts?.rotation || 0)
  if (samples.length < 3 && edited.length) samples = [...samples, clip(edited[0], 900)]
  if (!samples.length && profile.live_voice) samples = [clip(String(profile.live_voice), 900)]

  const signatures: string[] = Array.isArray(profile.signature_phrases) ? profile.signature_phrases.filter(Boolean) : []

  const position = String(profile.position_text || '').trim() || [
    arr(profile.anti_values) ? `Что бесит: ${arr(profile.anti_values)}` : '',
    profile.anti_values_custom ? String(profile.anti_values_custom) : '',
  ].filter(Boolean).join('. ')

  const storiesAll: Story[] = Array.isArray(profile.story_bank) ? profile.story_bank.filter((s: any) => s && s.text) : []
  const stories = storiesAll.filter(s => ALLOWED_LEVELS[disclosure].includes(s.level || 'practice'))

  return {
    baseSettings,
    genderForms,
    address,
    profanityRule: profanity === 'нет' ? 'не использовать' : profile.profanity === 'free' ? 'автор матерится как в жизни, поэтому в материале мат обязательно есть, один-три раза, там где так сказали бы вслух: злость, шутка, облегчение, усталость; это короткая вспышка внутри живой фразы в момент, где правда бесит, своими словами под ситуацию, а не мат, пришитый к длинному аккуратному риторическому вопросу посреди объяснения; в речи рилса и в репликах слово целиком, как его произносят; в надписи на экране, описании, постах и слайдах для Instagram со звездочкой в середине слова' : 'можно точечно, там где автор злится или шутит, со звездочкой в середине слова',
    readerGenderRule: readerRuleOf(audience),
    disclosure,
    voiceCore,
    voiceCoreShort: voiceCoreShortOf(voiceCore),
    hasVoiceCore: !!core,
    samples,
    signatures,
    position: clip(position, 800),
    stories,
    clientPhrases: String(profile.client_pain_phrases || '').trim(),
    knownNames: profile.full_name ? [String(profile.full_name)] : [],
    name: String(profile.full_name || '').trim().split(/\s+/)[0] || '',
    niche,
    booking: String(profile.booking_info || '').trim(),
    voiceCorrections: corrections,
    voiceBrief: voiceBriefOf(core),
    intensity: String(profile.intensity || ''),
    toneVerbal: clip(String(profile.tone_verbal || '').trim(), 400),
    practiceFacts: [
      profile.client_fear ? `Чего клиент боится перед терапией: ${clip(String(profile.client_fear), 300)}` : '',
      profile.client_tried ? `Что клиент пробовал до терапии: ${clip(String(profile.client_tried), 300)}` : '',
      profile.client_result ? `Что меняется после работы: ${clip(String(profile.client_result), 300)}` : '',
    ].filter(Boolean).join('\n'),
    approach: arr(profile.approaches) || undefined,
    blogAbout: profile.blog_about ? String(profile.blog_about) : undefined,
    temyAnkety: parseKlienty(profile.klienty).groups.length && Array.isArray(profile.niches) ? profile.niches.map(String).filter(Boolean) : undefined,
    // «Голосом за кадром» и «Без лица» тоже без лица в кадре (контент-план v2, 01.12)
    snimaetVideo: !/без\s+видео|без\s+лица|за\s+кадром|не\s+снима|категорически\s+нет/iu.test(String(profile.video_attitude || '')),
    matZvezdyVybor: typeof profile.mat_zvezdy === 'boolean' ? profile.mat_zvezdy : typeof profile.habits?.mat_zvezdy === 'boolean' ? profile.habits.mat_zvezdy : null,
    // habits пишет клиент без проверки базы: от 2 до 40 знаков, как CHECK у колонки
    kodovoeSlovo: ((k: string) => (k.length >= 2 && k.length <= 40 ? k : undefined))(String(profile.kodovoe_slovo || profile.habits?.kodovoe_slovo || '').trim().replace(/^[«"]|[»"]$/g, '').trim()),
  }
}

// Тест-архетип одной строкой для базовых настроек: имя, как заходит и чего избегать (из блока АВТОРСКИЙ ПОЧЕРК,
// lib/archetypes.ts). Форматы из блока не берем: формат выбирает человек, а длинный блок спорил бы с ходом ПЖ.
export function archetypeLine(profile: any): string {
  let ctx = ''
  try { ctx = getArchetypeContextFromProfile(profile) } catch { return '' }
  if (!ctx) return ''
  const lines = ctx.split('\n')
  const name = (lines[0] || '').replace(/^АВТОРСКИЙ ПОЧЕРК:\s*/u, '').trim()
  const pick = (re: RegExp) => (lines.find(l => re.test(l)) || '').replace(/^-\s*[^:]+:\s*/u, '').trim()
  const hook = pick(/^-\s*Как заходишь/u), avoid = pick(/^-\s*Чего избегать/u)
  return [name, hook, avoid ? `избегать: ${avoid}` : ''].filter(Boolean).join('; ')
}

// До трех историй, подходящих к теме (совпадение слов), или все, если их мало.
export function relevantStories(stories: Story[], topic: string): Story[] {
  if (stories.length <= 3) return stories
  const words = new Set(topic.toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 3).map(w => w.slice(0, 5)))
  const scored = stories.map(s => ({
    s,
    score: s.text.toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 3 && words.has(w.slice(0, 5))).length,
  }))
  return scored.sort((a, b) => b.score - a.score).slice(0, 3).map(x => x.s)
}

const LEVEL_WORD: Record<StoryLevel, string> = { personal: 'личное', work: 'про работу', practice: 'практика' }
export function storiesText(stories: Story[]): string {
  return stories.map((s, i) => `История ${i + 1} (${LEVEL_WORD[s.level] || 'практика'}): ${s.text}`).join('\n')
}
